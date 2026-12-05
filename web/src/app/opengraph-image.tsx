import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { BRAND, SkullShapes } from "@/components/logo";
import { FEE_COLORS } from "@/lib/fee-colors";
import { site } from "@/lib/site";

import { arbitrumMark, baseMark, bnbMark, robinhoodMark, uniswapMark } from "./_og/marks";

export const alt = `${site.name}: the launchpad where liquidity is locked for good, on Base, BNB Chain, Robinhood Chain and Arbitrum`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The OG renderer only takes plain SVG elements inside <svg>, not components or fragments: unwrap the skull's paths.
const skullPaths = (SkullShapes({}) as { props: { children: React.ReactNode[] } }).props.children;

const C = {
  night: "#0b0810",
  crypt: "#140f1d",
  bone: "#f1ecdc",
  boneDim: "#b9b2c6",
  lime: BRAND.lime,
  line: "rgba(182, 255, 59, 0.35)",
};

/** Bankr's official logo (the same source as /api/brand-logo/bankr). Null if it can't be fetched: the chip goes text-only. */
async function bankrLogo(): Promise<string | null> {
  try {
    const res = await fetch("https://coin-images.coingecko.com/coins/images/52626/large/bankr-static.png", {
      signal: AbortSignal.timeout(6_000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; og-render)" },
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(png|jpeg)$/.test(type)) return null;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

const font = (file: string) => readFile(join(process.cwd(), "src/app/_og", file));

/** A white chip holding an official logo (logos like Base's need a white ground to read as intended). */
function Chip({ logo, label, note }: { logo: string | null; label: string; note?: string }) {
  return (
    <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 8, padding: "9px 10px 9px 9px", borderRadius: 14, background: "#ffffff" }}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} width={34} height={34} alt="" style={{ borderRadius: 8 }} />
      ) : (
        <div style={{ display: "flex", width: 4, height: 34 }} />
      )}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <span style={{ fontFamily: "Grotesk", fontWeight: 700, fontSize: 18, color: "#0b0810", lineHeight: 1.1 }}>{label}</span>
        {note && <span style={{ fontFamily: "Mono", fontSize: 12, color: "#5b5566", lineHeight: 1.2 }}>{note}</span>}
      </div>
    </div>
  );
}

export default async function OpengraphImage() {
  const [anton, grotesk500, grotesk700, mono, bankr] = await Promise.all([
    font("Anton-400.ttf"),
    font("SpaceGrotesk-500.ttf"),
    font("SpaceGrotesk-700.ttf"),
    font("IBMPlexMonoMedium-500.ttf"),
    bankrLogo(),
  ]);

  const facts: [string, string][] = [
    ["~$10k", "start market cap"],
    ["0%", "team allocation"],
    ["Forever", "liquidity lock"],
  ];
  // How the 1% fee splits on coins launched from 2026-12-03 (all four pads), in % of the trade.
  const split: [string, number, string][] = [
    ["Creator", 0.4, FEE_COLORS.creator],
    ["Launchpad", 0.35, FEE_COLORS.launchpad],
    ["Auto-LP", 0.1, FEE_COLORS.autoLp],
    ["Holders", 0.1, FEE_COLORS.holders],
    ["Bankr", 0.05, FEE_COLORS.bankr],
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "48px 56px 44px",
          backgroundColor: C.night,
          backgroundImage:
            "radial-gradient(circle at 78% 30%, rgba(182, 255, 59, 0.16), transparent 42%), radial-gradient(circle at 6% 96%, rgba(124, 77, 196, 0.38), transparent 48%)",
          color: C.bone,
          fontFamily: "Grotesk",
        }}
      >
        {/* Masthead */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <svg width="64" height="64" viewBox="0 0 40 40">
              <rect width="40" height="40" rx="9" fill={BRAND.crypt} />
              <rect x="1" y="1" width="38" height="38" rx="8" fill="none" stroke={BRAND.lime} strokeWidth="1.5" strokeOpacity="0.8" />
              {skullPaths}
            </svg>
            <span style={{ fontFamily: "Anton", fontSize: 46, letterSpacing: 1, lineHeight: 1 }}>NECROLOCK</span>
          </div>
          <span style={{ fontFamily: "Mono", fontSize: 24, color: C.lime, padding: "8px 18px", border: `1.5px solid ${C.line}`, borderRadius: 999 }}>
            necrolock.fun
          </span>
        </div>

        {/* Headline + the tombstone */}
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
          <div style={{ display: "flex", flexDirection: "column", width: 700 }}>
            <span style={{ fontFamily: "Anton", fontSize: 76, lineHeight: 0.98, letterSpacing: 0.5 }}>LIQUIDITY LOCKED</span>
            <span style={{ fontFamily: "Anton", fontSize: 76, lineHeight: 0.98, letterSpacing: 0.5, color: C.lime }}>FOR GOOD.</span>
            <span style={{ fontSize: 22, fontWeight: 500, color: C.boneDim, marginTop: 16, lineHeight: 1.35 }}>One-transaction launches straight into Uniswap v4.</span>
            <span style={{ fontSize: 22, fontWeight: 500, color: C.boneDim, lineHeight: 1.35 }}>Or let your Bankr agent launch it for you.</span>
            {/* Where each trade's 1% fee goes */}
            <span style={{ fontFamily: "Mono", fontSize: 14, letterSpacing: 2, color: C.boneDim, marginTop: 26 }}>EVERY TRADE PAYS 1%</span>
            <div style={{ display: "flex", width: 620, gap: 12, marginTop: 10 }}>
              {split.map(([label, pct, color]) => (
                <div key={label} style={{ display: "flex", flexDirection: "column", flex: 1, borderTop: `4px solid ${color}`, paddingTop: 7 }}>
                  <span style={{ fontSize: 26, fontWeight: 700, color: C.bone, lineHeight: 1 }}>{pct.toFixed(2)}%</span>
                  <span style={{ fontFamily: "Mono", fontSize: 13, color: C.boneDim, marginTop: 5 }}>{label.toLowerCase()}</span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: 390,
              padding: "34px 30px 30px",
              borderRadius: "200px 200px 22px 22px",
              border: `2px solid ${C.line}`,
              background: "linear-gradient(180deg, rgba(31, 24, 44, 0.96), rgba(16, 12, 22, 0.96))",
            }}
          >
            <span style={{ fontFamily: "Mono", fontSize: 16, letterSpacing: 4, color: C.boneDim, marginTop: 18 }}>EVERY COIN ENDS IN</span>
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 6 }}>
              <span style={{ fontFamily: "Mono", fontSize: 46, color: C.boneDim }}>0x…</span>
              <span style={{ fontFamily: "Anton", fontSize: 86, color: C.lime, lineHeight: 1 }}>dEaD</span>
            </div>
            <div style={{ display: "flex", width: "100%", height: 1.5, background: C.line, margin: "16px 0 10px" }} />
            {facts.map(([value, label]) => (
              <div key={label} style={{ display: "flex", width: "100%", alignItems: "baseline", justifyContent: "space-between", padding: "6px 0" }}>
                <span style={{ fontSize: 18, color: C.boneDim }}>{label}</span>
                <span style={{ fontSize: 23, fontWeight: 700, color: C.bone }}>{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Official marks, each on white */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 18 }}>
          <Chip logo={baseMark} label="Base" note="NecroLock #4" />
          <Chip logo={bnbMark} label="BNB Chain" note="NecroLock #1" />
          <Chip logo={robinhoodMark} label="Robinhood" note="NecroLock #4" />
          <Chip logo={arbitrumMark} label="Arbitrum" note="NecroLock #1" />
          <Chip logo={bankr} label="Bankr" note="Launch SDK" />
          <Chip logo={uniswapMark} label="Uniswap v4" note="v4 pool" />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Anton", data: anton, weight: 400, style: "normal" },
        { name: "Grotesk", data: grotesk500, weight: 500, style: "normal" },
        { name: "Grotesk", data: grotesk700, weight: 700, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
      // Kept on Vercel's CDN for a day (the card only changes with a deploy, which clears the CDN); five minutes when
      // Bankr's logo couldn't be fetched, so the chip gets it back soon.
      headers: { "Vercel-CDN-Cache-Control": bankr ? "max-age=86400, stale-while-revalidate=604800" : "max-age=300" },
    },
  );
}
