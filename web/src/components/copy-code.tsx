"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/**
 * A command or link to copy: wraps at spaces (a word only breaks when it can't fit a line on its own, like a long link)
 * and has a Copy button in its corner.
 */
export function CopyCode({ children }: { children: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard refused (insecure context or permission): the text stays selectable.
    }
  };
  return (
    <div className="group relative">
      <pre className="num border border-line bg-bg p-3 pr-20 text-[12px] whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{children}</pre>
      <button
        type="button"
        onClick={copy}
        className="absolute top-2 right-2 flex items-center gap-1 border border-line bg-panel-2 px-2 py-1 text-[11px] font-semibold text-ink-2 hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
        aria-label={copied ? "Copied" : "Copy to clipboard"}
      >
        {copied ? <Check className="size-3 text-up" aria-hidden /> : <Copy className="size-3" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
