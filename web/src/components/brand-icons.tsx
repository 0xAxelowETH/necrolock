"use client";

import {
  ExchangeUniswap,
  NetworkArbitrumOne,
  NetworkBase,
  NetworkBaseSepolia,
  NetworkBinanceSmartChain,
  NetworkRobinhood,
  NetworkEthereum,
  NetworkOptimism,
  TokenBNB,
  TokenETH,
  WalletCoinbase,
  WalletMetamask,
  WalletRabby,
  WalletWalletConnect,
} from "@web3icons/react";
import type { ComponentType } from "react";

/**
 * Official brand marks (via @web3icons, MIT) for the chains, tokens, DEX and wallets the app
 * talks to. Decorative: every use sits next to a text label, so they are hidden from screen readers.
 */
/** tile: the brand's own app-icon look, the mark on its official background colour, in a rounded square. */
type IconProps = { size?: number; className?: string; tile?: boolean };
type Web3Icon = ComponentType<{ variant?: "branded" | "mono" | "background"; size?: number; className?: string }>;

function render(Icon: Web3Icon, { size = 16, className = "", tile = false }: IconProps) {
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 ${tile ? "overflow-hidden rounded-[5px]" : ""} ${className}`}>
      <Icon variant={tile ? "background" : "branded"} size={size} />
    </span>
  );
}

const CHAIN_ICONS: Record<number, Web3Icon> = {
  8453: NetworkBase,
  56: NetworkBinanceSmartChain,
  4663: NetworkRobinhood,
  84532: NetworkBaseSepolia,
  1: NetworkEthereum,
  42161: NetworkArbitrumOne,
  10: NetworkOptimism,
};

export function ChainLogo({ chainId, ...props }: IconProps & { chainId: number }) {
  const Icon = CHAIN_ICONS[chainId];
  if (!Icon) {
    // Local dev chain: no brand, a neutral dot of the same size.
    const size = props.size ?? 16;
    return (
      <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center ${props.className ?? ""}`}>
        <span className="rounded-full bg-ink-3" style={{ width: size * 0.6, height: size * 0.6 }} />
      </span>
    );
  }
  return render(Icon, props);
}

export const EthLogo = (props: IconProps) => render(TokenETH, props);
export const BnbLogo = (props: IconProps) => render(TokenBNB, props);
/** The native coin's mark on a chain: BNB on BNB Chain, ETH elsewhere. */
export const NativeLogo = ({ chainId, ...props }: IconProps & { chainId?: number }) => render(chainId === 56 ? TokenBNB : TokenETH, props);
export const UniswapLogo = (props: IconProps) => render(ExchangeUniswap, props);
export const BaseLogo = (props: IconProps) => render(NetworkBase, props);

/**
 * Official logos without an @web3icons mark. Bankr's comes through /api/brand-logo (CoinGecko's image host);
 * GeckoTerminal refuses server fetches, so the browser loads its icon from the source. BaseScan blocks hotlinking
 * entirely, so its links use the Base mark (it is Base's explorer).
 */
const BRAND_SRC = {
  bankr: "/api/brand-logo/bankr",
  geckoterminal: "https://www.geckoterminal.com/apple-touch-icon.png",
} as const;

export function BrandLogo({ name, size = 16, className = "", tile = false }: IconProps & { name: keyof typeof BRAND_SRC }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={BRAND_SRC[name]}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={(e) => (e.currentTarget.style.display = "none")}
      className={`inline-block shrink-0 ${tile ? "rounded-[5px] object-cover" : "rounded-[3px] object-contain"} ${className}`}
    />
  );
}

/** The X mark. */
export function XLogo({ size = 14, className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`shrink-0 fill-current ${className}`}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function TelegramLogo({ size = 14, className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`shrink-0 fill-current ${className}`}>
      <path d="M21.94 4.3 18.7 19.6c-.24 1.07-.88 1.34-1.78.83l-4.93-3.63-2.38 2.29c-.26.26-.48.48-.99.48l.35-5.02 9.14-8.26c.4-.35-.09-.55-.62-.2L6.2 13.2 1.33 11.68c-1.06-.33-1.08-1.06.22-1.57L20.6 2.77c.88-.33 1.65.2 1.34 1.53z" />
    </svg>
  );
}

const WALLET_ICONS = {
  base: NetworkBase, // Base Account is the Base app's own wallet
  walletconnect: WalletWalletConnect,
  metamask: WalletMetamask,
  coinbase: WalletCoinbase,
  rabby: WalletRabby,
} satisfies Record<string, Web3Icon>;

export function WalletLogo({ wallet, ...props }: IconProps & { wallet: keyof typeof WALLET_ICONS }) {
  return render(WALLET_ICONS[wallet], props);
}
