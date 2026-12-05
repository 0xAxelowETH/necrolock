"use client";

import { ArrowUpRight, Flame, Trophy } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Address } from "viem";

import { ChainLogo } from "@/components/brand-icons";
import { formatNumber, formatUsd, shortAddress, timeAgo } from "@/lib/format";
import { useActivity } from "@/lib/gecko";
import { coinHref, explorerTxUrl, NETS, NETWORKS, type Net } from "@/lib/networks";
import { usePadTotals } from "@/lib/pad-totals";
import { CoinAvatar } from "./coin-avatar";

type Side = "all" | "buy" | "sell";

/**
 * Every buy and sell across Necrolock coins on Base, BNB Chain, Robinhood Chain and Arbitrum, newest first, with the pad's totals on top and the
 * biggest trades and busiest coins beside the feed. Reads the most active pools (by 24h volume) so the feed shows where
 * the trading is; refreshes every minute.
 */
export function ActivityView() {
  const totals = usePadTotals();
  const mk = (poolId: string) => totals.markets.data?.get(poolId.toLowerCase());
  const byVolume = [...totals.launches].sort((a, b) => (mk(b.poolId)?.volume24hUsd ?? 0) - (mk(a.poolId)?.volume24hUsd ?? 0));
  const activity = useActivity(byVolume.map((l) => ({ poolId: l.poolId, token: l.tokenAddress, symbol: l.symbol ?? "?", net: l.net })));
  const [side, setSide] = useState<Side>("all");
  const [net, setNet] = useState<Net | "all">("all");

  const trades = activity.data ?? [];
  const shown = trades.filter((t) => (side === "all" || t.kind === side) && (net === "all" || t.net === net));
  const biggest = useMemo(() => [...trades].sort((a, b) => b.usd - a.usd).slice(0, 5), [trades]);
  const busiest = [...totals.launches]
    .map((l) => ({ l, m: mk(l.poolId) }))
    .filter(({ m }) => m && m.txns24h.buys + m.txns24h.sells > 0)
    .sort((a, b) => b.m!.txns24h.buys + b.m!.txns24h.sells - (a.m!.txns24h.buys + a.m!.txns24h.sells))
    .slice(0, 5);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Every buy and sell on Necrolock coins</p>
          <h1 className="headline mt-1.5 text-[40px] sm:text-[52px]">Activity</h1>
        </div>
        <p className="flex items-center gap-2 text-[13px] text-ink-3">
          <span className="size-2 animate-live rounded-full bg-up" aria-hidden /> Live on Base, BNB Chain, Robinhood Chain and Arbitrum, refreshed every minute
        </p>
      </div>

      <section className="mt-6 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-3" aria-label="Totals">
        <Tile label="Volume 24h" value={totals.volume24hUsd !== undefined ? (formatUsd(totals.volume24hUsd) ?? "$0") : "—"} />
        <Tile
          label="Buys / sells 24h"
          value={
            totals.buys24h !== undefined ? (
              <>
                <span className="text-up">{formatNumber(totals.buys24h)}</span>
                <span className="text-ink-3"> / </span>
                <span className="text-down">{formatNumber(totals.sells24h ?? 0)}</span>
              </>
            ) : (
              "—"
            )
          }
        />
        <Tile label="Coins" value={totals.coins !== undefined ? formatNumber(totals.coins) : "—"} className="col-span-2 lg:col-span-1" />
      </section>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <section className="border border-line bg-panel" aria-label="Trades">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
            <div className="flex flex-wrap gap-2">
              <div className="seg" role="group" aria-label="Side">
                {(
                  [
                    ["all", "All trades"],
                    ["buy", "Buys"],
                    ["sell", "Sells"],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={side === key} onClick={() => setSide(key)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="seg" role="group" aria-label="Network">
                <button type="button" aria-pressed={net === "all"} onClick={() => setNet("all")}>
                  All chains
                </button>
                {NETS.map((n) => (
                  <button key={n} type="button" aria-pressed={net === n} onClick={() => setNet(n)} className="inline-flex items-center gap-1.5">
                    <ChainLogo chainId={NETWORKS[n].chain.id} size={13} />
                    {NETWORKS[n].name}
                  </button>
                ))}
              </div>
            </div>
            <span className="px-1 text-[12px] text-ink-3">{activity.isSuccess ? `${formatNumber(shown.length)} trades` : ""}</span>
          </div>

          <div className="scroll-x">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead className="text-left text-[11px] tracking-wide text-ink-3 uppercase">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-normal">Side</th>
                  <th className="px-4 py-2 font-normal">Coin</th>
                  <th className="px-4 py-2 text-right font-normal">Amount</th>
                  <th className="px-4 py-2 text-right font-normal">Value</th>
                  <th className="px-4 py-2 text-right font-normal">Wallet</th>
                  <th className="px-4 py-2 text-right font-normal">When</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((t) => {
                  return (
                    <tr key={t.tx + t.kind + t.token} className="border-b border-line/60 last:border-0 hover:bg-panel-2">
                      <td className="px-4 py-2.5">
                        <span className={`headline text-[15px] ${t.kind === "buy" ? "text-up" : "text-down"}`}>{t.kind}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <Link href={coinHref(t.token, t.net)} className="flex items-center gap-2.5 font-semibold hover:text-brand">
                          <CoinAvatar token={t.token as Address} symbol={t.symbol} size={24} net={t.net} />${t.symbol}
                          <ChainLogo chainId={NETWORKS[t.net].chain.id} size={11} />
                        </Link>
                      </td>
                      <td className="num px-4 py-2.5 text-right text-ink-2">{formatNumber(t.tokenAmount, { compact: true })}</td>
                      <td className="num px-4 py-2.5 text-right">{formatUsd(t.usd) ?? "—"}</td>
                      <td className="num px-4 py-2.5 text-right">
                        <a href={explorerTxUrl(t.net, t.tx)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink-2 hover:text-ink">
                          {shortAddress(t.trader)} <ArrowUpRight className="size-3" aria-hidden />
                        </a>
                      </td>
                      <td className="num px-4 py-2.5 text-right text-ink-3">{timeAgo(t.time)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {activity.isPending && <div className="skeleton m-4 h-40" />}
            {activity.isSuccess && shown.length === 0 && (
              <p className="px-4 py-12 text-center text-[13px] text-ink-3">
                No {side === "all" ? "trades" : `${side}s`} {net === "all" ? "yet" : `on ${NETWORKS[net].name} yet`}.{" "}
                <Link href="/launch" className="text-brand hover:underline">
                  Launch a coin
                </Link>{" "}
                and be the first.
              </p>
            )}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="border border-line bg-panel" aria-labelledby="biggest">
            <h2 id="biggest" className="flex items-center gap-2 border-b border-line px-4 py-3 text-[14px] font-semibold">
              <Trophy className="size-4 text-brand" aria-hidden /> Biggest trades
            </h2>
            <ol className="divide-y divide-line/60">
              {biggest.map((t, i) => (
                <li key={t.tx + t.token} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
                  <span className="headline w-4 text-[18px] text-ink-3">{i + 1}</span>
                  <span className={`headline w-9 text-[13px] ${t.kind === "buy" ? "text-up" : "text-down"}`}>{t.kind}</span>
                  <Link href={coinHref(t.token, t.net)} className="min-w-0 flex-1 truncate font-semibold hover:text-brand">
                    ${t.symbol}
                  </Link>
                  <span className="num">{formatUsd(t.usd)}</span>
                </li>
              ))}
              {activity.isSuccess && biggest.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-ink-3">No trades yet.</li>}
            </ol>
          </section>

          <section className="border border-line bg-panel" aria-labelledby="busiest">
            <h2 id="busiest" className="flex items-center gap-2 border-b border-line px-4 py-3 text-[14px] font-semibold">
              <Flame className="size-4 text-brand" aria-hidden /> Most traded, 24h
            </h2>
            <ol className="divide-y divide-line/60">
              {busiest.map(({ l, m }) => (
                <li key={l.tokenAddress}>
                  <Link href={coinHref(l.tokenAddress, l.net)} className="flex items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-panel-2">
                    <CoinAvatar token={l.tokenAddress} symbol={l.symbol} size={28} net={l.net} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">${l.symbol}</span>
                      <span className="num block text-[11px] text-ink-3">{formatUsd(m!.volume24hUsd) ?? "$0"} volume</span>
                    </span>
                    <span className="num text-right text-[12px] text-ink-2">
                      {formatNumber(m!.txns24h.buys + m!.txns24h.sells)} trades
                    </span>
                  </Link>
                </li>
              ))}
              {totals.markets.isSuccess && busiest.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-ink-3">Quiet day so far.</li>}
            </ol>
          </section>

          <div className="border border-line bg-panel p-5">
            <p className="text-[15px] font-semibold text-ink">Your coin on this list</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">Launch from your own wallet in one transaction. Every trade pays you a share of the fee.</p>
            <Link href="/launch" className="btn btn-primary btn-cut mt-4 w-full">
              Launch a coin
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Tile({ label, value, accent = false, className = "" }: { label: string; value: React.ReactNode; accent?: boolean; className?: string }) {
  return (
    <div className={`bg-panel p-5 ${className}`}>
      <p className="eyebrow text-ink-3">{label}</p>
      <div className={`headline mt-2 truncate text-[30px] ${accent ? "text-brand" : "text-ink"}`}>{value}</div>
    </div>
  );
}
