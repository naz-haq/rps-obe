"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal, TextAreaField } from "@/components/modal";
import { buttonClass } from "@/components/ui";
import { aksiTersedia } from "@/lib/rps-status";
import { useToast } from "@/components/toast";
import { aksiPersetujuan, syncQrSignAction } from "./actions";

/** Tombol sinkronisasi ulang ke layanan TTD QR Code terpusat bila tertunda/belum diterbitkan. */
export function QrSignSyncButton({ id }: { id: number }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await syncQrSignAction(id);
        setBusy(false);
        if (r.ok) {
          toast({ type: "success", message: "Tanda tangan QR Code berhasil disinkronkan." });
          router.refresh();
        } else {
          toast({ type: "error", message: r.message ?? "Gagal menyinkronkan QR Code." });
        }
      }}
      className={buttonClass("secondary", "xs")}
    >
      {busy ? "Menyinkronkan…" : "Sinkronkan QR"}
    </button>
  );
}

/** Bilah aksi persetujuan pada halaman detail RPS. Tampilan menyesuaikan status & hak akses. */
export function ApprovalActions({
  id,
  status,
  canApprove = false,
}: {
  id: number;
  status: string;
  canApprove?: boolean;
}) {
  const aksi = aksiTersedia(status);
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function jalankan(a: "ajukan" | "tarik") {
    setPending(a);
    setError(null);
    const r = await aksiPersetujuan({ id, aksi: a });
    setPending(null);
    if (r.ok) router.refresh();
    else setError(r.message ?? "Gagal memproses aksi.");
  }

  if (status === "approved") {
    return <span className="text-sm font-medium text-emerald-700">✓ Disetujui &amp; terkunci</span>;
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2">
        {aksi.ajukan && (
          <button
            type="button"
            disabled={pending !== null}
            className={buttonClass("primary", "sm")}
            onClick={() => jalankan("ajukan")}
          >
            {pending === "ajukan" ? "Mengajukan…" : "Ajukan untuk Tinjauan"}
          </button>
        )}
        {canApprove && aksi.setujui && (
          <CatatanModal
            id={id}
            aksi="setujui"
            trigger="Setujui"
            title="Setujui RPS"
            triggerVariant="primary"
            wajib={false}
            konfirmasi="Setujui & Kunci"
          />
        )}
        {canApprove && aksi.revisi && (
          <CatatanModal
            id={id}
            aksi="revisi"
            trigger="Minta Revisi"
            title="Minta Revisi RPS"
            triggerVariant="danger"
            wajib
            konfirmasi="Kirim Revisi"
          />
        )}
        {aksi.tarik && (
          <button
            type="button"
            disabled={pending !== null}
            className={buttonClass("secondary", "sm")}
            onClick={() => jalankan("tarik")}
          >
            {pending === "tarik" ? "Menarik…" : "Tarik Pengajuan"}
          </button>
        )}
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}

function CatatanModal({
  id,
  aksi,
  trigger,
  title,
  triggerVariant,
  wajib,
  konfirmasi,
}: {
  id: number;
  aksi: "setujui" | "revisi";
  trigger: string;
  title: string;
  triggerVariant: "primary" | "danger";
  wajib: boolean;
  konfirmasi: string;
}) {
  return (
    <Modal trigger={trigger} title={title} triggerVariant={triggerVariant}>
      {(close) => <CatatanForm id={id} aksi={aksi} wajib={wajib} konfirmasi={konfirmasi} close={close} />}
    </Modal>
  );
}

function CatatanForm({
  id,
  aksi,
  wajib,
  konfirmasi,
  close,
}: {
  id: number;
  aksi: "setujui" | "revisi";
  wajib: boolean;
  konfirmasi: string;
  close: () => void;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      action={async (fd) => {
        setPending(true);
        setError(null);
        const r = await aksiPersetujuan({
          id,
          aksi,
          catatan: String(fd.get("catatan") ?? ""),
        });
        setPending(false);
        if (r.ok) {
          router.refresh();
          close();
        } else {
          setError(r.message ?? "Gagal memproses aksi.");
        }
      }}
      className="space-y-3"
    >
      <TextAreaField
        label={wajib ? "Catatan Revisi" : "Catatan Persetujuan (opsional)"}
        name="catatan"
        required={wajib}
        rows={4}
        placeholder={
          wajib
            ? "Jelaskan bagian yang perlu diperbaiki penyusun."
            : "Catatan persetujuan, mis. sudah sesuai pedoman KPT & OBE."
        }
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={close} className={buttonClass("secondary")}>Batal</button>
        <button type="submit" disabled={pending} className={buttonClass(aksi === "revisi" ? "danger" : "primary")}>
          {pending ? "Memproses…" : konfirmasi}
        </button>
      </div>
    </form>
  );
}
