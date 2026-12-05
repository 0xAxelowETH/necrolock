"use client";

import { Check, Copy, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Hex } from "viem";

import { BaseLogo, BrandLogo } from "@/components/brand-icons";
import { CoinAvatar } from "./coin-avatar";
import { formatNumber, formatUsd } from "@/lib/format";
import { usePoolMarket } from "@/lib/gecko";
import { officialToken as T } from "@/lib/site";
import { NumText } from "./num-text";

const LINK_BTN = "btn btn-ghost btn-lg btn-cut gap-1.5 px-2 text-[13px] sm:px-5 sm:text-[15px]";

/** The $NECRO panel: contract to copy, live market numbers and where to buy it. */
export function OfficialToken({ id, className = "" }: { id?: string; className?: string }) {
  const market = usePoolMarket(T.poolId as Hex);
  const m = market.data;
  const indexing = !market.isPending && m?.priceUsd == null;
  const [copied, setCopied] = useState(false);

  const copy = () =>
    void navigator.clipboard.writeText(T.address).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });

  return (
    <section id={id} aria-labelledby="official-token" className={`tomb scroll-mt-20 p-5 sm:p-7 ${className}`}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
          <CoinAvatar token={T.address} symbol={T.symbol} size={56} rounded="rounded-md" />
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-ink">
              <ShieldCheck className="size-4" aria-hidden="true" /> Official Necrolock token
            </p>
            <h2 id="official-token" className="headline mt-1 text-[34px] sm:text-[40px]">
              {T.name} <span className="text-ink-3">${T.symbol}</span>
            </h2>
            <button type="button" onClick={copy} title="Copy contract address" className="mt-2 inline-flex max-w-full items-center gap-2 border border-line bg-bg px-3 py-2 text-left text-ink-2 hover:border-line-strong hover:text-ink">
              <span className="num text-[12px] break-all sm:text-[13px]">{T.address}</span>
              {copied ? <Check className="size-4 shrink-0 text-brand" /> : <Copy className="size-4 shrink-0" />}
              <span className="sr-only">{copied ? "Copied" : "Copy contract address"}</span>
            </button>
            <p className="mt-3 max-w-lg text-[13px] leading-relaxed text-ink-3">
              Launched on Necrolock itself (NecroLock #4, its launchpad on Bankr, on Base), so it plays by the same rules as every coin here. This is the only token run by Necrolock: check the contract before you buy.
            </p>
          </div>
        </div>

        <div>
          <dl className="grid grid-cols-3 border border-line bg-bg/60">
            <Cell label="Price" value={m?.priceUsd != null ? `$${formatNumber(m.priceUsd, { sig: 3, maxDecimals: 4 })}` : market.isPending ? "…" : "—"} />
            <Cell label="Market cap" value={formatUsd(m?.marketCapUsd ?? undefined) ?? (market.isPending ? "…" : "—")} />
            <Cell label="Volume 24h" value={indexing ? "—" : (formatUsd(m?.volume24hUsd) ?? (market.isPending ? "…" : "$0"))} />
          </dl>
          {indexing && <p className="mt-2 text-[12px] text-ink-3">Market data shows up once GeckoTerminal indexes the first trades.</p>}
          {/* Phones: Buy across the full width, then the three links in one row. */}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
            <Link href={`/token/${T.address}`} className="btn btn-primary btn-lg btn-cut col-span-3">
              Buy ${T.symbol}
            </Link>
            <a href={T.bankrUrl} target="_blank" rel="noreferrer noopener" className={LINK_BTN}>
              <BrandLogo name="bankr" size={18} /> Bankr
            </a>
            <a href={T.gecko} target="_blank" rel="noreferrer noopener" className={LINK_BTN}>
              <BrandLogo name="geckoterminal" size={18} /> Chart
            </a>
            <a href={T.basescan} target="_blank" rel="noreferrer noopener" className={LINK_BTN}>
              <BaseLogo size={18} /> BaseScan
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-line px-3 py-2.5 last:border-r-0">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="num mt-0.5 text-[15px] font-semibold">
        <NumText value={value} />
      </dd>
    </div>
  );
}
