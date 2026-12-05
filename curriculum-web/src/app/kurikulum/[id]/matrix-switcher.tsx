"use client";

import { useState, type ReactNode } from "react";

type MatrixKey = "cpl_mk" | "pl_cpl" | "cpl_bk" | "mk_bk" | "semua";

const OPTIONS: { key: MatrixKey; label: string }[] = [
  { key: "cpl_mk", label: "CPL × Mata Kuliah" },
  { key: "pl_cpl", label: "Profil Lulusan × CPL" },
  { key: "cpl_bk", label: "CPL × Bahan Kajian" },
  { key: "mk_bk", label: "Bahan Kajian × MK" },
  { key: "semua", label: "Tampilkan Semua" },
];

export function MatrixSwitcher({
  cplMk,
  plCpl,
  cplBk,
  mkBk,
}: {
  cplMk: ReactNode;
  plCpl: ReactNode;
  cplBk: ReactNode;
  mkBk: ReactNode;
}) {
  const [active, setActive] = useState<MatrixKey>("cpl_mk");

  return (
    <section aria-label="Pusat pemetaan matriks OBE" className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold tracking-tight text-ink">Matriks Keselarasan Kurikulum</h2>
          <p className="text-xs text-muted">
            Klik sel untuk menautkan atau melepas kaitan antar elemen OBE secara langsung.
          </p>
        </div>

        <nav
          aria-label="Pilih matriks kurikulum"
          className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1 shadow-[var(--sh-card)]"
        >
          {OPTIONS.map((o) => {
            const on = active === o.key;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => setActive(o.key)}
                aria-pressed={on}
                className={`rounded-lg px-2.5 py-1 text-xs transition ${
                  on
                    ? "bg-brand-600 font-semibold text-white shadow-xs"
                    : "font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </nav>
      </div>

      {(active === "cpl_mk" || active === "semua") && <div className="animate-fade-up">{cplMk}</div>}
      {(active === "pl_cpl" || active === "semua") && <div className="animate-fade-up">{plCpl}</div>}
      {(active === "cpl_bk" || active === "semua") && <div className="animate-fade-up">{cplBk}</div>}
      {(active === "mk_bk" || active === "semua") && <div className="animate-fade-up">{mkBk}</div>}
    </section>
  );
}
