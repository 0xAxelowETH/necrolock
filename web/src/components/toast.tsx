"use client";

import { CheckCircle2, CircleHelp, ExternalLink, Loader2, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type ToastKind = "pending" | "success" | "error" | "unknown" | "info";
type ToastInput = { kind: ToastKind; title: string; description?: string; href?: string; linkLabel?: string };
type Toast = ToastInput & { id: number };

type ToastApi = {
  show: (toast: ToastInput) => number;
  update: (id: number, toast: ToastInput) => void;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const schedule = useCallback(
    (id: number, kind: ToastKind) => {
      clearTimeout(timers.current.get(id));
      // Pending and unknown-status toasts stay until dismissed: the user needs that link.
      if (kind === "success" || kind === "error" || kind === "info")
        timers.current.set(id, setTimeout(() => dismiss(id), kind === "info" ? 6000 : 8000));
    },
    [dismiss],
  );

  const show = useCallback(
    (toast: ToastInput) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { ...toast, id }]);
      schedule(id, toast.kind);
      return id;
    },
    [schedule],
  );

  const update = useCallback(
    (id: number, toast: ToastInput) => {
      setToasts((list) => list.map((t) => (t.id === id ? { ...toast, id } : t)));
      schedule(id, toast.kind);
    },
    [schedule],
  );

  const api = useMemo(() => ({ show, update, dismiss }), [show, update, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        // Top right, under the header: dialogs keep their buttons at the bottom (a bottom sheet on phones), so a toast
        // down there covered "Confirm" while a transaction was pending.
        className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4rem)] z-[70] flex flex-col items-end gap-2 md:inset-x-auto md:right-4"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex w-full max-w-sm animate-pop-in items-start gap-2.5 rounded-[6px] border bg-panel-2 p-3 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.8)] ${
              t.kind === "error" ? "border-down/50" : t.kind === "unknown" ? "border-amber/50" : t.kind === "success" ? "border-up/40" : "border-line-strong"
            }`}
          >
            <span className="mt-0.5 shrink-0">
              {t.kind === "pending" && <Loader2 className="size-4 animate-spin text-brand-ink" />}
              {t.kind === "success" && <CheckCircle2 className="size-4 text-up" />}
              {t.kind === "error" && <XCircle className="size-4 text-down" />}
              {t.kind === "unknown" && <CircleHelp className="size-4 text-amber" />}
              {t.kind === "info" && <span className="mt-1 block size-2 rounded-full bg-brand" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink">{t.title}</p>
              {t.description && <p className="mt-0.5 text-[13px] break-words text-ink-2">{t.description}</p>}
              {t.href && (
                <a
                  href={t.href}
                  target={t.href.startsWith("/") ? undefined : "_blank"}
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[13px] text-brand-ink hover:underline"
                >
                  {t.linkLabel ?? "View on explorer"} {!t.href.startsWith("/") && <ExternalLink className="size-3" />}
                </a>
              )}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="tap tap-w -m-1 grid shrink-0 place-items-center rounded p-1 text-ink-3 hover:bg-panel-3 hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
