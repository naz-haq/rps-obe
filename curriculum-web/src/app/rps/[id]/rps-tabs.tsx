"use client";

import { useRef, useState, type ReactNode } from "react";

export type RpsTabKey = "ringkasan" | "mingguan" | "keterlacakan" | "pratinjau";

const TAB_ITEMS: { key: RpsTabKey; label: string }[] = [
  { key: "ringkasan", label: "Identitas & Kelengkapan" },
  { key: "mingguan", label: "Mingguan & Penilaian" },
  { key: "keterlacakan", label: "Matriks & Keterlacakan" },
  { key: "pratinjau", label: "Pratinjau Lembar Cetak" },
];

export function RpsDetailTabs({
  rpsId,
  backendProxy,
  initialTab = "ringkasan",
  ringkasan,
  mingguan,
  keterlacakan,
}: {
  rpsId: string;
  backendProxy: string;
  initialTab?: RpsTabKey;
  ringkasan: ReactNode;
  mingguan: ReactNode;
  keterlacakan: ReactNode;
}) {
  const [tab, setTab] = useState<RpsTabKey>(initialTab);
  const [format, setFormat] = useState<"obe" | "kpt">("obe");
  const [zoom, setZoom] = useState<number>(0.9);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const printUrl =
    format === "obe"
      ? `${backendProxy}/rps-versions/${rpsId}/cetak`
      : `${backendProxy}/rps-versions/${rpsId}/cetak?format=kpt`;

  const docxUrl =
    format === "obe"
      ? `${backendProxy}/rps-versions/${rpsId}/docx`
      : `${backendProxy}/rps-versions/${rpsId}/docx?format=kpt`;

  const triggerPrint = () => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.focus();
      win.print();
    } else {
      window.open(printUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="mt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border">
        <nav aria-label="Bagian dokumen RPS" className="flex flex-wrap gap-1">
          {TAB_ITEMS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={active ? "page" : undefined}
                className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13px] transition ${
                  active
                    ? "border-brand-600 font-semibold text-brand-700"
                    : "border-transparent font-medium text-muted hover:text-ink"
                }`}
              >
                {t.key === "pratinjau" && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2.5 12S6 5.6 12 5.6 21.5 12 21.5 12 18 18.4 12 18.4 2.5 12 2.5 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {tab === "ringkasan" && <div className="space-y-6 animate-fade-up">{ringkasan}</div>}
      {tab === "mingguan" && <div className="space-y-6 animate-fade-up">{mingguan}</div>}
      {tab === "keterlacakan" && <div className="space-y-6 animate-fade-up">{keterlacakan}</div>}

      {tab === "pratinjau" && (
        <section
          aria-label="Pratinjau lembar cetak RPS"
          className="overflow-hidden rounded-[14px] border border-border bg-surface shadow-[var(--sh-card)] animate-fade-up"
        >
          {/* Toolbar penampil dokumen ala SOP Maker v2.0.0 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2/80 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-ink-2">Format Dokumen:</span>
              <div className="flex gap-1 rounded-lg bg-slate-200/70 p-0.5">
                <button
                  type="button"
                  onClick={() => setFormat("obe")}
                  className={`rounded-md px-2.5 py-1 text-xs transition ${
                    format === "obe"
                      ? "bg-surface font-semibold text-ink shadow-xs"
                      : "font-medium text-muted hover:text-ink"
                  }`}
                >
                  Formulir Mutu OBE (FF UMI A–P)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat("kpt")}
                  className={`rounded-md px-2.5 py-1 text-xs transition ${
                    format === "kpt"
                      ? "bg-surface font-semibold text-ink shadow-xs"
                      : "font-medium text-muted hover:text-ink"
                  }`}
                >
                  Panduan KPT 2024
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden items-center gap-1 rounded-lg border border-border bg-surface px-1.5 py-0.5 sm:flex">
                <button
                  type="button"
                  aria-label="Perkecil pratinjau"
                  onClick={() => setZoom((z) => Math.max(0.65, Math.round((z - 0.1) * 100) / 100))}
                  className="grid h-6 w-6 place-items-center rounded text-ink-2 hover:bg-surface-2"
                >
                  −
                </button>
                <span className="min-w-[42px] text-center text-xs font-semibold tabular-nums text-ink-2">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="Perbesar pratinjau"
                  onClick={() => setZoom((z) => Math.min(1.2, Math.round((z + 0.1) * 100) / 100))}
                  className="grid h-6 w-6 place-items-center rounded text-ink-2 hover:bg-surface-2"
                >
                  +
                </button>
              </div>

              <a
                href={docxUrl}
                className="btn-press inline-flex h-8 items-center gap-1.5 rounded-[9px] border border-border-strong/80 bg-surface px-3 text-[12.5px] font-semibold text-ink-2 transition hover:bg-surface-2 hover:text-ink"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 4v11m-4.5-4L12 15.5 16.5 11M4.5 19.5h15" />
                </svg>
                Unduh Word (.docx)
              </a>

              <button
                type="button"
                onClick={triggerPrint}
                className="btn-press inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-brand-600 px-3 text-[12.5px] font-semibold text-white transition hover:bg-brand-700"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                  <rect width="12" height="8" x="6" y="14" />
                </svg>
                Cetak / Simpan PDF
              </button>

              <a
                href={printUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Buka lembar cetak di tab baru"
                className="grid h-8 w-8 place-items-center rounded-[9px] border border-border bg-surface text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
                </svg>
              </a>
            </div>
          </div>

          <div className="overflow-auto bg-[#e5e9f0] p-4 sm:p-6">
            <div
              className="mx-auto origin-top transition-transform duration-150"
              style={{
                width: `${Math.round((100 / zoom) * 100) / 100}%`,
                maxWidth: zoom < 1 ? `${Math.round(1240 / zoom)}px` : "1240px",
                transform: `scale(${zoom})`,
                marginBottom: zoom < 1 ? `-${Math.round((1 - zoom) * 760)}px` : undefined,
              }}
            >
              <iframe
                ref={iframeRef}
                key={format}
                src={printUrl}
                title={`Pratinjau Cetak RPS (${format.toUpperCase()})`}
                className="h-[820px] w-full rounded-lg border border-slate-300 bg-white shadow-[0_14px_32px_-14px_rgba(15,23,42,0.3)]"
              />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
