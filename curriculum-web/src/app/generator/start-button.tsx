"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Modal, SelectField, TextAreaField, SubmitButton } from "@/components/modal";
import { buttonClass } from "@/components/ui";
import type { MataKuliah, ApiResult } from "@/lib/api";
import { startSession } from "./actions";

type State = ApiResult | null;

export function StartSessionButton({ mataKuliah, excludeMkIds = [] }: { mataKuliah: MataKuliah[]; excludeMkIds?: number[] }) {
  // Kecualikan MK yang sudah punya sesi di generator (cegah dobel).
  const exclude = new Set(excludeMkIds);
  const tersedia = mataKuliah.filter((m) => !exclude.has(m.id));
  return (
    <Modal trigger="+ Sesi Baru" title="Mulai Sesi Penyusunan RPS">
      {(close) => <StartForm close={close} mataKuliah={tersedia} />}
    </Modal>
  );
}

/** Pintasan mulai sesi langsung dari baris Mata Kuliah pada halaman Kurikulum. */
export function QuickStartRpsButton({ mk }: { mk: MataKuliah }) {
  return (
    <Modal
      trigger="Susun RPS"
      title={`Susun RPS — ${mk.kode_mk} ${mk.nama}`}
      triggerVariant="secondary"
      triggerSize="xs"
    >
      {(close) => <StartForm close={close} mataKuliah={[mk]} lockedMk={mk} />}
    </Modal>
  );
}

function StartForm({
  close,
  mataKuliah,
  lockedMk,
}: {
  close: () => void;
  mataKuliah: MataKuliah[];
  lockedMk?: MataKuliah;
}) {
  const router = useRouter();
  const [state, action] = useActionState<State, FormData>(async (_prev, fd) => startSession(fd), null);
  useEffect(() => {
    if (state?.ok) {
      const id = (state.data as { id?: number } | undefined)?.id;
      close();
      if (id) router.push(`/generator/${id}`);
      else router.refresh();
    }
  }, [state, close, router]);

  if (mataKuliah.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Semua mata kuliah sudah memiliki sesi RPS di generator, atau belum ada mata kuliah.
          Untuk merevisi/menerbitkan versi baru, buka sesi MK terkait lalu gunakan “Kembalikan ke draf”.
        </p>
        <div className="flex justify-end">
          <button type="button" onClick={close} className={buttonClass("secondary")}>
            Tutup
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {lockedMk ? (
        <div className="rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-sm">
          <input type="hidden" name="mk_id" value={lockedMk.id} />
          <p className="text-xs font-medium text-muted">Mata Kuliah</p>
          <p className="mt-0.5 font-semibold text-ink">
            {lockedMk.kode_mk} — {lockedMk.nama}
          </p>
        </div>
      ) : (
        <SelectField
          label="Mata Kuliah"
          name="mk_id"
          required
          options={mataKuliah.map((m) => ({ value: String(m.id), label: `${m.kode_mk} — ${m.nama}` }))}
        />
      )}
      <SelectField
        label="Sumber"
        name="sumber"
        defaultValue="baru"
        hint="Pilih 'Impor RPS lama' untuk menampilkan panel unggah Excel di dalam sesi."
        options={[
          { value: "baru", label: "Susun baru" },
          { value: "impor_rps_lama", label: "Impor RPS lama" },
        ]}
      />

      <div className="rounded-lg border border-border bg-gray-50/60 p-3">
        <p className="mb-2 text-xs font-semibold text-ink">Rujukan Tambahan untuk AI (disarankan diisi sebelum generate)</p>
        <div className="space-y-3">
          <TextAreaField
            label="Kompetensi Khusus Mata Kuliah"
            name="kompetensi_khusus"
            rows={3}
            placeholder="Mis. mampu melakukan skrining resep dan konseling obat kardiovaskular…"
            hint="Kompetensi spesifik yang WAJIB tercermin pada CPMK/Sub-CPMK."
          />
          <TextAreaField
            label="Body of Knowledge (BoK) / Cakupan Keilmuan"
            name="bok"
            rows={3}
            placeholder="Mis. farmakodinamik, farmakokinetik, ADR, interaksi obat, terapi rasional…"
            hint="Peta & batas materi — topik mingguan tidak akan keluar dari cakupan ini."
          />
          <TextAreaField
            label="Bahan Kajian Khusus MK Ini"
            name="bahan_kajian_khusus"
            rows={2}
            placeholder="Mis. terapi antikoagulan terkini, farmakogenomik dasar…"
            hint="Bahan kajian tambahan dari dosen — digabung dengan bahan kajian kurikulum."
          />
        </div>
      </div>

      {state && !state.ok && <p className="text-xs text-red-600">{state.message}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={close} className={buttonClass("secondary")}>
          Batal
        </button>
        <SubmitButton>Mulai</SubmitButton>
      </div>
    </form>
  );
}
