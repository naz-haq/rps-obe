"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

export type ToastType = "success" | "error" | "warning" | "info";
type ToastInput = { type?: ToastType; message: string; title?: string; duration?: number };
type ToastItem = { id: number; type: ToastType; message: string; title?: string };

const ToastContext = createContext<(t: ToastInput) => void>(() => {});

/** Hook untuk memunculkan notifikasi toast dari komponen klien mana pun. */
export function useToast() {
  return useContext(ToastContext);
}

let counter = 0;

const TONE: Record<ToastType, { ring: string; iconBg: string }> = {
  success: { ring: "border-l-emerald-600", iconBg: "bg-emerald-50 text-emerald-700" },
  error: { ring: "border-l-red-600", iconBg: "bg-red-50 text-red-700" },
  warning: { ring: "border-l-amber-600", iconBg: "bg-amber-50 text-amber-700" },
  info: { ring: "border-l-brand-600", iconBg: "bg-brand-50 text-brand-700" },
};

function ToastIcon({ type }: { type: ToastType }) {
  if (type === "success") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.6 4.6 4.6L19 7.4" />
      </svg>
    );
  }
  if (type === "error" || type === "warning") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 8v5M12 16.5h.01" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11.2v5.2M12 8.2h.01" />
    </svg>
  );
}

const DEFAULT_TITLE: Record<ToastType, string> = {
  success: "Berhasil",
  error: "Gagal",
  warning: "Perhatian",
  info: "Informasi",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (t: ToastInput) => {
      const id = ++counter;
      const type = t.type ?? "info";
      setItems((list) => [...list, { id, type, message: t.message, title: t.title }]);
      const duration = t.duration ?? 4500;
      window.setTimeout(() => remove(id), duration);
    },
    [remove],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(22rem,92vw)] flex-col gap-2">
        {items.map((t) => {
          const tone = TONE[t.type];
          return (
            <div
              key={t.id}
              role="status"
              className={`animate-fade-up pointer-events-auto flex items-start gap-3 rounded-xl border border-border ${tone.ring} border-l-[3px] bg-surface p-3.5 shadow-[var(--sh-raise)]`}
            >
              <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${tone.iconBg}`}>
                <ToastIcon type={t.type} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-ink">{t.title ?? DEFAULT_TITLE[t.type]}</p>
                <p className="mt-0.5 break-words text-xs leading-relaxed text-muted">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => remove(t.id)}
                aria-label="Tutup notifikasi"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-slate-100 hover:text-ink"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
