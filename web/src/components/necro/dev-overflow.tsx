"use client";

import { useEffect, useState } from "react";

/**
 * Development only. With `?shot=overflow`, lists the elements that stick out past the viewport's right edge, so
 * horizontal scrolling on phones can be traced from a headless DOM dump. Renders nothing in production.
 */
export function DevOverflow() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || new URLSearchParams(window.location.search).get("shot") !== "overflow") return;
    const t = setTimeout(() => {
      const vw = document.documentElement.clientWidth;
      const out: string[] = [`viewport ${vw}, scrollWidth ${document.documentElement.scrollWidth}`];
      document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 && r.width > 0) {
          const parentOver = el.parentElement && el.parentElement.getBoundingClientRect().right > vw + 1;
          if (!parentOver || el.children.length === 0)
            out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 90)} right=${Math.round(r.right)} w=${Math.round(r.width)} text="${(el.textContent ?? "").trim().slice(0, 40)}"`);
        }
      });
      setItems(out.slice(0, 40));
    }, 6000);
    return () => clearTimeout(t);
  }, []);
  if (items.length === 0) return null;
  return (
    <pre id="dev-overflow" style={{ display: "none" }}>
      {items.join("\n")}
    </pre>
  );
}
