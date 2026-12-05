"use client";

import { formatUnits, type Address } from "viem";
import { useSendTransaction } from "wagmi";

import { bankrRead } from "@/lib/bankr";
import { useVesting } from "@/lib/bankr-hooks";
import { NETWORKS, type Net } from "@/lib/networks";
import { formatNumber } from "@/lib/format";
import { useTx } from "@/lib/use-tx";

const tokens = (v: bigint) => formatNumber(Number(formatUnits(v, 18)), { compact: true });
const date = (unix: number) => new Date(unix * 1000).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

/**
 * A coin's vesting: the creator releases their unlocked allocation (only the beneficiary can), and anyone can push the
 * holders' vested slice to the distributor. Shown when the coin vests at all.
 */
export function VestingPanel({ token, account, symbol, net = "base" }: { token: Address; account: Address | undefined; symbol: string; net?: Net }) {
  const vesting = useVesting(token, net);
  const { run, pending } = useTx(net);
  const { mutateAsync } = useSendTransaction();
  const v = vesting.data;
  if (!v?.escrow || v.schedules.length === 0 || v.vestingStart == null) return null;
  const start = Number(v.vestingStart);

  return (
    <div className="border border-line bg-panel p-4">
      <p className="text-[13px] font-semibold">Vesting</p>
      <ul className="mt-3 space-y-4">
        {v.schedules.map((s) => {
          const mine = !!account && s.beneficiary.toLowerCase() === account.toLowerCase();
          const cliffEnd = start + Number(s.cliffSeconds);
          const end = start + Number(s.durationSeconds);
          const pct = s.total > 0n ? Number((s.released * 10_000n) / s.total) / 100 : 0;
          return (
            <li key={`${s.role}-${s.beneficiary}`} className="text-[12px]">
              <div className="flex justify-between">
                <span className="font-semibold text-ink capitalize">{s.role === "creator" ? "Creator" : "Holders"}</span>
                <span className="num text-ink-2">
                  {tokens(s.total)} {symbol}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden bg-panel-3">
                <span className="block h-full bg-brand" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-ink-3">
                <span>Released {tokens(s.released)}</span>
                <span>
                  Cliff {date(cliffEnd)} · ends {date(end)}
                </span>
              </div>
              {s.releasable > 0n && (s.role === "holders" || mine) && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    void run(s.role === "creator" ? "Release vested tokens" : "Push holders' vest", async () => {
                      const tx = s.role === "creator" ? await bankrRead(net).vesting.buildRelease(token, account!) : await bankrRead(net).vesting.buildReleaseToHolders(token, account!);
                      return mutateAsync({ to: tx.to, data: tx.data, value: tx.value, gas: tx.gas, chainId: NETWORKS[net].chain.id });
                    })
                  }
                  className="btn btn-primary btn-cut btn-sm mt-2 w-full"
                >
                  {s.role === "creator" ? `Release ${tokens(s.releasable)} ${symbol}` : `Push ${tokens(s.releasable)} ${symbol} to holders`}
                </button>
              )}
              {s.role === "creator" && mine && s.releasable === 0n && <p className="mt-1.5 text-ink-3">Nothing unlocked yet{Date.now() / 1000 < cliffEnd ? `; the cliff ends ${date(cliffEnd)}` : ""}.</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
