"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { splitVanity } from "@/lib/bankr";

/** An address with its `dead` suffix lit up; `short` keeps the first 6 characters and the last 6. */
export function DeadAddress({ address, short = true, copy = false, className = "" }: { address: string; short?: boolean; copy?: boolean; className?: string }) {
  const [head, suffix] = splitVanity(address);
  const shown = short ? `${head.slice(0, 6)}…${head.slice(-(6 - suffix.length || 4))}` : head;
  const [copied, setCopied] = useState(false);

  const text = (
    <span className="num">
      {shown}
      {suffix && <span className="dead-suffix">{suffix}</span>}
    </span>
  );
  if (!copy) return <span className={className}>{text}</span>;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        void navigator.clipboard.writeText(address).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        });
      }}
      className={`inline-flex items-center gap-1.5 text-ink-2 hover:text-ink ${className}`}
      aria-label="Copy address"
      title={address}
    >
      {text}
      {copied ? <Check className="size-3.5 text-brand" /> : <Copy className="size-3.5" />}
    </button>
  );
}
