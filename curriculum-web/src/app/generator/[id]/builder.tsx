"use client";

import { useState, useTransition, Fragment } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, PageHeader, buttonClass, BulletCell } from "@/components/ui";
import { deteksiUjian } from "@/lib/rps-status";
import type { Cpl, GenerateSession, MataKuliah, Taksonomi } from "@/lib/api";
import { KonteksPanel } from "./konteks-panel";
import { DetailMkPanel } from "./detail-mk-panel";
import { ImporRpsPanel } from "./impor-rps";
import {
  generateStage,
  acceptStage,
  rejectStage,
  pinStage,
  unpinStage,
  commitSession,
  suggestItemFill,
} from "../actions";
import {
  type Draf,
  type CpmkItem,
  type SubCpmkItem,
  type MingguItem,
  type KomponenItem,
  getCpmk,
  getSubCpmk,
  getMinggu,
  getKomponen,
  validateStage,
} from "./draft";
import { CpmkEditor, SubCpmkEditor, MingguEditor, KomponenEditor } from "./stage-editors";
import { SelfCheck } from "./self-check";
import { CplCpmkMatrix } from "./matrix";
import { FloatingAiChat } from "./floating-ai";
import { ItemRefine } from "./item-refine";
import { QualityStrip, stageSummary, stageCount, stageReviewCount } from "./quality";
import { useConfirm } from "@/components/confirm";
import { ReopenButton } from "../reopen-button";

const STAGES = [
  { key: "cpmk", label: "CPMK", desc: "Capaian Pembelajaran Mata Kuliah" },
  { key: "sub_cpmk", label: "Sub-CPMK", desc: "Sub-CPMK + indikator & taksonomi" },
  { key: "mingguan", label: "Rencana Mingguan", desc: "Rencana pekanan (jumlah pekan mengikuti pola MK)" },
  { key: "penilaian", label: "Penilaian", desc: "Komponen penilaian + bobot" },
] as const;

const LOCKED = ["accepted", "edited", "pinned"];
const STATUS_TONE: Record<string, "ok" | "neutral" | "warn" | "brand" | "danger"> = {
  accepted: "ok",
  edited: "ok",
  pinned: "brand",
  generated: "warn",
  rejected: "danger",
  perlu_review: "danger",
};

/** Agregasi grounding dari catatan_validasi tiap tahap. */
function groundingStat(catatan: Record<string, unknown>): { ada: boolean; dilewati: boolean; klaim: number; ditolak: number } {
  const entries = Object.values(catatan);
  let dilewati = false;
  let klaim = 0;
  let ditolak = 0;
  for (const v of entries) {
    const c = v as { dilewati?: string | null; jumlah_klaim?: number; jumlah_ditolak?: number };
    if (c.dilewati) dilewati = true;
    klaim += c.jumlah_klaim ?? 0;
    ditolak += c.jumlah_ditolak ?? 0;
  }
  return { ada: entries.length > 0, dilewati, klaim, ditolak };
}

/** Status grounding ringkas dari catatan_validasi tiap tahap. */
function GroundingBanner({ catatan }: { catatan: Record<string, unknown> }) {
  const { ada, dilewati, klaim, ditolak } = groundingStat(catatan);
  if (!ada) return null;
  if (dilewati && klaim === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
        <span>
          <b>Grounding dilewati</b> — saat tahap ini dijalankan belum ada Dokumen Keilmuan terindeks, sehingga capaian bersumber dari pengetahuan model. Bila dokumen baru diunggah, tunggu statusnya <i>terindeks</i> di Detail MK lalu <b>generate ulang tahap</b> ini; status di bawah tidak berubah sendiri.
        </span>
        <Link href="/dokumen-rujukan" className="shrink-0 font-medium text-amber-900 underline">Kelola Dokumen Rujukan →</Link>
      </div>
    );
  }
  if (ditolak > 0) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
        <b>{ditolak}</b> dari {klaim} klaim belum didukung sumber keilmuan — tinjau kembali item yang ditandai.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
      <b>Grounding aktif</b> — {klaim} klaim terverifikasi ke Dokumen Keilmuan.
    </div>
  );
}

export function Builder({
  session,
  cplList,
  taksonomiList,
  estimasiWaktu = "",
  mk = null,
}: {
  session: GenerateSession;
  cplList: Cpl[];
  taksonomiList: Taksonomi[];
  estimasiWaktu?: string;
  mk?: MataKuliah | null;
}) {
  const router = useRouter();
  const { confirm } = useConfirm();
  const [tab, setTab] = useState<string>("cpmk");
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const draf = (session.draf ?? {}) as Draf;
  const bagian = (session.status_bagian ?? {}) as Record<string, string>;
  const catatan = (session.catatan_validasi ?? {}) as Record<string, unknown>;
  const isLocked = (s: string) => LOCKED.includes(bagian[s] ?? "");
  const allLocked = STAGES.every((s) => isLocked(s.key) && stageReviewCount(draf, s.key) === 0);
  const committed = session.status === "committed";

  // Commit dengan peringatan lunak bila capaian belum tergrounding ke sumber.
  const commit = async () => {
    const g = groundingStat(catatan);
    if (g.dilewati && g.klaim === 0) {
      const ok = await confirm({
        title: "Capaian belum tergrounding",
        message: "Belum ada Dokumen Keilmuan, sehingga capaian belum terverifikasi ke sumber ilmiah. Tetap commit RPS?",
        confirmLabel: "Tetap commit",
      });
      if (!ok) return;
    }
    act(null, () => commitSession(session.id));
  };

  const act = (
    tag: string | null,
    fn: () => Promise<{ ok: boolean; message?: string }>,
  ) => {
    setError(null);
    setBusy(tag);
    startTransition(async () => {
      const res = await fn();
      setBusy(null);
      if (!res.ok) {
        setError(res.message ?? "Aksi gagal.");
        return;
      }
      router.refresh();
    });
  };

  const activeIndex = STAGES.findIndex((s) => s.key === tab);
  const activeStage = activeIndex >= 0 ? STAGES[activeIndex] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={session.nama_mk ?? session.kode_mk ?? `Sesi #${session.id}`}
        subtitle={session.kode_mk ?? "Penyusunan RPS OBE bertahap"}
        actions={
          <>
            <Badge tone={committed ? "ok" : "warn"}>{session.status}</Badge>
            {session.can_reopen && <ReopenButton sessionId={session.id} />}
            {committed ? (
              <a href={`/rps/${session.rps_version_id}`} className={buttonClass("secondary", "sm")}>
                Lihat Dokumen RPS →
              </a>
            ) : (
              <button
                type="button"
                disabled={!allLocked || pending}
                onClick={commit}
                className={buttonClass("primary", "sm")}
                title={allLocked ? "Commit ke RPS resmi" : "Setujui keempat tahap dan tinjau semua butir bertanda"}
              >
                {busy === null && pending ? "Mengomit…" : "Commit RPS"}
              </button>
            )}
            <Link href="/generator" className="text-sm text-brand-700 hover:underline">
              ← Semua sesi
            </Link>
          </>
        }
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</div>
      )}

      {/* Bilah Identitas Mata Kuliah ala SOP Maker v2.0.0 */}
      {mk && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs shadow-[var(--sh-card)]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-ink-2">
            <span className="font-mono font-bold text-brand-700">{mk.kode_mk}</span>
            <span className="text-slate-300">·</span>
            <span>
              <b>{(mk.sks_teori ?? 0) + (mk.sks_praktik ?? 0)} SKS</b> ({mk.sks_teori ?? 0}T / {mk.sks_praktik ?? 0}P)
            </span>
            {mk.semester != null && (
              <>
                <span className="text-slate-300">·</span>
                <span>Semester {mk.semester}</span>
              </>
            )}
            {mk.jumlah_minggu_efektif != null && (
              <>
                <span className="text-slate-300">·</span>
                <span>{mk.jumlah_minggu_efektif} pekan efektif</span>
              </>
            )}
          </div>
          {estimasiWaktu && <span className="font-mono text-[11.5px] text-muted">{estimasiWaktu}</span>}
        </div>
      )}

      {!committed && session.rps_version_id && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Draf dibuka kembali. Dokumen RPS masih menampilkan hasil commit terakhir. Commit ulang sebelum mengajukan ke prodi.
        </p>
      )}
      {committed && session.rps_status === "approved" && (
        <p className="text-sm text-muted">RPS telah disetujui prodi dan tidak dapat dikembalikan ke draf.</p>
      )}

      <div className={`grid grid-cols-1 gap-3 ${mk ? "lg:grid-cols-2" : ""}`}>
        {mk && <DetailMkPanel sessionId={session.id} mk={mk} committed={committed} />}
        <KonteksPanel session={session} committed={committed} />
      </div>

      {!committed && session.sumber === "impor_rps_lama" && (
        <ImporRpsPanel sessionId={session.id} />
      )}

      {/* Ringkasan mutu draf */}
      <QualityStrip draf={draf} catatan={catatan} />

      {/* Status grounding (verifikasi ke sumber keilmuan) */}
      <GroundingBanner catatan={catatan} />

      {/* Stepper per tahap (bergaya SOP Maker v2.0.0) + tab Matriks & Diagnostik */}
      <div
        role="navigation"
        aria-label="Tahap penyusunan RPS"
        className="flex flex-wrap items-center gap-1.5 rounded-[14px] border border-border bg-surface px-3 py-2.5 shadow-[var(--sh-card)]"
      >
        {STAGES.map((s, idx) => {
          const st = bagian[s.key] ?? "";
          const locked = isLocked(s.key);
          const generated = !!(draf as Record<string, unknown>)[s.key];
          const active = tab === s.key;
          const jml = stageCount(draf, s.key);
          const tinjau = stageReviewCount(draf, s.key);
          return (
            <Fragment key={s.key}>
              {idx > 0 && (
                <span aria-hidden="true" className="hidden h-px min-w-3 flex-1 bg-border xl:block" />
              )}
              <button
                type="button"
                onClick={() => setTab(s.key)}
                aria-current={active ? "step" : undefined}
                className={`btn-press inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  active
                    ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200/80"
                    : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10.5px] font-bold ${
                    active
                      ? "bg-brand-600 text-white"
                      : locked
                        ? "bg-emerald-100 text-emerald-700"
                        : generated
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {locked ? "✓" : idx + 1}
                </span>
                <span>{s.label}</span>
                {jml > 0 && <span className="text-[11px] font-normal tabular-nums text-muted">{jml}</span>}
                {tinjau > 0 && (
                  <span
                    className="grid h-4 min-w-4 place-items-center rounded-full bg-amber-100 px-1 text-[9.5px] font-bold text-amber-800"
                    title={`${tinjau} item perlu ditinjau`}
                  >
                    {tinjau}
                  </span>
                )}
                {st && <Badge tone={STATUS_TONE[st] ?? "neutral"}>{st}</Badge>}
              </button>
            </Fragment>
          );
        })}
        <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-border lg:block" />
        <button
          type="button"
          onClick={() => setTab("matriks")}
          className={`btn-press inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
            tab === "matriks"
              ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200/80"
              : "text-ink-2 hover:bg-surface-2 hover:text-ink"
          }`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 3v18h18" />
            <path d="M7 15l3.5-4 3 2.5 4.5-6" />
          </svg>
          Matriks &amp; Diagnostik
        </button>
      </div>

      {activeStage ? (
        <StageCard
          key={activeStage.key}
          index={activeIndex}
          stage={activeStage}
          draf={draf}
          cplList={cplList}
          taksonomiList={taksonomiList}
          estimasiWaktu={estimasiWaktu}
          sessionId={session.id}
          revisi={session.revisi ?? 0}
          status={bagian[activeStage.key] ?? ""}
          locked={isLocked(activeStage.key)}
          prevLocked={activeIndex === 0 || isLocked(STAGES[activeIndex - 1].key)}
          committed={committed}
          pending={pending}
          busy={busy}
          onGenerate={() => act(activeStage.key, () => generateStage(session.id, activeStage.key))}
          onAccept={(edited) => act(activeStage.key, () => acceptStage(session.id, activeStage.key, edited))}
          onReject={() => act(activeStage.key, () => rejectStage(session.id, activeStage.key))}
          onPin={() => act(activeStage.key, () => bagian[activeStage.key] === "pinned" ? unpinStage(session.id, activeStage.key) : pinStage(session.id, activeStage.key))}
        />
      ) : (
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-5">
            <h3 className="mb-1 text-sm font-semibold">Dashboard Diagnosis Mandiri (Self-Check)</h3>
            <p className="mb-4 text-xs text-muted">
              Analisis otomatis struktur RPS berdasarkan aturan OBE & taksonomi sebelum dinilai AI.
            </p>
            <SelfCheck draf={draf} cplList={cplList} />
          </section>
          <CplCpmkMatrix draf={draf} cplList={cplList} />
        </div>
      )}

      <FloatingAiChat sessionId={session.id} />
    </div>
  );
}

type StageDef = { key: string; label: string; desc: string };

function StageCard({
  index,
  stage,
  draf,
  cplList,
  taksonomiList,
  estimasiWaktu,
  sessionId,
  revisi,
  status,
  locked,
  prevLocked,
  committed,
  pending,
  busy,
  onGenerate,
  onAccept,
  onReject,
  onPin,
}: {
  index: number;
  stage: StageDef;
  draf: Draf;
  cplList: Cpl[];
  taksonomiList: Taksonomi[];
  estimasiWaktu: string;
  sessionId: number;
  revisi: number;
  status: string;
  locked: boolean;
  prevLocked: boolean;
  committed: boolean;
  pending: boolean;
  busy: string | null;
  onGenerate: () => void;
  onAccept: (edited: unknown) => void;
  onReject: () => void;
  onPin: () => void;
}) {
  const generated = !!(draf as Record<string, unknown>)[stage.key];

  return (
    <div
      className={`rounded-xl border bg-surface ${locked ? "border-emerald-200" : "border-border"}`}
    >
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-3">
          <span
            className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${
              locked
                ? "bg-emerald-100 text-emerald-700"
                : generated
                  ? "bg-amber-100 text-amber-700"
                  : "bg-gray-100 text-gray-500"
            }`}
          >
            {index + 1}
          </span>
          <div>
            <h3 className="text-sm font-semibold">{stage.label}</h3>
            <p className="text-xs text-muted">{stageSummary(draf, stage.key, stage.desc)}</p>
          </div>
        </div>
        {status && <Badge tone={STATUS_TONE[status] ?? "neutral"}>{status}</Badge>}
      </div>

      <div className="space-y-4 p-5">
        {!prevLocked && !generated ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <p className="flex items-center gap-1.5 font-semibold">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4.6" y="10.4" width="14.8" height="10" rx="2.4" />
                <path d="M8.2 10.4V7.9a3.8 3.8 0 0 1 7.6 0v2.5" />
              </svg>
              Tahap terkunci
            </p>
            <p className="mt-1 text-xs text-amber-700">
              Selesaikan &amp; kunci tahap{" "}
              <b>{index > 0 ? STAGES[index - 1].label : "sebelumnya"}</b> dengan tombol{" "}
              <b>Simpan &amp; Setujui</b> terlebih dahulu sebelum mengisi tahap ini.
            </p>
          </div>
        ) : (
          <>
            {!generated && !committed && !locked && (
              <div className="rounded-lg border border-dashed border-brand-200 bg-brand-50/40 px-3 py-2 text-xs text-gray-600">
                Isi <b>manual</b> pada kolom di bawah, atau klik <b>Generate AI</b> untuk mengisi
                otomatis lalu sunting sesuai kebutuhan.
              </div>
            )}
            <StageBody
              stage={stage.key}
              draf={draf}
              cplList={cplList}
              taksonomiList={taksonomiList}
              estimasiWaktu={estimasiWaktu}
              sessionId={sessionId}
              revisi={revisi}
              locked={locked}
              committed={committed}
              pending={pending}
              busy={busy}
              onGenerate={onGenerate}
              onAccept={onAccept}
              onReject={onReject}
              onPin={onPin}
              status={status}
              key={`${stage.key}:${status}:${JSON.stringify((draf as Record<string, unknown>)[stage.key])}`}
            />
          </>
        )}
      </div>
    </div>
  );
}

function StageBody({
  stage,
  draf,
  cplList,
  taksonomiList,
  estimasiWaktu,
  sessionId,
  revisi,
  locked,
  committed,
  pending,
  busy,
  onGenerate,
  onAccept,
  onReject,
  onPin,
  status,
}: {
  stage: string;
  draf: Draf;
  cplList: Cpl[];
  taksonomiList: Taksonomi[];
  estimasiWaktu: string;
  sessionId: number;
  revisi: number;
  locked: boolean;
  committed: boolean;
  pending: boolean;
  busy: string | null;
  onGenerate: () => void;
  onAccept: (edited: unknown) => void;
  onReject: () => void;
  onPin: () => void;
  status: string;
}) {
  // State editable diinisialisasi dari draf; key remount saat draf berubah via generate.
  const [cpmk, setCpmk] = useState<CpmkItem[]>(() => getCpmk(draf));
  const [sub, setSub] = useState<SubCpmkItem[]>(() => getSubCpmk(draf));
  const [minggu, setMinggu] = useState<MingguItem[]>(() => getMinggu(draf));
  const [komponen, setKomponen] = useState<KomponenItem[]>(() => getKomponen(draf));
  // Tahap terkunci tetap bisa disunting ulang selama sesi BELUM di-commit.
  const [editing, setEditing] = useState(false);
  const generated = !!(draf as Record<string, unknown>)[stage];
  // Tampilkan editor hanya saat tahap masih kosong ATAU pengguna memilih Edit.
  // Persetujuan tahap tidak menyembunyikan workspace; commit akhir bersifat baca-saja.
  const editable = !committed && (!generated || editing);
  const { confirm } = useConfirm();
  const stageItems = stage === "cpmk" ? cpmk : stage === "sub_cpmk" ? sub : stage === "mingguan" ? minggu : komponen;
  const hasPinnedItems = stageItems.some((item) => item._pin);
  const requestGenerate = async () => {
    if (generated && !await confirm({ title: "Regenerasi seluruh tahap?", message: "Seluruh isi tahap ini akan diganti. Gunakan AI per butir untuk mempertahankan bagian lainnya.", confirmLabel: "Regenerasi seluruh tahap" })) return;
    onGenerate();
  };
  const requestReject = async () => {
    if (await confirm({ title: "Tolak hasil tahap?", message: "Seluruh draf tahap ini akan dihapus. Tahap lain tetap tersimpan.", confirmLabel: "Hapus draf tahap", tone: "danger" })) onReject();
  };

  const issues = validateStage(stage, { cpmk, sub, minggu, komponen });
  const valid = issues.length === 0;

  const cpmkMap = new Map(getCpmk(draf).map((c) => [c.kode, c.deskripsi]));
  const subCpmkOptions = getSubCpmk(draf).map((s) => ({
    kode: s.kode,
    deskripsi: s.deskripsi,
    cpmk_kode: s.cpmk_kode,
    cpmk_deskripsi: s.cpmk_kode ? cpmkMap.get(s.cpmk_kode) ?? undefined : undefined,
  }));

  const editedPayload = () => {
    switch (stage) {
      case "cpmk":
        return { cpmk };
      case "sub_cpmk":
        return { sub_cpmk: sub };
      case "mingguan":
        return { minggu };
      case "penilaian":
        return { komponen };
      default:
        return {};
    }
  };

  return (
    <div className="space-y-4">
      {editable ? (
        <>
          {stage === "cpmk" && (
            <CpmkEditor
              value={cpmk}
              onChange={setCpmk}
              cplList={cplList}
              taksonomiList={taksonomiList}
              onSuggest={(item) => suggestItemFill(sessionId, stage, item)}
            />
          )}
          {stage === "sub_cpmk" && (
            <SubCpmkEditor
              value={sub}
              onChange={setSub}
              cpmkList={getCpmk(draf).map((c) => c.kode)}
              taksonomiList={taksonomiList}
              onSuggest={(item) => suggestItemFill(sessionId, stage, item)}
            />
          )}
          {stage === "mingguan" && (
            <MingguEditor
              value={minggu}
              onChange={setMinggu}
              subCpmkList={subCpmkOptions}
              estimasiWaktu={estimasiWaktu}
              onSuggest={(item) => suggestItemFill(sessionId, stage, item)}
            />
          )}
          {stage === "penilaian" && (
            <KomponenEditor
              value={komponen}
              onChange={setKomponen}
              subCpmkList={subCpmkOptions}
              mingguList={getMinggu(draf).map((m) => m.minggu_ke)}
              onSuggest={(item) => suggestItemFill(sessionId, stage, item)}
            />
          )}
        </>
      ) : (
        <LockedView
          stage={stage}
          draf={draf}
          estimasiWaktu={estimasiWaktu}
          sessionId={sessionId}
          revisi={revisi}
          committed={committed || status === "pinned"}
        />
      )}

      {!committed && issues.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="mb-1 flex items-center gap-1.5 font-semibold">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10.3 4.4 2.7 18a1.9 1.9 0 0 0 1.7 2.8h15.2a1.9 1.9 0 0 0 1.7-2.8L13.7 4.4a1.9 1.9 0 0 0-3.4 0Z" />
              <path d="M12 9.2v4M12 16.6h.01" />
            </svg>
            Belum bisa disimpan — lengkapi dulu:
          </p>
          <ul className="list-inside list-disc space-y-0.5 text-xs text-amber-700">
            {issues.map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ul>
        </div>
      )}

      {!committed && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {hasPinnedItems && <p className="w-full text-xs text-muted">Butir disematkan dilindungi. Regenerasi seluruh tahap dan penolakan dinonaktifkan; gunakan AI per butir atau lepas sematan.</p>}
          {editable ? (
            <>
              <button
                type="button"
                disabled={pending || !valid}
                onClick={() => onAccept(editedPayload())}
                className={buttonClass("primary", "sm")}
                title={valid ? "Simpan & kunci tahap ini" : "Lengkapi isian yang masih kosong dulu"}
              >
                Simpan &amp; Setujui
              </button>
              {status !== "pinned" && (
                <button
                  type="button"
                  disabled={pending || hasPinnedItems}
                  onClick={requestGenerate}
                  className={buttonClass("ai", "sm")}
                  title={generated ? "Buat ulang seluruh tahap dengan AI" : "Isi otomatis dengan AI"}
                >
                  {busy === stage && pending ? "Memproses…" : generated ? "Regenerasi AI" : "Generate AI"}
                </button>
              )}
              {editing && (
                <button type="button" disabled={pending} onClick={() => setEditing(false)} className={buttonClass("ghost", "sm")}>
                  Batal
                </button>
              )}
            </>
          ) : (
            <>
              {status !== "pinned" && (!locked || stageReviewCount(draf, stage) > 0) && (
                <button
                  type="button"
                  disabled={pending || !valid}
                  onClick={() => onAccept(editedPayload())}
                  className={buttonClass("primary", "sm")}
                  title={valid ? "Simpan & kunci tahap ini" : "Lengkapi isian yang masih kosong dulu"}
                >
                  Simpan &amp; Setujui
                </button>
              )}
              {status !== "pinned" && (
                <button
                  type="button"
                  disabled={pending || hasPinnedItems}
                  onClick={requestGenerate}
                  className={buttonClass("ai", "sm")}
                  title="Buat ulang SELURUH tahap dengan AI (menimpa semua item)"
                >
                  {busy === stage && pending ? "Memproses…" : "Regenerasi AI (semua)"}
                </button>
              )}
              {status === "pinned" && <p className="w-full text-xs text-muted">Tahap disematkan. Lepas sematan tahap untuk regenerasi atau penyuntingan.</p>}
              <button type="button" disabled={pending || status === "pinned"} onClick={() => setEditing(true)} className={buttonClass("secondary", "sm")}>
                Edit manual
              </button>
              {generated && status !== "pinned" && (
                <button type="button" disabled={pending || hasPinnedItems} onClick={requestReject} className={buttonClass("danger", "sm")}>
                  Tolak
                </button>
              )}
              <button type="button" disabled={pending} onClick={onPin} className={buttonClass("ghost", "sm")}>
                {status === "pinned" ? "Lepas sematan tahap" : "Sematkan tahap"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function LockedView({
  stage,
  draf,
  estimasiWaktu,
  sessionId,
  revisi,
  committed,
}: {
  stage: string;
  draf: Draf;
  estimasiWaktu: string;
  sessionId: number;
  revisi: number;
  committed: boolean;
}) {
  const cpmkMap = new Map(getCpmk(draf).map((c) => [c.kode, c]));
  const subMap = new Map(getSubCpmk(draf).map((s) => [s.kode, s]));
  const [openMinggu, setOpenMinggu] = useState<string | null>(null);

  if (stage === "cpmk") {
    return (
      <ul className="space-y-2">
        {getCpmk(draf).map((c, i) => (
          <li key={i} className="rounded-lg border border-border bg-gray-50/50 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{c.kode}</Badge>
              {(c.taksonomi_kode ?? []).map((t) => (
                <Badge key={t} tone="warn">{t}</Badge>
              ))}
              {(c.cpl_kode ?? []).map((cpl) => (
                <Badge key={cpl} tone="neutral">{cpl}</Badge>
              ))}
            </div>
            <p className="mt-1 text-sm">{c.deskripsi}</p>
            {!committed && (
              <ItemRefine sessionId={sessionId} stage="cpmk" itemId={c._id} pinned={c._pin} needsReview={c._needs_review} baseRevisi={revisi} />
            )}
          </li>
        ))}
      </ul>
    );
  }
  if (stage === "sub_cpmk") {
    return (
      <ul className="space-y-2">
        {getSubCpmk(draf).map((s, i) => (
          <li key={i} className="rounded-lg border border-border bg-gray-50/50 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{s.kode}</Badge>
              {s.cpmk_kode && <Badge tone="neutral">← {s.cpmk_kode}</Badge>}
              {(s.taksonomi_kode ?? []).map((t) => (
                <Badge key={t} tone="warn">{t}</Badge>
              ))}
            </div>
            <p className="mt-1 text-sm">{s.deskripsi}</p>
            {(s.indikator ?? []).length > 0 && (
              <ul className="mt-1 list-inside list-disc text-xs text-muted">
                {(s.indikator ?? []).map((ind, j) => (
                  <li key={j}>{ind}</li>
                ))}
              </ul>
            )}
            {!committed && (
              <ItemRefine sessionId={sessionId} stage="sub_cpmk" itemId={s._id} pinned={s._pin} needsReview={s._needs_review} baseRevisi={revisi} />
            )}
          </li>
        ))}
      </ul>
    );
  }
  if (stage === "mingguan") {
    return (
      <div className="overflow-x-auto rounded-lg border border-border">
        <p className="border-b border-border bg-gray-50 px-3 py-1.5 text-[11px] text-muted">
          Format 8 kolom KPT 2024 — sama dengan tampilan Dokumen RPS, Cetak (PDF), dan DOCX. Baris UTS/UAS diberi band kuning.
        </p>
        <table className="w-full border-collapse text-sm [&_td]:border [&_td]:border-border [&_th]:border [&_th]:border-border">
          <thead>
            <tr className="text-left text-xs uppercase text-muted">
              <th className="px-2 py-1.5">Mg</th>
              <th className="px-2 py-1.5">Sub-CPMK</th>
              <th className="px-2 py-1.5">Indikator</th>
              <th className="px-2 py-1.5">Kriteria &amp; Bentuk Penilaian</th>
              <th className="px-2 py-1.5">Bentuk Pembelajaran — Luring</th>
              <th className="px-2 py-1.5">Bentuk Pembelajaran — Daring</th>
              <th className="px-2 py-1.5">Materi Pembelajaran [Pustaka]</th>
              <th className="px-2 py-1.5 text-right">Bobot (%)</th>
              <th className="px-2 py-1.5 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {getMinggu(draf).map((m, i) => {
              const sub = m.sub_cpmk_kode ? subMap.get(m.sub_cpmk_kode) : undefined;
              const cpmk = sub?.cpmk_kode ? cpmkMap.get(sub.cpmk_kode) : undefined;
              const ujian = deteksiUjian(m.materi_pustaka);
              const isUts = ujian === "uts";
              const isUjian = ujian !== null;
              return (
                <Fragment key={i}>
                <tr className={`align-top ${isUjian ? "bg-amber-50" : ""}`}>
                  <td className="px-2 py-1.5 font-medium tabular-nums">{m.minggu_ke}</td>
                  <td className="px-2 py-1.5">
                    {isUjian && (
                      <p className="mb-0.5 font-semibold text-amber-900">
                        {isUts ? "Evaluasi Tengah Semester (UTS)" : "Evaluasi Akhir Semester (UAS)"}
                      </p>
                    )}
                    {m.sub_cpmk_kode ? (
                      <div className="space-y-0.5">
                        <p className="font-medium text-ink">{m.sub_cpmk_kode}</p>
                        {sub?.deskripsi && <p className="text-xs text-muted">{sub.deskripsi}</p>}
                        {sub?.cpmk_kode && (
                          <p className="text-xs text-muted" title={cpmk?.deskripsi}>
                            {sub.cpmk_kode}
                          </p>
                        )}
                        {(m.sub_cpmk_kode_tambahan ?? []).map((kode) => (
                          <p key={kode} className="text-xs text-muted">
                            + {kode}
                            {subMap.get(kode)?.deskripsi ? ` — ${subMap.get(kode)!.deskripsi}` : ""}
                          </p>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-muted"><BulletCell value={m.indikator} /></td>
                  <td className="px-2 py-1.5 whitespace-pre-line text-muted">{m.kriteria_penilaian ?? "—"}</td>
                  <td className="px-2 py-1.5 text-muted">
                    {m.bentuk_luring ? <div>{m.bentuk_luring}</div> : <span>—</span>}
                    {m.metode_pembelajaran && <div className="text-[11px]">Metode: {m.metode_pembelajaran}</div>}
                    {estimasiWaktu && <div className="text-[11px] italic">{estimasiWaktu}</div>}
                  </td>
                  <td className="px-2 py-1.5 text-muted">
                    {m.bentuk_daring ? <div>{m.bentuk_daring}</div> : <span>—</span>}
                    {m.pengalaman_belajar && <div className="text-[11px]">Penugasan: {m.pengalaman_belajar}</div>}
                  </td>
                  <td className="px-2 py-1.5 text-muted">
                    {m.materi_pustaka ?? "—"}
                    {m.media_sumber && <div className="text-[11px]">Media: {m.media_sumber}</div>}
                    {m.bukti_produk && <div className="text-[11px]">Bukti: {m.bukti_produk}</div>}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    {m.bobot_penilaian != null ? `${m.bobot_penilaian}%` : "—"}
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {!committed && m._id && (
                      <button
                        type="button"
                        onClick={() => setOpenMinggu(openMinggu === m._id ? null : m._id!)}
                        className={`rounded-md border px-1.5 py-1 text-xs ${openMinggu === m._id ? "border-brand-400 bg-brand-100" : "border-border hover:bg-brand-50"}`}
                        title="Perbaiki baris ini dengan AI"
                      >
                        ✨
                      </button>
                    )}
                    {m._pin && <span title="Tersemat" className="ml-1">📌</span>}
                  </td>
                </tr>
                {!committed && m._id && openMinggu === m._id && (
                  <tr className="bg-brand-50/20">
                    <td colSpan={9} className="px-2 pb-3 pt-1">
                      <ItemRefine embedded sessionId={sessionId} stage="mingguan" itemId={m._id} pinned={m._pin} needsReview={m._needs_review} baseRevisi={revisi} />
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  // penilaian
  const items = getKomponen(draf);
  const total = items.reduce((a, c) => a + (Number(c.bobot_persen) || 0), 0);
  return (
    <div className="space-y-2">
      <ul className="space-y-1.5">
        {items.map((k, i) => {
          const r = k.rubrik;
          const hasRubrik = !!r && (r.kriteria?.length ?? 0) > 0;
          const levels = r?.jumlah_level_skala || (r?.label_skala?.length ?? 4);
          const labels = Array.from({ length: levels }, (_, idx) => r?.label_skala?.[idx] ?? `L${idx + 1}`);
          return (
            <li key={i} className="rounded-lg border border-border bg-gray-50/50 px-3 py-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{k.nama}</p>
                  <p className="text-xs text-muted">
                    {k.jenis ?? "—"} {k.sub_cpmk_kode ? `· ${k.sub_cpmk_kode}` : ""}
                    {k.sub_cpmk_kode && subMap.get(k.sub_cpmk_kode)?.deskripsi
                      ? ` (${subMap.get(k.sub_cpmk_kode)?.deskripsi})`
                      : ""}
                    {k.instrumen ? ` · ${k.instrumen}` : ""}
                  </p>
                </div>
                <Badge tone="brand">{k.bobot_persen ?? 0}%</Badge>
              </div>
              {hasRubrik && (
                <div className="mt-2 overflow-x-auto rounded-md border border-border">
                  <table className="w-full border-collapse text-xs [&_td]:border [&_td]:border-border [&_th]:border [&_th]:border-border">
                    <thead>
                      <tr className="text-left text-muted">
                        <th className="px-2 py-1 font-medium">Kriteria</th>
                        <th className="px-2 py-1 text-right font-medium">Bobot</th>
                        {labels.map((l, idx) => (
                          <th key={idx} className="px-2 py-1 font-medium">{l}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {r!.kriteria!.map((kr, ki) => (
                        <tr key={ki} className="align-top">
                          <td className="px-2 py-1 font-medium">{kr.kriteria}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{kr.bobot != null ? `${kr.bobot}%` : "—"}</td>
                          {labels.map((_, idx) => (
                            <td key={idx} className="px-2 py-1 text-muted">{kr.deskriptor?.[idx] ?? "—"}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {!committed && (
                <ItemRefine sessionId={sessionId} stage="penilaian" itemId={k._id} pinned={k._pin} needsReview={k._needs_review} baseRevisi={revisi} />
              )}
            </li>
          );
        })}
      </ul>
      <p className={`text-right text-xs font-medium ${total === 100 ? "text-emerald-600" : "text-amber-600"}`}>
        Total bobot: {total}%
      </p>
    </div>
  );
}
