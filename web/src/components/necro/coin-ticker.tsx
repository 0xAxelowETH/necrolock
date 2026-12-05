"use client";

import Link from "next/link";

import { useLaunches } from "@/lib/bankr-hooks";
import { coinHref } from "@/lib/networks";
import { formatNumber, formatUsd } from "@/lib/format";
import { usePoolMarkets } from "@/lib/gecko";
import { CoinAvatar } from "./coin-avatar";

/** A scrolling strip of every coin on the pad with its market cap and 24h move. Pauses on hover. */
export function CoinTicker() {
  const { data } = useLaunches({ limit: 30 });
  const list = data?.launches ?? [];
  const markets = usePoolMarkets(list.map((l) => ({ poolId: l.poolId, net: l.net })));
  if (list.length === 0) return <div className="h-10 border-y border-line bg-panel" />;

  // Repeat so the strip is always wider than the screen, then double it for a seamless loop.
  const base = Array.from({ length: Math.max(1, Math.ceil(12 / list.length)) }, () => list).flat();
  const items = [...base, ...base];

  return (
    <div className="scanlines overflow-hidden border-y border-line bg-panel" aria-label="Coins on Necrolock">
      <div className="marquee">
        {items.map((l, i) => {
          const m = markets.data?.get(l.poolId.toLowerCase());
          const ch = m?.change24hPct;
          return (
            <Link key={`${l.tokenAddress}-${i}`} href={coinHref(l.tokenAddress, l.net)} className="flex h-10 shrink-0 items-center gap-2 border-r border-line px-5 text-[12px] hover:bg-panel-2">
              <CoinAvatar token={l.tokenAddress} symbol={l.symbol} size={20} rounded="rounded-sm" net={l.net} />
              <span className="font-semibold text-ink">${l.symbol}</span>
              <span className="num text-ink-3">{formatUsd(m?.marketCapUsd ?? l.market.marketCapUsd ?? undefined) ?? "—"}</span>
              {ch != null && (
                <span className={`num ${ch >= 0 ? "text-up" : "text-down"}`}>
                  {ch >= 0 ? "▲" : "▼"} {formatNumber(Math.abs(ch), { maxDecimals: 1 })}%
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
