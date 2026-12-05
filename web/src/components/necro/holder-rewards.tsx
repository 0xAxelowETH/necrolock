"use client";

import Link from "next/link";
import { formatUnits, type Address } from "viem";
import { useSendTransaction } from "wagmi";

import { bankrRead, quoteMeta, type IndexedLaunch, type QuoteAsset } from "@/lib/bankr";
import { useHolderRewards } from "@/lib/bankr-hooks";
import { NETWORKS, type Net } from "@/lib/networks";
import { formatNumber } from "@/lib/format";
import { useTx } from "@/lib/use-tx";

type Leg = { leg: string; asset: Address | null; earned: bigint };

/** "12.5 DEAD + 0.0001 ETH": each earned leg in its own asset (the coin, its pair, or BNKR). */
export function legLabel(legs: Leg[], launch: IndexedLaunch | undefined, quotes: QuoteAsset[] | undefined) {
  return legs
    .map((l) => {
      if (l.leg === "token") return `${formatNumber(Number(formatUnits(l.earned, 18)), { compact: true })} ${launch?.symbol ?? "coin"}`;
      if (l.leg === "bnkr") return `${formatNumber(Number(formatUnits(l.earned, 18)), { maxDecimals: 4 })} BNKR`;
      const q = quoteMeta(l.asset, quotes);
      return `${formatNumber(Number(formatUnits(l.earned, q.decimals)), { maxDecimals: 8 })} ${q.symbol}`;
    })
    .join(" + ");
}

/** Portfolio panel: hold-to-earn rewards across the coins this wallet holds, claimed together. */
export function HolderRewardsPanel({ account, launches, quotes, net = "base" }: { account: Address; launches: IndexedLaunch[]; quotes?: QuoteAsset[]; net?: Net }) {
  const tokens = launches.map((l) => l.tokenAddress);
  const rewards = useHolderRewards(account, tokens, net);
  const { run, pending } = useTx(net);
  const { mutateAsync } = useSendTransaction();
  const rows = rewards.data ?? [];

  async function claimAll() {
    const plan = await bankrRead(net).holders.buildClaimAll(account, rows.map((r) => r.token));
    for (const [i, tx] of plan.txs.entries()) {
      const ok = await run(plan.txs.length > 1 ? `Claim holder rewards (${i + 1}/${plan.txs.length})` : "Claim holder rewards", () =>
        mutateAsync({ to: tx.to, data: tx.data, value: tx.value, gas: tx.gas, chainId: NETWORKS[net].chain.id }),
      );
      if (!ok) break;
    }
  }

  return (
    <section className="border border-line bg-panel p-5">
      <p className="text-[13px] font-semibold">Holder rewards</p>
      <p className="mt-1 text-[12px] text-ink-3">Every coin streams part of its fees to whoever holds it. Nothing to stake: just hold, then claim.</p>
      <ul className="mt-4 divide-y divide-line">
        {rewards.isPending && tokens.length > 0 && <li className="skeleton h-10" />}
        {rows.map((r) => {
          const launch = launches.find((l) => l.tokenAddress.toLowerCase() === r.token.toLowerCase());
          return (
            <li key={r.token} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
              <Link href={`/token/${r.token}`} className="font-semibold hover:text-brand">
                ${launch?.symbol ?? "coin"}
              </Link>
              <span className="num text-right text-ink-2">{legLabel(r.legs, launch, quotes)}</span>
            </li>
          );
        })}
        {(rewards.isSuccess || tokens.length === 0) && rows.length === 0 && <li className="py-2 text-[13px] text-ink-3">No holder rewards yet. They accrue every second while you hold.</li>}
      </ul>
      <button type="button" disabled={rows.length === 0 || pending} onClick={() => void claimAll()} className="btn btn-primary btn-cut mt-4 w-full">
        Claim holder rewards
      </button>
    </section>
  );
}

/** Token page panel: this wallet's rewards on one coin. Hidden when it holds none of it. */
export function CoinHolderRewards({ account, launch, quotes, net = "base" }: { account: Address | undefined; launch: IndexedLaunch | undefined; quotes?: QuoteAsset[]; net?: Net }) {
  const token = launch?.tokenAddress;
  const rewards = useHolderRewards(account, token ? [token] : [], net);
  const { run, pending } = useTx(net);
  const { mutateAsync } = useSendTransaction();
  const row = rewards.data?.[0];
  if (!account || !token || !row) return null;
  return (
    <div className="border border-line bg-panel p-4">
      <p className="text-[13px] font-semibold">Your holder rewards</p>
      <p className="num mt-2 text-[15px]">{legLabel(row.legs, launch, quotes)}</p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          void run("Claim holder rewards", async () => {
            const tx = await bankrRead(net).holders.buildClaim(token, account);
            return mutateAsync({ to: tx.to, data: tx.data, value: tx.value, gas: tx.gas, chainId: NETWORKS[net].chain.id });
          })
        }
        className="btn btn-primary btn-cut mt-3 w-full"
      >
        Claim
      </button>
    </div>
  );
}
