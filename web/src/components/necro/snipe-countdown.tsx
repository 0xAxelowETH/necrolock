"use client";

import { Timer } from "lucide-react";
import { useEffect, useState } from "react";

import { formatNumber } from "@/lib/format";

/** A fee schedule as the hook applies it: `startPips` falling linearly to `steadyPips` over `decaySecs`. */
type Schedule = { startPips: number; steadyPips: number; decaySecs: number };

/** The SDK's FeeMath.feePipsAt: the drop is rounded down, as on chain. */
const feePipsAt = (s: Schedule, secs: number) =>
  secs >= s.decaySecs ? s.steadyPips : s.startPips - Math.floor(((s.startPips - s.steadyPips) * secs) / s.decaySecs);

const pct = (pips: number) => `${formatNumber(pips / 10_000, { maxDecimals: 2 })}%`;

/**
 * The snipe window, live: before trading opens, a countdown to the open; during the decay, the fee a trade pays right
 * now and the seconds until it reaches the normal fee. Renders nothing once the window is over.
 */
export function SnipeCountdown({ tradingStart, schedule }: { tradingStart: number; schedule: Schedule }) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  const end = tradingStart + schedule.decaySecs;
  const active = schedule.startPips > schedule.steadyPips && now < end;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now() / 1000), 200);
    return () => clearInterval(id);
  }, [active]);

  if (!active) return null;

  if (now < tradingStart) {
    const left = Math.ceil(tradingStart - now);
    return (
      <div className="panel border-amber/50 p-4" role="status">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-amber">
          <Timer className="size-4" aria-hidden="true" /> Trading opens in <span className="num">{left}s</span>
        </p>
        <p className="mt-1 text-[12px] text-ink-3">
          The first trades pay {pct(schedule.startPips)}, falling to {pct(schedule.steadyPips)} over {schedule.decaySecs}s.
        </p>
      </div>
    );
  }

  const elapsed = now - tradingStart;
  const fee = feePipsAt(schedule, Math.floor(elapsed));
  const left = Math.max(0, Math.ceil(end - now));
  const done = Math.min(1, elapsed / schedule.decaySecs);

  return (
    <div className="panel border-down/50 p-4" role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-down">
          <Timer className="size-4" aria-hidden="true" /> Snipe fee active
        </p>
        <p className="num text-[13px] text-ink-2">
          {left}s left
        </p>
      </div>
      <p className="num mt-2 text-[28px] leading-none font-semibold text-ink">{pct(fee)}</p>
      <p className="mt-1 text-[12px] text-ink-3">
        A trade right now pays this fee. It falls to {pct(schedule.steadyPips)} when the timer ends.
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full bg-down transition-[width] duration-200 ease-linear" style={{ width: `${(1 - done) * 100}%` }} />
      </div>
    </div>
  );
}
