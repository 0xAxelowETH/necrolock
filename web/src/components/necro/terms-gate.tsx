"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { LogoMark } from "@/components/logo";
import { site } from "@/lib/site";
import { TERMS_VERSION, useTermsAccepted } from "@/lib/terms";

const ITEMS = [
  "I have read and agree to the Terms of Use and the Risk Disclosure.",
  "I understand coins are extremely risky, can go to zero, and that trades and launches on the blockchain cannot be undone.",
  `I understand ${site.name} is an independent interface on Bankr's public contracts, not operated or endorsed by Bankr, and has not been audited.`,
  "I am at least 18 years old and allowed to use this kind of service where I live, and I am not a resident of, or acting for anyone in, a sanctioned or prohibited jurisdiction.",
  "I am responsible for my own wallet, keys, transactions and taxes.",
];

/** First-visit checklist: every box must be ticked before the site can be used. The Terms page stays readable. */
export function TermsGate() {
  const pathname = usePathname();
  const { accepted, accept } = useTermsAccepted();
  const [checked, setChecked] = useState<boolean[]>(() => ITEMS.map(() => false));

  if (accepted !== false || pathname.startsWith("/terms")) return null;
  // Development only: `?shot=1` hides the gate so pages can be screenshotted. Never in production builds.
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("shot")) return null;
  const all = checked.every(Boolean);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="terms-title">
      <div className="w-full max-w-lg border border-line-strong bg-panel shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <LogoMark size={36} />
          <div>
            <h2 id="terms-title" className="headline text-[26px]">
              Before you enter
            </h2>
            <p className="text-[12px] text-ink-3">Tick every box to continue. Terms version {TERMS_VERSION}.</p>
          </div>
        </div>

        <ul className="max-h-[55vh] space-y-2 overflow-y-auto p-5">
          {ITEMS.map((text, i) => (
            <li key={i}>
              <label className={`flex cursor-pointer gap-3 border p-3 text-[13px] leading-relaxed transition-colors ${checked[i] ? "border-brand/50 bg-brand/5 text-ink" : "border-line text-ink-2 hover:border-line-strong"}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0 accent-[var(--color-brand)]"
                  checked={checked[i]}
                  onChange={(e) => setChecked((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                />
                <span>
                  {i === 0 ? (
                    <>
                      I have read and agree to the{" "}
                      <Link href="/terms" target="_blank" className="text-brand underline">
                        Terms of Use
                      </Link>{" "}
                      and the{" "}
                      <Link href="/terms#risks" target="_blank" className="text-brand underline">
                        Risk Disclosure
                      </Link>
                      .
                    </>
                  ) : (
                    text
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[12px] text-ink-3">
            {checked.filter(Boolean).length}/{ITEMS.length} ticked
          </span>
          <button type="button" disabled={!all} onClick={accept} className="btn btn-primary btn-cut px-6">
            Agree &amp; enter
          </button>
        </div>
      </div>
    </div>
  );
}
