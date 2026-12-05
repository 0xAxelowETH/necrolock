"use client";

/**
 * Market data for Bankr v4 pools from GeckoTerminal's public API (keyless, ~30 requests a minute per visitor).
 * Bankr's own index leaves SDK launches unpriced while they are hidden, so prices, candles and trades come from here.
 */
import { useQuery } from "@tanstack/react-query";
import type { Hex } from "viem";

import { NETWORKS, type Net } from "./networks";

// Through our cached proxy (see app/api/gt): GeckoTerminal rate-limits each visitor IP to ~30 requests a minute.
const API = "/api/gt";

export type PoolMarket = {
  poolId: string;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number;
  change24hPct: number | null;
  reserveUsd: number | null;
  txns24h: { buys: number; sells: number };
};

type GtPool = {
  attributes: {
    address: string;
    base_token_price_usd: string | null;
    fdv_usd: string | null;
    market_cap_usd: string | null;
    reserve_in_usd: string | null;
    volume_usd?: { h24?: string };
    price_change_percentage?: { h24?: string };
    transactions?: { h24?: { buys?: number; sells?: number } };
  };
};

const num = (s: string | null | undefined) => (s == null || s === "" ? null : Number.isFinite(Number(s)) ? Number(s) : null);

const toMarket = (p: GtPool): PoolMarket => ({
  poolId: p.attributes.address.toLowerCase(),
  priceUsd: num(p.attributes.base_token_price_usd),
  fdvUsd: num(p.attributes.fdv_usd),
  marketCapUsd: num(p.attributes.market_cap_usd) ?? num(p.attributes.fdv_usd),
  volume24hUsd: num(p.attributes.volume_usd?.h24) ?? 0,
  change24hPct: num(p.attributes.price_change_percentage?.h24),
  reserveUsd: num(p.attributes.reserve_in_usd),
  txns24h: { buys: p.attributes.transactions?.h24?.buys ?? 0, sells: p.attributes.transactions?.h24?.sells ?? 0 },
});

async function get<T>(path: string, net: Net = "base"): Promise<T | null> {
  const sep = path.includes("?") ? "&" : "?";
  const url = `${API}${path}${net === "base" ? "" : `${sep}net=${NETWORKS[net].gecko}`}`;
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
  return (await res.json()) as T;
}

/** A pool to price: its id, and the network it is on (Base when a bare id is given). */
export type PoolRef = string | { poolId: string; net: Net };

/** Market data for up to 30 pools per network, keyed by lowercase pool id. Unindexed pools are absent. */
export function usePoolMarkets(pools: PoolRef[]) {
  const byNet = new Map<Net, string[]>();
  for (const p of pools) {
    const [id, net] = typeof p === "string" ? [p, "base" as Net] : [p.poolId, p.net];
    byNet.set(net, [...(byNet.get(net) ?? []), id.toLowerCase()]);
  }
  const groups = [...byNet].map(([net, list]) => [net, [...new Set(list)].slice(0, 30).sort()] as const).sort(([a], [b]) => a.localeCompare(b));
  return useQuery({
    queryKey: ["gecko", "pools", groups.map(([net, ids]) => `${net}:${ids.join(",")}`).join("|")],
    queryFn: async () => {
      const pages = await Promise.all(groups.map(([net, ids]) => get<{ data: GtPool[] }>(`/pools/multi/${ids.join(",")}`, net).catch(() => null)));
      return new Map(pages.flatMap((json) => (json?.data ?? []).map((p) => [p.attributes.address.toLowerCase(), toMarket(p)] as const)));
    },
    enabled: groups.length > 0,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function usePoolMarket(poolId: Hex | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["gecko", "pool", net, poolId],
    queryFn: async () => {
      const json = await get<{ data: GtPool }>(`/pools/${poolId}`, net);
      return json ? toMarket(json.data) : null;
    },
    enabled: Boolean(poolId),
    refetchInterval: 60_000,
  });
}

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type Timeframe = { id: string; label: string; path: string };
export const TIMEFRAMES: Timeframe[] = [
  { id: "1m", label: "1m", path: "minute?aggregate=1" },
  { id: "5m", label: "5m", path: "minute?aggregate=5" },
  { id: "15m", label: "15m", path: "minute?aggregate=15" },
  { id: "1h", label: "1h", path: "hour?aggregate=1" },
  { id: "1d", label: "1D", path: "day?aggregate=1" },
];

/** USD candles, oldest first. */
export function useCandles(poolId: Hex | undefined, tf: Timeframe, net: Net = "base") {
  return useQuery({
    queryKey: ["gecko", "ohlcv", net, poolId, tf.id],
    queryFn: async (): Promise<Candle[]> => {
      const json = await get<{ data: { attributes: { ohlcv_list: number[][] } } }>(`/pools/${poolId}/ohlcv/${tf.path}&limit=200&currency=usd`, net);
      return (json?.data.attributes.ohlcv_list ?? []).map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v })).reverse();
    },
    enabled: Boolean(poolId),
    refetchInterval: 60_000,
  });
}

export type TokenMarket = { address: string; priceUsd: number | null; liquidityUsd: number; volume24hUsd: number };

/** Price, total pool liquidity and 24h volume for up to 30 tokens, keyed by lowercase address. */
export function useTokenMarkets(addresses: string[]) {
  const ids = [...new Set(addresses.map((a) => a.toLowerCase()))].slice(0, 30).sort();
  return useQuery({
    queryKey: ["gecko", "tokens", ids.join(",")],
    queryFn: async () => {
      type GtToken = { attributes: { address: string; price_usd: string | null; total_reserve_in_usd: string | null; volume_usd?: { h24?: string } } };
      const json = await get<{ data: GtToken[] }>(`/tokens/multi/${ids.join(",")}`);
      return new Map(
        (json?.data ?? []).map(({ attributes: a }) => [
          a.address.toLowerCase(),
          { address: a.address.toLowerCase(), priceUsd: num(a.price_usd), liquidityUsd: num(a.total_reserve_in_usd) ?? 0, volume24hUsd: num(a.volume_usd?.h24) ?? 0 },
        ]),
      );
    },
    enabled: ids.length > 0,
    refetchInterval: 5 * 60_000,
    staleTime: 2 * 60_000,
  });
}

export type Trade = { tx: string; time: number; kind: "buy" | "sell"; trader: string; tokenAmount: number; quoteAmount: number; usd: number };

/** Latest trades across several pools (newest first), each tagged with its coin. At most 8 pools, to stay inside the rate limit. */
export function useActivity(pools: { poolId: string; token: string; symbol: string; net?: Net }[]) {
  const top = pools.slice(0, 8);
  return useQuery({
    queryKey: ["gecko", "activity", top.map((p) => p.poolId).join(",")],
    queryFn: async () => {
      const lists = await Promise.all(
        top.map(async (p) => {
          const json = await get<{ data: { attributes: { tx_hash: string; block_timestamp: string; tx_from_address: string; from_token_address: string; from_token_amount: string; to_token_amount: string; volume_in_usd: string } }[] }>(
            `/pools/${p.poolId}/trades`,
            p.net ?? "base",
          ).catch(() => null);
          return (json?.data ?? []).map(({ attributes: a }) => {
            const sellsCoin = a.from_token_address.toLowerCase() === p.token.toLowerCase();
            return {
              tx: a.tx_hash,
              time: Math.floor(new Date(a.block_timestamp).getTime() / 1000),
              kind: (sellsCoin ? "sell" : "buy") as "buy" | "sell",
              trader: a.tx_from_address,
              tokenAmount: Number(sellsCoin ? a.from_token_amount : a.to_token_amount),
              quoteAmount: Number(sellsCoin ? a.to_token_amount : a.from_token_amount),
              usd: Number(a.volume_in_usd),
              token: p.token,
              symbol: p.symbol,
              net: p.net ?? ("base" as Net),
            };
          });
        }),
      );
      return lists.flat().sort((a, b) => b.time - a.time);
    },
    enabled: top.length > 0,
    refetchInterval: 60_000,
  });
}

/** The pool's latest trades, newest first. `token` decides which side is the coin. */
export function useTrades(poolId: Hex | undefined, token: string | undefined, net: Net = "base") {
  return useQuery({
    queryKey: ["gecko", "trades", net, poolId],
    queryFn: async (): Promise<Trade[]> => {
      type GtTrade = {
        attributes: {
          tx_hash: string;
          block_timestamp: string;
          kind: "buy" | "sell";
          tx_from_address: string;
          from_token_address: string;
          from_token_amount: string;
          to_token_amount: string;
          volume_in_usd: string;
        };
      };
      const json = await get<{ data: GtTrade[] }>(`/pools/${poolId}/trades`, net);
      const t = token!.toLowerCase();
      return (json?.data ?? []).map(({ attributes: a }) => {
        const sellsCoin = a.from_token_address.toLowerCase() === t;
        return {
          tx: a.tx_hash,
          time: Math.floor(new Date(a.block_timestamp).getTime() / 1000),
          kind: sellsCoin ? "sell" : "buy",
          trader: a.tx_from_address,
          tokenAmount: Number(sellsCoin ? a.from_token_amount : a.to_token_amount),
          quoteAmount: Number(sellsCoin ? a.to_token_amount : a.from_token_amount),
          usd: Number(a.volume_in_usd),
        };
      });
    },
    enabled: Boolean(poolId && token),
    refetchInterval: 45_000,
  });
}
