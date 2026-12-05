/**
 * One color per fee recipient, taken from who each one is: Bankr's orange (its logo), Necrolock's lime for the
 * launchpad, Uniswap's pink for the auto-LP (it is added to the Uniswap v4 pool), and distinct hues for the creator,
 * holders and buyback. Stepped for the dark panel and checked with the dataviz validator (dark mode, surface
 * #0e0c13): lightness band, chroma, colorblind separation of neighbours, normal-vision separation and contrast all
 * pass. A recipient keeps its color wherever it appears, whatever order the parts come in.
 */
export const FEE_COLORS = {
  bankr: "#e0702e",
  creator: "#9d7bff",
  launchpad: "#76b02e",
  holders: "#3a8fe8",
  autoLp: "#ff007a",
  buyback: "#c9940a",
} as const;

export type FeeRecipient = keyof typeof FEE_COLORS;
