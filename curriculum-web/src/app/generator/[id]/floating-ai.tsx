"use client";

import { useState } from "react";
import { AiPanel } from "./ai-panel";

/**
 * Tombol awan AI mengambang (pojok kanan bawah). Diklik → panel konsultan AI
 * muncul sebagai kartu mengambang. Menegaskan prinsip co-pilot: AI hanya
 * dibuka saat dibutuhkan, penyusunan utama tetap manual di area edit.
 */
export function FloatingAiChat({ sessionId }: { sessionId: number }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {open && (
        <div className="fixed bottom-18 right-5 z-50 flex h-[min(580px,72vh)] w-[min(400px,92vw)] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--sh-modal)] animate-fade-up">
          <div className="flex items-center justify-between border-b border-sidebar-border bg-sidebar px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <IconAssistant />
              <span className="text-[13px] font-semibold tracking-tight">Konsultan Penyusunan RPS</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid h-7 w-7 place-items-center rounded-lg text-slate-300 transition hover:bg-sidebar-elevated hover:text-white"
              aria-label="Tutup"
            >
              <IconClose />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <AiPanel sessionId={sessionId} />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Tutup asisten AI" : "Buka asisten AI"}
        className="btn-press fixed bottom-5 right-5 z-50 inline-flex h-10 items-center gap-2 rounded-xl border border-sidebar-border bg-sidebar px-3.5 text-[12.5px] font-semibold text-white shadow-[var(--sh-raise)] transition hover:bg-sidebar-elevated focus-ring"
      >
        {open ? <IconClose /> : <IconAssistant />}
        <span className="hidden sm:inline">{open ? "Tutup Konsultan" : "Konsultan RPS"}</span>
      </button>
    </>
  );
}

function IconAssistant() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 14.5a2.5 2.5 0 0 1-2.5 2.5H8.2L4 20.5V6a2.5 2.5 0 0 1 2.5-2.5h11.5A2.5 2.5 0 0 1 20.5 6v8.5Z" />
      <path d="M8.5 9.5h7M8.5 13h4.5" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
