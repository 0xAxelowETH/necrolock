/**
 * Necrolock runs on Bankr's Launch SDK: every coin launches on launchpad #4 (our pad, registered with Bankr's
 * 0.01 ETH bond) on Base mainnet, and every list, price and fee is read from Bankr's contracts and index.
 * Trades go through Uniswap's Universal Router straight into the coin's Bankr v4 pool.
 */
import { createLaunchClient, readExtSwapGasHeadroom, SWAP_GAS_HEADROOM, type IndexedLaunch, type LaunchClient } from "@bankr/launch-sdk";
import {
  createPublicClient,
  encodeAbiParameters,
  encodePacked,
  fallback,
  http,
  keccak256,
  parseAbi,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
  zeroAddress,
} from "viem";
import { hiddenTokens } from "./config";
import { NETWORKS, rpcHeaders, type Net } from "./networks";

export type { IndexedLaunch };
export type { Net };

/** Our launchpad on Base (BNB Chain: NETWORKS.bnb.padId). */
export const PAD_ID = NETWORKS.base.padId;
/** Every coin on the pad ends in this suffix (set on chain with setVanity). */
export const VANITY = "dead";

// In the browser every read goes through our own /api/rpc proxy (provider RPC domains can be blocked by ISPs, and the
// key stays server-side), falling back to the network's public RPC. On the server: BASE_RPC_URL / BSC_RPC_URL, else
// the public RPC.
const SERVER_RPC: Record<Net, string | undefined> = { base: process.env.BASE_RPC_URL, bnb: process.env.BSC_RPC_URL, robinhood: process.env.ROBINHOOD_RPC_URL, arbitrum: process.env.ARBITRUM_RPC_URL };
export function transportFor(net: Net) {
  const pub = NETWORKS[net].publicRpc;
  if (typeof window === "undefined") {
    const url = SERVER_RPC[net] || pub;
    return http(url, { batch: true, fetchOptions: { headers: rpcHeaders(url) } });
  }
  const proxy = `${window.location.origin}/api/rpc${net === "base" ? "" : `?chain=${net}`}`;
  return fallback([http(proxy, { batch: true }), http(pub, { batch: true })], { retryCount: 1 });
}

export const WETH: Address = NETWORKS.base.wrapped;
export const UNIVERSAL_ROUTER: Address = NETWORKS.base.universalRouter;
export const V4_QUOTER: Address = NETWORKS.base.v4Quoter;
/** Permit2 sits at the same address on every network. */
export const PERMIT2: Address = "0x000000000022D473030F116dDEE9F6B43aC78BA3";
/** Bankr's pools use a dynamic fee flag; the hook charges the real fee. */
const DYNAMIC_FEE = 0x800000;
const TICK_SPACINGS = [200, 60, 10, 100, 1] as const;

const publicClients = new Map<Net, PublicClient>();
/** A read client for one network (cached). */
export function publicClientOf(net: Net = "base"): PublicClient {
  let c = publicClients.get(net);
  if (!c) publicClients.set(net, (c = createPublicClient({ chain: NETWORKS[net].chain, transport: transportFor(net) }) as PublicClient));
  return c;
}
export const basePublicClient = publicClientOf("base");

/**
 * Our ERC-8021 builder code, registered to the "necrolock" builder on Bankr. Appended to every launch's calldata so
 * Bankr's index credits launches made through Necrolock (from any wallet) to us, at its unverified `code` tier.
 */
export const BUILDER_CODES = ["necrolock"];

const readClients = new Map<Net, LaunchClient<"base">>();
/** A read-only client (no wallet) for one network: index, launch info, pad settings, fees; also builds agent launch transactions. */
export function bankrRead(net: Net = "base"): LaunchClient<"base"> {
  let c = readClients.get(net);
  if (!c) readClients.set(net, (c = createLaunchClient({ chain: net, publicClient: publicClientOf(net), builderCodes: BUILDER_CODES } as never) as LaunchClient<"base">));
  return c;
}

/** A client that sends from the connected wallet (launches) on one network. `api` makes its launch() register each launch. */
export function bankrWrite(walletClient: WalletClient, net: Net = "base"): LaunchClient<"base"> {
  return createLaunchClient({ chain: net, publicClient: publicClientOf(net), walletClient, api: {}, builderCodes: BUILDER_CODES } as never) as LaunchClient<"base">;
}

const REGISTER_CONFIRMATIONS = 5;
const REGISTER_WAIT_MS = 120_000;

/**
 * Registers a sent launch with Bankr's index (POST /launches/register), the way the SDK's launch() does with `api`.
 * Bankr takes a registration only once the transaction has 5 confirmations and answers "not yet" before that, so this
 * waits for them, then retries for up to 2 minutes. Without it a launch reaches the index only through Bankr's indexer
 * at full depth (~20 blocks on Base). Our launches called register right after the receipt (1 confirmation), so it
 * always failed, silently; third-party pads that register get their logo, website and X shown on bankr.bot
 * (2026-12-04), ours never did. Best effort: resolves false on a timeout or refusal, never throws.
 */
export async function registerLaunch(net: Net, hash: Hex): Promise<boolean> {
  const deadline = Date.now() + REGISTER_WAIT_MS;
  try {
    await publicClientOf(net).waitForTransactionReceipt({ hash, confirmations: REGISTER_CONFIRMATIONS, timeout: REGISTER_WAIT_MS });
  } catch {
    return false;
  }
  for (let wait = 2_000; Date.now() < deadline; wait = Math.min(wait * 2, 15_000)) {
    try {
      const res = await bankrRead(net).index.register(hash);
      console.info(`[bankr] registered ${net} launch ${hash}`, res);
      return true;
    } catch (e) {
      console.warn(`[bankr] register ${net} ${hash}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  return false;
}

/** Newest launches on our pad on one network, hidden ones included (Bankr hides every SDK launch from its default list). */
export async function listPadLaunches(opts: { q?: string; limit?: number; cursor?: string; launcher?: Address; net?: Net } = {}) {
  const net = opts.net ?? "base";
  const page = await bankrRead(net).index.launches({
    launchpad: NETWORKS[net].padId,
    visibility: "all",
    attribution: "all",
    limit: opts.limit ?? 50,
    ...(opts.q ? { q: opts.q } : {}),
    ...(opts.cursor ? { cursor: opts.cursor } : {}),
    ...(opts.launcher ? { launcher: opts.launcher } : {}),
  });
  // Our test launches and moderated coins stay off every list (home, explore, ticker, portfolio, agent API).
  return { ...page, launches: page.launches.filter((l) => !hiddenTokens.has(l.tokenAddress.toLowerCase())) };
}

// ── Pool key ─────────────────────────────────────────────────────────────────

export type PoolKey = { currency0: Address; currency1: Address; fee: number; tickSpacing: number; hooks: Address };

const poolKeyAbi = [
  { type: "address" },
  { type: "address" },
  { type: "uint24" },
  { type: "int24" },
  { type: "address" },
] as const;

/** Rebuilds a Bankr pool's key from its id: currencies sorted, the dynamic fee, the hook, and the tick spacing that hashes to `poolId`. */
export function poolKeyFor(info: { token: Address; quote: Address; hook: Address; poolId: Hex }): PoolKey {
  const [currency0, currency1] = BigInt(info.token) < BigInt(info.quote) ? [info.token, info.quote] : [info.quote, info.token];
  for (const tickSpacing of TICK_SPACINGS) {
    const id = keccak256(encodeAbiParameters(poolKeyAbi, [currency0, currency1, DYNAMIC_FEE, tickSpacing, info.hook]));
    if (id.toLowerCase() === info.poolId.toLowerCase()) return { currency0, currency1, fee: DYNAMIC_FEE, tickSpacing, hooks: info.hook };
  }
  throw new Error("Could not rebuild this pool's key.");
}

// ── Quotes and swaps (Uniswap Universal Router → v4 pool) ────────────────────

const keyComponents = [
  { name: "currency0", type: "address" },
  { name: "currency1", type: "address" },
  { name: "fee", type: "uint24" },
  { name: "tickSpacing", type: "int24" },
  { name: "hooks", type: "address" },
] as const;

export const quoterAbi = [
  {
    type: "function",
    name: "quoteExactInputSingle",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "params",
        type: "tuple",
        components: [
          { name: "poolKey", type: "tuple", components: keyComponents },
          { name: "zeroForOne", type: "bool" },
          { name: "exactAmount", type: "uint128" },
          { name: "hookData", type: "bytes" },
        ],
      },
    ],
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "gasEstimate", type: "uint256" },
    ],
  },
] as const;

export const routerAbi = parseAbi(["function execute(bytes commands, bytes[] inputs, uint256 deadline) payable"]);
export const permit2Abi = parseAbi([
  "function allowance(address owner, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)",
  "function approve(address token, address spender, uint160 amount, uint48 expiration)",
]);

/** Expected output for `amountIn` of `tokenIn` (the coin or its quote). */
export async function quoteSwap(key: PoolKey, tokenIn: Address, amountIn: bigint, net: Net = "base"): Promise<bigint> {
  const zeroForOne = key.currency0.toLowerCase() === tokenIn.toLowerCase();
  const { result } = await publicClientOf(net).simulateContract({
    address: NETWORKS[net].v4Quoter,
    abi: quoterAbi,
    functionName: "quoteExactInputSingle",
    args: [{ poolKey: key, zeroForOne, exactAmount: amountIn, hookData: "0x" }],
  });
  return result[0];
}

const ADDRESS_THIS: Address = "0x0000000000000000000000000000000000000002";
const MSG_SENDER: Address = "0x0000000000000000000000000000000000000001";
const OPEN_DELTA = 0n;

const swapParamsAbi = [
  {
    type: "tuple",
    components: [
      { name: "poolKey", type: "tuple", components: keyComponents },
      { name: "zeroForOne", type: "bool" },
      { name: "amountIn", type: "uint128" },
      { name: "amountOutMinimum", type: "uint128" },
      { name: "hookData", type: "bytes" },
    ],
  },
] as const;

/** Whether `a` is a network's wrapped native token (WETH on Base and Robinhood Chain, WBNB on BNB Chain). */
const isWrapped = (a: Address) => Object.values(NETWORKS).some((n) => n.wrapped.toLowerCase() === a.toLowerCase());
const isWeth = isWrapped;

/**
 * Universal Router call for an exact-input swap in a Bankr pool. WETH is paid and received as native ETH (wrapped
 * and unwrapped by the router); any other input is pulled from the sender through Permit2 (see `needsPermit2`).
 */
export function buildSwap(key: PoolKey, tokenIn: Address, tokenOut: Address, amountIn: bigint, minOut: bigint, net: Net = "base") {
  const wrapped = NETWORKS[net].wrapped;
  const zeroForOne = key.currency0.toLowerCase() === tokenIn.toLowerCase();
  const swap = encodeAbiParameters(swapParamsAbi, [{ poolKey: key, zeroForOne, amountIn, amountOutMinimum: minOut, hookData: "0x" }]);
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
  const actions = (a: number, b: number, c: number) => encodePacked(["uint8", "uint8", "uint8"], [a, b, c]);
  const v4 = (acts: Hex, params: Hex[]) => encodeAbiParameters([{ type: "bytes" }, { type: "bytes[]" }], [acts, params]);
  const takeAll = encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [tokenOut, minOut]);

  if (isWeth(tokenIn)) {
    // WRAP_ETH into the router; SWAP_EXACT_IN_SINGLE, SETTLE (router pays WETH), TAKE_ALL (coin to the sender).
    const wrap = encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [ADDRESS_THIS, amountIn]);
    const settle = encodeAbiParameters([{ type: "address" }, { type: "uint256" }, { type: "bool" }], [wrapped, amountIn, false]);
    return { args: [encodePacked(["uint8", "uint8"], [0x0b, 0x10]), [wrap, v4(actions(0x06, 0x0b, 0x0f), [swap, settle, takeAll])], deadline] as const, value: amountIn };
  }
  const settleAll = encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [tokenIn, amountIn]);
  if (isWeth(tokenOut)) {
    // SWAP, SETTLE_ALL (input via Permit2), TAKE (WETH to the router), then UNWRAP_WETH to the sender as ETH.
    const take = encodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "uint256" }], [wrapped, ADDRESS_THIS, OPEN_DELTA]);
    const unwrap = encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [MSG_SENDER, minOut]);
    return { args: [encodePacked(["uint8", "uint8"], [0x10, 0x0c]), [v4(actions(0x06, 0x0c, 0x0e), [swap, settleAll, take]), unwrap], deadline] as const, value: 0n };
  }
  // ERC-20 in, ERC-20 out: SWAP, SETTLE_ALL (via Permit2), TAKE_ALL.
  return { args: [encodePacked(["uint8"], [0x10]), [v4(actions(0x06, 0x0c, 0x0f), [swap, settleAll, takeAll])], deadline] as const, value: 0n };
}

export const poolIdOf = (key: PoolKey): Hex => keccak256(encodeAbiParameters(poolKeyAbi, [key.currency0, key.currency1, key.fee, key.tickSpacing, key.hooks]));

/**
 * Gas limit for a swap through one Bankr pool: the estimate plus Bankr's headroom (960,000, a compound can come due)
 * plus the pool's extension figure. Bankr's docs require it for self-built swaps; gas actually used is unchanged.
 */
export async function swapGasLimit(key: PoolKey, account: Address, swap: ReturnType<typeof buildSwap>, net: Net = "base"): Promise<bigint> {
  const pc = publicClientOf(net);
  const [estimate, ext] = await Promise.all([
    pc.estimateContractGas({ account, address: NETWORKS[net].universalRouter, abi: routerAbi, functionName: "execute", args: swap.args, value: swap.value }),
    readExtSwapGasHeadroom(pc as never, { hook: key.hooks, poolId: poolIdOf(key) }).catch(() => 0n),
  ]);
  return estimate + SWAP_GAS_HEADROOM + ext;
}

/** The Universal Router a network's swaps go through. */
export const routerOf = (net: Net = "base"): Address => NETWORKS[net].universalRouter;

/** Whether paying with `tokenIn` needs ERC-20 → Permit2 → router approvals (everything except the native coin). */
export const needsPermit2 = (tokenIn: Address) => !isWeth(tokenIn);

// ── Pairs ────────────────────────────────────────────────────────────────────

/** A pair currency. `native`: paid and received as ETH. Logos come from `QuoteLogo` (by `logoKey`). */
/**
 * A pair currency. `native`: paid and received as ETH. Logos come from `QuoteLogo` (by `logoKey`).
 * `listed`: Bankr lists and prices it (Chainlink); `disabled`: Bankr paused new launches on it; `isDefault`: used
 * when a launch names none (WETH on Base); `kind`: Bankr's grouping (major, stable, stock).
 */
export type QuoteAsset = {
  address: Address;
  logoKey: Address;
  symbol: string;
  name: string;
  decimals: number;
  native: boolean;
  listed?: boolean;
  disabled?: boolean;
  isDefault?: boolean;
  kind?: string;
};

/** Display data for the quotes Bankr lists on Base (the list itself is read live from Bankr's settings). */
const KNOWN_QUOTES: Record<string, Omit<QuoteAsset, "address" | "decimals" | "logoKey">> = {
  [WETH.toLowerCase()]: { symbol: "ETH", name: "Ether", native: true },
  // BNB Chain: the pairs Bankr lists there (Chainlink-priced). Its USDT and USDC have 18 decimals.
  [NETWORKS.bnb.wrapped.toLowerCase()]: { symbol: "BNB", name: "BNB", native: true, isDefault: true },
  "0x55d398326f99059ff775485246999027b3197955": { symbol: "USDT", name: "Tether USD", native: false },
  "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d": { symbol: "USDC", name: "USD Coin", native: false },
  "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913": { symbol: "USDC", name: "USD Coin", native: false },
  "0xb200000000000000000000c2e324d24d7eecd1fb": { symbol: "AAPLc", name: "Apple Inc. (tokenized)", native: false },
  // Robinhood Chain: WETH (paid as ETH, the default) and USDG (6 decimals).
  [NETWORKS.robinhood.wrapped.toLowerCase()]: { symbol: "ETH", name: "Ether", native: true, isDefault: true },
  "0x5fc5360d0400a0fd4f2af552add042d716f1d168": { symbol: "USDG", name: "Global Dollar", native: false },
  // Arbitrum: WETH (paid as ETH, the default) and native USDC (6 decimals).
  [NETWORKS.arbitrum.wrapped.toLowerCase()]: { symbol: "ETH", name: "Ether", native: true, isDefault: true },
  "0xaf88d065e77c8cc2239327c5edb3a432268e5831": { symbol: "USDC", name: "USD Coin", native: false },
};

/** `QuoteLogo` keys ETH by the zero address. */
const logoKeyFor = (a: Address): Address =>
  [WETH, NETWORKS.robinhood.wrapped, NETWORKS.arbitrum.wrapped].some((w) => w.toLowerCase() === a.toLowerCase()) ? zeroAddress : a;

const erc20MetaAbi = parseAbi(["function symbol() view returns (string)", "function name() view returns (string)"]);

/** Every quote Bankr lists on a network right now, in Bankr's order, the native coin first. */
export async function listedQuotes(net: Net = "base"): Promise<QuoteAsset[]> {
  if (net !== "base") return listedQuotesOnChain(net);
  // Bankr's own list first: it carries the paused flag and the default. The chain is the fallback.
  try {
    const res = await fetch("https://api.bankr.bot/bankr-v4/quotes?chain=base", { signal: AbortSignal.timeout(8_000) });
    if (res.ok) {
      const json = (await res.json()) as { quotes?: { address: Address; symbol: string; name: string; decimals: number; kind: string; isDefault: boolean; disabled: boolean }[] };
      if (json.quotes?.length) {
        return json.quotes.map((q) => {
          const known = KNOWN_QUOTES[q.address.toLowerCase()];
          return {
            address: q.address,
            logoKey: logoKeyFor(q.address),
            decimals: q.decimals,
            symbol: known?.symbol ?? q.symbol,
            name: known?.name ?? q.name,
            native: known?.native ?? false,
            listed: true,
            disabled: q.disabled,
            isDefault: q.isDefault,
            kind: q.kind,
          };
        });
      }
    }
  } catch {
    // fall through to the chain
  }
  return listedQuotesOnChain("base");
}

/** The listed quotes from Bankr's settings contract (Bankr's quote API serves Base and a few others, not BNB Chain). */
async function listedQuotesOnChain(net: Net): Promise<QuoteAsset[]> {
  const pc = publicClientOf(net);
  const { settings } = bankrRead(net).contracts() as unknown as { settings: { quotes(): Promise<{ quote: Address; listed: boolean; decimals: number }[]> } };
  const rows = (await settings.quotes()).filter((r) => r.listed);
  rows.sort((a, b) => Number(isWrapped(b.quote)) - Number(isWrapped(a.quote)));
  return Promise.all(
    rows.map(async (r): Promise<QuoteAsset> => {
      const known = KNOWN_QUOTES[r.quote.toLowerCase()];
      if (known) return { address: r.quote, logoKey: logoKeyFor(r.quote), decimals: r.decimals, ...known };
      const [symbol, name] = await Promise.all([
        pc.readContract({ address: r.quote, abi: erc20MetaAbi, functionName: "symbol" }).catch(() => "TOKEN"),
        pc.readContract({ address: r.quote, abi: erc20MetaAbi, functionName: "name" }).catch(() => "Token"),
      ]);
      return { address: r.quote, logoKey: r.quote, decimals: r.decimals, symbol, name, native: false };
    }),
  );
}

// ── Featured custom pairs ────────────────────────────────────────────────────
// Bankr lists only WETH, USDC and AAPLc on Base. Launchpad #4 allows any ERC-20 as a custom pair, so we feature the
// ones with deep, live liquidity: $BNKR and Coinbase's tokenized stocks. They are re-checked live (GeckoTerminal) and
// hidden while their liquidity or 24h volume is under these floors. Custom pairs: you set the start price (startFdv),
// auto-LP is off, holder rewards are paid in the pair token, and Bankr doesn't price the coin in USD.
export const FEATURED_MIN_LIQUIDITY_USD = 250_000;
export const FEATURED_MIN_VOLUME_USD = 50_000;
/** Start market cap we suggest for a custom pair, matching Bankr's default for listed pairs. */
export const SUGGESTED_START_USD = 10_000;

type Featured = Omit<QuoteAsset, "logoKey" | "native" | "listed">;
const stockPair = (symbol: string, name: string, address: Address): Featured => ({ address, symbol, name, decimals: 8, kind: "stock" });
export const FEATURED_PAIRS: Featured[] = [
  { address: "0x22aF33FE49fD1Fa80c7149773dDe5890D3c76F3b", symbol: "BNKR", name: "BankrCoin", decimals: 18, kind: "crypto" },
  stockPair("NVDAc", "NVIDIA", "0xb20000000000000000000078ee7ce2fE4908108C"),
  stockPair("GOOGLc", "Alphabet", "0xb2000000000000000000002D0BA3164cc74f58B7"),
  stockPair("AMZNc", "Amazon", "0xb200000000000000000000d9192b6B456483C2E8"),
  stockPair("SNDKc", "Sandisk", "0xb200000000000000000000397293Cb8cda9a10c5"),
  stockPair("SPCXc", "SpaceX", "0xb2000000000000000000007b9fcbd005511aCBd5"),
  stockPair("MSTRc", "Strategy", "0xb2000000000000000000004884b426556b92883d"),
  stockPair("ANTc", "Anthropic", "0xb20000000000000000000016e38FD364d271Ba28"),
  stockPair("METAc", "Meta Platforms", "0xb2000000000000000000008bC8786B856E61707C"),
  stockPair("MSFTc", "Microsoft", "0xB200000000000000000000Ab99cFa739E253872B"),
  stockPair("TSLAc", "Tesla", "0xb2000000000000000000001e800a7f5189430cD0"),
  // Watched but under the floors when added (2026-11-27): TTWOc, CRCLc, INTCc. They appear automatically if they deepen.
  stockPair("TTWOc", "Take-Two Interactive", "0xB200000000000000000000f720C26062Bc3067Da"),
  stockPair("CRCLc", "Circle", "0xB20000000000000000000019f6E7C675b73C2e4D"),
  stockPair("INTCc", "Intel", "0xB2000000000000000000004AFF16039bA04bdFBc"),
];

/** Curated pairs on Robinhood Chain (pad #4 has unlistedQuotes on since 2026-12-04): Robinhood's own stock tokens. */
export const ROBINHOOD_FEATURED_PAIRS: Featured[] = [
  { address: "0xbbB6c29bCc3a1028A2B54310DF73F4F7A3bcB373", symbol: "ANT", name: "Anthropic (Robinhood)", decimals: 18, kind: "stock" },
];

/**
 * Curated pairs on Arbitrum (pad #1 needs unlistedQuotes on: scripts/unlisted-quotes.ts CHAIN=arbitrum). Picked
 * 2026-12-04 for deep, steady liquidity (saran/pair-2026-12-04.md): WBTC, Tether's USD₮0 and ARB.
 */
export const ARBITRUM_FEATURED_PAIRS: Featured[] = [
  { address: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", symbol: "WBTC", name: "Wrapped BTC", decimals: 8, kind: "crypto" },
  { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", symbol: "USD₮0", name: "USD₮0", decimals: 6, kind: "crypto" },
  { address: "0x912CE59144191C1204E64559FE8253a0e49E6548", symbol: "ARB", name: "Arbitrum", decimals: 18, kind: "crypto" },
];

/** The curated (unlisted) pairs a network offers: Base's stocks and $BNKR, Robinhood's ANT, Arbitrum's WBTC/USD₮0/ARB. */
export const featuredPairsOf = (net: Net): Featured[] =>
  net === "base" ? FEATURED_PAIRS : net === "robinhood" ? ROBINHOOD_FEATURED_PAIRS : net === "arbitrum" ? ARBITRUM_FEATURED_PAIRS : [];

/** A featured pair as a QuoteAsset (custom: not listed by Bankr). */
export const featuredAsset = (f: Featured): QuoteAsset => ({ ...f, logoKey: f.address, native: false, listed: false });

/** Symbol, name and decimals of any ERC-20 on Base, for pairs Bankr does not list. Null when it isn't an ERC-20. */
export async function readQuoteToken(address: Address, net: Net = "base"): Promise<QuoteAsset | null> {
  const basePublicClient = publicClientOf(net);
  const decimalsAbi = parseAbi(["function decimals() view returns (uint8)"]);
  try {
    const [symbol, name, decimals] = await Promise.all([
      basePublicClient.readContract({ address, abi: erc20MetaAbi, functionName: "symbol" }),
      basePublicClient.readContract({ address, abi: erc20MetaAbi, functionName: "name" }).catch(() => ""),
      basePublicClient.readContract({ address, abi: decimalsAbi, functionName: "decimals" }),
    ]);
    return { address, logoKey: address, symbol, name: name || symbol, decimals: Number(decimals), native: false, listed: false };
  } catch {
    return null;
  }
}

/** Display data for one quote address (falls back to a generic label). */
export function quoteMeta(address: Address | null | undefined, quotes: QuoteAsset[] | undefined): QuoteAsset {
  const a = (address ?? WETH).toLowerCase();
  // Curated pairs ($BNKR, tokenized stocks) aren't in Bankr's listed quotes; without this they showed as "TOKEN".
  const featured = [...FEATURED_PAIRS, ...ROBINHOOD_FEATURED_PAIRS, ...ARBITRUM_FEATURED_PAIRS].find((f) => f.address.toLowerCase() === a);
  return (
    quotes?.find((q) => q.address.toLowerCase() === a) ??
    (featured ? featuredAsset(featured) : undefined) ?? {
      address: (address ?? WETH) as Address,
      logoKey: logoKeyFor((address ?? WETH) as Address),
      decimals: 18,
      ...(KNOWN_QUOTES[a] ?? { symbol: "TOKEN", name: "Token", native: false }),
    }
  );
}

/** Token addresses on the pad end in `dead`; split it off so the UI can light it up. */
export function splitVanity(address: string): [string, string] {
  const n = VANITY.length;
  return address.slice(-n).toLowerCase() === VANITY ? [address.slice(0, -n), address.slice(-n)] : [address, ""];
}
