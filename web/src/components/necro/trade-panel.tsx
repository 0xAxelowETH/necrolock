"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { erc20Abi, formatUnits, parseUnits, type Address } from "viem";
import { useConnection, useWriteContract } from "wagmi";

import { ConnectButton } from "@/components/connect-button";
import { QuoteLogo } from "@/components/quote-logo";
import { buildSwap, needsPermit2, PERMIT2, permit2Abi, publicClientOf, quoteSwap, routerAbi, routerOf, swapGasLimit, type PoolKey, type QuoteAsset } from "@/lib/bankr";
import { useErc20Balance, useEthBalance } from "@/lib/bankr-hooks";
import { NETWORKS, type Net } from "@/lib/networks";
import { formatNumber } from "@/lib/format";
import { useTx } from "@/lib/use-tx";

const SLIPPAGES = [100, 300, 500, 1000];
const GAS_RESERVE = parseUnits("0.0003", 18);

/** Buy or sell a coin against its pair through Uniswap's Universal Router; quotes and minimum output come from the v4 quoter. */
export function TradePanel({
  token,
  symbol,
  poolKey,
  quote,
  tradingOpen,
  net = "base",
}: {
  token: Address;
  symbol: string;
  poolKey: PoolKey;
  quote: QuoteAsset;
  tradingOpen: boolean;
  net?: Net;
}) {
  const network = NETWORKS[net];
  const chainId = network.chain.id;
  const router = routerOf(net);
  const pc = publicClientOf(net);
  const { address, isConnected } = useConnection();
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("");
  // Prefill from the URL, so an agent can hand the user a ready trade: /token/0x…?side=buy&amount=0.005
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const s = p.get("side");
    if (s === "buy" || s === "sell") setSide(s);
    const a = p.get("amount")?.replace(/[^0-9.]/g, "");
    if (a) setAmount(a);
  }, []);
  const [slip, setSlip] = useState(300);
  const { run, pending } = useTx(net);
  const { mutateAsync } = useWriteContract();

  const eth = useEthBalance(address, net);
  const quoteBal = useErc20Balance(quote.native ? undefined : quote.address, address, net);
  const coinBal = useErc20Balance(token, address, net);

  const tokenIn = side === "buy" ? quote.address : token;
  const tokenOut = side === "buy" ? token : quote.address;
  const inDecimals = side === "buy" ? quote.decimals : 18;
  const outDecimals = side === "buy" ? 18 : quote.decimals;
  const inSymbol = side === "buy" ? quote.symbol : symbol;
  const outSymbol = side === "buy" ? symbol : quote.symbol;
  const balance = side === "buy" ? (quote.native ? eth.data : quoteBal.data) : coinBal.data;

  let amountIn = 0n;
  try {
    amountIn = amount ? parseUnits(amount, inDecimals) : 0n;
  } catch {
    amountIn = 0n;
  }

  const q = useQuery({
    queryKey: ["swap-quote", net, poolKey.currency0, poolKey.currency1, tokenIn, amountIn.toString()],
    queryFn: () => quoteSwap(poolKey, tokenIn, amountIn, net),
    enabled: amountIn > 0n,
    staleTime: 10_000,
    retry: false,
  });
  const out = q.data;
  const minOut = out !== undefined ? (out * BigInt(10_000 - slip)) / 10_000n : undefined;
  const tooMuch = balance !== undefined && amountIn > balance;

  const presets =
    side === "buy"
      ? quote.native
        ? ["0.001", "0.005", "0.01", "0.05"]
        : quote.decimals === 6 || quote.kind === "stable" || /^USD/.test(quote.symbol)
          ? ["5", "10", "25", "100"]
          : ["0.01", "0.05", "0.1", "0.5"]
      : ["25%", "50%", "75%", "100%"];

  function pickPreset(p: string) {
    if (!p.endsWith("%")) return setAmount(p);
    if (balance === undefined) return;
    const part = (balance * BigInt(Number(p.slice(0, -1)))) / 100n;
    setAmount(formatUnits(part, inDecimals));
  }

  async function ensurePermit2(owner: Address) {
    const allowance = await pc.readContract({ address: tokenIn, abi: erc20Abi, functionName: "allowance", args: [owner, PERMIT2] });
    if (allowance < amountIn) {
      const ok = await run(`Approve ${inSymbol}`, () => mutateAsync({ address: tokenIn, abi: erc20Abi, functionName: "approve", args: [PERMIT2, amountIn], chainId }));
      if (!ok) return false;
    }
    const [p2amount, expiration] = await pc.readContract({ address: PERMIT2, abi: permit2Abi, functionName: "allowance", args: [owner, tokenIn, router] });
    if (p2amount < amountIn || expiration < Math.floor(Date.now() / 1000) + 60) {
      const ok = await run(`Allow the router to spend ${inSymbol}`, () =>
        mutateAsync({ address: PERMIT2, abi: permit2Abi, functionName: "approve", args: [tokenIn, router, amountIn, Math.floor(Date.now() / 1000) + 1800], chainId }),
      );
      if (!ok) return false;
    }
    return true;
  }

  async function submit() {
    if (!address || minOut === undefined) return;
    if (needsPermit2(tokenIn) && !(await ensurePermit2(address))) return;
    const swap = buildSwap(poolKey, tokenIn, tokenOut, amountIn, minOut, net);
    const label = side === "buy" ? `Buy $${symbol}` : `Sell $${symbol}`;
    const receipt = await run(label, async () => {
      // Bankr's docs: self-built swaps add its gas headroom per pool, or a due compound reverts the swap.
      const gas = await swapGasLimit(poolKey, address, swap, net);
      return mutateAsync({ address: router, abi: routerAbi, functionName: "execute", args: swap.args, value: swap.value, gas, chainId });
    });
    if (receipt) setAmount("");
  }

  const buyLeavesNoGas = side === "buy" && quote.native && eth.data !== undefined && amountIn > 0n && eth.data - amountIn < GAS_RESERVE;
  const disabled = !tradingOpen || pending || amountIn === 0n || tooMuch || minOut === undefined || minOut === 0n || q.isFetching;

  return (
    <div className="panel p-4">
      <div className="grid grid-cols-2 gap-1 bg-bg p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setSide(s);
              setAmount("");
            }}
            className={`btn-cut py-2.5 text-[13px] transition-colors ${side === s ? (s === "buy" ? "bg-up text-bg" : "bg-down text-bg") : "text-ink-3 hover:text-ink"}`}
          >
            {s === "buy" ? "Buy" : "Sell"}
          </button>
        ))}
      </div>

      <label className="mt-4 block">
        <span className="flex items-center justify-between text-[12px] text-ink-3">
          <span>You pay</span>
          {balance !== undefined && (
            <span className="num">
              Balance {formatNumber(Number(formatUnits(balance, inDecimals)), { maxDecimals: 6 })} {inSymbol}
            </span>
          )}
        </span>
        <span className="mt-1.5 flex items-center gap-2 rounded-sm border border-line bg-bg px-3 focus-within:border-brand">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(",", ".").replace(/[^0-9.]/g, ""))}
            placeholder="0.0"
            className="num h-12 min-w-0 flex-1 bg-transparent text-[20px] outline-none"
            aria-label={`Amount of ${inSymbol}`}
          />
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            {side === "buy" && <QuoteLogo address={quote.logoKey} symbol={quote.symbol} size={16} />}
            {inSymbol}
          </span>
        </span>
      </label>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {presets.map((p) => (
          <button key={p} type="button" onClick={() => pickPreset(p)} className="num rounded-lg bg-panel-3 py-1.5 text-[12px] text-ink-2 hover:text-ink">
            {p}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-sm border border-line bg-bg/60 p-3 text-[13px]">
        <div className="flex justify-between">
          <span className="text-ink-3">You receive (est.)</span>
          <span className="num">{q.isFetching ? "…" : out !== undefined ? `${formatNumber(Number(formatUnits(out, outDecimals)), { maxDecimals: 6 })} ${outSymbol}` : "—"}</span>
        </div>
        <div className="mt-1.5 flex justify-between">
          <span className="text-ink-3">Minimum after slippage</span>
          <span className="num text-ink-2">{minOut !== undefined ? `${formatNumber(Number(formatUnits(minOut, outDecimals)), { maxDecimals: 6 })} ${outSymbol}` : "—"}</span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-ink-3">Slippage</span>
          <span className="flex gap-1">
            {SLIPPAGES.map((s) => (
              <button key={s} type="button" onClick={() => setSlip(s)} className={`num rounded px-2 py-0.5 text-[12px] ${slip === s ? "bg-brand text-on-brand" : "bg-panel-3 text-ink-2"}`}>
                {s / 100}%
              </button>
            ))}
          </span>
        </div>
      </div>

      {q.isError && (
        <p className="mt-2 text-[12px] text-down">
          {side === "sell"
            ? `The pool doesn't hold enough ${quote.symbol} to buy this back right now. Pools open holding only the coin; ${quote.symbol} comes from buyers.`
            : "No quote for that amount. Try a smaller one."}
        </p>
      )}
      {tooMuch && <p className="mt-2 text-[12px] text-down">More than your balance.</p>}
      {buyLeavesNoGas && <p className="mt-2 text-[12px] text-amber">Leave a little {network.native.symbol} for gas.</p>}
      {!tradingOpen && <p className="mt-2 text-[12px] text-amber">Trading hasn&apos;t opened yet.</p>}

      <div className="mt-4">
        {isConnected ? (
          <button type="button" disabled={disabled} onClick={() => void submit()} className={`btn btn-lg w-full btn-cut ${side === "buy" ? "btn-buy" : "btn-sell"}`}>
            {pending ? "Confirm in wallet…" : side === "buy" ? `Buy $${symbol}` : `Sell $${symbol}`}
          </button>
        ) : (
          <ConnectButton className="btn-lg w-full btn-cut" label="Connect to trade" />
        )}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
        Routed through Uniswap&apos;s Universal Router into the coin&apos;s Bankr v4 pool. {quote.native ? `${network.native.symbol} is wrapped and unwrapped for you.` : `Pays with ${quote.symbol} via Permit2 (exact amount, 30 min).`}
      </p>
    </div>
  );
}
