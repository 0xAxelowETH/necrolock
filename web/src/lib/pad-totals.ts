"use client";

import { useLaunches } from "./bankr-hooks";
import { usePoolMarkets } from "./gecko";

/**
 * Totals across every listed Necrolock coin on both networks, from GeckoTerminal's pool data: 24h volume and 24h
 * trades. Undefined while loading. (No "liquidity locked" sum: the pools open single-sided, so their reserves are mostly
 * the coin itself and would read as money that isn't there.)
 */
export function usePadTotals() {
  const all = useLaunches({ limit: 100 });
  const launches = all.data?.launches ?? [];
  const markets = usePoolMarkets(launches.map((l) => ({ poolId: l.poolId, net: l.net })));
  const values = markets.data ? [...markets.data.values()] : undefined;
  return {
    launches,
    markets,
    coins: all.data ? launches.length : undefined,
    volume24hUsd: values?.reduce((a, m) => a + m.volume24hUsd, 0),
    buys24h: values?.reduce((a, m) => a + m.txns24h.buys, 0),
    sells24h: values?.reduce((a, m) => a + m.txns24h.sells, 0),
  };
}
