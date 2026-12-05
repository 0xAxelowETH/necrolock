"use client";

import { TokenBNB, TokenDEGEN, TokenETH, TokenTOSHI, TokenUSDC, TokenUSDT } from "@web3icons/react";
import { useState } from "react";

import { quoteMeta } from "@/lib/quote-assets";

const ICONS = { ETH: TokenETH, USDC: TokenUSDC, DEGEN: TokenDEGEN, TOSHI: TokenTOSHI, BNB: TokenBNB, USDT: TokenUSDT };

/**
 * Official logo of a quote asset: @web3icons brand mark when available, otherwise the official
 * image (CoinGecko / Coinbase equity icon), otherwise a lettered avatar.
 */
export function QuoteLogo({
  address,
  symbol,
  size = 18,
  className = "",
}: {
  address: string;
  symbol?: string;
  size?: number;
  className?: string;
}) {
  const meta = quoteMeta(address, { symbol });
  const [failed, setFailed] = useState(false);
  if (meta.icon) {
    const Icon = ICONS[meta.icon];
    return (
      <span aria-hidden="true" className={`inline-flex shrink-0 ${className}`}>
        <Icon variant="branded" size={size} />
      </span>
    );
  }
  if (meta.logoUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/pair-logo/${meta.address.toLowerCase()}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full bg-white object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-surface-3 font-mono font-bold text-ink-2 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {(meta.symbol || "?").slice(0, 2)}
    </span>
  );
}

/** Logo + symbol chip used in pair badges and trade inputs. */
export function QuoteChip({ address, symbol, size = 16 }: { address: string; symbol?: string; size?: number }) {
  const meta = quoteMeta(address, { symbol });
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono font-semibold">
      <QuoteLogo address={address} symbol={symbol} size={size} />
      {symbol ?? meta.symbol}
    </span>
  );
}
