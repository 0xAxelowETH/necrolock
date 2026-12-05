const SUB = "₀₁₂₃₄₅₆₇₈₉";

/**
 * Renders a formatted number, turning the subscript zero count ("0.0₇988") into a real <sub> so it stays legible in
 * fonts without subscript glyphs.
 */
export function NumText({ value }: { value: string }) {
  const m = value.match(/^(.*?)([₀-₉]+)(.*)$/);
  if (!m) return <>{value}</>;
  const digits = [...m[2]].map((c) => SUB.indexOf(c)).join("");
  return (
    <>
      {m[1]}
      <sub className="mx-px align-[-0.2em] text-[0.72em] leading-none opacity-80">{digits}</sub>
      {m[3]}
    </>
  );
}
