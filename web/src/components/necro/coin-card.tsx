"use client";

import Link from "next/link";

import { ChainLogo } from "@/components/brand-icons";
import { QuoteLogo } from "@/components/quote-logo";
import { quoteMeta, type IndexedLaunch, type QuoteAsset } from "@/lib/bankr";
import { netOfLaunch } from "@/lib/bankr-hooks";
import { formatNumber, formatUsd, timeAgo } from "@/lib/format";
import { coinHref, NETWORKS } from "@/lib/networks";
import type { PoolMarket } from "@/lib/gecko";
import { CoinAvatar } from "./coin-avatar";
import { DeadAddress } from "./dead-address";

export const deployedSeconds = (l: IndexedLaunch) => Math.floor(new Date(l.deployedAt).getTime() / 1000);

/** Market data for a launch: GeckoTerminal when it has the pool, Bankr's index otherwise. */
export function marketOf(l: IndexedLaunch, m?: PoolMarket) {
  return {
    mcap: m?.marketCapUsd ?? l.market.marketCapUsd ?? undefined,
    vol: m?.volume24hUsd ?? l.market.volume24hUsd,
    change: m?.change24hPct ?? null,
    price: m?.priceUsd ?? l.market.priceUsd ?? null,
    txns: m ? m.txns24h.buys + m.txns24h.sells : null,
  };
}

export function ChangeText({ value, className = "" }: { value: number | null; className?: string }) {
  if (value == null) return <span className={`num text-ink-3 ${className}`}>—</span>;
  return (
    <span className={`num ${value >= 0 ? "text-up" : "text-down"} ${className}`}>
      {value >= 0 ? "▲" : "▼"} {formatNumber(Math.abs(value), { maxDecimals: 1 })}%
    </span>
  );
}

/** A coin as a headstone: image, name, ticker, market cap, 24h volume and move, age and its `…dead` address. */
export function CoinCard({ launch, quotes, market }: { launch: IndexedLaunch; quotes?: QuoteAsset[]; market?: PoolMarket }) {
  const q = quoteMeta(launch.quoteAddress, quotes);
  const m = marketOf(launch, market);
  const net = netOfLaunch(launch);
  return (
    <Link href={coinHref(launch.tokenAddress, net)} className="tomb group flex flex-col gap-4 p-4 pt-5">
      <div className="flex items-center gap-3">
        <CoinAvatar token={launch.tokenAddress} symbol={launch.symbol} size={52} net={net} />
        <div className="min-w-0 flex-1">
          <p className="headline line-clamp-2 text-[26px] leading-[1.05] break-words text-ink">{launch.name ?? "Unnamed"}</p>
          <p className="num flex items-center gap-2 truncate text-[12px] text-ink-3">
            ${launch.symbol ?? "?"} <ChangeText value={m.change} className="text-[11px]" />
          </p>
        </div>
        <span className="chip inline-flex shrink-0 items-center gap-1" title={`${NETWORKS[net].name}, paired with ${q.symbol}`}>
          <ChainLogo chainId={NETWORKS[net].chain.id} size={12} />
          {!q.native && <QuoteLogo address={q.logoKey} symbol={q.symbol} size={12} />}
          {q.symbol}
        </span>
      </div>
      <dl className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-[12px]">
        <div>
          <dt className="text-ink-3">Mcap</dt>
          <dd className="num mt-0.5 text-ink">{formatUsd(m.mcap) ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-ink-3">Vol 24h</dt>
          <dd className="num mt-0.5 text-ink">{formatUsd(m.vol) ?? "$0"}</dd>
        </div>
        <div>
          <dt className="text-ink-3">Age</dt>
          <dd className="num mt-0.5 text-ink">{timeAgo(deployedSeconds(launch))}</dd>
        </div>
      </dl>
      <DeadAddress address={launch.tokenAddress} className="text-[12px] text-ink-3" />
    </Link>
  );
}

export function CoinCardSkeleton() {
  return <div className="tomb h-[178px] animate-pulse" aria-hidden="true" />;
}
