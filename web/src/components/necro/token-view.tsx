"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Globe, Info, Send, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { erc20Abi, formatUnits, getAddress, isAddress, type Address, type Hex } from "viem";
import { useConnection, useReadContract, useSendTransaction } from "wagmi";

import { BrandLogo, ChainLogo, XLogo } from "@/components/brand-icons";
import { QuoteLogo } from "@/components/quote-logo";
import { bankrRead, quoteMeta } from "@/lib/bankr";
import { FEE_COLORS, type FeeRecipient } from "@/lib/fee-colors";
import { useCoinNet, useIndexedLaunch, useLaunchInfo, useQuoteAsset, useQuotes, useTokenMetadata } from "@/lib/bankr-hooks";
import { explorerAddressUrl, explorerTokenUrl, explorerTxUrl, geckoPoolUrl, isNet, NETWORKS, type Net } from "@/lib/networks";
import { formatNumber, formatUsd, shortAddress, timeAgo } from "@/lib/format";
import { usePoolMarket, useTokenMarkets, useTrades } from "@/lib/gecko";
import { useTx } from "@/lib/use-tx";
import { CoinAvatar } from "./coin-avatar";
import { DeadAddress } from "./dead-address";
import { NumText } from "./num-text";
import { isOfficialToken, isRetiredToken, officialToken, retiredToken } from "@/lib/site";
import { PriceChart } from "./price-chart";
import { SnipeCountdown } from "./snipe-countdown";
import { CoinHolderRewards } from "./holder-rewards";
import { TradePanel } from "./trade-panel";
import { VestingPanel } from "./vesting-panel";

const WAD = 1e18;

export function TokenView({ address, chain }: { address: string; chain?: string }) {
  const valid = isAddress(address, { strict: false });
  // `?chain=bnb` names the network; without it the coin is looked up on Base, then BNB Chain.
  const net = useCoinNet(valid ? getAddress(address) : undefined, isNet(chain) ? chain : undefined);
  if (!valid) return <NotFound />;
  if (isRetiredToken(address)) return <Retired />;
  if (net.isPending) return <PageSkeleton />;
  if (!net.data) return <NotFound address={address} onRetry={() => void net.refetch()} />;
  return <TokenViewInner token={getAddress(address)} net={net.data} />;
}

const PageSkeleton = () => (
  <div className="mx-auto max-w-[1280px] px-4 py-10">
    <div className="skeleton h-[560px] rounded-md" />
  </div>
);

function TokenViewInner({ token, net }: { token: Address; net: Net }) {
  const network = NETWORKS[net];
  const info = useLaunchInfo(token, net);
  const indexed = useIndexedLaunch(token, net);
  const meta = useTokenMetadata(token, net);
  const quotes = useQuotes(net);
  const { address: account } = useConnection();
  const poolId = info.data?.info.poolId;
  const quoteAsset = useQuoteAsset(info.data?.info.quote, net);
  const market = usePoolMarket(poolId, net);
  const trades = useTrades(poolId, token, net);

  if (info.isPending) return <PageSkeleton />;
  if (!info.data) return <NotFound address={token} onRetry={() => void info.refetch()} />;

  const { info: li, key } = info.data;
  const quote = quoteAsset ?? quoteMeta(li.quote, quotes.data);
  const name = indexed.data?.name ?? "Unnamed";
  const symbol = indexed.data?.symbol ?? "COIN";
  const m = market.data;
  const tradingOpen = li.tradingStart <= Math.floor(Date.now() / 1000);
  const fee = li.fees.buy;
  const onOurPad = li.launchpadId === network.padId;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8">
      {/* Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-4">
          <CoinAvatar token={token} symbol={symbol} size={72} rounded="rounded-md" net={net} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="headline truncate text-[36px] sm:text-[44px]">{name}</h1>
              <span className="chip">${symbol}</span>
              <span className="chip inline-flex items-center gap-1">
                <ChainLogo chainId={network.chain.id} size={12} /> {network.name}
              </span>
              <span className="chip inline-flex items-center gap-1">
                <QuoteLogo address={quote.logoKey} symbol={quote.symbol} size={12} /> {symbol}/{quote.symbol}
              </span>
              {!onOurPad && <span className="chip text-amber">Launchpad #{li.launchpadId.toString()}</span>}
              {isOfficialToken(token) && (
                <span className="chip inline-flex items-center gap-1 text-brand-ink">
                  <ShieldCheck className="size-3.5" aria-hidden="true" /> Official Necrolock token
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
              <DeadAddress address={token} copy />
              {meta.data?.external_url && <ExtLink href={meta.data.external_url} icon={<Globe className="size-3.5" />} label="Website" />}
              {meta.data?.tweet_url && <ExtLink href={meta.data.tweet_url} icon={<XLogo size={12} />} label="X" />}
              {meta.data?.telegram && <ExtLink href={meta.data.telegram} icon={<Send className="size-3.5" />} label="Telegram" />}
              <ExtLink href={explorerTokenUrl(net, token)} icon={<ChainLogo chainId={network.chain.id} size={14} />} label={network.explorerName} />
              <ExtLink href={geckoPoolUrl(net, li.poolId)} icon={<BrandLogo name="geckoterminal" size={14} />} label="GeckoTerminal" />
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <HeadStat label="Price" value={m?.priceUsd != null ? `$${formatNumber(m.priceUsd, { sig: 3, maxDecimals: 4 })}` : "—"} />
          <HeadStat label="Market cap" value={formatUsd(m?.marketCapUsd ?? indexed.data?.market.marketCapUsd ?? undefined) ?? "—"} />
          <HeadStat label="Volume 24h" value={formatUsd(m?.volume24hUsd ?? indexed.data?.market.volume24hUsd) ?? "$0"} />
          <HeadStat
            label="24h"
            value={m?.change24hPct != null ? `${m.change24hPct >= 0 ? "+" : ""}${formatNumber(m.change24hPct, { maxDecimals: 1 })}%` : "—"}
            tone={m?.change24hPct == null ? undefined : m.change24hPct >= 0 ? "up" : "down"}
          />
        </dl>
      </div>

      {/* Phones: chart, then the trade box, then the rest. Desktop: two columns. */}
      <div className="mt-6 flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="contents lg:block lg:min-w-0 lg:space-y-4">
          <div className="order-1">
            <PriceChart poolId={li.poolId} net={net} />
          </div>

          <div className="panel order-3 overflow-hidden">
            <div className="border-b border-line px-4 py-2.5 text-[13px] font-semibold">Latest trades</div>
            <div className="scroll-x">
              <table className="w-full min-w-[560px] text-[12px]">
                <thead className="text-ink-3">
                  <tr className="border-b border-line">
                    <th className="px-4 py-2 text-left font-normal">Side</th>
                    <th className="px-4 py-2 text-right font-normal">{symbol}</th>
                    <th className="px-4 py-2 text-right font-normal">{quote.symbol}</th>
                    <th className="px-4 py-2 text-right font-normal">USD</th>
                    <th className="px-4 py-2 text-right font-normal">Trader</th>
                    <th className="px-4 py-2 text-right font-normal">When</th>
                  </tr>
                </thead>
                <tbody>
                  {(trades.data ?? []).slice(0, 25).map((t) => (
                    <tr key={t.tx + t.kind + t.tokenAmount} className="border-b border-line/60 last:border-0">
                      <td className={`px-4 py-2 font-semibold capitalize ${t.kind === "buy" ? "text-up" : "text-down"}`}>{t.kind}</td>
                      <td className="num px-4 py-2 text-right">{formatNumber(t.tokenAmount, { compact: true })}</td>
                      <td className="num px-4 py-2 text-right">{formatNumber(t.quoteAmount, { maxDecimals: 6 })}</td>
                      <td className="num px-4 py-2 text-right">{formatUsd(t.usd) ?? "—"}</td>
                      <td className="num px-4 py-2 text-right text-ink-2">
                        <a href={explorerTxUrl(net, t.tx)} target="_blank" rel="noreferrer" className="hover:text-ink">
                          {shortAddress(t.trader)}
                        </a>
                      </td>
                      <td className="num px-4 py-2 text-right text-ink-3">{timeAgo(t.time)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {trades.isSuccess && trades.data.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-ink-3">No trades in the last 24 hours.</p>}
          </div>

          {meta.data?.description && (
            <div className="panel order-4 p-4">
              <p className="text-[13px] font-semibold">About</p>
              <p className="mt-2 text-[13px] leading-relaxed whitespace-pre-line text-ink-2">{meta.data.description}</p>
            </div>
          )}
        </div>

        <div className="contents lg:block lg:space-y-4">
          <div className="order-2 space-y-4">
            <SnipeCountdown tradingStart={li.tradingStart} schedule={fee} />
            <TradePanel token={token} symbol={symbol} poolKey={key} quote={quote} tradingOpen={tradingOpen} net={net} />
          </div>
          <div className="order-5 space-y-4">
            <TokenDetails
              token={token}
              symbol={symbol}
              quote={quote}
              quoteAddress={li.quote}
              poolId={li.poolId}
              poolFeePct={fee.steadyPips / 10_000}
              creator={li.feeRecipients[0]?.recipient ?? indexed.data?.launcher ?? li.launcher}
              deployedAt={indexed.data?.deployedAt}
              net={net}
            />
            <FeeSplit shares={li.creatorShares} steadyPips={fee.steadyPips} startPips={fee.startPips} decaySecs={fee.decaySecs} />
            <CreatorEarnings token={token} quote={quote} symbol={symbol} tokenPriceUsd={m?.priceUsd ?? null} net={net} />
            <CreatorFees token={token} recipients={li.feeRecipients.map((r) => r.recipient)} quote={quote} symbol={symbol} net={net} />
            <CoinHolderRewards account={account} launch={indexed.data ?? undefined} quotes={quotes.data} net={net} />
            <VestingPanel token={token} account={account} symbol={symbol} net={net} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The coin's facts at a glance: supply, pool fee, pair, quote contract, pool id, creator and launch date. */
function TokenDetails({
  token,
  symbol,
  quote,
  quoteAddress,
  poolId,
  poolFeePct,
  creator,
  deployedAt,
  net,
}: {
  token: Address;
  symbol: string;
  quote: ReturnType<typeof quoteMeta>;
  quoteAddress: Address;
  poolId: Hex;
  poolFeePct: number;
  creator: Address;
  deployedAt: string | undefined;
  net: Net;
}) {
  const supply = useReadContract({ address: token, abi: erc20Abi, functionName: "totalSupply", chainId: NETWORKS[net].chain.id, query: { staleTime: Infinity } });
  const launched = deployedAt ? new Date(deployedAt) : null;
  return (
    <div className="panel p-4">
      <p className="flex items-center gap-2 text-[13px] font-semibold">
        <Info className="size-4 text-ink-3" aria-hidden /> Token details
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-2">
        <DetailTile label="Total supply" wide>
          {supply.data != null ? (
            <>
              {Number(formatUnits(supply.data, 18)).toLocaleString("en-US", { maximumFractionDigits: 0 })} <span className="text-[11px] text-ink-3">{symbol}</span>
            </>
          ) : (
            "—"
          )}
        </DetailTile>
        <DetailTile label="Trading pair">
          {symbol} / {quote.symbol}
        </DetailTile>
        <DetailTile label="Pool fee">{formatNumber(poolFeePct, { maxDecimals: 2 })}%</DetailTile>
        <DetailTile label="Quote contract">
          <CopyValue value={quoteAddress} href={explorerTokenUrl(net, quoteAddress)} />
        </DetailTile>
        <DetailTile label="Pool">
          <CopyValue value={poolId} href={geckoPoolUrl(net, poolId)} />
        </DetailTile>
        <DetailTile label="Creator">
          <CopyValue value={creator} href={explorerAddressUrl(net, creator)} />
        </DetailTile>
        <DetailTile label="Launched">
          {launched ? (
            <span title={`${launched.toISOString()} (${timeAgo(launched.getTime() / 1000)})`}>
              {launched.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
          ) : (
            "—"
          )}
        </DetailTile>
      </dl>
    </div>
  );
}

function DetailTile({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`min-w-0 rounded-sm border border-line bg-panel-2/40 px-3 py-2 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="num mt-0.5 truncate text-[13px] text-ink">{children}</dd>
    </div>
  );
}

/** A shortened address or id: the text links to the explorer, the icon copies the full value. */
function CopyValue({ value, href }: { value: string; href: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="inline-flex max-w-full items-center gap-1.5">
      <a href={href} target="_blank" rel="noreferrer" className="truncate text-ink hover:text-brand-ink" title={value}>
        {shortAddress(value)}
      </a>
      <button
        type="button"
        onClick={() =>
          void navigator.clipboard.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1400);
          })
        }
        className="shrink-0 text-ink-3 hover:text-ink"
        aria-label="Copy"
        title="Copy"
      >
        {copied ? <Check className="size-3.5 text-brand" /> : <Copy className="size-3.5" />}
      </button>
    </span>
  );
}

function FeeSplit({
  shares,
  steadyPips,
  startPips,
  decaySecs,
}: {
  shares: {
    account: Address;
    sharesWad: bigint;
    creatorShareWad: bigint;
    role: string;
  }[];
  steadyPips: number;
  startPips: number;
  decaySecs: number;
}) {
  const [active, setActive] = useState<FeeRecipient | null>(null);
  const rows: { key: FeeRecipient; label: string; pct: number }[] = [{ key: "bankr", label: "Bankr (half to holders)", pct: 10 }];
  for (const s of shares) {
    const total = (Number(s.sharesWad) / WAD) * 90;
    const creator = (Number(s.creatorShareWad) / WAD) * 90;
    if (s.role === "holders") rows.push({ key: "holders", label: "Holders", pct: total });
    else if (s.role === "autoLp") rows.push({ key: "autoLp", label: "Auto-LP (locked)", pct: total });
    else if (s.role === "buyback") rows.push({ key: "buyback", label: "Buyback", pct: total });
    else {
      if (creator > 0) rows.push({ key: "creator", label: "Creator", pct: creator });
      if (total - creator > 0.0001) rows.push({ key: "launchpad", label: "Launchpad", pct: total - creator });
    }
  }
  const parts = rows.filter((r) => r.pct > 0); // a part at zero draws nothing
  const share = (pct: number) => `${formatNumber(pct, { maxDecimals: 2 })}%`;
  return (
    <div className="panel p-4">
      <p className="text-[13px] font-semibold">Where the fee goes</p>
      <p className="mt-1 text-[12px] text-ink-3">
        {formatNumber(steadyPips / 10_000, { maxDecimals: 2 })}% per trade
        {startPips > steadyPips ? `, ${formatNumber(startPips / 10_000)}% at open falling over ${decaySecs}s` : ""}.
      </p>
      {/* Thin segmented bar: 8px, rounded ends, a 2px panel-colored gap between parts. Hovering a part or its legend
          row lights both and dims the rest. */}
      <div className="mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={parts.map((r) => `${r.label} ${share(r.pct)}`).join(", ")}>
        {parts.map((r) => (
          <span
            key={r.key}
            title={`${r.label}: ${share(r.pct)}`}
            onMouseEnter={() => setActive(r.key)}
            onMouseLeave={() => setActive(null)}
            style={{ flex: `${r.pct} 1 0`, backgroundColor: FEE_COLORS[r.key], opacity: active && active !== r.key ? 0.3 : 1 }}
            className="min-w-[3px] transition-opacity duration-150"
          />
        ))}
      </div>
      <ul className="mt-3 space-y-0.5 text-[12px]">
        {parts.map((r) => (
          <li
            key={r.key}
            onMouseEnter={() => setActive(r.key)}
            onMouseLeave={() => setActive(null)}
            className={`-mx-1.5 flex items-center justify-between rounded-[3px] px-1.5 py-0.5 transition-colors ${active === r.key ? "bg-panel-2" : ""}`}
          >
            <span className="flex items-center gap-2 text-ink-2">
              <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: FEE_COLORS[r.key] }} aria-hidden />
              {r.label}
            </span>
            <span className="num text-ink">{share(r.pct)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Earnings = {
  ok: true;
  creator: Address;
  claimed: { quote: string; token: string };
  claimable: { quote: string; token: string };
  total: { quote: string; token: string };
  claims: number;
};

/**
 * Public: everything this coin's creator has earned from it (claimed + waiting to be claimed), read from Bankr's fee
 * ledger by /api/creator-fees, so anyone can check what the creator takes.
 */
function CreatorEarnings({
  token,
  quote,
  symbol,
  tokenPriceUsd,
  net,
}: {
  token: Address;
  quote: ReturnType<typeof quoteMeta>;
  symbol: string;
  tokenPriceUsd: number | null;
  net: Net;
}) {
  const earnings = useQuery({
    queryKey: ["creator-earnings", net, token],
    queryFn: async () => {
      const r = await fetch(`/api/creator-fees/${token}?chain=${net}`);
      const body = (await r.json()) as Earnings | { ok: false; error: string };
      if (!body.ok) throw new Error(body.error);
      return body;
    },
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });
  // The quote's USD price: stables are $1; anything else from GeckoTerminal (Base only; BNB shows no USD).
  const stable = quote.kind === "stable" || /^USD/.test(quote.symbol);
  const quotePx = useTokenMarkets(!stable && net === "base" ? [quote.address] : []);
  const quoteUsd = stable ? 1 : (quotePx.data?.get(quote.address.toLowerCase())?.priceUsd ?? null);

  const amount = (raw: string, decimals: number) => Number(formatUnits(BigInt(raw), decimals));
  const show = (raw: string, side: "quote" | "token") =>
    side === "quote"
      ? `${formatNumber(amount(raw, quote.decimals), { sig: 4, maxDecimals: 8 })} ${quote.symbol}`
      : `${formatNumber(amount(raw, 18), { compact: true })} ${symbol}`;
  const usdOf = (side: { quote: string; token: string }) => {
    const q = quoteUsd != null ? amount(side.quote, quote.decimals) * quoteUsd : null;
    const t = BigInt(side.token) > 0n ? (tokenPriceUsd != null ? amount(side.token, 18) * tokenPriceUsd : null) : 0;
    return q == null || t == null ? null : q + t;
  };

  const d = earnings.data;
  const hasToken = d ? BigInt(d.total.token) > 0n : false;
  const totalUsd = d ? usdOf(d.total) : null;

  return (
    <div className="panel p-4">
      <p className="text-[13px] font-semibold">Creator earnings</p>
      <p className="mt-1 text-[12px] text-ink-3">All the fees this coin has paid its creator, sniper tax included.</p>
      {earnings.isPending ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          <div className="skeleton h-6 w-40 rounded-sm" />
          <div className="skeleton h-4 w-full rounded-sm" />
          <div className="skeleton h-4 w-full rounded-sm" />
        </div>
      ) : earnings.isError || !d ? (
        <p className="mt-3 text-[12px] text-ink-3">
          Couldn&apos;t read the fee ledger right now.{" "}
          <button type="button" onClick={() => void earnings.refetch()} className="text-ink underline underline-offset-2 hover:text-brand-ink">
            Try again
          </button>
        </p>
      ) : (
        <>
          <p className="num mt-3 text-[20px] leading-tight font-semibold">
            {show(d.total.quote, "quote")}
            {hasToken && <span className="block text-[14px] font-normal text-ink-2">+ {show(d.total.token, "token")}</span>}
          </p>
          {totalUsd != null && <p className="num text-[12px] text-ink-3">≈ {formatUsd(totalUsd) ?? "$0"}</p>}
          <dl className="mt-3 space-y-1 border-t border-line pt-3 text-[12px]">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-ink-2">
                <span className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: FEE_COLORS.creator }} aria-hidden />
                Claimed{d.claims > 0 ? ` (${d.claims} ${d.claims === 1 ? "claim" : "claims"})` : ""}
              </dt>
              <dd className="num text-ink">
                {show(d.claimed.quote, "quote")}
                {BigInt(d.claimed.token) > 0n && <span className="text-ink-3"> + {show(d.claimed.token, "token")}</span>}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-ink-2">
                <span className="size-2.5 shrink-0 rounded-[2px] border border-dashed" style={{ borderColor: FEE_COLORS.creator }} aria-hidden />
                Not claimed yet
              </dt>
              <dd className="num text-ink">
                {show(d.claimable.quote, "quote")}
                {BigInt(d.claimable.token) > 0n && <span className="text-ink-3"> + {show(d.claimable.token, "token")}</span>}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-1">
              <dt className="text-ink-3">Creator wallet</dt>
              <dd className="num">
                <a href={explorerAddressUrl(net, d.creator)} target="_blank" rel="noreferrer" className="text-ink-2 hover:text-ink">
                  {shortAddress(d.creator)}
                </a>
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-snug text-ink-3">Read from Bankr&apos;s fee ledger on {NETWORKS[net].name}. Updates every 5 minutes.</p>
        </>
      )}
    </div>
  );
}

function CreatorFees({ token, recipients, quote, symbol, net }: { token: Address; recipients: Address[]; quote: ReturnType<typeof quoteMeta>; symbol: string; net: Net }) {
  const { address } = useConnection();
  const mine = !!address && recipients.some((r) => r.toLowerCase() === address.toLowerCase());
  const fees = useQuery({
    queryKey: ["bankr", "fees", net, token, address],
    queryFn: () => bankrRead(net).fees.get(token, address!),
    enabled: mine,
    refetchInterval: 30_000,
  });
  const { run, pending } = useTx(net);
  const { mutateAsync } = useSendTransaction();
  if (!mine) return null;
  const q = fees.data?.claimableQuote ?? 0n;
  const t = fees.data?.claimableToken ?? 0n;
  return (
    <div className="panel p-4">
      <p className="text-[13px] font-semibold">Your fees on this coin</p>
      <p className="num mt-2 text-[18px]">
        {formatNumber(Number(formatUnits(q, quote.decimals)), {
          maxDecimals: 6,
        })}{" "}
        {quote.symbol}
        {t > 0n && (
          <span className="text-ink-3">
            {" "}
            + {formatNumber(Number(formatUnits(t, 18)), { compact: true })} {symbol}
          </span>
        )}
      </p>
      <button
        type="button"
        disabled={pending || (q === 0n && t === 0n)}
        onClick={async () => {
          const txs = await bankrRead(net).fees.buildClaim(token, address!);
          for (const [i, tx] of txs.entries()) {
            const ok = await run(txs.length > 1 ? `Claim fees (${i + 1}/${txs.length})` : "Claim fees", () =>
              mutateAsync({
                to: tx.to,
                data: tx.data,
                value: tx.value,
                gas: tx.gas,
                chainId: NETWORKS[net].chain.id,
              }),
            );
            if (!ok) break;
          }
        }}
        className="btn btn-primary mt-3 w-full btn-cut"
      >
        Claim
      </button>
    </div>
  );
}

function HeadStat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="rounded-sm border border-line bg-panel px-3 py-2">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className={`num mt-0.5 text-[15px] font-semibold ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"}`}>
        <NumText value={value} />
      </dd>
    </div>
  );
}

function ExtLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-ink-3 hover:text-ink">
      {icon}
      {label}
    </a>
  );
}

/** The first $Necro (launched through the Bankr app) was replaced by $NECRO on launchpad #4. */
function Retired() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="headline text-[44px]">Not the official token</p>
      <p className="mt-3 text-ink-2">
        ${retiredToken.symbol} at <span className="num break-all text-ink-3">{retiredToken.address}</span> was launched through the Bankr app and is no longer
        Necrolock&apos;s token. The official token is ${officialToken.symbol}, launched on Necrolock itself.
      </p>
      <Link href={`/token/${officialToken.address}`} className="btn btn-primary mt-6 btn-cut">
        Go to ${officialToken.symbol}
      </Link>
    </div>
  );
}

/**
 * No coin at this address. A Necrolock address (…dead) may simply not be on chain yet: a launch through Bankr can take
 * up to 15 minutes after the yes, and agents share the address first. Then keep checking every 15 s for 20 minutes.
 */
function NotFound({ address, onRetry }: { address?: string; onRetry?: () => void }) {
  const pending = Boolean(address && onRetry && /dead$/i.test(address));
  const retry = useRef(onRetry);
  useEffect(() => {
    retry.current = onRetry;
  });
  useEffect(() => {
    if (!pending) return;
    const started = Date.now();
    const id = setInterval(() => {
      if (Date.now() - started > 20 * 60_000) return clearInterval(id);
      retry.current?.();
    }, 15_000);
    return () => clearInterval(id);
  }, [pending]);

  if (pending)
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="headline text-[40px]">Not on chain yet</p>
        <p className="mt-2 text-ink-2">
          No coin lives at this address yet. If it&apos;s being launched through Bankr, it can take up to 15 minutes after the yes. This page checks again by
          itself.
        </p>
        <p className="num mt-3 break-all text-[12px] text-ink-3">{address}</p>
        <Link href="/explore" className="btn btn-primary mt-6 btn-cut">
          Explore the crypt
        </Link>
      </div>
    );
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="headline text-[44px]">Nothing buried here</p>
      <p className="mt-2 text-ink-2">This address isn&apos;t a coin launched on Bankr&apos;s contracts on Base, BNB Chain, Robinhood Chain or Arbitrum.</p>
      <Link href="/explore" className="btn btn-primary mt-6 btn-cut">
        Explore the crypt
      </Link>
    </div>
  );
}
