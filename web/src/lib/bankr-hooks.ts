"use client";

import { useQuery } from "@tanstack/react-query";
import { erc20Abi, type Address } from "viem";

import {
  bankrRead,
  FEATURED_MIN_LIQUIDITY_USD,
  FEATURED_MIN_VOLUME_USD,
  featuredAsset,
  featuredPairsOf,
  listPadLaunches,
  listedQuotes,
  poolKeyFor,
  publicClientOf,
  readQuoteToken,
  type IndexedLaunch,
  type QuoteAsset,
} from "./bankr";
import { useTokenMarkets, type TokenMarket } from "./gecko";
import { hiddenTokens, ipfsGateway } from "./config";
import { isNet, NETS, NETWORKS, type Net } from "./networks";

const MIN = 60_000;

/** A launch from Bankr's index, with the network it lives on. */
export type PadLaunch = IndexedLaunch & { net: Net };
/** The network an indexed launch lives on (Base unless the index says BNB Chain). */
export const netOfLaunch = (l: { chain?: string | null; net?: Net }): Net => l.net ?? (isNet(l.chain) ? l.chain : "base");

/** Pair currencies Bankr lists on a network (Base: ETH, USDC, AAPLc; BNB Chain: BNB, USDT, USDC). */
export function useQuotes(net: Net = "base") {
  return useQuery({ queryKey: ["bankr", "quotes", net], queryFn: () => listedQuotes(net), staleTime: 10 * MIN });
}

/**
 * A coin's pair currency: Bankr's listed entry when it has one, otherwise read from the chain (a custom ERC-20 pair),
 * so symbol and decimals are right for every coin.
 */
export function useQuoteAsset(address: Address | null | undefined, net: Net = "base") {
  const quotes = useQuotes(net);
  const listed = address ? quotes.data?.find((q) => q.address.toLowerCase() === address.toLowerCase()) : undefined;
  const custom = useQuery({
    queryKey: ["bankr", "quote-token", net, address],
    queryFn: () => readQuoteToken(address!),
    enabled: Boolean(address) && quotes.isSuccess && !listed && net === "base",
    staleTime: Infinity,
  });
  return listed ?? custom.data ?? undefined;
}

/** Launches on our pads, newest first: both networks by default, or one. */
export function useLaunches(opts: { q?: string; launcher?: Address; limit?: number; net?: Net | "all"; enabled?: boolean } = {}) {
  const nets = !opts.net || opts.net === "all" ? NETS : [opts.net];
  const limit = opts.limit ?? 100;
  return useQuery({
    queryKey: ["bankr", "launches", nets.join(","), opts.q ?? "", opts.launcher ?? "", limit],
    queryFn: async () => {
      const pages = await Promise.all(
        nets.map(async (net) => {
          try {
            const page = await listPadLaunches({ q: opts.q, launcher: opts.launcher, limit, net });
            return { launches: page.launches.map((l) => ({ ...l, net }) as PadLaunch), incomplete: page.incomplete };
          } catch (e) {
            if (net === "base") throw e;
            return { launches: [] as PadLaunch[], incomplete: undefined };
          }
        }),
      );
      const launches = pages.flatMap((p) => p.launches).sort((a, b) => Date.parse(b.deployedAt) - Date.parse(a.deployedAt));
      return { launches: launches.slice(0, limit), incomplete: pages.find((p) => p.incomplete)?.incomplete };
    },
    enabled: opts.enabled ?? true,
    refetchInterval: 30_000,
  });
}

/** Our pads' totals across networks: every launch, and 24h volume. */
export function usePadStats() {
  return useQuery({
    queryKey: ["bankr", "pad-stats", "all"],
    queryFn: async () => {
      const rows = await Promise.all(
        NETS.map((net) => bankrRead(net).index.launchpadStats(NETWORKS[net].padId, { window: "all", visibility: "all" }).catch(() => null)),
      );
      return {
        stats: {
          // Hidden coins (our test launches, moderated ones) don't count, matching the lists.
          launches: Math.max(0, rows.reduce((a, r) => a + (r?.stats.launches ?? 0), 0) - hiddenTokens.size),
          volume24hUsd: rows.reduce((a, r) => a + (r?.stats.volume24hUsd ?? 0), 0),
        },
      };
    },
    refetchInterval: 60_000,
  });
}

/** The rules every new coin on a network's pad gets (fee range, snipe fee, cap, vesting, payees). */
export function usePadSettings(net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "pad-settings", net],
    queryFn: async () => {
      const { settings } = bankrRead(net).contracts() as unknown as { settings: { pad(id: bigint): Promise<PadSettings> } };
      return settings.pad(NETWORKS[net].padId);
    },
    staleTime: 5 * MIN,
  });
}

type Knob = { min: bigint; max: bigint; default: bigint };
export type PadSettings = {
  paused: boolean;
  vanity: { suffix: number; nibbles: number } | null;
  knobs: Record<"steadyPips" | "startPips" | "decaySecs" | "holdersBps" | "autoLpBps" | "vestBps" | "capBps" | "capSecs" | "devBuyMaxBps" | "supply", Knob>;
  payees: { address: Address; steadyShareWad: bigint }[];
};

/**
 * Which network a coin lives on. A `?chain=` hint is trusted; otherwise Base is tried first, then BNB Chain.
 * Null when neither has it.
 */
export function useCoinNet(token: Address | undefined, hint?: Net) {
  return useQuery({
    queryKey: ["bankr", "coin-net", token, hint ?? ""],
    queryFn: async (): Promise<Net | null> => {
      if (hint) return hint;
      for (const net of NETS) {
        const info = await bankrRead(net).launchInfo(token!).catch(() => null);
        if (info) return net;
      }
      return null;
    },
    enabled: Boolean(token),
    staleTime: Infinity,
  });
}

/** One indexed launch (market data), hidden or not. */
export function useIndexedLaunch(token: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "launch", net, token],
    queryFn: () => bankrRead(net).index.launch(token!),
    enabled: Boolean(token),
    refetchInterval: 30_000,
  });
}

/** A launch read from the chain: pool, fees, shares, trading start, plus its rebuilt pool key. */
export function useLaunchInfo(token: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "launch-info", net, token],
    queryFn: async () => {
      const info = await bankrRead(net).launchInfo(token!);
      if (!info) return null;
      return { info, key: poolKeyFor(info) };
    },
    enabled: Boolean(token),
    staleTime: 5 * MIN,
  });
}

export type TokenMetadata = { description?: string; image?: string; external_url?: string; tweet_url?: string; telegram?: string };

export const resolveIpfs = (uri?: string) => (uri?.startsWith("ipfs://") ? `${ipfsGateway}${uri.slice(7)}` : uri);

const metadataUriAbi = [{ type: "function", name: "metadataUri", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }] as const;

/** The token's metadata JSON, read from its on-chain link (Bankr's index has no image for SDK launches). */
export function useTokenMetadata(token: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "metadata", net, token],
    queryFn: async (): Promise<TokenMetadata | null> => {
      // The SDK's metadata reader serves Base; on other networks the token's own metadataUri() is read.
      const metadataUri =
        net === "base"
          ? (await bankrRead(net).metadataAdmin.get(token!)).metadataUri
          : await publicClientOf(net).readContract({ address: token!, abi: metadataUriAbi, functionName: "metadataUri" }).catch(() => "");
      const url = resolveIpfs(metadataUri);
      if (!url || !/^https:\/\//.test(url)) return null;
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return null;
      const json = (await res.json()) as TokenMetadata;
      return { ...json, image: resolveIpfs(json.image) };
    },
    enabled: Boolean(token),
    staleTime: 30 * MIN,
    retry: 1,
  });
}

/** ERC-20 balance on a network. */
export function useErc20Balance(token: Address | undefined, account: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "balance", net, token, account],
    queryFn: () => publicClientOf(net).readContract({ address: token!, abi: erc20Abi, functionName: "balanceOf", args: [account!] }),
    enabled: Boolean(token && account),
    refetchInterval: 20_000,
  });
}

/** Native coin balance (ETH on Base, BNB on BNB Chain). */
export function useEthBalance(account: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "native", net, account],
    queryFn: () => publicClientOf(net).getBalance({ address: account! }),
    enabled: Boolean(account),
    refetchInterval: 20_000,
  });
}

/** Hold-to-earn rewards `account` has earned on each of `tokens` (only coins with something earned are returned). */
export function useHolderRewards(account: Address | undefined, tokens: Address[], net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "holder-rewards", net, account, tokens.join(",")],
    queryFn: async () => {
      const client = bankrRead(net);
      const states = await Promise.all(tokens.map((t) => client.holders.get(t, account!).catch(() => null)));
      return states
        .filter((s): s is NonNullable<typeof s> => s !== null && !s.excluded)
        .map((s) => ({
          token: s.token,
          legs: Object.entries(s.legs)
            .map(([leg, v]) => ({ leg, asset: v.asset, earned: v.earned }))
            .filter((l) => l.asset && l.earned > 0n),
        }))
        .filter((s) => s.legs.length > 0);
    },
    enabled: Boolean(account) && tokens.length > 0,
    refetchInterval: 60_000,
  });
}

/** A coin's vesting escrow and schedules (creator pull schedule, holders push schedule). */
export function useVesting(token: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "vesting", net, token],
    queryFn: () => bankrRead(net).vesting.get(token!),
    enabled: Boolean(token),
    refetchInterval: 60_000,
  });
}

/** Everything `account` can claim on Bankr's ledger on a network (creator fees, pad payee share). */
export function useOwed(account: Address | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["bankr", "owed", net, account],
    queryFn: () => bankrRead(net).fees.getOwed(account!),
    enabled: Boolean(account),
    refetchInterval: 60_000,
  });
}

/**
 * Featured custom pairs ($BNKR and tokenized stocks, Base only) that currently clear the liquidity and volume floors,
 * deepest first, each with its live price (used to suggest a start market cap) and liquidity.
 */
export function useFeaturedPairs(net: Net = "base") {
  const list = featuredPairsOf(net);
  const gecko = useTokenMarkets(net === "base" ? list.map((f) => f.address) : []);
  const dex = useDexMarkets(net === "base" ? [] : list.map((f) => f.address), net);
  const markets = net === "base" ? gecko : dex;
  const pairs = list.map((f) => ({ asset: featuredAsset(f), market: markets.data?.get(f.address.toLowerCase()) }))
    .filter((p): p is { asset: QuoteAsset; market: TokenMarket } => !!p.market && p.market.liquidityUsd >= FEATURED_MIN_LIQUIDITY_USD && p.market.volume24hUsd >= FEATURED_MIN_VOLUME_USD)
    .sort((a, b) => b.market.liquidityUsd - a.market.liquidityUsd);
  return { pairs, isPending: markets.isPending && list.length > 0, isError: markets.isError };
}

/** Live price, liquidity and 24h volume from DexScreener, summed over each token's pools (networks GeckoTerminal lacks). */
function useDexMarkets(addresses: string[], net: Net) {
  const ids = [...new Set(addresses.map((a) => a.toLowerCase()))].sort();
  return useQuery({
    queryKey: ["dex", "tokens", net, ids.join(",")],
    queryFn: async () => {
      type Pair = { baseToken?: { address?: string }; priceUsd?: string; liquidity?: { usd?: number }; volume?: { h24?: number } };
      const res = await fetch(`https://api.dexscreener.com/tokens/v1/${net}/${ids.join(",")}`);
      if (!res.ok) throw new Error(`DexScreener ${res.status}`);
      const pairs = ((await res.json()) as Pair[]) ?? [];
      const out = new Map<string, TokenMarket>();
      for (const id of ids) {
        const mine = pairs.filter((x) => x.baseToken?.address?.toLowerCase() === id);
        if (!mine.length) continue;
        const top = [...mine].sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
        out.set(id, {
          address: id,
          priceUsd: Number(top.priceUsd ?? 0) || null,
          liquidityUsd: mine.reduce((a, x) => a + (x.liquidity?.usd ?? 0), 0),
          volume24hUsd: mine.reduce((a, x) => a + (x.volume?.h24 ?? 0), 0),
        } as TokenMarket);
      }
      return out;
    },
    enabled: ids.length > 0,
    refetchInterval: 5 * 60_000,
    staleTime: 2 * 60_000,
  });
}
