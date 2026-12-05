"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClass } from "@/components/ui";
import type { MataKuliah } from "@/lib/api";
import { ReferensiEditor } from "@/app/kurikulum/[id]/mata-kuliah/referensi-editor";
import { PengampuEditor } from "@/app/kurikulum/[id]/mata-kuliah/pengampu-editor";
import { DokumenTautanEditor } from "@/app/kurikulum/[id]/mata-kuliah/dokumen-tautan-editor";
import { suggestDeskripsiMk } from "@/app/kurikulum/[id]/mata-kuliah/actions";
import { saveDetailMk } from "../actions";

/**
 * Detail MK yang menjadi tanggung jawab DOSEN pengampu (deskripsi, pustaka,
 * sumber materi) — diisi sekali di sini, tersimpan ke master MK, sehingga
 * modul Kurikulum cukup mengurus struktur (kode/SKS/CPL/bahan kajian).
 */
export function DetailMkPanel({ sessionId, mk, committed }: { sessionId: number; mk: MataKuliah; committed: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pesan, setPesan] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [deskripsi, setDeskripsi] = useState(mk.deskripsi_singkat ?? "");
  const [busyAi, setBusyAi] = useState(false);

  const saranDeskripsi = async () => {
    setBusyAi(true);
    setPesan(null);
    try {
      const res = await suggestDeskripsiMk({
        nama: mk.nama ?? "",
        jenis: mk.jenis_mk ?? null,
        sks_teori: mk.sks_teori ?? null,
        sks_praktik: mk.sks_praktik ?? null,
        kode_mk: mk.kode_mk ?? null,
        deskripsi: deskripsi.trim() || null,
      });
      if (res.ok && res.data?.deskripsi) {
        setDeskripsi(res.data.deskripsi);
        setPesan({ tone: "ok", text: "Draf deskripsi dibuat AI — tinjau & sunting sebelum menyimpan." });
      } else {
        setPesan({ tone: "err", text: res.message ?? "Gagal meminta saran AI." });
      }
    } finally {
      setBusyAi(false);
    }
  };

  const lengkap = [
    (mk.deskripsi_singkat ?? "").trim() !== "" ? "Deskripsi" : null,
  ].filter(Boolean) as string[];

  const submit = (fd: FormData) => {
    setPesan(null);
    startTransition(async () => {
      const res = await saveDetailMk(sessionId, fd);
      if (res.ok) {
        setPesan({ tone: "ok", text: "Detail MK tersimpan — dipakai pada generate berikutnya." });
        setOpen(false);
        router.refresh();
      } else {
        setPesan({ tone: "err", text: res.message ?? "Gagal menyimpan detail MK." });
      }
    });
  };

  return (
    <section className="rounded-[14px] border border-border bg-surface p-4 shadow-[var(--sh-card)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">Detail MK oleh Dosen</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                lengkap.length > 0 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
              }`}
            >
              {lengkap.length > 0 ? "Deskripsi terisi" : "Perlu deskripsi"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Deskripsi singkat, pustaka/referensi, pengampu, dan dokumen rujukan — tersimpan ke master MK.
          </p>
        </div>
        {!committed && (
          <button type="button" onClick={() => setOpen((v) => !v)} className={buttonClass("secondary", "sm")}>
            {open ? "Tutup" : "Lengkapi / Ubah"}
          </button>
        )}
      </div>

      {pesan && (
        <p className={`mt-2 text-xs ${pesan.tone === "ok" ? "text-emerald-700" : "text-red-600"}`}>{pesan.text}</p>
      )}

      {open && (
        <div className="mt-3 space-y-4">
          <form action={submit} className="space-y-3">
            <input type="hidden" name="mk_id" value={mk.id} />
            <input type="hidden" name="institusi_id" value={mk.institusi_id} />
            <input type="hidden" name="kode_mk" value={mk.kode_mk} />
            {/* konteks utk tombol "Saran AI" pustaka */}
            <input type="hidden" name="nama" value={mk.nama ?? ""} />
            <input type="hidden" name="jenis_mk" value={mk.jenis_mk ?? ""} />
            <input type="hidden" name="sks_teori" value={mk.sks_teori ?? ""} />
            <input type="hidden" name="sks_praktik" value={mk.sks_praktik ?? ""} />

            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-medium text-ink">
                <span>Deskripsi Singkat MK</span>
                <button
                  type="button"
                  disabled={busyAi || pending}
                  onClick={saranDeskripsi}
                  className={buttonClass("ai", "xs")}
                  title="Susun draf deskripsi otomatis — wajib ditinjau sebelum disimpan"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                  {busyAi ? "Menyusun…" : "Bantu Draf"}
                </button>
              </span>
              <textarea
                name="deskripsi_singkat"
                rows={4}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Ringkasan mata kuliah — dipakai AI sebagai konteks utama…"
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus-ring placeholder:text-gray-400"
              />
            </label>

            <ReferensiEditor mk={mk} />

            <PengampuEditor mk={mk} />

            <div className="flex justify-end">
              <button type="submit" disabled={pending} className={buttonClass("primary", "sm")}>
                {pending ? "Menyimpan…" : "Simpan Detail MK"}
              </button>
            </div>
          </form>

          {/* Dokumen tertaut tersimpan langsung via API sendiri (tanpa tombol simpan). */}
          <DokumenTautanEditor mk={mk} />
        </div>
      )}
    </section>
  );
}
