"use client";

import { useQuery } from "@tanstack/react-query";
import { ImagePlus, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAddress, isAddress, parseEther, parseUnits, type Address } from "viem";
import { useConnection, useSendTransaction } from "wagmi";

import { ConnectButton } from "@/components/connect-button";
import { Modal } from "@/components/modal";
import { QuoteLogo } from "@/components/quote-logo";
import { bankrRead, FEATURED_MIN_LIQUIDITY_USD, featuredPairsOf, publicClientOf, readQuoteToken, SUGGESTED_START_USD } from "@/lib/bankr";
import { ChainLogo } from "@/components/brand-icons";
import { coinHref, NETS, NETWORKS, netFrom, type Net } from "@/lib/networks";
import { resolveIpfs, useEthBalance, useFeaturedPairs, usePadSettings, useQuotes } from "@/lib/bankr-hooks";
import { formatNumber, formatUsd } from "@/lib/format";
import { useTx } from "@/lib/use-tx";
import { DeadAddress } from "./dead-address";
import { pct } from "./home-view";

type Stage = "idle" | "metadata" | "mining" | "review" | "signing" | "done";
const STAGE_LABEL: Record<Stage, string> = {
  idle: "",
  metadata: "Pinning metadata to IPFS…",
  mining: "Mining an address that ends in dead…",
  review: "Review the launch…",
  signing: "Confirm the launch in your wallet…",
  done: "",
};

const LIMITS = { name: 100, symbol: 20, description: 600 };
/** Any visible characters (Latin, Chinese, Japanese, emoji…), no spaces or control characters; ZWJ keeps emoji joined. */
const SYMBOL_RE = /^(?:[^\s\p{C}]|\u200D)+$/u;

export function LaunchView() {
  const { address, isConnected } = useConnection();
  // The network to launch on: Base (launchpad #4) or BNB Chain (launchpad #1). `?chain=bnb` preselects BNB Chain.
  const [net, setNet] = useState<Net>(() => (typeof window === "undefined" ? "base" : netFrom(new URLSearchParams(window.location.search).get("chain"))));
  const network = NETWORKS[net];
  const quotes = useQuotes(net);
  const featured = useFeaturedPairs(net);
  const pad = usePadSettings(net);
  const eth = useEthBalance(address, net);
  const upload = useQuery({ queryKey: ["upload-enabled"], queryFn: async () => ((await (await fetch("/api/upload")).json()) as { enabled: boolean }).enabled, staleTime: Infinity });
  const { run } = useTx(net);
  const { mutateAsync: sendTransaction } = useSendTransaction();

  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<{ uri: string; preview: string } | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [website, setWebsite] = useState("");
  const [twitter, setTwitter] = useState("");
  const [telegram, setTelegram] = useState("");
  const [quote, setQuote] = useState<Address>(network.wrapped);
  const [customPair, setCustomPair] = useState(false);
  const [customAddr, setCustomAddr] = useState("");
  const [startFdv, setStartFdv] = useState("");
  const customToken = useQuery({
    queryKey: ["custom-quote", net, customAddr.toLowerCase()],
    queryFn: () => readQuoteToken(getAddress(customAddr), net),
    enabled: customPair && isAddress(customAddr, { strict: false }),
    staleTime: Infinity,
  });
  const [devBuy, setDevBuy] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [predicted, setPredicted] = useState<Address | null>(null);
  const [launched, setLaunched] = useState<Address | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Prefill from the URL, so an agent can hand the user a ready form:
  // /launch?name=Grave%20Digger&symbol=DIG&image=https://…&description=…&website=…&x=…&telegram=…&pair=USDC|AAPLc|ETH|0x…&fdv=1000000&devbuy=0.001
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !quotes.isSuccess) return;
    prefilled.current = true;
    const p = new URLSearchParams(window.location.search);
    const get = (k: string) => p.get(k)?.trim() ?? "";
    if (get("name")) setName(get("name").slice(0, LIMITS.name));
    if (get("symbol")) setSymbol(get("symbol").replace(/^\$/, "").toUpperCase().slice(0, LIMITS.symbol));
    if (get("description")) setDescription(get("description").slice(0, LIMITS.description));
    if (get("website")) setWebsite(get("website"));
    if (get("x")) setTwitter(get("x"));
    if (get("telegram")) setTelegram(get("telegram"));
    const img = get("image");
    if (/^(https:\/\/|ipfs:\/\/)/.test(img)) setImage({ uri: img, preview: resolveIpfs(img) ?? img });
    const pair = get("pair");
    // The network's own coin (ETH on Base, BNB on BNB Chain), or "native".
    const nativePair = !pair || [network.native.symbol.toLowerCase(), "native"].includes(pair.toLowerCase());
    if (pair) {
      const listed = quotes.data.find((x) => x.symbol.toLowerCase() === pair.toLowerCase() || x.address.toLowerCase() === pair.toLowerCase() || (nativePair && x.native));
      if (listed && !listed.disabled) setQuote(listed.address);
      else {
        const feat = featuredPairsOf(net).find((f) => f.symbol.toLowerCase() === pair.toLowerCase() || f.address.toLowerCase() === pair.toLowerCase());
        if (feat) {
          setCustomPair(true);
          setCustomAddr(feat.address);
        }
      }
    }
    if (get("devbuy") && nativePair) setDevBuy(get("devbuy").replace(/[^0-9.]/g, ""));
  }, [quotes.isSuccess, quotes.data]);
  const prepared = useRef<{
    client: ReturnType<typeof bankrRead>;
    plan: Awaited<ReturnType<ReturnType<typeof bankrRead>["plan"]>>;
    tx: ReturnType<ReturnType<typeof bankrRead>["buildLaunchTx"]>;
  } | null>(null);

  function pickNet(next: Net) {
    if (next === net) return;
    setNet(next);
    setQuote(NETWORKS[next].wrapped);
    setCustomPair(false);
    setCustomAddr("");
    setStartFdv("");
    setDevBuy("");
  }

  const q = customPair ? (customToken.data ?? undefined) : quotes.data?.find((x) => x.address.toLowerCase() === quote.toLowerCase());
  const k = pad.data?.knobs;
  const busy = stage !== "idle" && stage !== "done";

  const sym = symbol.trim().replace(/^\$/, "");
  const errors = {
    name: name.trim().length === 0 ? "Required" : name.trim().length > LIMITS.name ? `Max ${LIMITS.name} characters` : null,
    symbol: sym.length === 0 ? "Required" : sym.length > LIMITS.symbol ? `Max ${LIMITS.symbol} characters` : !SYMBOL_RE.test(sym) ? "No spaces" : null,
    devBuy: devBuy && !(Number(devBuy) > 0) ? "Enter an amount" : null,
    pair: customPair && (!customToken.data || !(Number(startFdv) > 0)) ? "Pick a pair token and a starting market cap" : null,
  };
  const valid = !errors.name && !errors.symbol && !errors.devBuy && !errors.pair;
  const httpsOrEmpty = (v: string) => (v.trim() ? (/^https:\/\//.test(v.trim()) ? v.trim() : `https://${v.trim().replace(/^@/, "x.com/")}`) : undefined);

  async function onImage(file: File) {
    setError(null);
    if (file.size > 2 * 1024 * 1024) return setError("Images must be 2 MB or smaller.");
    setImageBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const json = (await res.json()) as { uri?: string; error?: string };
      if (!res.ok || !json.uri) throw new Error(json.error ?? "Upload failed.");
      setImage({ uri: json.uri, preview: URL.createObjectURL(file) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setImageBusy(false);
    }
  }

  async function launch() {
    if (!address || !valid) return;
    setError(null);
    setPredicted(null);
    try {
      setStage("metadata");
      const res = await fetch("/api/metadata", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          symbol: sym,
          description: description.trim(),
          image: image?.uri,
          external_url: httpsOrEmpty(website),
          tweet_url: httpsOrEmpty(twitter),
          telegram: httpsOrEmpty(telegram.replace(/^@/, "t.me/")),
          chain: net,
          deployer: address,
        }),
      });
      const meta = (await res.json()) as { uri?: string; error?: string };
      if (!res.ok || !meta.uri) throw new Error(meta.error ?? "Could not pin the metadata.");

      setStage("mining");
      // Planning and simulating need no wallet; the wallet only signs the transaction (switched to this network first).
      const client = bankrRead(net);
      const input = {
        name: name.trim(),
        symbol: sym,
        launcher: address,
        launchpadId: network.padId,
        metadataUri: meta.uri,
        ...(customPair && customToken.data && featuredPairsOf(net).some((f) => f.address.toLowerCase() === customToken.data!.address.toLowerCase())
          ? { quote: customToken.data.address, startFdv: parseUnits(startFdv, customToken.data.decimals), autoLpBps: 0 }
          : quote.toLowerCase() !== network.wrapped.toLowerCase()
            ? { quote }
            : {}),
        ...(devBuy && q?.native ? { devBuy: { amount: parseEther(devBuy) } } : {}),
      };
      // Plan (mines the dead suffix), then simulate. Bankr's docs: a manual plan-and-send flow re-plans with a fresh salt
      // when the chain moved under the plan (terms, start tick, authorization, or the predicted pool already taken).
      const REPLAN = /TERMS_CHANGED|START_TICK_CHANGED|AUTHORIZATION_INVALID|POOL_ALREADY_INITIALIZED/;
      let plan = await client.plan(input as never);
      try {
        await client.simulate(plan);
      } catch (e) {
        if (!REPLAN.test(String((e as { code?: string }).code ?? (e as Error).message))) throw e;
        plan = await client.plan(input as never);
        await client.simulate(plan);
      }
      setPredicted(plan.predictedToken);
      // Bankr's docs: show the user what they are signing first (fee split, value, first-buy output).
      prepared.current = { client, plan, tx: client.buildLaunchTx(plan) };
      setStage("review");
    } catch (e) {
      setStage("idle");
      setError(e instanceof Error ? e.message.split("\n")[0] : "Something went wrong.");
    }
  }

  async function launchFees(): Promise<{ maxFeePerGas?: bigint; maxPriorityFeePerGas?: bigint }> {
    try {
      const est = await publicClientOf(net).estimateFeesPerGas();
      const floor = 20_000_000n; // 0.02 gwei
      const tip = est.maxPriorityFeePerGas > floor ? est.maxPriorityFeePerGas : floor;
      const baseFee = est.maxFeePerGas - est.maxPriorityFeePerGas;
      return { maxPriorityFeePerGas: tip, maxFeePerGas: baseFee * 2n + tip };
    } catch {
      return {}; // the wallet picks the fee
    }
  }

  async function confirmLaunch() {
    const p = prepared.current;
    if (!p) return;
    try {
      setStage("signing");
      const { tx, client, plan } = p;
      // Gas: the plan's estimate plus 25%, never above the SDK's limit. The SDK's limit is the chain's per-transaction
      // cap (15M on Base) and some wallets (OKX) refuse to broadcast a limit that size; a launch uses about 8.3M.
      const buffered = plan.gasEstimate ? (plan.gasEstimate * 125n) / 100n : undefined;
      const gas = buffered && tx.gas ? (buffered < tx.gas ? buffered : tx.gas) : (buffered ?? tx.gas);
      // Fee: on Base, set the fee ourselves with a priority tip of at least 0.02 gwei. Wallets (OKX) otherwise pick a
      // tip near zero, and their relay drops a large launch at that tip; at 8.3M gas the tip costs well under $1.
      const fees = net === "base" ? await launchFees() : {};
      const pc = publicClientOf(net);
      const landed = async () => {
        const code = await pc.getCode({ address: plan.predictedToken });
        return !!code && code !== "0x";
      };
      const receipt = await run(`Launch $${sym}`, () => sendTransaction({ to: tx.to, data: tx.data, value: tx.value, gas, ...fees, chainId: network.chain.id }), { landed });
      if (receipt === "landed") {
        // Sent under another hash (the wallet sped it up): the coin is at its predicted address all the same.
        prepared.current = null;
        setLaunched(plan.predictedToken);
        setStage("done");
        return;
      }
      if (!receipt) {
        // The wallet may still land it later (Speed up after our wait ended): check once more before giving up.
        if (await landed().catch(() => false)) {
          prepared.current = null;
          setLaunched(plan.predictedToken);
          setStage("done");
          return;
        }
        setStage("idle");
        return;
      }
      const result = client.parseLaunchReceipt(receipt, plan.predictedToken);
      // Our server lists the coin on Bankr (logo, website, X) once it has the 5 confirmations Bankr asks for, and posts
      // it to the Telegram channel. Fire and forget: the server does the waiting.
      void fetch(`/api/agent/register?chain=${net}&tx=${receipt.transactionHash}`, { keepalive: true }).catch(() => undefined);
      prepared.current = null;
      setLaunched(result.token);
      setStage("done");
    } catch (e) {
      setStage("idle");
      setError(e instanceof Error ? e.message.split("\n")[0] : "Something went wrong.");
    }
  }

  if (stage === "done" && launched) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="eyebrow">Launched</p>
        <h1 className="headline mt-3 text-[48px] sm:text-[60px]">${sym} is live</h1>
        <p className="mt-3 text-ink-2">
          Your coin is at <DeadAddress address={launched} short={false} copy className="text-[13px]" />
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href={coinHref(launched, net)} className="btn btn-primary btn-lg btn-cut px-6">
            Open ${sym}
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-lg btn-cut px-6"
            onClick={() => {
              setStage("idle");
              setLaunched(null);
              setName("");
              setSymbol("");
              setDescription("");
              setImage(null);
              setDevBuy("");
            }}
          >
            Launch another
          </button>
        </div>
      </div>
    );
  }

  const review = stage === "review" || stage === "signing" ? prepared.current : null;
  const split = review?.plan.volumeSplit;
  const pip = (v: number) => `${formatNumber(v / 10_000, { maxDecimals: 3 })}%`;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10">
      {review && split && (
        <Modal
          title={`Launch $${sym}?`}
          description="Check it once more. Name, ticker and these terms can never change."
          onClose={() => {
            if (stage === "review") setStage("idle");
          }}
        >
          <dl className="space-y-2 text-[13px]">
            <ReviewRow k="Coin" v={`${name.trim()} ($${sym})`} />
            <ReviewRow k="Address" v={<DeadAddress address={review.plan.predictedToken} />} />
            <ReviewRow k="Network" v={`${network.name} (NecroLock #${network.padId.toString()})`} />
            <ReviewRow k="Pair" v={q?.symbol ?? network.native.symbol} />
            <ReviewRow k="You send" v={`${formatNumber(Number(review.plan.value) / 1e18, { maxDecimals: 6 })} ${network.native.symbol} + gas`} />
            {review.plan.devBuyOut > 0n && <ReviewRow k="First buy gets" v={`~${formatNumber(Number(review.plan.devBuyOut) / 1e18, { compact: true })} $${sym}`} />}
            {review.plan.gasEstimate != null && <ReviewRow k="Gas" v={`~${formatNumber(Number(review.plan.gasEstimate) / 1e6, { maxDecimals: 2 })}M`} />}
          </dl>
          <p className="mt-5 text-[13px] font-semibold text-ink-2">Every trade pays {pip(split.feePips)}</p>
          <dl className="mt-2 space-y-1.5 border border-line bg-bg p-3 text-[12px]">
            <ReviewRow k="Bankr" v={pip(split.bankrPips)} />
            <ReviewRow k="Holders (via Bankr)" v={pip(split.holdersBnkrPips)} />
            {split.payees.map((p) => (
              <ReviewRow key={p.address} k={`NecroLock #${network.padId.toString()}`} v={pip(p.pips)} />
            ))}
            <ReviewRow k="You (creator)" v={pip(split.creatorPips)} />
            <ReviewRow k="Holders" v={pip(split.creatorHoldersPips)} />
            <ReviewRow k="Auto-LP (locked)" v={pip(split.autoLpPips)} />
            {split.buybackPips > 0 && <ReviewRow k="Buyback" v={pip(split.buybackPips)} />}
          </dl>
          <div className="mt-5 flex gap-2">
            <button type="button" className="btn btn-ghost btn-cut flex-1" disabled={stage === "signing"} onClick={() => setStage("idle")}>
              Back
            </button>
            <button type="button" className="btn btn-primary btn-cut flex-1" disabled={stage === "signing"} onClick={() => void confirmLaunch()}>
              {stage === "signing" ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Confirm in wallet…
                </>
              ) : (
                "Confirm & launch"
              )}
            </button>
          </div>
        </Modal>
      )}
      <p className="eyebrow">
        On {network.name}, NecroLock #{network.padId.toString()} on Bankr&apos;s Launch SDK
      </p>
      <h1 className="headline mt-2 text-[40px] sm:text-[52px]">Launch a coin</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        One transaction from your wallet: the coin, its Uniswap v4 pool and its locked liquidity, at an address ending in dead. Name and ticker can never change.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <form
          className="panel space-y-5 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void launch();
          }}
        >
          <div>
            <span className="label">Network</span>
            <div className="seg" role="group" aria-label="Network">
              {NETS.map((n) => (
                <button key={n} type="button" aria-pressed={net === n} disabled={busy} onClick={() => pickNet(n)} className="inline-flex items-center gap-1.5">
                  <ChainLogo chainId={NETWORKS[n].chain.id} size={14} />
                  {NETWORKS[n].name}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-ink-3">Same rules on both: locked liquidity, an address ending in dead. Gas is paid in {network.native.symbol}.</p>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
            <span className="headline text-[26px] leading-none text-brand">1</span>
            <h2 className="text-[16px] font-semibold text-ink">Coin details</h2>
            <span className="w-full text-[12px] text-ink-3 sm:ml-auto sm:w-auto">Name and ticker are permanent</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
            <div>
              <span className="label">Image</span>
              <button
                type="button"
                disabled={!upload.data || imageBusy || busy}
                onClick={() => fileRef.current?.click()}
                className="grid size-[120px] place-items-center overflow-hidden rounded-md border border-dashed border-line-strong bg-bg text-ink-3 hover:border-brand disabled:opacity-60"
                aria-label="Upload image"
              >
                {imageBusy ? (
                  <Loader2 className="size-6 animate-spin" />
                ) : image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image.preview} alt="" className="size-full object-cover" />
                ) : (
                  <ImagePlus className="size-7" />
                )}
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => e.target.files?.[0] && void onImage(e.target.files[0])} />
              <p className="mt-1.5 text-[11px] text-ink-3">{upload.data === false ? "Uploads off" : "PNG, JPG, WEBP, GIF · 2 MB"}</p>
            </div>
            <div className="space-y-4">
              <Field label="Name" error={name ? errors.name : null}>
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.name} placeholder="Grave Digger" className="input" disabled={busy} />
              </Field>
              <Field label="Ticker" hint="Up to 20: letters, 中文, emoji… no spaces" error={symbol ? errors.symbol : null}>
                <input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} maxLength={LIMITS.symbol + 1} placeholder="DIG" className="input num" disabled={busy} />
              </Field>
            </div>
          </div>

          <Field label="Description" hint={`${description.length}/${LIMITS.description}`}>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={LIMITS.description}
              rows={3}
              placeholder="What is it about?"
              className="input h-auto py-2"
              disabled={busy}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Website">
              <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" className="input" disabled={busy} />
            </Field>
            <Field label="X">
              <input value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="@handle or link" className="input" disabled={busy} />
            </Field>
            <Field label="Telegram">
              <input value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="@group or link" className="input" disabled={busy} />
            </Field>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
            <span className="headline text-[26px] leading-none text-brand">2</span>
            <h2 className="text-[16px] font-semibold text-ink">Pair</h2>
            <span className="w-full text-[12px] text-ink-3 sm:ml-auto sm:w-auto">What your coin trades against</span>
          </div>
          <div>
            <div className="grid gap-2 sm:grid-cols-3">
              {(quotes.data ?? []).map((x) => {
                const sel = !customPair && x.address.toLowerCase() === quote.toLowerCase();
                return (
                  <button
                    key={x.address}
                    type="button"
                    disabled={busy || x.disabled}
                    onClick={() => {
                      setCustomPair(false);
                      setQuote(x.address);
                      if (!x.native) setDevBuy("");
                    }}
                    aria-pressed={sel}
                    title={x.disabled ? "Bankr has paused new launches on this pair" : undefined}
                    className={`flex items-center gap-2.5 rounded-sm border p-3 text-left transition-colors disabled:opacity-50 ${sel ? "border-brand bg-brand/10" : "border-line bg-bg hover:border-line-strong"}`}
                  >
                    <QuoteLogo address={x.logoKey} symbol={x.symbol} size={24} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold">
                        {x.symbol}
                        {x.isDefault && <span className="ml-1.5 text-[11px] font-normal text-ink-3">default</span>}
                        {x.disabled && <span className="ml-1.5 text-[11px] font-normal text-amber">paused</span>}
                      </span>
                      <span className="block truncate text-[11px] text-ink-3">{x.name}</span>
                    </span>
                  </button>
                );
              })}
              {quotes.isPending && Array.from({ length: 3 }, (_, i) => <div key={i} className="skeleton h-[62px] rounded-sm" />)}
            </div>
            <p className="mt-2 text-[11px] text-ink-3">
              {net === "base"
                ? "ETH, USDC and AAPLc are the pairs Bankr lists and prices on Base."
                : net === "bnb"
                  ? "BNB, USDT and USDC are the pairs Bankr lists and prices on BNB Chain."
                  : net === "robinhood"
                    ? "ETH and USDG are the pairs Bankr lists and prices on Robinhood Chain."
                    : "ETH and USDC are the pairs Bankr lists and prices on Arbitrum."}
            </p>

            {(net === "base" || net === "robinhood") && (
              <div className="mt-4">
                <span className="label flex justify-between">
                  <span>{net === "robinhood" ? "More pairs: Robinhood stock tokens (ANT, Anthropic)" : "More pairs: $BNKR and tokenized stocks"}</span>
                  <span className="font-normal text-ink-3">live liquidity ≥ {formatUsd(FEATURED_MIN_LIQUIDITY_USD)}</span>
                </span>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {featured.pairs.map(({ asset, market }) => {
                    const sel = customPair && customAddr.toLowerCase() === asset.address.toLowerCase();
                    return (
                      <button
                        key={asset.address}
                        type="button"
                        disabled={busy}
                        aria-pressed={sel}
                        onClick={() => {
                          setCustomPair(true);
                          setCustomAddr(asset.address);
                          setDevBuy("");
                          if (market.priceUsd) setStartFdv(String(Number((SUGGESTED_START_USD / market.priceUsd).toPrecision(4))));
                        }}
                        className={`flex items-center gap-2.5 rounded-sm border p-2.5 text-left transition-colors ${sel ? "border-brand bg-brand/10" : "border-line bg-bg hover:border-line-strong"}`}
                      >
                        <QuoteLogo address={asset.address} symbol={asset.symbol} size={22} />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-semibold">{asset.symbol}</span>
                          <span className="block truncate text-[11px] text-ink-3">liq {formatUsd(market.liquidityUsd)}</span>
                        </span>
                      </button>
                    );
                  })}
                  {featured.isPending && Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-[54px] rounded-sm" />)}
                </div>
                {featured.isError && <p className="mt-2 text-[11px] text-amber">Live liquidity is unavailable right now, so these pairs are hidden for the moment.</p>}
                <p className="mt-2 text-[11px] text-ink-3">Not priced by Bankr; the start is set to $10k at the live price. Only pairs with deep live liquidity are offered.</p>
              </div>
            )}
          </div>

          {customPair && (
            <div className="space-y-4 border border-amber/40 bg-amber/5 p-4">
              {customToken.data && (
                <p className="text-[12px] text-ink-2">
                  Pairing with <b className="text-ink">{customToken.data.symbol}</b> ({customToken.data.name}, {customToken.data.decimals} decimals)
                </p>
              )}
              <div>
                <span className="label">Starting market cap</span>
                <p className="num text-[15px] font-semibold text-ink">
                  ≈ {formatUsd(SUGGESTED_START_USD)}
                  {Number(startFdv) > 0 && (
                    <span className="ml-2 text-[13px] font-normal text-ink-3">
                      = {formatNumber(Number(startFdv), { compact: true })} {customToken.data?.symbol ?? ""} at today&apos;s price
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[11px] text-ink-3">Fixed for every coin on Necrolock, like the {formatUsd(SUGGESTED_START_USD)} start on Bankr&apos;s listed pairs. It can&apos;t be changed.</p>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-[12px] text-ink-2">
                <li>Bankr doesn&apos;t price this pair, so the coin gets no USD figures from Bankr.</li>
                <li>Holder rewards are paid in the pair token. Auto-LP is off for these pairs.</li>
                <li>A pair token that pauses or blocks transfers stops the coin&apos;s trades; a fee-on-transfer token can&apos;t trade at all.</li>
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
            <span className="headline text-[26px] leading-none text-brand">3</span>
            <h2 className="text-[16px] font-semibold text-ink">Launch</h2>
            <span className="w-full text-[12px] text-ink-3 sm:ml-auto sm:w-auto">One transaction from your wallet</span>
          </div>
          {q?.native && (
            <Field label="First buy (optional)" hint={k ? `Up to ${pct(k.devBuyMaxBps.max, 100)} of supply` : undefined} error={errors.devBuy}>
              <div className="flex items-center gap-2">
                <input
                  value={devBuy}
                  onChange={(e) => setDevBuy(e.target.value.replace(",", ".").replace(/[^0-9.]/g, ""))}
                  placeholder="0.0"
                  inputMode="decimal"
                  className="input num"
                  disabled={busy}
                />
                <span className="text-[13px] font-semibold text-ink-2">{network.native.symbol}</span>
              </div>
            </Field>
          )}

          {error && <p className="rounded-sm border border-down/40 bg-down/10 p-3 text-[13px] text-down">{error}</p>}

          <div className="border-t border-line pt-5">
            {isConnected ? (
              <button type="submit" disabled={!valid || busy || !address} className="btn btn-primary btn-lg glow-brand w-full btn-cut">
                {busy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> {STAGE_LABEL[stage]}
                  </>
                ) : (
                  `Launch $${sym || "COIN"}`
                )}
              </button>
            ) : (
              <ConnectButton className="btn-lg w-full btn-cut" label="Connect to launch" />
            )}
            <p className="mt-2 text-center text-[11px] text-ink-3">
              Gas only, no launch fee{eth.data !== undefined ? ` · You have ${formatNumber(Number(eth.data) / 1e18, { maxDecimals: 5 })} ${network.native.symbol}` : ""}. Mining the address can take up
              to a minute.
            </p>
          </div>
        </form>

        {/* Preview */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="tomb p-5 pt-7">
            <p className="eyebrow text-center">Preview</p>
            <div className="mt-4 flex flex-col items-center text-center">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image.preview} alt="" className="size-24 rounded-md object-cover" />
              ) : (
                <span className="display grid size-24 place-items-center rounded-md border border-line bg-panel-3 text-[28px] font-bold text-brand-ink">{Array.from(sym || "?").slice(0, 3).join("")}</span>
              )}
              <p className="display mt-4 text-[22px] font-bold">{name.trim() || "Your coin"}</p>
              <p className="num text-[13px] text-ink-3">${sym || "TICKER"}</p>
              <p className="mt-3 text-[13px]">
                {predicted ? (
                  <DeadAddress address={predicted} />
                ) : (
                  <span className="num text-ink-3">
                    0x····<span className="dead-suffix">dead</span>
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="panel p-4 text-[13px]">
            <p className="font-semibold">Born with these rules</p>
            <ul className="mt-3 space-y-2 text-ink-2">
              <Rule k="Supply" v={k ? `${formatNumber(Number(k.supply.default), { compact: true })} tokens` : "—"} />
              <Rule k="Start market cap" v="≈ $10k, fixed" />
              <Rule k="Trading fee" v={k ? pct(k.steadyPips.default, 10_000) : "—"} />
              <Rule k="Snipe fee at open" v={k ? `${pct(k.startPips.default, 10_000)} → ${k.decaySecs.default}s` : "—"} />
              <Rule k="Wallet cap" v={k ? `${pct(k.capBps.default, 100)} for ${Number(k.capSecs.default) / 3600}h` : "—"} />
              <Rule k="Creator vest" v={k ? `${pct(k.vestBps.default, 100)} · 30d cliff, 1y` : "—"} />
              <Rule k="Liquidity" v="Locked for good" />
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label flex justify-between">
        <span>{label}</span>
        {hint && <span className="font-normal text-ink-3">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-[12px] text-down">{error}</span>}
    </label>
  );
}

function ReviewRow({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-3">{k}</dt>
      <dd className="num text-right text-ink">{v}</dd>
    </div>
  );
}

function Rule({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex justify-between gap-3">
      <span>{k}</span>
      <span className="num text-ink">{v}</span>
    </li>
  );
}
