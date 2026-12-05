import { ImageResponse } from "next/og";

import { BRAND, SkullShapes } from "@/components/logo";
import { splitVanity } from "@/lib/bankr";
import { formatUsd } from "@/lib/format";
import { NETWORKS } from "@/lib/networks";
import { readLaunchForMetadata } from "@/lib/server";
import { site } from "@/lib/site";

export const alt = `${site.name} coin`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The OG renderer only takes plain SVG elements inside <svg>, not components or fragments: unwrap the skull's paths.
const skullPaths = (SkullShapes({}) as { props: { children: React.ReactNode[] } }).props.children;

/**
 * The coin's own logo as a PNG data URL, from our cached logo endpoint (it races the IPFS gateways). The OG renderer
 * can't read WebP, so it is converted here. Null when there is none or it takes too long: the card goes out without it.
 */
async function coinLogo(address: string, net: string): Promise<string | null> {
  try {
    const res = await fetch(`${site.url}/api/coin-logo/${address.toLowerCase()}${net === "base" ? "" : `?chain=${net}`}`, { signal: AbortSignal.timeout(4_000) });
    if (!res.ok) return null;
    const sharp = (await import("sharp")).default;
    const png = await sharp(Buffer.from(await res.arrayBuffer())).resize(240, 240, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function TokenOgImage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const launch = await readLaunchForMetadata(address);
  const logo = launch ? await coinLogo(address, launch.net) : null;
  const network = launch ? NETWORKS[launch.net] : null;
  const name = launch?.name ?? "Not on chain yet";
  const symbol = launch?.symbol ?? null;
  const mcap = formatUsd(launch?.market?.marketCapUsd ?? undefined) ?? "—";
  const vol = formatUsd(launch?.market?.volume24hUsd ?? 0) ?? "$0";
  const [head, suffix] = splitVanity(address);
  const stats: [string, string][] = launch
    ? [
        ["Market cap", mcap],
        ["Volume 24h", vol],
        ["Liquidity", "Locked for good"],
      ]
    : [
        ["Status", "Not launched yet"],
        ["Launching via Bankr?", "Up to 15 min"],
        ["Find coins", "necrolock.fun/explore"],
      ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          backgroundColor: "#07050c",
          backgroundImage: "radial-gradient(circle at 85% 15%, rgba(155, 225, 93, 0.22), transparent 55%), radial-gradient(circle at 10% 90%, rgba(124, 77, 196, 0.32), transparent 50%)",
          color: "#f2eef8",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg width="56" height="56" viewBox="0 0 40 40">
            <rect width="40" height="40" rx="9" fill={BRAND.crypt} />
            <rect x="1" y="1" width="38" height="38" rx="8" fill="none" stroke={BRAND.lime} strokeWidth="1.5" strokeOpacity="0.75" />
            {skullPaths}
          </svg>
          <span style={{ fontSize: 30, fontWeight: 800 }}>{site.name}</span>
          <span style={{ fontSize: 18, color: "#bff08f", letterSpacing: 3, marginLeft: 12 }}>
            {network ? `NECROLOCK #${network.padId.toString()} · BANKR SDK · ${network.name.toUpperCase()}` : "BANKR SDK · BASE · BNB · ROBINHOOD · ARBITRUM"}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} width={150} height={150} alt="" style={{ borderRadius: 28, border: "2px solid rgba(155, 225, 93, 0.45)", objectFit: "cover" }} />
          )}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <span style={{ fontSize: name.length > 18 ? 52 : name.length > 12 ? 64 : 76, fontWeight: 900, letterSpacing: "-0.03em" }}>{name}</span>
            {symbol && (
              <span style={{ padding: "8px 20px", borderRadius: 14, background: "rgba(155, 225, 93, 0.14)", border: "1px solid rgba(155, 225, 93, 0.4)", color: "#bff08f", fontSize: 34, fontWeight: 800 }}>
                ${symbol}
              </span>
            )}
            {network && (
              // The network, with its mark: Base's blue square, BNB Chain's yellow diamond, Robinhood Chain's green feather or Arbitrum's hexagon.
              <span style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 18px", borderRadius: 14, background: "rgba(23, 20, 31, 0.85)", border: "1px solid rgba(172, 164, 189, 0.3)", fontSize: 26, fontWeight: 700, color: "#e4e0ea" }}>
                {launch?.net === "arbitrum" ? (
                  // Arbitrum's official full-color mark (from @web3icons, as the site's ChainLogo draws it).
                  <svg width="30" height="30" viewBox="0 0 24 24"><path fill="#213147" d="M4.515 8.471v7.056c0 .45.245.867.64 1.092l6.205 3.529a1.3 1.3 0 0 0 1.28 0l6.203-3.53c.396-.224.64-.64.64-1.09V8.47c0-.45-.244-.867-.64-1.091L12.64 3.85a1.3 1.3 0 0 0-1.28 0L5.155 7.38a1.25 1.25 0 0 0-.639 1.091" /><path fill="#12AAFF" d="m13.353 13.368-.885 2.39a.3.3 0 0 0 0 .205l1.523 4.112 1.76-1.001-2.113-5.706a.152.152 0 0 0-.285 0m1.774-4.019a.152.152 0 0 0-.285 0l-.885 2.39a.3.3 0 0 0 0 .205l2.494 6.732 1.761-1.001z" /><path fill="#9DCCED" d="M11.998 4.115a.3.3 0 0 1 .126.033l6.715 3.818a.25.25 0 0 1 .126.214v7.635c0 .089-.048.17-.126.214l-6.715 3.819a.25.25 0 0 1-.126.032.3.3 0 0 1-.125-.032l-6.715-3.815a.25.25 0 0 1-.126-.215V8.182c0-.089.048-.17.126-.215l6.715-3.818a.26.26 0 0 1 .125-.034m0-1.115c-.238 0-.478.06-.692.183L4.593 7A1.36 1.36 0 0 0 3.9 8.182v7.635c0 .487.264.938.693 1.181l6.714 3.819a1.41 1.41 0 0 0 1.386 0l6.714-3.818a1.36 1.36 0 0 0 .693-1.182V8.182A1.36 1.36 0 0 0 19.407 7l-6.716-3.817A1.4 1.4 0 0 0 11.998 3" /><path fill="#213147" d="m7.559 18.685.617-1.666 1.244 1.018-1.163 1.046z" /><path fill="#fff" d="M11.433 7.635H9.731a.3.3 0 0 0-.285.197l-3.649 9.852 1.761 1.001 4.018-10.849a.15.15 0 0 0-.143-.2m2.979-.001h-1.703a.3.3 0 0 0-.284.197l-4.167 11.25 1.761 1 4.535-12.246a.15.15 0 0 0-.142-.2" /></svg>
                ) : launch?.net === "robinhood" ? (
                  // Robinhood Chain's official mark (from @web3icons, as the site's ChainLogo draws it).
                  <svg width="30" height="30" viewBox="0 0 24 24">
                    <path
                      fill="#CCFF00"
                      d="M5.104 21h.399c.072 0 .145-.036.169-.096 3.009-7.632 6.283-11.412 8.337-13.675.085-.097.049-.169-.072-.169h-3.673a.42.42 0 0 0-.339.169l-2.634 3.25c-.387.481-.483.927-.483 1.565v3.322c-.858 2.396-1.402 4.02-1.8 5.49-.025.093.011.144.096.144M18.359 3.485c-.568-.602-3.13-.626-4.314-.169a2.3 2.3 0 0 0-.592.35 31 31 0 0 0-2.5 2.383c-.085.084-.05.168.072.168h4.072c.374 0 .592.217.592.59v4.575c0 .12.097.156.169.048l2.453-3.19c.399-.518.52-.674.628-1.397.145-1.059.06-2.684-.58-3.358m-5.256 12.134 1.68-2.757a.5.5 0 0 0 .048-.216V8.047c0-.12-.085-.168-.17-.072-2.525 2.805-4.494 5.754-6.319 9.305-.046.09.012.169.121.133l3.77-1.156c.425-.13.665-.3.87-.638"
                    />
                  </svg>
                ) : launch?.net === "bnb" ? (
                  // BNB Chain's official mark (the same path the site's ChainLogo draws, from @web3icons).
                  <svg width="30" height="30" viewBox="0 0 24 24">
                    <path
                      fill="#F0B90B"
                      d="M7.09 5.755 12 3l4.91 2.755-1.8 1.02L12 5.035l-3.105 1.74zm9.82 3.48-1.8-1.02L12 9.955l-3.105-1.74-1.805 1.02v2.035l3.1 1.74v3.475l1.81 1.02 1.805-1.02V13.01l3.105-1.74zm0 5.515v-2.04l-1.8 1.02v2.035zm1.285.72-3.105 1.735v2.04l4.91-2.76v-5.51l-1.805 1.015zM16.39 7.495l1.8 1.02v2.035L20 9.535v-2.04l-1.805-1.02L16.39 7.5zm-6.2 10.45v2.035L12 21l1.805-1.02v-2.03L12 18.965l-1.805-1.02zm-3.1-3.2 1.8 1.02V13.73l-1.8-1.02v2.04zm3.1-7.25L12 8.515l1.805-1.02L12 6.475 10.195 7.5zm-4.385 1.02 1.805-1.02-1.8-1.02L4 7.5v2.04l1.805 1.015zm0 3.475L4 10.975v5.51l4.91 2.76V17.2l-3.1-1.735v-3.48z"
                    />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24">
                    <rect width="24" height="24" rx="5" fill="#FFFFFF" />
                    <rect x="4" y="4" width="16" height="16" rx="3" fill="#0000FF" />
                  </svg>
                )}
                {network.name}
              </span>
            )}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#aca4bd" }}>
            <span>{`${head.slice(0, 10)}…${head.slice(-6)}`}</span>
            <span style={{ color: "#9be15d", fontWeight: 800 }}>{suffix}</span>
          </div>
        </div>
        </div>

        <div style={{ display: "flex", gap: 24 }}>
          {stats.map(([label, value]) => (
            <div key={label} style={{ flex: 1, display: "flex", flexDirection: "column", padding: "20px 26px", borderRadius: 20, background: "rgba(23, 20, 31, 0.85)", border: "1px solid rgba(172, 164, 189, 0.2)" }}>
              <span style={{ fontSize: 16, color: "#aca4bd", textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</span>
              <span style={{ fontSize: 34, fontWeight: 800, marginTop: 4 }}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      // Kept on Vercel's CDN so each share card is drawn once, not on every crawler hit (drawing costs ~1 s of CPU).
      // An hour when the card is complete; only a minute for a coin not found yet or whose logo didn't load in time,
      // so a fresh launch's card fills in soon. The coin page itself stays live either way.
      headers: { "Vercel-CDN-Cache-Control": launch && logo ? "max-age=3600, stale-while-revalidate=86400" : "max-age=60" },
    },
  );
}
