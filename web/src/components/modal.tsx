"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let locks = 0;
function lockScroll() {
  locks++;
  if (locks === 1) {
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
  }
  return () => {
    locks--;
    if (locks === 0) {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    }
  };
}

/**
 * Accessible dialog: portal, scroll lock, focus moved in (to `initialFocus` or the first control),
 * Tab trapped inside, Esc / backdrop closes, focus returned to the opener on close.
 * On phones it docks to the bottom as a sheet.
 */
export function Modal({
  title,
  description,
  onClose,
  children,
  initialFocus,
  size = "md",
  hideTitle = false,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  initialFocus?: React.RefObject<HTMLElement | null>;
  size?: "sm" | "md" | "lg";
  hideTitle?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const unlock = lockScroll();
    const target = initialFocus?.current ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE) ?? panel.current;
    target?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !panel.current.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      unlock();
      opener?.focus?.({ preventScroll: true });
    };
  }, [initialFocus]);

  const width = size === "sm" ? "md:max-w-sm" : size === "lg" ? "md:max-w-2xl" : "md:max-w-md";

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative flex max-h-[min(88dvh,760px)] w-full min-w-0 animate-sheet-in flex-col overflow-hidden rounded-t-[10px] border border-line-strong bg-panel shadow-[0_24px_64px_-16px_rgb(0_0_0/0.9)] outline-none md:rounded-[8px] ${width}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className={hideTitle ? "sr-only" : "text-[15px] font-semibold text-ink"}>
              {title}
            </h2>
            {description && <div className="mt-0.5 text-[13px] text-ink-3">{description}</div>}
          </div>
          <button type="button" onClick={onClose} className="-m-1.5 grid size-10 shrink-0 place-items-center rounded text-ink-3 hover:bg-panel-3 hover:text-ink" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
