/**
 * Transaction builder for AI agents (the necrolock skill in a Bankr agent). The agent sends the user's Bankr wallet
 * address; we return a human summary plus ready-to-submit transactions. No private key is ever involved: the Bankr
 * agent signs from the user's own wallet with "Submit this transaction: {to, data, value, chainId}" (after the
 * user's yes, or right away for a launch without a first buy). Nothing here can move funds by itself.
 *
 * Four networks: Base (launchpad #4), BNB Chain (launchpad #1), Robinhood Chain (launchpad #4) and Arbitrum (launchpad #1).
 * `chain=base|bnb|robinhood|arbitrum` picks one; without it, launch is Base, swap/vesting find the coin's network, and
 * coins/claim/holders cover all of them.
 *
 *   GET /api/agent/ping                            instant health check (is the API reachable from the agent?)
 *   GET /api/agent/errors                          every error code with its fix, plus known symptoms
 *   GET /api/agent/coins?q=DEAD[&chain=]
 *   GET /api/agent/launch?account=0x…&name=…&symbol=…[&chain=bnb|robinhood|arbitrum&image=…&description=…&website=…&x=…&telegram=…&pair=ETH|USDC|AAPLc|BNKR|NVDAc…|BNB|USDT|USDG&devbuy=0.001]
 *   GET /api/agent/register?tx=0x…[&chain=]           after the wallet sent a launch: lists it on bankr.bot (logo, website, X)
 *   GET /api/agent/swap?account=0x…&token=0x…&side=buy|sell&amount=0.005[&slippage=300&chain=]   (amount in the input asset; sell: coin amount or 50%)
 *   GET /api/agent/claim?account=0x…[&chain=]        creator + launchpad fees
 *   GET /api/agent/holders?account=0x…[&chain=]      holder rewards on coins the wallet holds
 *   GET /api/agent/vesting?account=0x…&token=0x…[&chain=]
 *
 * Errors: `{ ok: false, error: "CODE: message", code, fix, retry, tellUser }`, see lib/agent-errors.ts.
 */
import { encodeFunctionData, erc20Abi, formatEther, formatUnits, getAddress, isAddress, keccak256, parseEther, parseUnits, toHex, type Address, type Hex } from "viem";
import { after } from "next/server";
import { getCache } from "@vercel/functions";

import {
  bankrRead,
  buildSwap,
  featuredPairsOf,
  listedQuotes,
  listPadLaunches,
  needsPermit2,
  PERMIT2,
  permit2Abi,
  poolKeyFor,
  publicClientOf,
  quoteMeta,
  registerLaunch,
  quoteSwap,
  routerAbi,
  routerOf,
  SUGGESTED_START_USD,
} from "@/lib/bankr";
import { AGENT_ERRORS, AGENT_SYMPTOMS, AgentError, classifyError, errorBody, type AgentErrorCode } from "@/lib/agent-errors";
import { coinHref, NETS, NETWORKS, type Net } from "@/lib/networks";
import { isRetiredToken, officialToken, retiredToken } from "@/lib/site";
import { pinMetadata } from "@/lib/metadata-pin";
import { gaslessFunds, gaslessLimit, operatorAddress, sendGasless } from "@/lib/operator";
import { announceLaunch } from "@/lib/telegram";

export const maxDuration = 300; // a launch mines its …dead salt (~1 minute)

const SITE = "https://necrolock.fun";

/** `chain=` as agents may write it: base, bnb, bsc, "bnb chain", robinhood, rh, arbitrum, arb, 56, 8453, 4663, 42161. Null when absent or unknown. */
function netArg(v: string | null): Net | null {
  const s = (v ?? "").trim().toLowerCase().replace(/\s+/g, "");
  if (["base", "8453"].includes(s)) return "base";
  if (["bnb", "bsc", "bnbchain", "bnbsmartchain", "binance", "56"].includes(s)) return "bnb";
  if (["robinhood", "robinhoodchain", "rh", "hood", "4663"].includes(s)) return "robinhood";
  if (["arbitrum", "arbitrumone", "arb", "arb1", "42161"].includes(s)) return "arbitrum";
  return null;
}

/**
 * The network a coin lives on: the one named, else Base, BNB Chain, Robinhood Chain, Arbitrum in turn. Throws NOT_A_COIN when none has it, or
 * RPC_UNAVAILABLE when a network couldn't be asked (so an outage isn't reported as "not a coin").
 */
async function findCoinNet(token: Address, named: Net | null) {
  let down: unknown = null;
  for (const net of named ? [named] : NETS) {
    const info = await bankrRead(net)
      .launchInfo(token)
      .catch((e) => {
        if (classifyError(e).code === "RPC_UNAVAILABLE") down = e;
        return null;
      });
    if (info) return { net, info };
  }
  if (down) throw new AgentError("RPC_UNAVAILABLE", `Couldn't check the coin: ${classifyError(down).detail}`);
  throw new AgentError("NOT_A_COIN", `${token} isn't a Bankr launch on ${named ? NETWORKS[named].name : "Base, BNB Chain, Robinhood Chain or Arbitrum"}.`);
}

/** A positive decimal ("0.005"), or null. */
const decimalArg = (v: string) => (/^\d+(\.\d+)?$/.test(v) && Number(v) > 0 ? v : null);

/**
 * One transaction for the agent. The calldata appears once, inside `prompt` (a launch's runs to ~6.6 KB): sending it
 * twice doubled the answer, and Bankr's agent stalled on the ~14.5 KB launch answer.
 */
type AgentTx = { step: string; to: Address; valueEth: string; chainId: number; gas?: string; prompt: string };

function agentTx(step: string, tx: { to: Address; data: Hex; value?: bigint; gas?: bigint }, net: Net = "base"): AgentTx {
  const network = NETWORKS[net];
  const value = tx.value ?? 0n;
  // Bankr's arbitrary-transaction format takes `value` in wei (an integer string). "0" passed either way, so launches
  // without a first buy worked; "0.0005" (ETH) is not a wei amount and Bankr never sent those.
  // `gas` travels inside the prompt: without it the wallet estimates its own limit, and a wallet that pads a launch's
  // ~8.3M estimate 2× or more goes past the 16,777,216 per-transaction cap on Base and BNB, so the node drops it
  // before it reaches a block (OKX did 3×; Bankr launches built fine but never appeared on chain).
  const body = { to: tx.to, data: tx.data, value: value.toString(), chainId: network.chain.id, ...(tx.gas ? { gas: tx.gas.toString() } : {}) };
  const send = value > 0n ? ` and send ${formatEther(value)} ${network.native.symbol} with it` : "";
  const gasText = tx.gas ? ` with gas limit ${tx.gas} (use it as given)` : "";
  return {
    step,
    to: tx.to,
    valueEth: formatEther(value),
    chainId: network.chain.id,
    ...(tx.gas ? { gas: tx.gas.toString() } : {}),
    prompt: `Submit this transaction on ${network.name}${send}${gasText}: ${JSON.stringify(body)}`,
  };
}

/**
 * A JSON answer with an explicit Content-Length. Response.json went out chunked, and Bankr's agent hung on every
 * chunked answer while it read the skill file (sent with a length) fine.
 */
function json(body: Record<string, unknown>, status = 200) {
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  return new Response(bytes, {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "content-length": String(bytes.byteLength), "cache-control": "no-store" },
  });
}

/** A good answer. Sending instructions ride only on answers that carry transactions: less for the agent to read. */
const ok = (body: Record<string, unknown>) =>
  json({
    ok: true,
    ...(Array.isArray(body.transactions) && body.transactions.length > 0
      ? {
          howToSend:
            "Show the summary, ask the user for an explicit yes, then send each transaction in order with its `prompt` (Bankr: 'Submit this transaction: {...}'). Wait for each to confirm before the next. Needs 'Enable arbitrary contract calls' in the user's Bankr security settings.",
        }
      : {}),
    ...body,
  });
/** An error answer from the catalogue: code, plain-words message, the fix, and whether retrying can help. */
function fail(code: AgentErrorCode, detail?: string) {
  // Logged so a failed agent call can be traced later (the timing line alone doesn't say why it failed).
  console.log(`[agent] fail ${code}${detail ? ` ${detail.replace(/\s+/g, " ").slice(0, 160)}` : ""}`);
  return json(errorBody(code, detail), AGENT_ERRORS[code].status);
}

/** How long a planned launch stays valid on chain (the SDK's default is 20 minutes). */
const PLAN_VALID_SECONDS = 1_800;
/** Told to the user with every launch: Bankr's own queue, not Necrolock, sets how long it takes. */
const LAUNCH_WAIT_NOTE =
  "Launching through Bankr can take up to 15 minutes after it is sent. Don't send it again: the same request always gives the same address, so check the coin page or necrolock.fun/explore before retrying.";

/** How long a launch call waits for the salt miner before answering "still working". */
const PLAN_BUDGET_MS = 15_000;
type PlanJob = { promise: Promise<Awaited<ReturnType<ReturnType<typeof bankrRead>["plan"]>>>; at: number };
/** Launch plans being mined, by their exact input, so a repeated call picks up the same plan (per warm instance). */
const planJobs = new Map<string, PlanJob>();
function planJob(key: string, start: () => PlanJob["promise"]): PlanJob {
  const now = Date.now();
  for (const [k, j] of planJobs) if (now - j.at > 10 * 60_000) planJobs.delete(k);
  const existing = planJobs.get(key);
  if (existing) return existing;
  const job: PlanJob = { promise: start(), at: now };
  job.promise.catch(() => planJobs.delete(key));
  planJobs.set(key, job);
  return job;
}

/**
 * Mined …dead salts, shared by every server instance (Vercel's Runtime Cache), so the same launch request is mined
 * once instead of once per instance: mining is nearly all of this API's CPU time. Only the salt is kept, never a plan
 * (a plan carries a deadline and the launchpad's signature). plan() checks a given salt itself: it refuses one whose
 * token misses the launchpad's vanity rule or one already used, and any refusal falls back to mining, as before.
 */
const SALT_TTL_SECONDS = 7 * 24 * 3600;
type Planned = { params: { salt: Hex } };
async function planWithSaltCache<P extends Planned>(key: string, plan: (salt?: Hex) => Promise<P>): Promise<P> {
  let cache: ReturnType<typeof getCache> | null = null;
  try {
    cache = getCache();
  } catch {
    cache = null;
  }
  const k = `necrolock:launch-salt:v1:${keccak256(toHex(key))}`;
  const hit = await cache?.get(k).catch(() => null);
  if (typeof hit === "string" && /^0x[0-9a-f]{64}$/i.test(hit)) {
    try {
      return await plan(hit as Hex);
    } catch {
      // Used, refused or a read failed: mine it as before.
    }
  }
  const fresh = await plan();
  await cache?.set(k, fresh.params.salt, { ttl: SALT_TTL_SECONDS, name: "launch salt" }).catch(() => undefined);
  return fresh;
}

const hits = new Map<string, number[]>();
function rateLimited(key: string, max: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  const limited = recent.length >= max;
  if (!limited) recent.push(now);
  hits.set(key, recent);
  // Keys are per wallet: drop idle ones so the map can't grow without bound.
  if (hits.size > 20_000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 10 * 60_000) hits.delete(k);
  return limited;
}

const addr = (v: string | null) => (v && isAddress(v, { strict: false }) ? getAddress(v) : null);

/** Pairs a launch may use on a network: Bankr's listed ones, plus the curated ones on Base. */
async function allowedPairs(net: Net) {
  const listed = (await listedQuotes(net)).filter((q) => !q.disabled).map((q) => ({ ...q, curated: false }));
  const featured = featuredPairsOf(net);
  return [...listed, ...featured.map((f) => ({ ...f, native: false, logoKey: f.address, curated: true }))];
}

async function tokenPriceUsd(token: Address, net: Net = "base") {
  // GeckoTerminal for Base; DexScreener for Robinhood Chain (summed over the token's pools).
  if (net !== "base") {
    try {
      const res = await fetch(`https://api.dexscreener.com/tokens/v1/${net}/${token}`, { signal: AbortSignal.timeout(8_000) });
      const pairs = (await res.json()) as { baseToken?: { address?: string }; priceUsd?: string; liquidity?: { usd?: number }; volume?: { h24?: number } }[];
      const mine = (Array.isArray(pairs) ? pairs : []).filter((x) => x.baseToken?.address?.toLowerCase() === token.toLowerCase());
      if (!mine.length) return null;
      const top = [...mine].sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
      return {
        price: Number(top.priceUsd ?? 0),
        liquidity: mine.reduce((a, x) => a + (x.liquidity?.usd ?? 0), 0),
        volume: mine.reduce((a, x) => a + (x.volume?.h24 ?? 0), 0),
      };
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch(`https://api.geckoterminal.com/api/v2/networks/base/tokens/${token}`, { signal: AbortSignal.timeout(8_000) });
    const json = (await res.json()) as { data?: { attributes?: { price_usd?: string; total_reserve_in_usd?: string; volume_usd?: { h24?: string } } } };
    const a = json.data?.attributes;
    return { price: Number(a?.price_usd ?? 0), liquidity: Number(a?.total_reserve_in_usd ?? 0), volume: Number(a?.volume_usd?.h24 ?? 0) };
  } catch {
    return null;
  }
}

export async function GET(request: Request, ctx: RouteContext<"/api/agent/[action]">) {
  const { action } = await ctx.params;
  const p = new URL(request.url).searchParams;
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  // Health check and the error catalogue: instant, never rate limited, no network calls.
  if (action === "ping") return json({ ok: true, service: "necrolock-agent-api", time: new Date().toISOString(), networks: NETS });
  if (action === "errors")
    return json({
      ok: true,
      format: "Errors come back as { ok: false, error: 'CODE: message', code, fix, retry, tellUser }. Show tellUser to the user, follow fix.",
      errors: Object.entries(AGENT_ERRORS).map(([code, e]) => ({ code, ...e })),
      symptoms: AGENT_SYMPTOMS,
    });
  // Every Bankr agent calls from Bankr's own servers, so a per-IP limit alone would make all its users share one
  // budget. Limit per wallet (the account parameter) instead, with a much looser per-IP ceiling against abuse.
  const who = (p.get("account") ?? "").trim().toLowerCase().slice(0, 42) || "-";
  if (rateLimited(`${ip}:${action}:${who}`, action === "launch" ? 30 : 60) || rateLimited(`${ip}:${action}:*`, action === "launch" ? 600 : 3000))
    return fail("RATE_LIMITED");
  const named = netArg(p.get("chain"));
  if (p.get("chain") && !named) return fail("BAD_CHAIN", `Got "${p.get("chain")!.slice(0, 40)}".`);
  const t0 = Date.now();
  const marks: string[] = [];
  const mark = (label: string) => marks.push(`${label} ${Date.now() - t0}ms`);

  try {
    switch (action) {
      case "coins": {
        const q = p.get("q")?.trim().slice(0, 64);
        const results = await Promise.all(
          (named ? [named] : NETS).map(async (net) => ({ net, page: await listPadLaunches({ q: q || undefined, limit: 25, net }).catch(() => null) })),
        );
        // Every index down: say so, rather than an empty list the agent would read as "no such coin".
        if (results.every((r) => !r.page)) return fail("INDEX_UNAVAILABLE");
        const pages = results.map(({ net, page }) => (page?.launches ?? []).map((l) => ({ l, net })));
        const missing = results.filter((r) => !r.page || r.page.incomplete).map((r) => NETWORKS[r.net].name);
        // Pair as a symbol (ETH, BNB, USDC…) rather than an address: one less lookup for the agent.
        const pairSymbols = new Map(
          (await Promise.all((named ? [named] : NETS).map((net) => allowedPairs(net).catch(() => [])))).flat().map((q) => [q.address.toLowerCase(), q.symbol]),
        );
        const coins = pages
          .flat()
          .sort((a, b) => Date.parse(b.l.deployedAt) - Date.parse(a.l.deployedAt))
          .map(({ l, net }) => ({
            symbol: l.symbol,
            name: l.name,
            address: l.tokenAddress,
            chain: net,
            pair: (l.quoteAddress && pairSymbols.get(l.quoteAddress.toLowerCase())) ?? l.quoteAddress,
            url: `${SITE}${coinHref(l.tokenAddress, net)}`,
          }));
        const dupes = coins.length !== new Set(coins.map((c) => c.symbol?.toUpperCase())).size;
        const notes = [
          dupes ? "Several coins share a ticker: ask the user which address they mean." : "",
          missing.length ? `${missing.join(" and ")} couldn't be searched right now: a coin missing here may still exist there.` : "",
        ].filter(Boolean);
        return ok({ coins, note: notes.length ? notes.join(" ") : undefined });
      }

      case "launch": {
        const account = addr(p.get("account"));
        const name = p.get("name")?.trim();
        const symbol = p.get("symbol")?.trim().replace(/^\$/, "");
        if (!p.get("account") || !name || !symbol) return fail("MISSING_PARAM", "launch needs account (the user's Bankr wallet), name and symbol.");
        if (!account) return fail("BAD_ACCOUNT");
        // No line breaks or control characters: the name goes on chain and into the agent's reply on X.
        if (name.length > 100 || /[^\P{C}‍]/u.test(name)) return fail("BAD_NAME", `Got ${JSON.stringify(name.slice(0, 40))}.`);
        // Any visible characters (Latin, Chinese, emoji…), no spaces; the contracts take 1–20 characters.
        if ([...symbol].length > 20 || !/^(?:[^\s\p{C}]|\u200D)+$/u.test(symbol)) return fail("BAD_TICKER", `Got "${symbol.slice(0, 40)}".`);

        const net: Net = named ?? "base";
        const network = NETWORKS[net];
        const client = bankrRead(net);
        const pairs = await allowedPairs(net);
        mark("pairs");
        const rawPair = (p.get("pair") ?? network.native.symbol).trim().toLowerCase();
        // Company names users write for a stock pair ("anthropic", or misspelled "antropic"): the network's own token.
        // Arbitrum: Tether's token is "USD₮0" on chain; agents type usdt0 / usdt.
        const PAIR_ALIASES: Record<string, string> = { anthropic: net === "base" ? "antc" : "ant", antropic: net === "base" ? "antc" : "ant", ...(net === "robinhood" ? { antc: "ant" } : {}), ...(net === "arbitrum" ? { usdt0: "usd₮0", usdt: "usd₮0", btc: "wbtc", arbitrum: "arb" } : {}) };
        const pairArg = PAIR_ALIASES[rawPair] ?? rawPair;
        const pair = pairs.find((q) => q.symbol.toLowerCase() === pairArg || q.address.toLowerCase() === pairArg || ((pairArg === network.native.symbol.toLowerCase() || pairArg === "native") && q.native));
        if (!pair)
          return fail(
            "PAIR_NOT_ALLOWED",
            net === "base"
              ? `"${pairArg.slice(0, 42)}" on Base. Use ETH, USDC or AAPLc, or BNKR / a tokenized stock with deep live liquidity (NVDAc, GOOGLc, AMZNc, TSLAc…).`
              : net === "bnb"
                ? `"${pairArg.slice(0, 42)}" on BNB Chain. Use BNB, USDT or USDC.`
                : net === "robinhood"
                  ? `"${pairArg.slice(0, 42)}" on Robinhood Chain. Use ETH, USDG or ANT (Anthropic, Robinhood token).`
                  : `"${pairArg.slice(0, 42)}" on Arbitrum. Use ETH or USDC, or WBTC, USDT0 or ARB with deep live liquidity.`,
          );

        let startFdv: bigint | undefined;
        let startNote = "";
        if (pair.curated) {
          const m = await tokenPriceUsd(pair.address, net);
          if (!m) return fail("PRICE_UNAVAILABLE");
          if (m.liquidity < 250_000 || m.volume < 50_000) return fail("PAIR_ILLIQUID", `${pair.symbol} right now.`);
          // The start is always ~$10k at the live price (any `fdv` sent is ignored): no made-up market caps.
          const fdv = m.price > 0 ? Number((SUGGESTED_START_USD / m.price).toPrecision(4)) : NaN;
          if (!(fdv > 0)) return fail("PRICE_UNAVAILABLE");
          startFdv = parseUnits(String(fdv), pair.decimals);
          startNote = `Start market cap ${fdv} ${pair.symbol} (≈ $${Math.round(fdv * m.price).toLocaleString("en-US")}). Bankr doesn't price this pair in USD; holder rewards are paid in ${pair.symbol}; auto-LP is off.`;
        }
        const devBuyArg = p.get("devbuy")?.trim();
        const devBuy = devBuyArg ? decimalArg(devBuyArg) : null;
        if (devBuyArg && !devBuy) return fail("BAD_AMOUNT", `devbuy "${devBuyArg.slice(0, 30)}" (in ${network.native.symbol}).`);
        if (devBuy && parseEther(devBuy) === 0n) return fail("BAD_AMOUNT", `devbuy "${devBuy.slice(0, 30)}" rounds to 0 ${network.native.symbol}.`);
        if (devBuy && !pair.native) return fail("DEVBUY_NATIVE_ONLY", `Use the ${network.native.symbol} pair for a first buy.`);

        // Gasless: Necrolock's operator wallet sends the launch and pays the gas; the user stays the coin's fee and
        // vesting recipient (lib/operator.ts). For agents without a working transaction tool, e.g. Bankr on X.
        const gasless = ["1", "true", "yes"].includes((p.get("gasless") ?? "").trim().toLowerCase());
        const operator = gasless ? operatorAddress() : null;
        if (gasless) {
          if (!operator) return fail("GASLESS_OFF");
          if (devBuy) return fail("GASLESS_NO_DEVBUY");
          const why = gaslessLimit(net, account);
          if (why) return fail("GASLESS_LIMIT", why);
          const low = await gaslessFunds(net);
          if (low) return fail("OPERATOR_LOW_BALANCE", low);
        }

        // Metadata (logo, description, links) pinned through our own endpoint.
        const image = p.get("image")?.trim();
        if (image && !/^(https:\/\/|ipfs:\/\/)/.test(image)) return fail("BAD_IMAGE", `Got "${image.slice(0, 60)}".`);
        // Pinned in-process (not over HTTP): the metadata endpoint's per-IP limit would otherwise count every agent's
        // launch against our own server's IP. This action's own per-caller limit applies instead; retries hit a cache.
        const meta = await pinMetadata({ name, symbol, image, description: p.get("description"), external_url: p.get("website"), tweet_url: p.get("x"), telegram: p.get("telegram"), chain: net, deployer: operator ?? account, fee_recipient: account }).catch(
          (e: unknown) => ({ error: classifyError(e).detail, status: 502 }),
        );
        if (!("uri" in meta)) return fail(meta.status === 400 ? "BAD_IMAGE" : "METADATA_FAILED", meta.error);
        mark("metadata");

        // The same launch request always mines the same …dead address (a salt prefix taken from the request; see
        // scripts/patch-launch-sdk.mjs), on any server instance. A Bankr agent re-plans before it sends, sometimes
        // minutes later; with a random salt it then reported one address and created another.
        const saltBase = keccak256(
          toHex(
            JSON.stringify({ v: 1, net, account: account.toLowerCase(), name, symbol, quote: pair.address.toLowerCase(), devBuy: devBuy ?? "0", metadataUri: meta.uri, ...(gasless ? { gasless: 1 } : {}) }),
          ),
        ).slice(0, 50) as Hex;
        const input = {
          name,
          symbol,
          launcher: operator ?? account,
          // Gasless: the operator only sends it; fees and the creator vest go to the user's wallet.
          ...(operator ? { feeRecipient: account, vesting: { bps: 1_500, recipient: account } } : {}),
          launchpadId: network.padId,
          metadataUri: meta.uri,
          ...(pair.address.toLowerCase() !== network.wrapped.toLowerCase() ? { quote: pair.address } : {}),
          ...(startFdv ? { startFdv, autoLpBps: 0 } : {}),
          ...(devBuy ? { devBuy: { amount: parseEther(devBuy) } } : {}),
          saltBase,
          // Bankr's queue has taken 12+ minutes between a plan and its send; 30 minutes keeps such a plan valid.
          deadlineSeconds: PLAN_VALID_SECONDS,
        };
        // Mining the …dead salt usually takes seconds but now and then much longer, past what an agent's HTTP call
        // waits. Past the budget, answer "still working" and keep mining; the same call again picks up the plan.
        const jobKey = `${net}:${JSON.stringify(input, (_k, v) => (typeof v === "bigint" ? v.toString() : v))}`;
        const job = planJob(jobKey, () => planWithSaltCache(jobKey, (salt) => client.plan((salt ? { ...input, salt } : input) as never)));
        const plan = await Promise.race([job.promise, new Promise<null>((r) => setTimeout(() => r(null), PLAN_BUDGET_MS))]);
        if (!plan) {
          after(() => job.promise.catch(() => undefined));
          mark("pending");
          return json({
            ok: true,
            status: "working",
            code: "STILL_MINING",
            retryAfterSeconds: 15,
            summary: `Still mining the …dead address for ${name} ($${symbol}). Nothing has been sent. Call this exact same URL again in about 15 seconds to get the launch transaction.`,
            tellUser: "Still preparing your coin's address (ends in dead). This can take up to a minute; nothing has been sent.",
          });
        }
        mark("plan");
        const tx = client.buildLaunchTx(plan);
        const s = plan.volumeSplit;
        const pct = (v: number) => `${(v / 10_000).toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}%`;
        const afterLaunch = [
          `$${symbol} is live on Necrolock (${network.name})`,
          `${[...name].length > 32 ? `${[...name].slice(0, 31).join("")}…` : name} ($${symbol}), paired with ${pair.symbol}`,
          `CA: ${plan.predictedToken}`,
          `Supply 100B, start ≈ $10k, LP locked forever`,
          `Fee ${pct(s.feePips)}, creator gets ${pct(s.creatorPips)} of every trade`,
          `${SITE.replace(/^https?:\/\//, "")}${coinHref(plan.predictedToken, net)}`,
        ].join("\n");

        if (operator) {
          mark("gasless-send");
          const sent = await sendGasless(net, account, plan.predictedToken, { to: tx.to, data: tx.data, value: tx.value, gas: tx.gas }).catch((e: unknown) => {
            const msg = String((e as Error)?.message ?? e);
            if (msg === "OPERATOR_UNAVAILABLE") return { error: "GASLESS_OFF" as const, detail: undefined };
            if (msg.startsWith("OPERATOR_LOW_BALANCE")) return { error: "OPERATOR_LOW_BALANCE" as const, detail: msg.split(": ")[1] };
            throw e;
          });
          mark("gasless-done");
          if ("error" in sent) return fail(sent.error, sent.detail);
          if ("status" in sent && sent.status !== "success") return fail("GASLESS_FAILED", `Transaction ${sent.hash}.`);
          // List it on bankr.bot (logo, website, X) once it has 5 confirmations, after the answer has gone out.
          if ("hash" in sent) after(() => Promise.all([registerLaunch(net, sent.hash), announceLaunch(net, sent.hash)]).then(() => undefined));
          return ok({
            gasless: true,
            launched: true,
            summary: `${name} ($${symbol}) ${"alreadyLaunched" in sent ? "was already launched" : "is launched"} on NecroLock #${network.padId} (${network.name}), paired with ${pair.symbol}. Necrolock paid the gas. Creator fees and the creator vest go to ${account}.`,
            predictedToken: plan.predictedToken,
            token: plan.predictedToken,
            chain: net,
            coinUrl: `${SITE}${coinHref(plan.predictedToken, net)}`,
            ...("hash" in sent ? { txHash: sent.hash } : {}),
            howToSend: "Nothing to send: Necrolock already sent this launch. Reply with afterLaunch exactly, every line.",
            tellUser: afterLaunch,
            afterLaunch,
            afterLaunchNote: "Reply with afterLaunch exactly, every line, nothing before or after it. Don't add the tx hash or an explorer link.",
          });
        }

        return ok({
          summary: [
            `Launch ${name} ($${symbol}) on NecroLock #${network.padId} (${network.name}), paired with ${pair.symbol}.`,
            `Address: ${plan.predictedToken} (ends in dead). Name, logo link and details pinned at ${meta.uri}.`,
            `Every trade pays ${pct(s.feePips)}: creator ${pct(s.creatorPips)}, launchpad ${pct(s.payees.reduce((a, x) => a + x.pips, 0))}, holders ${pct(s.creatorHoldersPips + s.holdersBnkrPips)}, auto-LP ${pct(s.autoLpPips)}, Bankr ${pct(s.bankrPips)}. 50% sniper tax for the first 20 s, 2% wallet cap for 24 h, 15% of supply vests to the creator over a year.`,
            startNote,
            `Sends ${formatEther(tx.value)} ${network.native.symbol} plus gas (paid in ${network.native.symbol}). Start market cap ≈ $10k. Name and ticker can never change.`,
          ]
            .filter(Boolean)
            .join("\n"),
          predictedToken: plan.predictedToken,
          chain: net,
          coinUrl: `${SITE}${coinHref(plan.predictedToken, net)}`,
          transactions: [agentTx("launch", tx, net)],
          note: `${LAUNCH_WAIT_NOTE} The plan is valid for 30 minutes; build a new one if it expires.`,
          // The user's own launch command is the go-ahead; only a first buy (their money, not just gas) needs a yes.
          askFirst: Boolean(devBuy),
          howToSend: devBuy
            ? `This launch spends ${devBuy} ${network.native.symbol} on a first buy: show the summary, ask the user for a yes, then submit the transaction with its \`prompt\` exactly as given.`
            : "The user's launch command is the go-ahead: submit the transaction now with its `prompt` exactly as given, without asking yes/no. Ask first only if the command was unclear (name or ticker uncertain, or the network not the one they meant). Needs 'Enable arbitrary contract calls' in the user's Bankr security settings.",
          tellUser: `Your coin will be at ${plan.predictedToken}. It can take up to 15 minutes to appear; please don't ask again in the meantime.`,
          // Once it lands, the reply carries the coin's details and ends with its page, which unfurls on X into the
          // coin's card (no tx or explorer link). Bankr's X replies drop full https:// links, so the coin page goes
          // without the scheme (X still links and unfurls a bare domain) and the address is spelled out: it survives any
          // link filter. Supply is the pad's default (the builder never overrides it). A long name is shortened here
          // (only in the reply) so the whole text stays within one post.
          afterLaunch,
          afterLaunchNote:
            "After the launch confirms, reply with afterLaunch exactly, every line, nothing before or after it. Don't add the tx hash or a BaseScan/BscScan link.",
          // Bankr lists the coin with its logo, website and X only once the launch is registered; only the agent knows the hash.
          afterSend: `Once the launch transaction is sent, call ${SITE}/api/agent/register?chain=${net}&tx=<its hash> once (no need to wait for the answer or show it): it lists the coin on bankr.bot with its logo and links.`,
        });
      }

      case "swap": {
        const account = addr(p.get("account"));
        const token = addr(p.get("token"));
        const side = p.get("side");
        const amountArg = p.get("amount")?.trim() ?? "";
        const slippage = BigInt(Math.min(5_000, Math.max(10, Number(p.get("slippage") ?? 300) || 300)));
        if (!p.get("account") || !p.get("token") || !side || !amountArg) return fail("MISSING_PARAM", "swap needs account, token, side (buy|sell) and amount.");
        if (!account) return fail("BAD_ACCOUNT");
        if (!token) return fail("BAD_TOKEN");
        if (side !== "buy" && side !== "sell") return fail("BAD_SIDE", `Got "${side.slice(0, 20)}".`);
        const pctArg = amountArg.endsWith("%") ? Number(amountArg.slice(0, -1)) : null;
        if (pctArg !== null ? !(pctArg > 0 && pctArg <= 100) : !decimalArg(amountArg)) return fail("BAD_AMOUNT", `Got "${amountArg.slice(0, 30)}".`);

        if (isRetiredToken(token)) return fail("RETIRED_TOKEN", `The official token is $${officialToken.symbol}: ${officialToken.address} (not $${retiredToken.symbol}).`);
        const { net, info } = await findCoinNet(token, named);
        const network = NETWORKS[net];
        const pc = publicClientOf(net);
        const router = routerOf(net);
        const isNative = (a: Address) => a.toLowerCase() === network.wrapped.toLowerCase();
        const key = poolKeyFor(info);
        const quote = info.quote as Address;
        const tokenIn = side === "buy" ? quote : token;
        const tokenOut = side === "buy" ? token : quote;
        const decimalsOf = async (a: Address) => (isNative(a) ? 18 : Number(await pc.readContract({ address: a, abi: erc20Abi, functionName: "decimals" })));
        const [inDec, outDec] = await Promise.all([decimalsOf(tokenIn), decimalsOf(tokenOut)]);

        let amountIn: bigint;
        let gasNote = "";
        if (pctArg !== null) {
          const bal = isNative(tokenIn) ? await pc.getBalance({ address: account }) : await pc.readContract({ address: tokenIn, abi: erc20Abi, functionName: "balanceOf", args: [account] });
          amountIn = (bal * BigInt(Math.round(pctArg * 100))) / 10_000n;
          // Spending the whole native balance leaves nothing for gas: keep a little back.
          if (isNative(tokenIn) && pctArg > 95) {
            const reserve = parseEther(net === "bnb" ? "0.0005" : "0.0002");
            amountIn = amountIn > reserve ? amountIn - reserve : 0n;
            gasNote = ` Kept ${formatEther(reserve)} ${network.native.symbol} back for gas.`;
          }
          if (amountIn <= 0n) return fail("BAD_AMOUNT", `The wallet holds no ${side === "buy" ? "pair currency" : "coins"} to ${side} (or too little to cover gas).`);
        } else {
          amountIn = parseUnits(amountArg, inDec);
          if (amountIn === 0n) return fail("BAD_AMOUNT", `"${amountArg.slice(0, 30)}" is below the smallest unit (${inDec} decimals).`);
        }

        let out: bigint;
        try {
          out = await quoteSwap(key, tokenIn, amountIn, net);
        } catch (e) {
          if (classifyError(e).code === "RPC_UNAVAILABLE") throw e;
          return fail("NO_QUOTE", side === "sell" ? "The pool doesn't hold enough of the pair currency to buy this back right now." : "Try a smaller amount.");
        }
        const minOut = (out * (10_000n - slippage)) / 10_000n;
        const transactions: AgentTx[] = [];
        if (needsPermit2(tokenIn)) {
          const allowance = await pc.readContract({ address: tokenIn, abi: erc20Abi, functionName: "allowance", args: [account, PERMIT2] });
          if (allowance < amountIn)
            transactions.push(agentTx("approve Permit2", { to: tokenIn, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [PERMIT2, amountIn] }) }, net));
          const [p2, exp] = await pc.readContract({ address: PERMIT2, abi: permit2Abi, functionName: "allowance", args: [account, tokenIn, router] });
          if (p2 < amountIn || exp < Math.floor(Date.now() / 1000) + 600)
            transactions.push(
              agentTx(
                "allow the router via Permit2",
                {
                  to: PERMIT2,
                  data: encodeFunctionData({ abi: permit2Abi, functionName: "approve", args: [tokenIn, router, amountIn, Math.floor(Date.now() / 1000) + 3600] }),
                },
                net,
              ),
            );
        }
        const swap = buildSwap(key, tokenIn, tokenOut, amountIn, minOut, net);
        transactions.push(agentTx(side, { to: router, data: encodeFunctionData({ abi: routerAbi, functionName: "execute", args: swap.args }), value: swap.value, gas: 2_500_000n }, net));
        const symbolOf = async (a: Address) => (isNative(a) ? network.native.symbol : String(await pc.readContract({ address: a, abi: erc20Abi, functionName: "symbol" }).catch(() => "token")));
        const [inSym, outSym] = await Promise.all([symbolOf(tokenIn), symbolOf(tokenOut)]);
        const fmt = (v: bigint, d: number) => Number(formatUnits(v, d)).toLocaleString("en-US", { maximumSignificantDigits: 6 });
        return ok({
          summary: `${side === "buy" ? "Buy" : "Sell"} on Necrolock (${network.name}): ${fmt(amountIn, inDec)} ${inSym} → about ${fmt(out, outDec)} ${outSym} (minimum ${fmt(minOut, outDec)} at ${Number(slippage) / 100}% slippage). Gas in ${network.native.symbol}.${gasNote} Coin ${token}, ${SITE}${coinHref(token, net)}.`,
          chain: net,
          transactions,
          note: "Quotes move: if it's been more than a minute, build a fresh one before sending.",
        });
      }

      case "claim": {
        const account = addr(p.get("account"));
        if (!p.get("account")) return fail("MISSING_PARAM", `${action} needs account (the user's Bankr wallet).`);
        if (!account) return fail("BAD_ACCOUNT");
        const lines: string[] = [];
        const transactions: AgentTx[] = [];
        const unread: string[] = [];
        for (const net of named ? [named] : NETS) {
          const client = bankrRead(net);
          const owed = await client.fees.getOwed(account).catch(() => null);
          // An outage must not read as "nothing to claim".
          if (!owed) unread.push(NETWORKS[net].name);
          if (!owed || (owed.buckets.length === 0 && owed.balances.length === 0)) continue;
          const quotes = await listedQuotes(net);
          const amounts = owed.totalByQuote
            .filter((t) => t.amount > 0n)
            .map((t) => {
              // quoteMeta also names the curated pairs ($BNKR, stocks), which Bankr's quote list leaves out.
              const q = quoteMeta(t.quote, quotes);
              return `${formatUnits(t.amount, q.decimals)} ${q.symbol === "TOKEN" ? t.quote : q.symbol}`;
            });
          if (amounts.length === 0) continue;
          lines.push(`${NETWORKS[net].name}: ${amounts.join(", ")}`);
          const { txs } = await client.fees.buildClaimAll(account);
          transactions.push(...txs.map((tx, i) => agentTx(`claim on ${NETWORKS[net].name} ${i + 1}/${txs.length}`, tx, net)));
        }
        const unreadNote = unread.length ? ` Couldn't check ${unread.join(" or ")} right now; ask again in a minute for those.` : "";
        if (lines.length === 0) {
          if (unread.length === (named ? 1 : NETS.length)) return fail("RPC_UNAVAILABLE", "Couldn't read the fees owed.");
          return ok({ summary: `Nothing to claim yet.${unreadNote}`, transactions: [] });
        }
        return ok({ summary: `Claimable creator and launchpad fees. ${lines.join(". ")}.${unreadNote}`, transactions });
      }

      case "holders": {
        const account = addr(p.get("account"));
        if (!p.get("account")) return fail("MISSING_PARAM", `${action} needs account (the user's Bankr wallet).`);
        if (!account) return fail("BAD_ACCOUNT");
        const earned: string[] = [];
        const transactions: AgentTx[] = [];
        let heldAny = false;
        const unread: string[] = [];
        for (const net of named ? [named] : NETS) {
          const client = bankrRead(net);
          const pc = publicClientOf(net);
          // Every coin on the pad (pages of 100, at most 1,000), not only the newest 100.
          const launches: Awaited<ReturnType<typeof listPadLaunches>>["launches"] = [];
          let cursor: string | undefined;
          let readOk = true;
          for (let i = 0; i < 10; i++) {
            const page = await listPadLaunches({ limit: 100, net, cursor }).catch(() => null);
            if (!page) {
              readOk = false;
              break;
            }
            launches.push(...page.launches);
            if (!page.nextCursor) break;
            cursor = page.nextCursor;
          }
          if (!readOk && launches.length === 0) {
            unread.push(NETWORKS[net].name);
            continue;
          }
          if (launches.length === 0) continue;
          const bal = await pc
            .multicall({
              contracts: launches.map((l) => ({ address: l.tokenAddress, abi: erc20Abi, functionName: "balanceOf", args: [account] }) as const),
              allowFailure: true,
            })
            .catch(() => null);
          if (!bal) {
            unread.push(NETWORKS[net].name);
            continue;
          }
          const held = launches.filter((_, i) => bal[i].status === "success" && (bal[i].result as bigint) > 0n);
          if (held.length === 0) continue;
          heldAny = true;
          const before = earned.length;
          for (const l of held) {
            // One coin failing to read shouldn't hide the others' rewards.
            const s = await client.holders.get(l.tokenAddress, account).catch(() => null);
            if (!s) continue;
            const legs = Object.entries(s.legs).filter(([, v]) => v.asset && v.earned > 0n);
            if (!legs.length) continue;
            const parts = await Promise.all(
              legs.map(async ([, v]) => {
                const a = v.asset as Address;
                const [dec, sym] = await Promise.all([
                  pc.readContract({ address: a, abi: erc20Abi, functionName: "decimals" }).catch(() => 18),
                  pc.readContract({ address: a, abi: erc20Abi, functionName: "symbol" }).catch(() => "token"),
                ]);
                return `${formatUnits(v.earned, Number(dec))} ${sym}`;
              }),
            );
            earned.push(`$${l.symbol} (${NETWORKS[net].name}): ${parts.join(" + ")}`);
          }
          if (earned.length === before) continue;
          const plan = await client.holders.buildClaimAll(
            account,
            held.map((l) => l.tokenAddress),
          );
          transactions.push(...plan.txs.map((tx, i) => agentTx(`holder claim on ${NETWORKS[net].name} ${i + 1}/${plan.txs.length}`, tx, net)));
        }
        const unreadNote = unread.length ? ` Couldn't check ${unread.join(" or ")} right now; ask again in a minute for those.` : "";
        if (unread.length === (named ? 1 : NETS.length)) return fail("INDEX_UNAVAILABLE", "Couldn't list the coins this wallet may hold.");
        if (!heldAny) return ok({ summary: `This wallet holds no Necrolock coins, so it has no holder rewards.${unreadNote}`, transactions: [] });
        if (earned.length === 0) return ok({ summary: `Nothing earned yet. Holder rewards accrue every second while you hold.${unreadNote}`, transactions: [] });
        return ok({ summary: `Holder rewards to claim: ${earned.join(" · ")}.${unreadNote}`, transactions });
      }

      case "vesting": {
        const account = addr(p.get("account"));
        const token = addr(p.get("token"));
        if (!p.get("account") || !p.get("token")) return fail("MISSING_PARAM", "vesting needs account and token.");
        if (!account) return fail("BAD_ACCOUNT");
        if (!token) return fail("BAD_TOKEN");
        const { net } = await findCoinNet(token, named);
        const client = bankrRead(net);
        const v = await client.vesting.get(token);
        if (!v.escrow || v.vestingStart == null || v.schedules.length === 0) return ok({ summary: "This coin has no vesting.", transactions: [] });
        const day = (s: number) => new Date(s * 1000).toISOString().slice(0, 10);
        const start = Number(v.vestingStart);
        const transactions: AgentTx[] = [];
        const lines = v.schedules.map((s) => {
          const mine = s.beneficiary.toLowerCase() === account.toLowerCase();
          return `${s.role}: ${formatUnits(s.total, 18)} total, ${formatUnits(s.released, 18)} released, ${formatUnits(s.releasable, 18)} releasable now; cliff ${day(start + Number(s.cliffSeconds))}, ends ${day(start + Number(s.durationSeconds))}${mine ? " (this wallet)" : ""}`;
        });
        for (const s of v.schedules) {
          if (s.releasable === 0n) continue;
          if (s.role === "creator" && s.beneficiary.toLowerCase() === account.toLowerCase()) transactions.push(agentTx("release creator vest", await client.vesting.buildRelease(token, account), net));
          if (s.role === "holders") transactions.push(agentTx("push holders' vest", await client.vesting.buildReleaseToHolders(token, account), net));
        }
        return ok({ summary: lines.join("\n") + (transactions.length ? "" : "\nNothing this wallet can release right now."), transactions });
      }

      case "register": {
        // The Bankr agent sends the launch itself, so only it knows the hash. Registering lists the coin on bankr.bot
        // (logo, website, X) at 5 confirmations instead of waiting for Bankr's indexer. Runs after the answer.
        const tx = (p.get("tx") ?? p.get("hash") ?? "").trim();
        if (!/^0x[0-9a-fA-F]{64}$/.test(tx)) return fail(tx ? "BAD_TX" : "MISSING_PARAM", tx ? undefined : "tx");
        const net = named ?? "base";
        // Also posts the new coin to the Telegram channel (checked on chain: our pad, recent, not hidden).
        after(() => Promise.all([registerLaunch(net, tx as Hex), announceLaunch(net, tx as Hex)]).then(() => undefined));
        return ok({ summary: `Registering ${tx} with Bankr's index on ${NETWORKS[net].name}. The coin shows on bankr.bot with its logo and links within a few minutes.`, chain: net, tx });
      }

      default:
        return fail("UNKNOWN_ACTION", `Got "${action.slice(0, 30)}".`);
    }
  } catch (e) {
    const { code, detail } = classifyError(e);
    marks.push(`error ${code} ${detail.slice(0, 80)}`);
    return fail(code, detail);
  } finally {
    // Timing per call, readable in the deployment's runtime logs (agents' HTTP calls give up after a while).
    console.log(`[agent] ${action} ${Date.now() - t0}ms ${marks.join(" | ")}`);
  }
}
