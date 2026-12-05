"use client";

import { useState } from "react";
import type { Address } from "viem";

import type { Net } from "@/lib/networks";

/** Wait before each retry of a failed logo (ms). A real "no logo" 404 is browser-cached, so retries cost nothing. */
const RETRIES = [1_500, 5_000];

/**
 * A coin's logo, served by /api/coin-logo (resolved on the server and cached at the edge). The lettered headstone
 * shows underneath while it loads and stays when the coin has no logo.
 */
export function CoinAvatar({
  token,
  symbol,
  size = 44,
  rounded = "rounded-sm",
  className = "",
  net = "base",
}: {
  token: Address;
  symbol?: string | null;
  size?: number;
  rounded?: string;
  className?: string;
  net?: Net;
}) {
  const [state, setState] = useState<"loading" | "ok" | "failed">("loading");
  // A cold logo can fail once (the server's chain read or IPFS gateway timed out) and then load fine: retry a couple
  // of times before settling on the headstone, instead of waiting for the user to refresh the page.
  const [attempt, setAttempt] = useState(0);
  const style = { width: size, height: size };
  const onError = () => {
    if (attempt >= RETRIES.length) return setState("failed");
    setTimeout(() => setAttempt((a) => a + 1), RETRIES[attempt]);
  };

  return (
    <span style={style} className={`relative inline-grid shrink-0 overflow-hidden border border-line bg-panel-3 ${rounded} ${className}`}>
      {state !== "ok" && (
        <span aria-hidden="true" style={{ fontSize: Math.max(10, size * 0.32) }} className="display absolute inset-0 grid place-items-center font-bold text-brand-ink">
          {Array.from(symbol ?? "?").slice(0, 3).join("").toUpperCase()}
        </span>
      )}
      {state !== "failed" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={attempt}
          src={`/api/coin-logo/${token.toLowerCase()}${net === "base" ? "" : `?chain=${net}`}`}
          alt=""
          style={style}
          loading="lazy"
          decoding="async"
          onLoad={() => setState("ok")}
          onError={onError}
          className={`relative object-cover transition-opacity duration-200 ${state === "ok" ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </span>
  );
}
