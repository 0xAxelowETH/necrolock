import { formatEther, formatUnits } from "viem";

import { ipfsGateway } from "./config";

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";
const toSubscript = (n: number) =>
  String(n)
    .split("")
    .map((d) => SUBSCRIPT[Number(d)])
    .join("");

/**
 * Human number formatting:
 *   1234567 → "1.23M" (compact), 4.5113 → "4.51", 0.0456 → "0.0456",
 *   0.0000000141 → "0.0₇141" (subscript zero count, like DEX screeners).
 */
export function formatNumber(value: number, opts: { compact?: boolean; sig?: number; maxDecimals?: number } = {}) {
  const { compact = true, sig = 4, maxDecimals = 2 } = opts;
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1000 && compact) {
    return (
      sign +
      new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: abs >= 1e5 ? 1 : 2 }).format(abs)
    );
  }
  if (abs >= 1) return sign + abs.toLocaleString("en-US", { maximumFractionDigits: maxDecimals });
  if (abs >= 0.0001) return sign + abs.toLocaleString("en-US", { maximumSignificantDigits: sig });
  const exponent = Math.floor(Math.log10(abs));
  const zeros = -exponent - 1;
  let mantissa = (abs / 10 ** exponent).toFixed(sig - 1).replace(".", "").replace(/0+$/, "");
  if (mantissa.startsWith("10") && mantissa.length > sig) mantissa = "1"; // 9.9995 → 10.00 rounding guard
  return `${sign}0.0${toSubscript(zeros)}${mantissa || "0"}`;
}

export const weiToNumber = (wei: bigint) => Number(formatEther(wei));
export const tokenToNumber = (amount: bigint) => Number(formatUnits(amount, 18));

export function formatEth(wei: bigint, opts?: Parameters<typeof formatNumber>[1]) {
  return formatNumber(weiToNumber(wei), opts);
}

export function formatTokens(amount: bigint) {
  return formatNumber(tokenToNumber(amount), { compact: true, maxDecimals: 2 });
}

export function formatUsd(value: number | undefined) {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  if (value >= 1) {
    return (
      "$" +
      new Intl.NumberFormat("en-US", {
        notation: value >= 10_000 ? "compact" : "standard",
        maximumFractionDigits: value >= 10_000 ? 1 : 2,
      }).format(value)
    );
  }
  return "$" + formatNumber(value, { sig: 3 });
}

export function formatPercent(value: number, decimals = 1) {
  return `${value.toFixed(decimals)}%`;
}

export function shortAddress(address?: string, chars = 4) {
  if (!address) return "";
  return `${address.slice(0, 2 + chars)}…${address.slice(-chars)}`;
}

export function timeAgo(unixSeconds: number | bigint, now = Date.now()) {
  const diff = Math.max(0, Math.floor(now / 1000) - Number(unixSeconds));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(Number(unixSeconds) * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Resolves ipfs:// URIs through the configured gateway; only http(s) and ipfs are allowed. */
export function resolveImage(uri?: string) {
  if (!uri) return undefined;
  const value = uri.trim();
  if (value.startsWith("ipfs://")) return ipfsGateway + value.slice(7).replace(/^ipfs\//, "");
  if (/^https?:\/\//i.test(value)) return value;
  return undefined;
}

/** Returns the URL only when it is a plain http(s) link (never javascript:, data:, …). */
export function safeUrl(uri?: string) {
  if (!uri) return undefined;
  const value = uri.trim();
  return /^https?:\/\/[^\s"'<>]+$/i.test(value) ? value : undefined;
}

export function normalizeTwitter(input: string) {
  const value = input.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `https://x.com/${value.replace(/^@/, "").replace(/^(x|twitter)\.com\//i, "")}`;
}

export function normalizeTelegram(input: string) {
  const value = input.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `https://t.me/${value.replace(/^@/, "").replace(/^t\.me\//i, "")}`;
}

export function normalizeWebsite(input: string) {
  const value = input.trim();
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}
