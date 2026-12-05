import type { Address, Chain } from "viem";
import { arbitrum, base, bsc, robinhood } from "viem/chains";

/**
 * The networks Necrolock runs on. Each has its own launchpad on Bankr's contracts there: #4 on Base, #1 on BNB Chain
 * (registered 2026-11-30, same rules), #4 on Robinhood Chain (registered 2026-12-02, same rules), #1 on Arbitrum (registered 2026-12-03, same rules). Every coin address
 * ends in …dead on all of them.
 */
export type Net = "base" | "bnb" | "robinhood" | "arbitrum";
export const NETS: readonly Net[] = ["base", "bnb", "robinhood", "arbitrum"];

export type NetworkInfo = {
  key: Net;
  name: string;
  chain: Chain;
  /** Our launchpad id on this network's Bankr registry. */
  padId: bigint;
  /** GeckoTerminal's network id. */
  gecko: string;
  /** DexScreener's chain id. */
  dexscreener: string;
  explorer: string;
  explorerName: string;
  native: { symbol: string; name: string };
  /** The wrapped native token: the default pair, paid and received as the native coin. */
  wrapped: Address;
  universalRouter: Address;
  v4Quoter: Address;
  /** Public RPC: the browser's fallback after /api/rpc, and the server's when no provider RPC is set. */
  publicRpc: string;
};

export const NETWORKS: Record<Net, NetworkInfo> = {
  base: {
    key: "base",
    name: "Base",
    chain: base,
    padId: 4n,
    gecko: "base",
    dexscreener: "base",
    explorer: "https://basescan.org",
    explorerName: "BaseScan",
    native: { symbol: "ETH", name: "Ether" },
    wrapped: "0x4200000000000000000000000000000000000006",
    universalRouter: "0x6fF5693b99212Da76ad316178A184AB56D299b43",
    v4Quoter: "0x0d5e0f971ed27fbff6c2837bf31316121532048d",
    // Not mainnet.base.org: it caps at 25 calls a second, so the site's batched reads come back 429.
    publicRpc: "https://base-rpc.publicnode.com",
  },
  bnb: {
    key: "bnb",
    name: "BNB Chain",
    chain: bsc,
    padId: 1n,
    gecko: "bsc",
    dexscreener: "bsc",
    explorer: "https://bscscan.com",
    explorerName: "BscScan",
    native: { symbol: "BNB", name: "BNB" },
    wrapped: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
    // Uniswap v4 on BNB Chain; checked 2026-11-30 with a quote and a router buy simulated on $POD's pool.
    universalRouter: "0x1906c1d672b88cd1b9ac7593301ca990f94eae07",
    v4Quoter: "0x9f75dd27d6664c475b90e105573e550ff69437b0",
    publicRpc: "https://bsc-rpc.publicnode.com",
  },
  robinhood: {
    key: "robinhood",
    name: "Robinhood Chain",
    chain: robinhood,
    padId: 4n,
    gecko: "robinhood",
    dexscreener: "robinhood",
    explorer: "https://robinhoodchain.blockscout.com",
    explorerName: "Blockscout",
    native: { symbol: "ETH", name: "Ether" },
    wrapped: "0x0bd7d308f8e1639fab988df18a8011f41eacad73",
    // Uniswap v4 on Robinhood Chain (Uniswap's deployment list; code checked on chain 2026-12-02).
    universalRouter: "0x8876789976decbfcbbbe364623c63652db8c0904",
    v4Quoter: "0x8dc178efb8111bb0973dd9d722ebeff267c98f94",
    publicRpc: "https://rpc.mainnet.chain.robinhood.com",
  },
  arbitrum: {
    key: "arbitrum",
    name: "Arbitrum",
    chain: arbitrum,
    padId: 1n,
    gecko: "arbitrum",
    dexscreener: "arbitrum",
    explorer: "https://arbiscan.io",
    explorerName: "Arbiscan",
    native: { symbol: "ETH", name: "Ether" },
    wrapped: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
    // Uniswap v4 on Arbitrum (Uniswap's deployment list; code checked on chain 2026-12-03).
    universalRouter: "0xa51afafe0263b40edaef0df8781ea9aa03e381a3",
    v4Quoter: "0x3972c00f7ed4885e145823eb7c655375d275a1c5",
    publicRpc: "https://arbitrum-one-rpc.publicnode.com",
  },
};

export const isNet = (v: unknown): v is Net => typeof v === "string" && (NETS as readonly string[]).includes(v);
/** The network a `?chain=` value names; Base when it names none. */
export const netFrom = (v: string | null | undefined): Net => (isNet(v) ? v : "base");
export const netOfChainId = (id: number | undefined): Net | undefined => NETS.find((n) => NETWORKS[n].chain.id === id);

/** A coin's page: Base coins keep the plain URL, other networks add `?chain=`. */
export const coinHref = (token: string, net: Net = "base") => (net === "base" ? `/token/${token}` : `/token/${token}?chain=${net}`);
export const explorerTokenUrl = (net: Net, token: string) => `${NETWORKS[net].explorer}/token/${token}`;
export const explorerTxUrl = (net: Net, hash: string) => `${NETWORKS[net].explorer}/tx/${hash}`;
export const explorerAddressUrl = (net: Net, address: string) => `${NETWORKS[net].explorer}/address/${address}`;
export const geckoPoolUrl = (net: Net, poolId: string) => `https://www.geckoterminal.com/${NETWORKS[net].gecko}/pools/${poolId}`;

/**
 * Extra headers for a server-side RPC call. Alchemy keys with a domain allowlist only answer requests carrying an
 * allowed Origin, and server requests carry none: send necrolock.fun, the domain on our key's allowlist. Other providers get nothing extra.
 */
export function rpcHeaders(url: string): Record<string, string> {
  return /\.alchemy\.com\//.test(url) ? { origin: "https://necrolock.fun" } : {};
}
