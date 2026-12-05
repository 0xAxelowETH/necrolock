import { useId } from "react";

import { site } from "@/lib/site";

/** The skull's shapes on a 40×40 grid, shared by the mark, the favicon route and the generated images. */
export const SKULL = {
  cranium: "M20 5L28 7.5L32 13L32.5 19L30 23.5L28 24.5V29L25 32H15L12 29V24.5L10 23.5L7.5 19L8 13L12 7.5Z",
  crack: "M20 5.2L18.9 8.6L21 10.6L19.7 13.2",
  eyeL: "M10.8 16L18.6 18.2L17.6 22.8L12.8 22.2Z",
  eyeR: "M29.2 16L21.4 18.2L22.4 22.8L27.2 22.2Z",
  nose: "M20 22.6L18.3 26L20 25.3L21.7 26Z",
  cheeks: "M12 24.5L14.6 25.3M28 24.5L25.4 25.3",
  jaw: "M13.6 27.4H26.4",
  teeth: "M14.2 27.4L15.7 30.2L17.2 27.4L18.6 30.2L20 27.4L21.4 30.2L22.8 27.4L24.3 30.2L25.8 27.4",
} as const;

export const BRAND = { lime: "#b6ff3b", bone: "#f1ecdc", ink: "#0b0810", crypt: "#140f1d" } as const;

/** The skull drawn with flat colours (works inside next/og images too). `bone` may be a gradient url. */
export function SkullShapes({ bone = BRAND.bone, eye = BRAND.lime, ink = BRAND.ink, glow }: { bone?: string; eye?: string; ink?: string; glow?: string }) {
  return (
    <>
      <path d={SKULL.cranium} fill={bone} stroke={ink} strokeWidth="1" strokeLinejoin="round" />
      <path d={SKULL.crack} stroke={ink} strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={SKULL.eyeL} fill={ink} />
      <path d={SKULL.eyeR} fill={ink} />
      <circle cx="15.4" cy="20" r={glow ? 2.6 : 1.5} fill={glow ?? eye} />
      <circle cx="24.6" cy="20" r={glow ? 2.6 : 1.5} fill={glow ?? eye} />
      <circle cx="15.4" cy="20" r="0.9" fill="#f2ffd6" />
      <circle cx="24.6" cy="20" r="0.9" fill="#f2ffd6" />
      <path d={SKULL.nose} fill={ink} />
      <path d={SKULL.cheeks} stroke={ink} strokeWidth="0.8" strokeLinecap="round" fill="none" />
      <path d={SKULL.jaw} stroke={ink} strokeWidth="0.8" strokeLinecap="round" fill="none" />
      <path d={SKULL.teeth} stroke={ink} strokeWidth="0.9" strokeLinejoin="round" strokeLinecap="round" fill="none" />
    </>
  );
}

/** Necrolock brand mark: an angular skull with toxic eyes in a crypt-black tile with a lime rim. */
export function LogoMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bg = `nl-bg-${uid}`;
  const bone = `nl-bone-${uid}`;
  const glow = `nl-glow-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1a1226" />
          <stop offset="100%" stopColor="#050307" />
        </linearGradient>
        <linearGradient id={bone} x1="20" y1="5" x2="20" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f6f2e4" />
          <stop offset="100%" stopColor="#b9b098" />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#f2ffd6" />
          <stop offset="45%" stopColor={BRAND.lime} />
          <stop offset="100%" stopColor={BRAND.lime} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="40" height="40" rx="9" fill={`url(#${bg})`} />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="8.25" stroke={BRAND.lime} strokeOpacity="0.7" strokeWidth="1.5" />
      <SkullShapes bone={`url(#${bone})`} glow={`url(#${glow})`} />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <LogoMark size={30} />
      <span className="display text-[17px] leading-none font-black tracking-tight text-ink uppercase">{site.name}</span>
    </span>
  );
}
