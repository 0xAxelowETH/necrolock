/**
 * A coin creator's fee earnings, read from the chain, for anyone to see: what the creator has claimed (every `Settled`
 * event of the creator's buckets on Bankr's fee ledger) plus what is claimable now. Both the creator bucket (the trading
 * fee) and the decay bucket (the sniper tax) count, each prorated to the creator's own share, because the same wallet
 * can also hold the launchpad's share (as on $NECRO).
 *
 * The log scan starts at the coin's launch block (found from its deploy time in Bankr's index) and runs on the
 * network's public RPC, which allows wide log ranges (our provider RPC caps them). Answers are cached for 5 minutes.
 */
import { BANKR_V4_LAUNCH_ADDRESSES } from "@bankr/launch-sdk";
import { createPublicClient, getAddress, http, isAddress, parseAbiItem, type Address, type Hex, type PublicClient } from "viem";

import { bankrRead } from "@/lib/bankr";
import { netFrom, NETWORKS, type Net } from "@/lib/networks";

const SETTLED = parseAbiItem("event Settled(bytes32 indexed bucketId, address indexed account, uint256 fees0, uint256 fees1)");
const STEP = 9_000n; // blocks per getLogs call: inside publicnode's range limit
const TTL_MS = 5 * 60_000;

type Earnings = {
  ok: true;
  chain: Net;
  token: Address;
  creator: Address;
  quote: Address;
  /** Amounts in base units (strings): the quote currency and the coin itself. */
  claimed: { quote: string; token: string };
  claimable: { quote: string; token: string };
  total: { quote: string; token: string };
  claims: number;
  fromBlock: string;
  toBlock: string;
};

const cache = new Map<string, { at: number; body: Earnings }>();
const logClients = new Map<Net, PublicClient>();
const logClient = (net: Net) => {
  let c = logClients.get(net);
  if (!c) logClients.set(net, (c = createPublicClient({ chain: NETWORKS[net].chain, transport: http(NETWORKS[net].publicRpc) }) as PublicClient));
  return c;
};

/** The first block at or after `timestamp` (seconds), by binary search over block headers. */
async function blockAt(pc: PublicClient, timestamp: number) {
  const head = await pc.getBlock();
  if (Number(head.timestamp) <= timestamp) return head.number;
  let lo = 0n;
  let hi = head.number;
  // Narrow the start: assume blocks no faster than every 0.25 s.
  const guess = head.number - BigInt(Math.ceil((Number(head.timestamp) - timestamp) / 0.25));
  if (guess > 0n) lo = guess;
  while (hi - lo > 1n) {
    const mid = (lo + hi) / 2n;
    const b = await pc.getBlock({ blockNumber: mid });
    if (Number(b.timestamp) < timestamp) lo = mid;
    else hi = mid;
  }
  return hi;
}

async function read(net: Net, token: Address): Promise<Earnings> {
  const client = bankrRead(net) as unknown as {
    launchInfo(t: Address): Promise<{ tokenIsCurrency0: boolean; quote: Address; creatorShares: { account: Address; role: string }[] } | null>;
    fees: { get(t: Address, a: Address): Promise<{ creator: Share; decay: Share | null }> };
    index: { launch(t: Address): Promise<{ deployedAt: string } | null> };
  };
  type Share = { bucketId: Hex; sharesWad: bigint; creatorShareWad: bigint; claimableQuote: bigint; claimableToken: bigint };

  const info = await client.launchInfo(token);
  if (!info) throw new Error("NOT_A_LAUNCH");
  const creator = info.creatorShares.find((s) => s.role === "creator")?.account;
  if (!creator) throw new Error("NO_CREATOR");
  const [fee, row] = await Promise.all([client.fees.get(token, creator), client.index.launch(token).catch(() => null)]);

  const pc = logClient(net);
  const toBlock = await pc.getBlockNumber();
  const deployed = row?.deployedAt ? Math.floor(Date.parse(row.deployedAt) / 1000) - 60 : undefined;
  const fromBlock = deployed ? await blockAt(pc, deployed) : toBlock - 500_000n;
  const ledger = (BANKR_V4_LAUNCH_ADDRESSES as unknown as Record<Net, { ledger: Address }>)[net].ledger;
  const quoteIs0 = !info.tokenIsCurrency0;

  let claimedQ = 0n;
  let claimedT = 0n;
  let claimQ = 0n;
  let claimT = 0n;
  let claims = 0;
  for (const share of [fee.creator, fee.decay]) {
    if (!share || share.sharesWad === 0n || share.creatorShareWad === 0n) continue;
    const mine = (x: bigint) => (x * share.creatorShareWad) / share.sharesWad;
    const ranges: [bigint, bigint][] = [];
    for (let f = fromBlock; f <= toBlock; f += STEP) ranges.push([f, f + STEP - 1n > toBlock ? toBlock : f + STEP - 1n]);
    let q = 0n;
    let t = 0n;
    // Five ranges at a time: fast, and gentle on the public RPC.
    for (let i = 0; i < ranges.length; i += 5) {
      const batch = await Promise.all(
        ranges.slice(i, i + 5).map(([from, to]) => pc.getLogs({ address: ledger, event: SETTLED, args: { bucketId: share.bucketId, account: creator }, fromBlock: from, toBlock: to })),
      );
      for (const l of batch.flat()) {
        claims++;
        if (quoteIs0) {
          q += l.args.fees0 ?? 0n;
          t += l.args.fees1 ?? 0n;
        } else {
          q += l.args.fees1 ?? 0n;
          t += l.args.fees0 ?? 0n;
        }
      }
    }
    claimedQ += mine(q);
    claimedT += mine(t);
    claimQ += mine(share.claimableQuote);
    claimT += mine(share.claimableToken);
  }

  return {
    ok: true,
    chain: net,
    token,
    creator,
    quote: info.quote,
    claimed: { quote: claimedQ.toString(), token: claimedT.toString() },
    claimable: { quote: claimQ.toString(), token: claimT.toString() },
    total: { quote: (claimedQ + claimQ).toString(), token: (claimedT + claimT).toString() },
    claims,
    fromBlock: fromBlock.toString(),
    toBlock: toBlock.toString(),
  };
}

export async function GET(request: Request, ctx: RouteContext<"/api/creator-fees/[address]">) {
  const { address } = await ctx.params;
  if (!isAddress(address, { strict: false })) return Response.json({ ok: false, error: "Not an address." }, { status: 400 });
  const net = netFrom(new URL(request.url).searchParams.get("chain"));
  const token = getAddress(address);
  const key = `${net}:${token.toLowerCase()}`;
  const hit = cache.get(key);
  const headers = { "cache-control": "public, s-maxage=300, stale-while-revalidate=3600" };
  if (hit && Date.now() - hit.at < TTL_MS) return Response.json(hit.body, { headers });
  try {
    const body = await read(net, token);
    cache.set(key, { at: Date.now(), body });
    if (cache.size > 500) cache.delete(cache.keys().next().value!);
    return Response.json(body, { headers });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = msg === "NOT_A_LAUNCH" ? 404 : 502;
    return Response.json({ ok: false, error: msg.split("\n")[0].slice(0, 160) }, { status, headers: { "cache-control": "no-store" } });
  }
}
