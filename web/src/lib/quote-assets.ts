import { getAddress, zeroAddress, type Address } from "viem";

/**
 * Quote assets new tokens can be paired with (Base mainnet addresses, checked against the chain).
 * The live list of pairs comes from Bankr's settings on chain;
 * this registry only adds names, grouping and official logos. Unknown quotes (e.g. on a
 * testnet) fall back to their on-chain symbol and a lettered avatar.
 */
export type QuoteKind = "native" | "stable" | "crypto" | "meme" | "stock";

export type QuoteMeta = {
  address: Address;
  symbol: string;
  name: string;
  kind: QuoteKind;
  decimals: number;
  /** Official brand mark from @web3icons/react, when it has one. */
  icon?: "ETH" | "USDC" | "DEGEN" | "TOSHI" | "BNB" | "USDT";
  /** Official logo image URL (CoinGecko / Coinbase equity icons) otherwise. */
  logoUrl?: string;
};

export const KIND_LABEL: Record<QuoteKind, string> = {
  native: "Native",
  stable: "Stablecoins",
  crypto: "Crypto",
  meme: "Base memes",
  stock: "Tokenized stocks (Coinbase)",
};
export const KIND_ORDER: QuoteKind[] = ["native", "stable", "crypto", "meme", "stock"];

const COINBASE_ICON = "https://metadata.coinbase.com/equity_icons/";
const stock = (symbol: string, name: string, address: Address, icon: string): QuoteMeta => ({
  address: getAddress(address),
  symbol,
  name,
  kind: "stock",
  decimals: 8,
  logoUrl: icon.startsWith("https://") ? icon : `${COINBASE_ICON}${icon}.png`,
});

export const QUOTE_ASSETS: QuoteMeta[] = [
  { address: zeroAddress, symbol: "ETH", name: "Ether", kind: "native", decimals: 18, icon: "ETH" },
  { address: getAddress("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"), symbol: "USDC", name: "USD Coin", kind: "stable", decimals: 6, icon: "USDC" },
  {
    address: getAddress("0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf"),
    symbol: "cbBTC",
    name: "Coinbase Wrapped BTC",
    kind: "crypto",
    decimals: 8,
    logoUrl: "https://coin-images.coingecko.com/coins/images/40143/large/cbbtc.webp",
  },
  {
    address: getAddress("0x22aF33FE49fD1Fa80c7149773dDe5890D3c76F3b"),
    symbol: "BNKR",
    name: "BankrCoin",
    kind: "crypto",
    decimals: 18,
    logoUrl: "https://coin-images.coingecko.com/coins/images/52626/large/bankr-static.png",
  },
  { address: getAddress("0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed"), symbol: "DEGEN", name: "Degen", kind: "meme", decimals: 18, icon: "DEGEN" },
  {
    address: getAddress("0x532f27101965dd16442E59d40670FaF5eBB142E4"),
    symbol: "BRETT",
    name: "Brett",
    kind: "meme",
    decimals: 18,
    logoUrl: "https://coin-images.coingecko.com/coins/images/35529/large/1000050750.png",
  },
  { address: getAddress("0xAC1Bd2486aAf3B5C0fc3Fd868558b082a531B2B4"), symbol: "TOSHI", name: "Toshi", kind: "meme", decimals: 18, icon: "TOSHI" },
  // BNB Chain (launchpad #1): the pairs Bankr lists there. Its USDT and USDC have 18 decimals.
  { address: getAddress("0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c"), symbol: "BNB", name: "BNB", kind: "native", decimals: 18, icon: "BNB" },
  { address: getAddress("0x55d398326f99059fF775485246999027B3197955"), symbol: "USDT", name: "Tether USD", kind: "stable", decimals: 18, icon: "USDT" },
  { address: getAddress("0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d"), symbol: "USDC", name: "USD Coin", kind: "stable", decimals: 18, icon: "USDC" },
  // Robinhood Chain: WETH is paid as ETH (logo keyed by the zero address, like Base); USDG has 6 decimals.
  {
    address: getAddress("0x5fc5360d0400a0fd4f2af552add042d716f1d168"),
    symbol: "USDG",
    name: "Global Dollar",
    kind: "stable",
    decimals: 6,
    logoUrl: "https://coin-images.coingecko.com/coins/images/51281/large/GDN_USDG_Token_200x200.png",
  },
  // Arbitrum: WETH is paid as ETH (logo keyed by the zero address); native USDC has 6 decimals.
  { address: getAddress("0xaf88d065e77c8cC2239327C5EDb3A432268e5831"), symbol: "USDC", name: "USD Coin", kind: "stable", decimals: 6, icon: "USDC" },
  // Coinbase tokenized stocks (B20). Icons: official Coinbase equity icons from api.coinbase.com/v1/tokenized-stocks.
  stock("GOOGLc", "Alphabet", "0xb2000000000000000000002D0BA3164cc74f58B7", "https://coin-images.coingecko.com/coins/images/102175598/large/goog_200x200.png"),
  stock("NVDAc", "NVIDIA", "0xb20000000000000000000078ee7ce2fE4908108C", "https://coin-images.coingecko.com/coins/images/102175596/large/nvda_200x200.png"),
  stock("METAc", "Meta Platforms", "0xb2000000000000000000008bC8786B856E61707C", "https://coin-images.coingecko.com/coins/images/102175599/large/meta_200x200.png"),
  stock("SPCXc", "SpaceX", "0xb2000000000000000000007b9fcbd005511aCBd5", "https://coin-images.coingecko.com/coins/images/102178284/large/spcx-200.png"),
  stock("AMZNc", "Amazon", "0xb200000000000000000000d9192b6B456483C2E8", "https://coin-images.coingecko.com/coins/images/102178280/large/amzn-200.png"),
  stock("TSLAc", "Tesla", "0xb2000000000000000000001e800a7f5189430cD0", "https://coin-images.coingecko.com/coins/images/102178285/large/tsla-200.png"),
  stock("SNDKc", "Sandisk", "0xb200000000000000000000397293Cb8cda9a10c5", "https://coin-images.coingecko.com/coins/images/102178283/large/sndk-200.png"),
  stock("AAPLc", "Apple", "0xb200000000000000000000C2e324d24d7eEcd1fb", "https://coin-images.coingecko.com/coins/images/102175597/large/aapl_200x200.png"),
  stock("MSTRc", "Strategy", "0xb2000000000000000000004884b426556b92883d", "https://coin-images.coingecko.com/coins/images/102178282/large/mstr-200.png"),
  stock("MSFTc", "Microsoft", "0xB200000000000000000000Ab99cFa739E253872B", "https://coin-images.coingecko.com/coins/images/102178281/large/msft-200.png"),
  stock("ANTc", "Anthropic", "0xb20000000000000000000016e38FD364d271Ba28", "https://coin-images.coingecko.com/coins/images/102180335/large/ANTc-official.png"),
  stock("CRCLc", "Circle", "0xB20000000000000000000019f6E7C675b73C2e4D", "https://coin-images.coingecko.com/coins/images/102179169/large/CRCLc-icon-200.png"),
  stock("INTCc", "Intel", "0xB2000000000000000000004AFF16039bA04bdFBc", "https://coin-images.coingecko.com/coins/images/102179182/large/cc2d84b704e34b83b5fc1f3b0e89c67e5ccc9142e666a50a5cbde261cf09e2aa.png"),
  stock("TTWOc", "Take-Two Interactive", "0xB200000000000000000000f720C26062Bc3067Da", "https://coin-images.coingecko.com/coins/images/102179263/large/TTWOc-icon-200.png"),
];

const BY_ADDRESS = new Map(QUOTE_ASSETS.map((q) => [q.address.toLowerCase(), q]));
const BY_SYMBOL = new Map(QUOTE_ASSETS.map((q) => [q.symbol.toLowerCase(), q]));

/** Registry entry for a quote, or a generic one built from what the chain reports. */
export function quoteMeta(address: string, fallback?: { symbol?: string; decimals?: number }): QuoteMeta {
  const known = BY_ADDRESS.get(address.toLowerCase());
  if (known) return known;
  // Testnet deployments of a known asset (e.g. Base Sepolia USDC): same branding, chain-reported decimals.
  const twin = fallback?.symbol ? BY_SYMBOL.get(fallback.symbol.toLowerCase()) : undefined;
  if (twin) return { ...twin, address: address as Address, decimals: fallback?.decimals ?? twin.decimals };
  return {
    address: address as Address,
    symbol: fallback?.symbol ?? "?",
    name: fallback?.symbol ?? "Unknown asset",
    kind: address.toLowerCase() === zeroAddress ? "native" : "crypto",
    decimals: fallback?.decimals ?? 18,
  };
}

export const isNativeQuote = (address: string) => address.toLowerCase() === zeroAddress;
