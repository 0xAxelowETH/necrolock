"use client";

import { useMemo, useState } from "react";
import type { Hex } from "viem";

import { formatNumber } from "@/lib/format";
import { TIMEFRAMES, useCandles, type Candle } from "@/lib/gecko";
import type { Net } from "@/lib/networks";
import { NumText } from "./num-text";

const W = 800;
const H = 320;
const PAD = { l: 8, r: 128, t: 12, b: 22 };

const fmtPrice = (v: number) => <NumText value={formatNumber(v, { sig: 3, maxDecimals: 4 })} />;
const GRID = [0, 0.25, 0.5, 0.75, 1];

/** USD candles from GeckoTerminal, drawn as SVG; volume bars along the bottom. */
export function PriceChart({ poolId, net = "base" }: { poolId: Hex | undefined; net?: Net }) {
  const [tf, setTf] = useState(TIMEFRAMES[1]);
  const { data, isPending, isError } = useCandles(poolId, tf, net);
  const [hover, setHover] = useState<Candle | null>(null);

  const geo = useMemo(() => {
    const c = data ?? [];
    if (c.length === 0) return null;
    const lo = Math.min(...c.map((x) => x.l));
    const hi = Math.max(...c.map((x) => x.h));
    const span = hi - lo || hi * 0.02 || 1;
    const maxV = Math.max(...c.map((x) => x.v), 1);
    const iw = W - PAD.l - PAD.r;
    const ih = H - PAD.t - PAD.b;
    const slots = Math.max(c.length, 30);
    const step = iw / slots;
    // Newest candle sits at the right edge, as on any exchange chart, even when there are only a few.
    const x0 = PAD.l + (slots - c.length) * step;
    const y = (v: number) => PAD.t + ih - ((v - (lo - span * 0.08)) / (span * 1.16)) * ih;
    return { c, step, x0, y, maxV, lo, hi, ih };
  }, [data]);

  const last = hover ?? data?.at(-1);

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <div className="num text-[12px] text-ink-3">
          {last ? (
            <>
              O <span className="text-ink-2">{fmtPrice(last.o)}</span> H <span className="text-ink-2">{fmtPrice(last.h)}</span> L{" "}
              <span className="text-ink-2">{fmtPrice(last.l)}</span> C <span className={last.c >= last.o ? "text-up" : "text-down"}>{fmtPrice(last.c)}</span> · Vol ${formatNumber(last.v, { compact: true })}
            </>
          ) : (
            "Price (USD)"
          )}
        </div>
        <div className="seg" role="group" aria-label="Timeframe">
          {TIMEFRAMES.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === tf.id} onClick={() => setTf(t)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative aspect-[4/3] w-full sm:aspect-[5/2]">
        {isPending && <div className="skeleton absolute inset-3" />}
        {!isPending && !geo && (
          <div className="absolute inset-0 grid place-items-center px-6 text-center text-[13px] text-ink-3">
            {isError ? "Chart data is unavailable right now." : "The chart appears after the first trades are indexed (a few minutes)."}
          </div>
        )}
        {geo && (
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
            {GRID.map((f) => {
              const yy = geo.y(geo.lo + (geo.hi - geo.lo) * f);
              return <line key={f} x1={PAD.l} x2={W - PAD.r} y1={yy} y2={yy} stroke="var(--color-line)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />;
            })}
            {geo.c.map((k, i) => {
              const x = geo.x0 + i * geo.step + geo.step / 2;
              const up = k.c >= k.o;
              const color = up ? "var(--color-up)" : "var(--color-down)";
              const bw = Math.max(1.5, geo.step * 0.62);
              const vh = (k.v / geo.maxV) * geo.ih * 0.18;
              return (
                <g key={k.t} onMouseEnter={() => setHover(k)}>
                  <rect x={x - geo.step / 2} y={PAD.t} width={geo.step} height={H - PAD.t - PAD.b} fill="transparent" />
                  <rect x={x - bw / 2} y={H - PAD.b - vh} width={bw} height={vh} fill={color} opacity="0.18" />
                  <line x1={x} x2={x} y1={geo.y(k.h)} y2={geo.y(k.l)} stroke={color} strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <rect x={x - bw / 2} y={geo.y(Math.max(k.o, k.c))} width={bw} height={Math.max(1, Math.abs(geo.y(k.o) - geo.y(k.c)))} fill={color} />
                </g>
              );
            })}
          </svg>
        )}
        {/* Price labels as HTML so they keep their size when the SVG stretches to the panel. */}
        {geo &&
          GRID.map((f) => {
            const v = geo.lo + (geo.hi - geo.lo) * f;
            return (
              <span
                key={f}
                className="num pointer-events-none absolute right-2 -translate-y-1/2 text-[10px] text-ink-3"
                style={{ top: `${(geo.y(v) / H) * 100}%` }}
              >
                <NumText value={formatNumber(v, { sig: 4, maxDecimals: 4 })} />
              </span>
            );
          })}
      </div>
    </div>
  );
}
