"use client";

import { useCallback, useEffect, useState } from "react";

/** Bump when the Terms change: everyone is asked to agree again. */
export const TERMS_VERSION = "2026-12-01";
const KEY = "necrolock:terms-accepted";
const EVENT = "necrolock:terms-change";

type Stored = { version: string; at: number };

/** Whether this browser agreed to the current Terms; `undefined` until read (avoids a flash before hydration). */
export function useTermsAccepted() {
  const [accepted, setAccepted] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const read = () => {
      try {
        const raw = window.localStorage.getItem(KEY);
        const v = raw ? (JSON.parse(raw) as Stored) : null;
        setAccepted(v?.version === TERMS_VERSION);
      } catch {
        setAccepted(false);
      }
    };
    read();
    window.addEventListener(EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);

  const accept = useCallback(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ version: TERMS_VERSION, at: Date.now() } satisfies Stored));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { accepted, accept };
}
