import { ImageResponse } from "next/og";

import { BRAND, SkullShapes } from "@/components/logo";

/** Square PNG logo at /logo.png — used as the app icon by Base Account and WalletConnect. */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "transparent" }}>
        <svg width="256" height="256" viewBox="0 0 40 40">
            <rect width="40" height="40" rx="9" fill={BRAND.crypt} />
            <rect x="1" y="1" width="38" height="38" rx="8" fill="none" stroke={BRAND.lime} strokeWidth="1.5" strokeOpacity="0.75" />
            <SkullShapes />
          </svg>
      </div>
    ),
    { width: 256, height: 256 },
  );
}
