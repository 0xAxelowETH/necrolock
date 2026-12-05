"use client";

import { LayoutGrid, Rows3, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { ChainLogo } from "@/components/brand-icons";
import { QuoteLogo } from "@/components/quote-logo";
import { FEATURED_PAIRS, featuredAsset, quoteMeta, type QuoteAsset } from "@/lib/bankr";
import { useLaunches, useQuotes } from "@/lib/bankr-hooks";
import { formatNumber, formatUsd, timeAgo } from "@/lib/format";
import { usePoolMarkets } from "@/lib/gecko";
import { coinHref, NETS, NETWORKS, type Net } from "@/lib/networks";
import { CoinAvatar } from "./coin-avatar";
import { ChangeText, CoinCard, CoinCardSkeleton, deployedSeconds, marketOf } from "./coin-card";
import { DeadAddress } from "./dead-address";
import { NumText } from "./num-text";

/** Bankr marks a page `incomplete` while its index of the chain is behind; the newest coins can be missing for a bit. */
export function IndexBehind() {
  return (
    <p className="mt-4 border border-amber/40 bg-amber/10 px-4 py-2.5 text-[13px] text-amber">
      Bankr&apos;s index is catching up, so the newest coins may be missing for a minute. This list refreshes on its own.
    </p>
  );
}

const SORTS = [
  { id: "new", label: "Newest" },
  { id: "mcap", label: "Market cap" },
  { id: "vol", label: "Volume 24h" },
  { id: "change", label: "24h move" },
] as const;
type Sort = (typeof SORTS)[number]["id"];

export function ExploreView() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = params.get("q") ?? "";
  const [input, setInput] = useState(initial);
  const [sort, setSort] = useState<Sort>("new");
  const [pair, setPair] = useState<string>("all");
  const [network, setNetwork] = useState<Net | "all">("all");
  const [view, setView] = useState<"grid" | "table">("grid");
  const launches = useLaunches({ q: initial || undefined, limit: 100 });
  const quotes = useQuotes();
  const bnbQuotes = useQuotes("bnb");
  const rhQuotes = useQuotes("robinhood");
  const arbQuotes = useQuotes("arbitrum");
  const allQuotes = [...(quotes.data ?? []), ...(bnbQuotes.data ?? []), ...(rhQuotes.data ?? []), ...(arbQuotes.data ?? [])];
  // Pair filter: Bankr's listed pairs on the chosen network(s), plus any curated pair that already has coins.
  const pairOptions: (QuoteAsset & { net: Net })[] = [
    ...(network === "all" || network === "base" ? (quotes.data ?? []).map((q) => ({ ...q, net: "base" as Net })) : []),
    ...(network === "all" || network === "bnb" ? (bnbQuotes.data ?? []).map((q) => ({ ...q, net: "bnb" as Net })) : []),
    ...(network === "all" || network === "robinhood" ? (rhQuotes.data ?? []).map((q) => ({ ...q, net: "robinhood" as Net })) : []),
    ...(network === "all" || network === "arbitrum" ? (arbQuotes.data ?? []).map((q) => ({ ...q, net: "arbitrum" as Net })) : []),
    ...FEATURED_PAIRS.map((f) => ({ ...featuredAsset(f), net: "base" as Net })).filter((f) => (launches.data?.launches ?? []).some((l) => (l.quoteAddress ?? "").toLowerCase() === f.address.toLowerCase())),
  ];
  const all = launches.data?.launches ?? [];
  const markets = usePoolMarkets(all.map((l) => ({ poolId: l.poolId, net: l.net })));
  const mk = (poolId: string) => markets.data?.get(poolId.toLowerCase());

  const list = useMemo(() => {
    const rows = all.filter((l) => (network === "all" || l.net === network) && (pair === "all" || (l.quoteAddress ?? "").toLowerCase() === pair));
    const m = (l: (typeof rows)[number]) => marketOf(l, markets.data?.get(l.poolId.toLowerCase()));
    const by: Record<Sort, (a: (typeof rows)[number]) => number> = {
      new: (l) => deployedSeconds(l),
      mcap: (l) => m(l).mcap ?? -1,
      vol: (l) => m(l).vol,
      change: (l) => m(l).change ?? -Infinity,
    };
    return [...rows].sort((a, b) => by[sort](b) - by[sort](a));
  }, [all, markets.data, pair, sort, network]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10">
      <p className="eyebrow">Every coin launched on Necrolock</p>
      <h1 className="headline mt-1.5 text-[40px] sm:text-[52px]">All coins</h1>

      {/* Filters in two full-width rows on desktop: search, sort, network and view on the first; pairs on the second. */}
      <div className="mt-6 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex min-w-0 gap-2 lg:flex-1">
            <form
              role="search"
              className="relative min-w-0 flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                router.replace(input.trim() ? `/explore?q=${encodeURIComponent(input.trim())}` : "/explore");
              }}
            >
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Search name, ticker or address" className="input pl-9" aria-label="Search coins" />
            </form>
            <ViewToggle view={view} setView={setView} className="lg:hidden" />
          </div>
          <div className="seg max-w-full self-start overflow-x-auto lg:self-auto" role="group" aria-label="Sort">
            {SORTS.map((s) => (
              <button key={s.id} type="button" aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="seg max-w-full self-start overflow-x-auto lg:self-auto" role="group" aria-label="Network">
            <button type="button" aria-pressed={network === "all"} onClick={() => setNetwork("all")}>
              All chains
            </button>
            {NETS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={network === n}
                onClick={() => {
                  setNetwork(n);
                  setPair("all");
                }}
                className="inline-flex items-center gap-1.5"
              >
                <ChainLogo chainId={NETWORKS[n].chain.id} size={13} />
                {NETWORKS[n].name}
              </button>
            ))}
          </div>
          <ViewToggle view={view} setView={setView} className="hidden lg:inline-flex" />
        </div>
        <div className="seg max-w-full self-start overflow-x-auto" role="group" aria-label="Pair">
          <button type="button" aria-pressed={pair === "all"} onClick={() => setPair("all")}>
            All pairs
          </button>
          {pairOptions.map((q) => (
            <button
              key={q.address}
              type="button"
              aria-pressed={pair === q.address.toLowerCase()}
              onClick={() => setPair(q.address.toLowerCase())}
              className="inline-flex items-center gap-1.5"
              title={`${q.symbol} on ${NETWORKS[q.net].name}`}
            >
              {network === "all" && !q.native && <ChainLogo chainId={NETWORKS[q.net].chain.id} size={11} />}
              <QuoteLogo address={q.logoKey} symbol={q.symbol} size={13} />
              {q.symbol}
            </button>
          ))}
        </div>
      </div>

      {initial && (
        <p className="mt-4 text-[13px] text-ink-3">
          Results for <span className="text-ink">&ldquo;{initial}&rdquo;</span> ·{" "}
          <Link href="/explore" onClick={() => setInput("")} className="text-brand-ink hover:underline">
            clear
          </Link>
        </p>
      )}

      {view === "grid" ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {launches.isPending && Array.from({ length: 9 }, (_, i) => <CoinCardSkeleton key={i} />)}
          {list.map((l) => (
            <CoinCard key={l.tokenAddress} launch={l} quotes={allQuotes} market={mk(l.poolId)} />
          ))}
        </div>
      ) : (
        <div className="scroll-x mt-6 border border-line">
          <table className="w-full min-w-[860px] text-[13px]">
            <thead className="bg-panel text-left text-[12px] text-ink-3">
              <tr>
                <th className="px-4 py-3 font-semibold">Coin</th>
                <th className="px-4 py-3 font-semibold">Chain / pair</th>
                <th className="px-4 py-3 text-right font-semibold">Price</th>
                <th className="px-4 py-3 text-right font-semibold">Market cap</th>
                <th className="px-4 py-3 text-right font-semibold">Vol 24h</th>
                <th className="px-4 py-3 text-right font-semibold">24h</th>
                <th className="px-4 py-3 text-right font-semibold">Txns 24h</th>
                <th className="px-4 py-3 text-right font-semibold">Age</th>
              </tr>
            </thead>
            <tbody>
              {launches.isPending && (
                <tr>
                  <td colSpan={8} className="p-4">
                    <div className="skeleton h-24" />
                  </td>
                </tr>
              )}
              {list.map((l) => {
                const m = marketOf(l, mk(l.poolId));
                const q = quoteMeta(l.quoteAddress, allQuotes);
                return (
                  <tr key={l.tokenAddress} className="border-t border-line bg-bg/40 transition-colors hover:bg-panel">
                    <td className="px-4 py-3">
                      <Link href={coinHref(l.tokenAddress, l.net)} className="flex items-center gap-3">
                        <CoinAvatar token={l.tokenAddress} symbol={l.symbol} size={32} net={l.net} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-ink">{l.name}</span>
                          <span className="flex gap-2 text-[11px] text-ink-3">
                            ${l.symbol} <DeadAddress address={l.tokenAddress} />
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-ink-2" title={NETWORKS[l.net].name}>
                        <ChainLogo chainId={NETWORKS[l.net].chain.id} size={14} />
                        <QuoteLogo address={q.logoKey} symbol={q.symbol} size={14} />
                        {q.symbol}
                      </span>
                    </td>
                    <td className="num px-4 py-3 text-right">{m.price != null ? <NumText value={`$${formatNumber(m.price, { sig: 3, maxDecimals: 4 })}`} /> : "—"}</td>
                    <td className="num px-4 py-3 text-right">{formatUsd(m.mcap) ?? "—"}</td>
                    <td className="num px-4 py-3 text-right">{formatUsd(m.vol) ?? "$0"}</td>
                    <td className="px-4 py-3 text-right">
                      <ChangeText value={m.change} />
                    </td>
                    <td className="num px-4 py-3 text-right text-ink-2">{m.txns ?? "—"}</td>
                    <td className="num px-4 py-3 text-right text-ink-3">{timeAgo(deployedSeconds(l))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {launches.isSuccess && list.length === 0 && (
        <div className="tomb mt-6 p-10 text-center text-ink-2">
          Nothing buried here yet. <Link href="/launch" className="text-brand-ink hover:underline">Launch a coin.</Link>
        </div>
      )}
      {launches.isError && <p className="mt-4 text-[13px] text-down">Bankr&apos;s index didn&apos;t answer. Retrying…</p>}
      {launches.data?.incomplete && <IndexBehind />}
    </div>
  );
}

function ViewToggle({ view, setView, className = "" }: { view: "grid" | "table"; setView: (v: "grid" | "table") => void; className?: string }) {
  return (
    <div className={`seg shrink-0 ${className}`} role="group" aria-label="View">
      <button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")} aria-label="Cards">
        <LayoutGrid className="size-4" />
      </button>
      <button type="button" aria-pressed={view === "table"} onClick={() => setView("table")} aria-label="Table">
        <Rows3 className="size-4" />
      </button>
    </div>
  );
}
