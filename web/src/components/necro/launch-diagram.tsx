"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * "How it works" as one isometric drawing in three steps: the coin, its pool, and the lock under it.
 * Each step lights its layer and moves the stack (the coin drops into the pool, the pool settles on the lock).
 * Steps advance on their own every STEP_MS; Pause stops that, and reduced motion starts paused.
 */
const STEP_MS = 6000;

const STEPS = [
  {
    tab: "Your coin",
    title: "A name becomes a coin.",
    body: "Name, ticker and image, burned in for good. A fixed supply, minted once, at an address that ends in dead.",
  },
  {
    tab: "The pool",
    title: "It trades from the first block.",
    body: "The coin opens on Uniswap v4 against the pair you pick: ETH, USDC, $BNKR or a tokenized stock. Bankr's hook takes the fee and the sniper tax.",
  },
  {
    tab: "The lock",
    title: "The liquidity never leaves.",
    body: "The pool's liquidity sits in Bankr's locker. No contract has a function to pull it, so there is nothing to rug.",
  },
] as const;

// Isometric projection: x to the lower right, y to the lower left, z up. Origin at the drawing's centre.
const CX = 240;
const CY = 250;
const iso = (x: number, y: number, z: number) => [CX + (x - y) * 0.866, CY + (x + y) * 0.5 - z] as const;
const pts = (...p: (readonly [number, number])[]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");

/** A square slab of half-size s from height z to z + t: top, left and right faces. */
function Slab({ s, z, t, ox = 0, oy = 0, className }: { s: number; z: number; t: number; ox?: number; oy?: number; className?: string }) {
  const p = (x: number, y: number, h: number) => iso(ox + x, oy + y, h);
  const top = [p(-s, -s, z + t), p(s, -s, z + t), p(s, s, z + t), p(-s, s, z + t)];
  const left = [p(-s, s, z + t), p(s, s, z + t), p(s, s, z), p(-s, s, z)];
  const right = [p(s, -s, z + t), p(s, s, z + t), p(s, s, z), p(s, -s, z)];
  return (
    <g className={className}>
      <polygon points={pts(...left)} className="ld-side" />
      <polygon points={pts(...right)} className="ld-side-2" />
      <polygon points={pts(...top)} className="ld-top" />
    </g>
  );
}

/** A flat circle of radius r at height z, as the ellipse it projects to. */
const ring = (r: number, z: number) => {
  const [x, y] = iso(0, 0, z);
  return { cx: x, cy: y, rx: r * 1.2247, ry: r * 0.7071 };
};

export function LaunchDiagram() {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [cycle, setCycle] = useState(0); // restarts the progress bar when a tab is picked

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);

  const pick = (i: number) => {
    setStep(i);
    setCycle((c) => c + 1);
  };

  // Stack positions per step: the coin drops into the pool (1), the pool settles on the lock (2).
  const poolDrop = step === 2 ? 58 : 0;
  const coinDrop = step === 0 ? 0 : 78 + poolDrop;

  const coinZ = 182;
  const coinR = 34;
  const coinT = 12;
  const cTop = ring(coinR, coinZ + coinT);
  const cBot = ring(coinR, coinZ);
  const poolZ = 92;
  const poolT = 16;
  const lockT = 20;
  const L = 112; // lock half-size
  const P = 86; // pool half-size

  return (
    <div className="launch-diagram border border-line bg-panel" data-step={step} data-paused={paused || undefined}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <p className="text-[12px] text-ink-2">One transaction. Locked for good.</p>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
          aria-pressed={paused}
        >
          {paused ? <Play size={13} aria-hidden /> : <Pause size={13} aria-hidden />}
          {paused ? "Play" : "Pause"}
        </button>
      </div>

      <svg viewBox="0 16 480 350" className="block h-auto w-full" role="img" aria-label={`${STEPS[step].tab}: ${STEPS[step].title}`}>
        <defs>
          <pattern id="ld-dots" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.9" className="ld-dot" />
          </pattern>
          <radialGradient id="ld-glow">
            <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="480" height="400" fill="url(#ld-dots)" />

        {/* 03 the lock: the base everything rests on */}
        <g className="ld-layer ld-lock">
          <Slab s={L} z={0} t={lockT} />
          <polygon points={pts(iso(-L + 24, -L + 24, lockT), iso(L - 24, -L + 24, lockT), iso(L - 24, L - 24, lockT), iso(-L + 24, L - 24, lockT))} className="ld-inset" />
          {/* padlock engraved on the front face, before the words */}
          <g transform={`matrix(0.866 0.5 0 1 ${iso(-L + 16, L, 5)[0]} ${iso(-L + 16, L, 5)[1]})`} className="ld-padlock">
            <rect x="0" y="-7" width="9" height="7" rx="1" />
            <path d="M 2 -7 v -2.5 a 2.5 2.5 0 0 1 5 0 v 2.5" fill="none" />
          </g>
          <text transform={`matrix(0.866 0.5 0 1 ${iso(-L + 30, L, 6)[0]} ${iso(-L + 30, L, 6)[1]})`} className="ld-engrave">
            NO WITHDRAW FUNCTION
          </text>
          {/* corner posts */}
          {[[-L + 10, -L + 10], [L - 10, -L + 10], [L - 10, L - 10], [-L + 10, L - 10]].map(([x, y]) => (
            <Slab key={`${x}${y}`} s={9} z={lockT} t={12} ox={x} oy={y} className="ld-post" />
          ))}
        </g>

        {/* guide lines between the layers */}
        <g className="ld-guides">
          {[[-P + 6, -P + 6], [P - 6, -P + 6], [P - 6, P - 6], [-P + 6, P - 6]].map(([x, y]) => {
            const a = iso(x, y, lockT);
            const b = iso(x, y, poolZ);
            return <line key={`${x}${y}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
          })}
        </g>

        {/* 02 the pool */}
        <g className="ld-layer ld-pool" style={{ transform: `translateY(${poolDrop}px)` }}>
          <Slab s={P} z={poolZ} t={poolT} />
          <ellipse {...ring(54, poolZ + poolT)} className="ld-well" />
          <ellipse {...ring(54, poolZ + poolT)} className="ld-ring" />
          <ellipse {...ring(44, poolZ + poolT)} className="ld-ring-inner" />
          <ellipse {...ring(34, poolZ + poolT - 6)} fill="url(#ld-glow)" className="ld-liquid" />
          <text transform={`matrix(0.866 0.5 0 1 ${iso(-P + 22, P, poolZ + 5)[0]} ${iso(-P + 22, P, poolZ + 5)[1]})`} className="ld-engrave">
            UNISWAP V4 · BANKR HOOK
          </text>
        </g>

        {/* 01 the coin */}
        <g className="ld-layer ld-coin" style={{ transform: `translateY(${coinDrop}px)` }}>
          <g className="ld-bob">
            <path
              d={`M ${cBot.cx - cBot.rx} ${cBot.cy} A ${cBot.rx} ${cBot.ry} 0 0 0 ${cBot.cx + cBot.rx} ${cBot.cy} L ${cTop.cx + cTop.rx} ${cTop.cy} A ${cTop.rx} ${cTop.ry} 0 0 1 ${cTop.cx - cTop.rx} ${cTop.cy} Z`}
              className="ld-coin-side"
            />
            {Array.from({ length: 22 }, (_, i) => {
              const a = Math.PI * (i / 21);
              const x = cBot.cx - Math.cos(a) * cBot.rx;
              const y = cBot.cy + Math.sin(a) * cBot.ry;
              return <line key={i} x1={x} y1={y} x2={x} y2={y - coinT} className="ld-ridge" />;
            })}
            <ellipse {...cTop} className="ld-coin-top" />
            <ellipse {...ring(coinR - 7, coinZ + coinT)} className="ld-coin-rim" />
            <text transform={`matrix(0.866 0.5 -0.866 0.5 ${cTop.cx} ${cTop.cy})`} className="ld-coin-mark" textAnchor="middle" dy="4">
              …dead
            </text>
          </g>
        </g>

        {/* callouts */}
        {/* the label stays put; only the leader's end follows the coin down */}
        <g className="ld-callout" data-for="0">
          <polyline points={pts([cTop.cx - cTop.rx - 4, cTop.cy + 8 + coinDrop], [128, 44], [14, 44])} />
          <text x="14" y="38" className="ld-callout-title">01 Your coin</text>
          <text x="14" y="58" className="ld-callout-note">Fixed supply, ends in dead</text>
        </g>
        <g className="ld-callout" data-for="1" style={{ transform: `translateY(${poolDrop}px)` }}>
          <polyline points={pts([iso(P, -P, poolZ + poolT)[0] + 6, iso(P, -P, poolZ + poolT)[1]], [466, iso(P, -P, poolZ + poolT)[1]])} />
          <text x="466" y={iso(P, -P, poolZ + poolT)[1] - 22} textAnchor="end" className="ld-callout-title">02 The pool</text>
          <text x="466" y={iso(P, -P, poolZ + poolT)[1] - 8} textAnchor="end" className="ld-callout-note">Trades at once</text>
        </g>
        <g className="ld-callout" data-for="2">
          <polyline points={pts(iso(-L + 40, L, 8), [iso(-L + 40, L, 8)[0], 336], [14, 336])} />
          <text x="14" y="330" className="ld-callout-title">03 The lock</text>
          <text x="14" y="352" className="ld-callout-note">No expiry</text>
        </g>
      </svg>

      <div role="tablist" aria-label="How a launch works" className="grid grid-cols-3 border-t border-line">
        {STEPS.map((s, i) => (
          <button
            key={s.tab}
            type="button"
            role="tab"
            aria-selected={step === i}
            onClick={() => pick(i)}
            className={`relative px-3 pb-3 pt-2.5 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${step === i ? "text-ink" : "text-ink-3 hover:text-ink-2"}`}
          >
            <span className="mr-1.5 font-mono text-[11px] text-ink-3">0{i + 1}</span>
            {s.tab}
            <span className="absolute inset-x-0 bottom-0 h-[2px] bg-line" aria-hidden />
            {step === i && (
              <span
                key={cycle}
                className="ld-progress absolute bottom-0 left-0 h-[2px] bg-brand"
                style={{ animationDuration: `${STEP_MS}ms` }}
                onAnimationEnd={() => setStep((n) => (n + 1) % STEPS.length)}
                aria-hidden
              />
            )}
          </button>
        ))}
      </div>

      {/* All three texts share one grid cell, so the box is always as tall as the longest and nothing beside it moves
          when the steps change. Only the current one is visible. */}
      <div className="grid px-4 pb-4 pt-3.5" role="tabpanel" aria-live={paused ? "polite" : "off"}>
        {STEPS.map((s, i) => (
          <div key={s.tab} className={`[grid-area:1/1] ${i === step ? "" : "invisible"}`} aria-hidden={i !== step}>
            <p className="headline text-[20px]">{s.title}</p>
            <p className="mt-1.5 max-w-[56ch] text-[13px] leading-relaxed text-ink-2">{s.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
