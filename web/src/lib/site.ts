/**
 * Brand + copy configuration. Rename the launchpad or change socials here — every page reads from this file.
 */
export const site = {
  name: "Necrolock",
  tagline: "Liquidity locked for good.",
  description:
    "Necrolock is a fair-launch token launchpad on Base. Liquidity locked for good: one-transaction launches straight into Uniswap v4 at a ~$10k market cap, zero team allocation, and liquidity that can never be removed.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://necrolock.fun" : "http://localhost:3000")).replace(/\/$/, ""),
  /** Leave empty to hide a social link. */
  socials: {
    x: process.env.NEXT_PUBLIC_SOCIAL_X || "https://x.com/NecroLockDotFun",
    telegram: process.env.NEXT_PUBLIC_SOCIAL_TELEGRAM || "https://t.me/necrolockfun",
    github: process.env.NEXT_PUBLIC_SOCIAL_GITHUB || "",
  },
};

/**
 * Necrolock's own token, launched on our own launchpad #4 like every coin here (tx 0xec40e034…, 2026-11-30), so its
 * coin page, fees, vesting and swaps all work as for any other coin. Anything else using the name is not ours.
 */
export const officialToken = {
  name: "NecroLock",
  symbol: "NECRO",
  address: "0xAE452f9E515921230179A408C166DEDa8322deaD",
  /** Uniswap v4 pool id (NECRO/WETH). */
  poolId: "0x7946eb4b44e5a40033c3c14adda2de8925c3eae127d5dda3c42647b7424810f0",
  bankrUrl: "https://bankr.bot/trade?out=0xAE452f9E515921230179A408C166DEDa8322deaD&chain=base",
  basescan: "https://basescan.org/token/0xAE452f9E515921230179A408C166DEDa8322deaD",
  gecko: "https://www.geckoterminal.com/base/pools/0x7946eb4b44e5a40033c3c14adda2de8925c3eae127d5dda3c42647b7424810f0",
} as const;

/** The earlier NecroLock ($Necro) launched through the Bankr app on 2026-11-28. Replaced; no longer official. */
export const retiredToken = { symbol: "Necro", address: "0x4CC7477aca2101dD25Bf2f1Af5d8A4aa2D1e9Ba3" } as const;

export const isOfficialToken = (address: string) => address.toLowerCase() === officialToken.address.toLowerCase();
export const isRetiredToken = (address: string) => address.toLowerCase() === retiredToken.address.toLowerCase();
