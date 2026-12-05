"use client";

import { useQuery } from "@tanstack/react-query";
import { Gift, Rocket, Wallet } from "lucide-react";
import Link from "next/link";
import { erc20Abi, formatUnits, type Address } from "viem";
import { useConnection, useSendTransaction } from "wagmi";

import { ChainLogo } from "@/components/brand-icons";
import { ConnectButton } from "@/components/connect-button";
import { QuoteLogo } from "@/components/quote-logo";
import { bankrRead, publicClientOf, quoteMeta } from "@/lib/bankr";
import { useLaunches, useOwed, useQuotes, type PadLaunch } from "@/lib/bankr-hooks";
import { formatNumber, formatUsd } from "@/lib/format";
import { usePoolMarkets } from "@/lib/gecko";
import { coinHref, NETS, NETWORKS, type Net } from "@/lib/networks";
import { useTx } from "@/lib/use-tx";
import { CoinAvatar } from "./coin-avatar";
import { CoinCard } from "./coin-card";
import { HolderRewardsPanel } from "./holder-rewards";

export function PortfolioView() {
  const { address, isConnected } = useConnection();
  if (!isConnected || !address) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20">
        <div className="mx-auto max-w-xl text-center">
          <h1 className="headline text-[40px] sm:text-[52px]">Portfolio</h1>
          <p className="mt-2 text-ink-2">Connect a wallet to see your coins, your launches and the fees you can claim on Base, BNB Chain, Robinhood Chain and Arbitrum.</p>
          <ConnectButton className="btn-lg mt-6 btn-cut" />
        </div>
        <ul className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-3">
          {[
            { icon: Wallet, title: "Your coins", body: "Every Necrolock coin you hold on Base, BNB Chain, Robinhood Chain and Arbitrum, with what it is worth now." },
            { icon: Rocket, title: "Your launches", body: "The coins you created, their market cap and the trading fees they have earned you." },
            { icon: Gift, title: "Claims", body: "Creator fees, holder rewards and vested tokens, each claimable with one transaction." },
          ].map((c) => (
            <li key={c.title} className="bg-panel p-5">
              <c.icon className="size-5 text-brand" aria-hidden />
              <p className="mt-3 text-[15px] font-semibold text-ink">{c.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{c.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-center text-[13px] text-ink-3">
          No wallet yet? Look around first:{" "}
          <Link href="/explore" className="font-semibold text-brand-ink hover:underline">
            explore coins
          </Link>{" "}
          or{" "}
          <Link href="/docs" className="font-semibold text-brand-ink hover:underline">
            read how it works
          </Link>
          .
        </p>
      </div>
    );
  }
  return <Portfolio account={address} />;
}

function Portfolio({ account }: { account: Address }) {
  const baseQuotes = useQuotes();
  const bnbQuotes = useQuotes("bnb");
  const rhQuotes = useQuotes("robinhood");
  const arbQuotes = useQuotes("arbitrum");
  const allQuotes = [...(baseQuotes.data ?? []), ...(bnbQuotes.data ?? []), ...(rhQuotes.data ?? []), ...(arbQuotes.data ?? [])];
  const all = useLaunches({ limit: 100 });
  const mine = useLaunches({ launcher: account, limit: 100 });

  const launches = all.data?.launches ?? [];
  // Balances on each network: one multicall per network over that network's coins.
  const balances = useQuery({
    queryKey: ["bankr", "holdings", account, launches.map((l) => `${l.net}:${l.tokenAddress}`).join(",")],
    queryFn: async () => {
      const rows = await Promise.all(
        NETS.map(async (net) => {
          const list = launches.filter((l) => l.net === net);
          if (list.length === 0) return [];
          const res = await publicClientOf(net)
            .multicall({
              contracts: list.map((l) => ({ address: l.tokenAddress, abi: erc20Abi, functionName: "balanceOf", args: [account] }) as const),
              allowFailure: true,
            })
            .catch(() => []);
          return list.map((l, i) => ({ launch: l, balance: res[i]?.status === "success" ? (res[i].result as bigint) : 0n }));
        }),
      );
      return rows.flat().filter((x) => x.balance > 0n);
    },
    enabled: launches.length > 0,
    refetchInterval: 30_000,
  });
  const markets = usePoolMarkets((balances.data ?? []).map((h) => ({ poolId: h.launch.poolId, net: h.launch.net })));
  const held = (net: Net) => (balances.data ?? []).filter((h) => h.launch.net === net).map((h) => h.launch);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10">
      <p className="eyebrow">Your coins, launches and everything you can claim</p>
      <h1 className="headline mt-1.5 text-[40px] sm:text-[52px]">Portfolio</h1>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          {NETS.map((net) => (
            <OwedFees key={net} account={account} net={net} />
          ))}
        </div>

        <section className="panel p-5">
          <p className="text-[13px] font-semibold">Coins you hold</p>
          <div className="mt-3 divide-y divide-line">
            {balances.isPending && launches.length > 0 && <div className="skeleton h-14 rounded-lg" />}
            {(balances.data ?? []).map(({ launch, balance }) => {
              const amount = Number(formatUnits(balance, 18));
              const price = markets.data?.get(launch.poolId.toLowerCase())?.priceUsd;
              return (
                <Link key={`${launch.net}:${launch.tokenAddress}`} href={coinHref(launch.tokenAddress, launch.net)} className="flex items-center gap-3 py-3 hover:opacity-90">
                  <CoinAvatar token={launch.tokenAddress} symbol={launch.symbol} size={36} net={launch.net} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate font-semibold">
                      {launch.name} <ChainLogo chainId={NETWORKS[launch.net].chain.id} size={12} />
                    </p>
                    <p className="num text-[12px] text-ink-3">
                      {formatNumber(amount, { compact: true })} ${launch.symbol}
                    </p>
                  </div>
                  <span className="num text-[14px]">{price != null ? (formatUsd(amount * price) ?? "—") : "—"}</span>
                </Link>
              );
            })}
            {balances.isSuccess && balances.data.length === 0 && <p className="py-3 text-[13px] text-ink-3">No Necrolock coins in this wallet.</p>}
          </div>
        </section>
      </div>

      {NETS.map((net) =>
        held(net).length > 0 || net === "base" ? (
          <div key={net} className="mt-4">
            <HolderRewardsPanel account={account} launches={held(net)} quotes={net === "base" ? baseQuotes.data : bnbQuotes.data} net={net} />
          </div>
        ) : null,
      )}

      <section className="mt-10">
        <h2 className="headline text-[36px]">Your launches</h2>
        <p className="mt-1 text-[13px] text-ink-3">Open a coin to see its vesting and release your unlocked allocation after the cliff.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(mine.data?.launches ?? []).map((l: PadLaunch) => (
            <CoinCard key={`${l.net}:${l.tokenAddress}`} launch={l} quotes={allQuotes} />
          ))}
        </div>
        {mine.isSuccess && mine.data.launches.length === 0 && (
          <p className="mt-3 text-[13px] text-ink-3">
            None yet. <Link href="/launch" className="text-brand-ink hover:underline">Launch your first coin.</Link>
          </p>
        )}
      </section>
    </div>
  );
}

/** Creator fees and launchpad shares `account` can claim on one network, with a claim-all button. */
function OwedFees({ account, net }: { account: Address; net: Net }) {
  const network = NETWORKS[net];
  const quotes = useQuotes(net);
  const owed = useOwed(account, net);
  const { run, pending } = useTx(net);
  const { mutateAsync } = useSendTransaction();
  const totals = owed.data?.totalByQuote ?? [];
  const hasOwed = totals.some((t) => t.amount > 0n);

  async function claimAll() {
    const { txs } = await bankrRead(net).fees.buildClaimAll(account);
    for (const [i, tx] of txs.entries()) {
      const ok = await run(txs.length > 1 ? `Claim fees on ${network.name} (${i + 1}/${txs.length})` : `Claim all fees on ${network.name}`, () =>
        mutateAsync({ to: tx.to, data: tx.data, value: tx.value, gas: tx.gas, chainId: network.chain.id }),
      );
      if (!ok) break;
    }
  }

  // BNB Chain stays out of the way until there is something to claim there.
  if (net !== "base" && owed.isSuccess && !hasOwed) return null;
  return (
    <section className="tomb p-5 pt-6">
      <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
        <ChainLogo chainId={network.chain.id} size={14} /> Fees you can claim on {network.name}
      </p>
      <p className="mt-1 text-[12px] text-ink-3">Creator fees and launchpad shares on every Bankr coin there, in each pair currency.</p>
      <ul className="mt-4 space-y-2">
        {owed.isPending && <li className="skeleton h-10 rounded-lg" />}
        {totals.map((t) => {
          const q = quoteMeta(t.quote, quotes.data);
          return (
            <li key={t.quote} className="flex items-center justify-between rounded-sm border border-line bg-bg/60 px-3 py-2.5">
              <span className="inline-flex items-center gap-2">
                <QuoteLogo address={q.logoKey} symbol={q.symbol} size={18} />
                {q.symbol}
              </span>
              <span className="num text-[15px] font-semibold">{formatNumber(Number(formatUnits(t.amount, q.decimals)), { maxDecimals: 8 })}</span>
            </li>
          );
        })}
        {owed.isSuccess && totals.length === 0 && <li className="text-[13px] text-ink-3">Nothing to claim yet.</li>}
        {owed.isError && <li className="text-[13px] text-amber">Bankr&apos;s account index is catching up. Try again in a minute.</li>}
      </ul>
      <button type="button" disabled={!hasOwed || pending} onClick={() => void claimAll()} className="btn btn-primary btn-lg mt-4 w-full btn-cut">
        Claim everything on {network.name}
      </button>
    </section>
  );
}
