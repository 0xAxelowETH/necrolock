"use client";

import { ArrowRight, Skull } from "lucide-react";
import Link from "next/link";

import { BaseLogo, BrandLogo, ChainLogo, UniswapLogo } from "@/components/brand-icons";
import { QuoteLogo } from "@/components/quote-logo";
import { useFeaturedPairs, useLaunches, usePadSettings, usePadStats, useQuotes } from "@/lib/bankr-hooks";
import { formatNumber, formatUsd, shortAddress, timeAgo } from "@/lib/format";
import { useActivity, usePoolMarkets } from "@/lib/gecko";
import { coinHref, explorerTxUrl, NETWORKS } from "@/lib/networks";
import { usePadTotals } from "@/lib/pad-totals";
import { ChangeText, CoinCard, CoinCardSkeleton, deployedSeconds, marketOf } from "./coin-card";
import { CoinAvatar } from "./coin-avatar";
import { CoinTicker } from "./coin-ticker";
import { DeadAddress } from "./dead-address";
import { IndexBehind } from "./explore-view";
import { LaunchDiagram } from "./launch-diagram";
import { OfficialToken } from "./official-token";

export const pct = (v: bigint | number, unit: number) => `${formatNumber(Number(v) / unit, { maxDecimals: 2 })}%`;
const hours = (secs: bigint) => `${formatNumber(Number(secs) / 3600, { maxDecimals: 1 })}h`;

export function SectionTitle({ kicker, title, id }: { kicker?: string; title: string; id?: string }) {
  return (
    <div>
      {kicker && <p className="eyebrow">{kicker}</p>}
      <h2 id={id} className={`headline text-[34px] sm:text-[42px] ${kicker ? "mt-1.5" : ""}`}>
        {title}
      </h2>
    </div>
  );
}

export function HomeView() {
  const launches = useLaunches({ limit: 9 });
  const stats = usePadStats();
  const totals = usePadTotals();
  const pad = usePadSettings();
  const baseQuotes = useQuotes();
  const bnbQuotes = useQuotes("bnb");
  const rhQuotes = useQuotes("robinhood");
  const arbQuotes = useQuotes("arbitrum");
  const quotes = { data: [...(baseQuotes.data ?? []), ...(bnbQuotes.data ?? []), ...(rhQuotes.data ?? []), ...(arbQuotes.data ?? [])] };
  const featured = useFeaturedPairs();
  const list = launches.data?.launches ?? [];
  const k = pad.data?.knobs;
  const markets = usePoolMarkets(list.map((l) => ({ poolId: l.poolId, net: l.net })));
  const activity = useActivity(list.map((l) => ({ poolId: l.poolId, token: l.tokenAddress, symbol: l.symbol ?? "?", net: l.net })));
  const mk = (poolId: string) => markets.data?.get(poolId.toLowerCase());
  const vol24 = markets.data ? [...markets.data.values()].reduce((a, m) => a + m.volume24hUsd, 0) : stats.data?.stats.volume24hUsd;
  const movers = [...list].filter((l) => mk(l.poolId)?.change24hPct != null).sort((a, b) => (mk(b.poolId)!.change24hPct ?? 0) - (mk(a.poolId)!.change24hPct ?? 0)).slice(0, 6);

  // Each rule leads with its number: the figure is the point, the label says what it is.
  const rules = k
    ? [
        { figure: "Forever", label: "Liquidity locked", accent: true, body: "Pool liquidity sits in Bankr's locker. No contract has a function to pull it. No rug, ever." },
        { figure: pct(k.steadyPips.default, 10_000), label: "Trading fee", body: "Every buy and sell. Bankr takes 10% (half to holders); the rest feeds the creator, holders, auto-LP and the pad." },
        { figure: pct(k.startPips.default, 10_000), label: "Sniper tax at open", body: `Bleeds down to the trading fee in ${k.decaySecs.default}s. Bots that rush the launch pay the creator.` },
        { figure: pct(k.capBps.default, 100), label: `Wallet cap for ${hours(k.capSecs.default)}`, body: `No whale can hold more than ${pct(k.capBps.default, 100)} of supply in the first ${hours(k.capSecs.default)}.` },
        { figure: pct(k.holdersBps.default, 100), label: "To holders", body: "A cut of the creator side streams to whoever holds. Nothing to stake, nothing to claim-farm." },
        { figure: pct(k.vestBps.default, 100), label: "Creator vest", body: "The creator's bag unlocks over a year after a 30-day cliff. No launch-day dump." },
        { figure: "$10k", label: "Starting market cap", body: "Every coin opens at about $10k. The launchpads refuse a made-up bigger start." },
        { figure: "…dead", label: "Every address", accent: true, body: "Every coin address ends in dead, on Base, BNB Chain, Robinhood Chain and Arbitrum. Easy to spot, hard to fake." },
      ]
    : [];

  return (
    <>
      <CoinTicker />

      <div className="mx-auto max-w-[1280px] px-4">
        {/* Hero */}
        <section className="relative isolate grid items-center gap-10 py-14 lg:grid-cols-[1.35fr_1fr] lg:py-20">
          <div className="hero-grid pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2" aria-hidden="true" />
          <div className="relative z-10">
            <p className="eyebrow">A coin launchpad on Base, BNB Chain, Robinhood Chain and Arbitrum, built on Bankr&apos;s Launch SDK</p>
            <h1 className="headline mt-5 text-[60px] sm:text-[84px] lg:text-[96px]">
              Liquidity
              <br />
              locked.
              <br />
              <span className="text-brand">Forever.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-ink-2">
              Launch a coin on Base, BNB Chain, Robinhood Chain or Arbitrum from your own wallet in one transaction. Uniswap v4 pool on Bankr&apos;s contracts, liquidity nobody can ever pull, and an
              address that ends in <span className="num dead-suffix">dead</span>.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/launch" className="btn btn-primary btn-lg btn-cut glow-brand px-7">
                Launch a coin <ArrowRight className="size-4" />
              </Link>
              <Link href="/explore" className="btn btn-ghost btn-lg btn-cut px-7">
                Explore coins
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-3">
              <span>Built on</span>
              <a href="https://docs.bankr.bot/token-launching/launch-sdk/overview" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
                <BrandLogo name="bankr" size={20} tile /> Bankr
              </a>
              <a href="https://docs.uniswap.org/contracts/v4/overview" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
                <UniswapLogo size={20} tile /> Uniswap v4
              </a>
              <a href="https://base.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
                <BaseLogo size={20} tile /> Base
              </a>
              <a href="https://www.bnbchain.org" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
                <ChainLogo chainId={56} size={20} tile /> BNB Chain
              </a>
              <a href="https://robinhood.com/us/en/chain/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
                <ChainLogo chainId={4663} size={20} tile /> Robinhood Chain
              </a>
              <a href="https://arbitrum.io" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-semibold text-ink-2 hover:text-ink">
                <ChainLogo chainId={42161} size={20} tile /> Arbitrum
              </a>
            </div>
          </div>

          {/* How a launch works, as the hero's picture: coin, pool, lock. */}
          <div id="how-it-works" className="relative isolate mx-auto w-full max-w-[460px] scroll-mt-20 lg:mr-0">
            <div className="pointer-events-none absolute -inset-y-10 inset-x-0 -z-10 lg:-inset-16 bg-[radial-gradient(closest-side,rgb(163_224_79/0.13),transparent)]" aria-hidden="true" />
            <h2 className="sr-only">How it works</h2>
            <LaunchDiagram />
          </div>
        </section>

        {/* Today in one quiet line: the numbers inform without being the headline. */}
        <section className="flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-line py-4 text-[13px]" aria-label="Today on Necrolock">
          <span className="flex items-center gap-2 font-semibold text-ink">
            <span className="size-1.5 animate-live rounded-full bg-up" aria-hidden="true" /> Today on Necrolock
          </span>
          <Pulse label="Volume" value={vol24 !== undefined ? (formatUsd(vol24) ?? "$0") : "—"} />
          <Pulse
            label="Trades"
            value={totals.buys24h !== undefined ? formatNumber(totals.buys24h + (totals.sells24h ?? 0)) : "—"}
            sub={
              totals.buys24h !== undefined ? (
                <>
                  <span className="text-up">{formatNumber(totals.buys24h)} buys</span> · <span className="text-down">{formatNumber(totals.sells24h ?? 0)} sells</span>
                </>
              ) : undefined
            }
          />
          <Pulse label="Coins" value={totals.coins !== undefined ? formatNumber(totals.coins) : "—"} />
          {list[0] && (
            <Pulse
              label="Newest"
              value={
                <Link href={coinHref(list[0].tokenAddress, list[0].net)} className="hover:text-brand">
                  ${list[0].symbol}
                </Link>
              }
              sub={timeAgo(deployedSeconds(list[0]))}
            />
          )}
          <Link href="/activity" className="ml-auto inline-flex items-center gap-1 font-semibold text-brand hover:underline">
            Live activity <ArrowRight className="size-3.5" />
          </Link>
        </section>

        <OfficialToken id="necro" className="mt-6" />

        {/* Fresh graves */}
        <section className="mt-24" aria-labelledby="fresh">
          <div className="flex items-end justify-between gap-4">
            <SectionTitle kicker="Launched on Base, BNB Chain, Robinhood Chain and Arbitrum, newest first" title="Newest coins" id="fresh" />
            <Link href="/explore" className="inline-flex items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
              All coins <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {launches.isPending && Array.from({ length: 6 }, (_, i) => <CoinCardSkeleton key={i} />)}
            {list.map((l) => (
              <CoinCard key={l.tokenAddress} launch={l} quotes={quotes.data} market={mk(l.poolId)} />
            ))}
            {/* An open grave fills the row when there are fewer coins than slots. */}
            {launches.isSuccess && list.length > 0 && list.length < 9 && (
              <Link
                href="/launch"
                className="tomb group flex flex-col items-center justify-center gap-2 border-dashed p-6 text-center"
                aria-label="Launch your coin"
              >
                <Skull className="size-7 text-ink-3 transition-colors group-hover:text-brand" aria-hidden />
                <span className="headline text-[24px] text-ink">Your coin here</span>
                <span className="max-w-[28ch] text-[13px] text-ink-2">Name it, pick a pair, sign once. It ends in dead.</span>
                <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-brand">
                  Launch a coin <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </Link>
            )}
            {launches.isSuccess && list.length === 0 && (
              <div className="tomb col-span-full p-8 text-center text-ink-2">
                No coins yet. <Link href="/launch" className="text-brand hover:underline">Launch the first one.</Link>
              </div>
            )}
          </div>
          {launches.isError && <p className="mt-4 text-[13px] text-down">Bankr&apos;s index didn&apos;t answer. Retrying…</p>}
          {launches.data?.incomplete && <IndexBehind />}
        </section>

        {/* Live trades + top movers: two panels of one height. The movers list sets it; the trades list scrolls inside
            and fades at the bottom, so no row is ever cut in half without a hint that more follows. */}
        <section className="mt-24 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col">
            <div className="flex items-end justify-between gap-4">
              <SectionTitle kicker="Every buy and sell across Necrolock coins" title="Live trades" />
              <Link href="/activity" className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
                All activity <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="scanlines mt-6 flex min-h-[340px] flex-1 flex-col overflow-hidden border border-line bg-panel">
              <div className="grid grid-cols-[52px_1fr_1fr_64px] gap-2 border-b border-line px-4 py-2 text-[11px] tracking-wide text-ink-3 uppercase sm:grid-cols-[64px_1fr_1fr_1fr_80px]">
                <span>Side</span>
                <span>Coin</span>
                <span className="text-right">USD</span>
                <span className="hidden text-right sm:block">Wallet</span>
                <span className="text-right">When</span>
              </div>
              <div className="relative flex-1">
                <ul className="max-h-[360px] overflow-y-auto pb-6 lg:absolute lg:inset-0 lg:max-h-none">
                  {(activity.data ?? []).slice(0, 30).map((t) => (
                    <li key={t.tx + t.kind + t.token} className="grid grid-cols-[52px_1fr_1fr_64px] items-center gap-2 border-b border-line/60 px-4 py-2.5 text-[12px] last:border-0 sm:grid-cols-[64px_1fr_1fr_1fr_80px]">
                      <span className={`headline text-[15px] ${t.kind === "buy" ? "text-up" : "text-down"}`}>{t.kind}</span>
                      <Link href={coinHref(t.token, t.net)} className="truncate font-semibold hover:text-brand">
                        ${t.symbol}
                      </Link>
                      <span className="num text-right">{formatUsd(t.usd) ?? "—"}</span>
                      <a href={explorerTxUrl(t.net, t.tx)} target="_blank" rel="noreferrer" className="num hidden truncate text-right text-ink-2 hover:text-ink sm:block">
                        {shortAddress(t.trader)}
                      </a>
                      <span className="num text-right text-ink-3">{timeAgo(t.time)}</span>
                    </li>
                  ))}
                  {activity.isPending && list.length > 0 && <li className="skeleton m-3 h-24" />}
                  {activity.isSuccess && activity.data.length === 0 && <li className="px-4 py-8 text-center text-[13px] text-ink-3">No trades yet.</li>}
                </ul>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-panel to-transparent" aria-hidden="true" />
              </div>
            </div>
          </div>
          <div className="flex flex-col">
            <SectionTitle kicker="Biggest moves in the last 24 hours" title="Top movers" />
            <div className="mt-6 flex flex-1 flex-col border border-line bg-panel">
              <div className="grid grid-cols-[28px_1fr_auto] gap-3 border-b border-line px-4 py-2 text-[11px] tracking-wide text-ink-3 uppercase">
                <span>#</span>
                <span>Coin</span>
                <span className="text-right">24h</span>
              </div>
              <ol className="flex-1 divide-y divide-line/60">
                {movers.map((l, i) => {
                  const m = marketOf(l, mk(l.poolId));
                  return (
                    <li key={l.tokenAddress}>
                      <Link href={coinHref(l.tokenAddress, l.net)} className="grid grid-cols-[28px_1fr_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-panel-2">
                        <span className="headline text-[20px] text-ink-3">{i + 1}</span>
                        <span className="flex min-w-0 items-center gap-3">
                          <CoinAvatar token={l.tokenAddress} symbol={l.symbol} size={32} net={l.net} />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">${l.symbol}</span>
                            <span className="num block text-[11px] text-ink-3">{formatUsd(m.mcap) ?? "—"} mcap</span>
                          </span>
                        </span>
                        <ChangeText value={m.change} className="text-[13px]" />
                      </Link>
                    </li>
                  );
                })}
                {markets.isSuccess && movers.length === 0 && <li className="p-6 text-center text-[13px] text-ink-3">No price moves yet.</li>}
                {markets.isPending && list.length > 0 && Array.from({ length: 3 }, (_, i) => <li key={i} className="m-3 h-12 animate-pulse bg-panel-2" />)}
              </ol>
            </div>
          </div>
        </section>

      </div>

      {/* Rules: a full-width band breaks the boxed rhythm; each tile leads with its figure. */}
      <section className="mt-24 border-y border-line bg-panel/70" aria-labelledby="rules">
        <div className="mx-auto max-w-[1280px] px-4 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionTitle kicker="Same on both launchpads, read live from the chain" title="What every coin gets" id="rules" />
            <p className="max-w-[46ch] text-[13px] leading-relaxed text-ink-3">Set by the launchpad contracts when the coin is born. Nobody can change them afterwards, not even us.</p>
          </div>
          <div className="mt-10 grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {pad.isPending && Array.from({ length: 8 }, (_, i) => <div key={i} className="h-44 animate-pulse bg-bg" />)}
            {rules.map((r) => (
              <div key={r.label} className="bg-bg p-6 transition-colors hover:bg-panel">
                <p className={`headline text-[44px] leading-none ${r.accent ? "text-brand" : "text-ink"}`}>{r.figure}</p>
                <p className="mt-3 text-[15px] font-semibold text-ink">{r.label}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{r.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] px-4">
        {/* Pairs: Bankr's priced pairs on Base in a row, then the deep-liquidity extras and BNB Chain's pairs side by side. */}
        <section className="mt-24" aria-labelledby="pairs">
          <SectionTitle kicker="What your coin trades against" title="Pairs" id="pairs" />
          <p className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
            <ChainLogo chainId={NETWORKS.base.chain.id} size={14} /> On Base
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-3">
            {(baseQuotes.data ?? []).map((q) => (
              <li key={q.address} className="flex items-center gap-3 border border-line bg-panel p-4">
                <QuoteLogo address={q.logoKey} symbol={q.symbol} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="headline text-[22px]">{q.symbol}</p>
                  <p className="truncate text-[12px] text-ink-3">{q.name}</p>
                </div>
                <span className="corner-tag shrink-0 bg-panel-3 px-3 py-1 text-[12px] font-medium text-ink-2">
                  {q.disabled ? "Paused by Bankr" : q.isDefault ? "Default" : q.native ? "Pay with ETH" : `Pay with ${q.symbol}`}
                </span>
              </li>
            ))}
            {baseQuotes.isPending && Array.from({ length: 3 }, (_, i) => <li key={i} className="h-16 animate-pulse border border-line bg-panel" />)}
          </ul>
          <div className="mt-2 grid gap-2 lg:grid-cols-3">
            {featured.pairs.length > 0 && (
              <div className="border border-line bg-panel p-4">
                <p className="text-[13px] font-semibold text-ink-2">
                  More pairs on Base with deep live liquidity <span className="font-normal text-ink-3">(not priced by Bankr)</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {featured.pairs.map(({ asset, market }) => (
                    <span key={asset.address} className="inline-flex items-center gap-1.5 border border-line bg-bg px-2 py-1 text-[12px]" title={`${asset.name} · liquidity ${formatUsd(market.liquidityUsd)}`}>
                      <QuoteLogo address={asset.address} symbol={asset.symbol} size={14} />
                      <span className="font-semibold">{asset.symbol}</span>
                      <span className="num text-ink-3">{formatUsd(market.liquidityUsd)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {(
              [
                ["bnb", bnbQuotes.data ?? []],
                ["robinhood", rhQuotes.data ?? []],
                ["arbitrum", arbQuotes.data ?? []],
              ] as const
            )
              .filter(([, qs]) => qs.length > 0)
              .map(([net, qs]) => (
                <div key={net} className="border border-line bg-panel p-4">
                  <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
                    <ChainLogo chainId={NETWORKS[net].chain.id} size={14} /> On {NETWORKS[net].name}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {qs.map((q) => (
                      <span key={q.address} className="inline-flex items-center gap-1.5 border border-line bg-bg px-2 py-1 text-[12px]">
                        <QuoteLogo address={q.logoKey} symbol={q.symbol} size={14} />
                        <span className="font-semibold">{q.symbol}</span>
                        {q.native && <span className="text-ink-3">default</span>}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </section>


        {/* FAQ */}
        <section className="mt-24" aria-labelledby="faq">
          <SectionTitle kicker="Short answers before you launch" title="Questions" id="faq" />
          <div className="mt-6 grid gap-2 md:grid-cols-2">
            {[
              ["Who runs the contracts?", "Bankr. Necrolock runs NecroLock #4 on Base, NecroLock #1 on BNB Chain, NecroLock #4 on Robinhood Chain and NecroLock #1 on Arbitrum, launchpads on Bankr's Launch SDK: the token, its pool and the fee ledger are Bankr's public contracts; this site only builds the transactions your wallet signs."],
              ["Can the liquidity be pulled?", "No. The pool's liquidity is held by Bankr's locker, and no contract has a function to remove it."],
              ["Why does every address end in dead?", "The launchpad's vanity suffix. Your wallet mines a salt before launching so the coin lands at …dead."],
              ["Why isn't my coin on Bankr's own site?", "Bankr hides every SDK launch from its default lists until it lists them. Your coin still trades and is indexed; it shows here."],
              ["How do creators get paid?", "A share of every trade's fee, in the pair currency. Claim it any time from Portfolio."],
              ["Is it safe?", "Coins are extremely risky and most go to zero. This site has not been audited. Only use money you can afford to lose."],
            ].map(([q, a]) => (
              <details key={q} className="group border border-line bg-panel p-5 open:border-brand/40">
                <summary className="flex cursor-pointer items-center justify-between gap-3 font-semibold">
                  {q}
                  <span className="headline text-[22px] text-brand transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[13px] leading-relaxed text-ink-2">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      {/* Closing band: the page's loudest moment, one action. */}
      <section className="mt-24 bg-brand text-on-brand" aria-labelledby="cta">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-4 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-16">
          <div>
            <h2 id="cta" className="headline text-[48px] leading-[0.9] sm:text-[68px]">
              Lock it in.
              <br />
              Launch a coin.
            </h2>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-on-brand/80">
              One transaction from your own wallet on Base, BNB Chain, Robinhood Chain or Arbitrum. The pool&apos;s liquidity is locked before the first trade, and it stays locked.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/launch" className="btn btn-lg btn-cut bg-on-brand px-7 text-brand hover:bg-black">
              Launch a coin <ArrowRight className="size-4" />
            </Link>
            <Link href="/skill" className="btn btn-lg btn-cut border border-on-brand/30 px-7 text-on-brand hover:bg-on-brand/10">
              Use your Bankr agent
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function Pulse({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="text-ink-3">{label}</span>
      <span className="num font-semibold text-ink">{value}</span>
      {sub && <span className="text-[12px] text-ink-3">{sub}</span>}
    </span>
  );
}
