import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The necrolock skill is hosted under /skills/necrolock/ (public/). Agents told to install it "from
  // https://necrolock.fun/skills/necrolock" land on its entry file; the zip is at /skills/necrolock.zip.
  // Rewrites, not redirects: installers that don't follow redirects (Bankr's) must get SKILL.md itself.
  // Relative links in SKILL.md (references/…, scripts/…) resolve against /skills/ when the URL has no
  // trailing slash, so those paths are mapped back into the skill folder too.
  async rewrites() {
    return [
      { source: "/skills/necrolock", destination: "/skills/necrolock/SKILL.md" },
      { source: "/skills/references/:path*", destination: "/skills/necrolock/references/:path*" },
      { source: "/skills/scripts/:path*", destination: "/skills/necrolock/scripts/:path*" },
    ];
  },
  // Serve the skill's Markdown as text so agents and browsers read it instead of downloading it.
  async headers() {
    return [
      { source: "/skills/necrolock/:path*.md", headers: [{ key: "Content-Type", value: "text/markdown; charset=utf-8" }] },
      // .ts would otherwise be served as an MPEG transport stream (video/mp2t).
      { source: "/skills/necrolock/:path*.ts", headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }] },
      { source: "/skills/scripts/:path*.ts", headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }] },
    ];
  },
  // Wallet SDKs are only loaded in the browser (when a user connects). Their Node entry points
  // pull optional payment packages we don't use, so keep them out of the server bundle.
  // The share card (src/app/opengraph-image.tsx) reads the site's fonts from disk.
  outputFileTracingIncludes: { "/opengraph-image": ["./src/app/_og/*.ttf"] },
  serverExternalPackages: ["@base-org/account", "@coinbase/cdp-sdk", "@walletconnect/ethereum-provider", "@reown/appkit"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
