"use client";

import { Suspense, use, type ReactNode } from "react";
import { browser } from "react-dom";

function BrowserOnly({ children }: { children: ReactNode }) {
  // Wallet state and live chain data only exist in the browser. During prerendering this
  // suspends, so the fallback becomes the static HTML and nothing reads time or storage.
  use(browser("Reads the connected wallet and live on-chain data"));
  return <>{children}</>;
}

/** Renders `children` only in the browser; `fallback` is the prerendered HTML. */
export function ClientIsland({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <BrowserOnly>{children}</BrowserOnly>
    </Suspense>
  );
}
