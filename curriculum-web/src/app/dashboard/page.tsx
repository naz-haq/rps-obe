import Link from "next/link";
import { apiGet, type Paginated, type Kurikulum, type RpsVersion, type GenerateSession } from "@/lib/api";
import { rpsStatusLabel, rpsStatusTone } from "@/lib/rps-status";
import { branding } from "@/lib/branding";
import { Card, Badge, EmptyState } from "@/components/ui";

const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeZone: "Asia/Makassar",
});
const numberFormat = new Intl.NumberFormat("id-ID");

async function safeCount(path: string, perPage = 5): Promise<{ total: number; data: unknown[] }> {
  try {
    const res = await apiGet<Paginated<unknown>>(path, { per_page: perPage });
    return { total: res.meta?.total ?? res.data.length, data: res.data };
  } catch {
    return { total: 0, data: [] };
  }
}

export default async function DashboardPage() {
  const [kur, rps, sesi] = await Promise.all([
    safeCount("/kurikulum", 5),
    safeCount("/rps-versions", 5),
    safeCount("/generate-sessions", 6),
  ]);
  const kurikulum = kur.data as Kurikulum[];
  const rpsList = rps.data as RpsVersion[];
  const sesiList = sesi.data as GenerateSession[];
  const sesiAktif = sesiList.filter((s) => s.status !== "committed");
  const sesiCommitted = sesi.total > 0 ? Math.min(rps.total, sesi.total) : 0;
  const rasioCommit = sesi.total > 0 ? Math.round((sesiCommitted / sesi.total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Banner Institusional Navy (selaras dengan SOP Maker v2.0.0) */}
      <header className="rounded-[16px] bg-[linear-gradient(118deg,#0e1c30_0%,#162b4a_62%,#1e3a63_100%)] p-6 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09),0_8px_22px_-16px_#0e1c30] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#adc6ea]">
              {branding.appTagline}
            </p>
            <h1 className="mt-1 text-[24px] font-bold leading-tight tracking-[-0.025em] sm:text-[28px]">
              Dashboard Kurikulum &amp; RPS OBE
            </h1>
            <p className="mt-1.5 max-w-2xl text-[13.5px] text-[#d6e3f7]">
              Pantau pemetaan kurikulum, penyusunan draf bertahap, serta persetujuan dokumen RPS dalam satu ruang kerja.
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.08] px-3.5 py-2 text-left ring-1 ring-inset ring-white/[0.14] sm:text-right">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#d6e3f7]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3.8" y="5" width="16.4" height="15" rx="2.4" />
                <path d="M8 3.2v3.6M16 3.2v3.6M3.8 10.2h16.4" />
              </svg>
              Hari ini
            </span>
            <time suppressHydrationWarning className="mt-0.5 block text-[13px] font-semibold text-white">
              {dateFormat.format(new Date())}
            </time>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12px] text-[#dce7f9]">
            <span id="rps-progress-label">Sesi penyusunan yang telah di-commit menjadi Dokumen RPS</span>
            <strong className="font-semibold tabular-nums text-white">
              {sesi.total > 0 ? `${rasioCommit}% (${sesiCommitted}/${sesi.total})` : "–"}
            </strong>
          </div>
          <div
            role="progressbar"
            aria-labelledby="rps-progress-label"
            aria-valuenow={sesi.total > 0 ? rasioCommit : undefined}
            className="h-2 overflow-hidden rounded-full bg-[#071222]/55 ring-1 ring-inset ring-white/15"
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#1eb985,#57dec8)] transition-[width] duration-300"
              style={{ width: `${rasioCommit}%` }}
            />
          </div>
        </div>
      </header>

      {/* Baris Aksi Cepat */}
      <div
        role="group"
        aria-label="Aksi cepat"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr_1fr]"
      >
        <Link
          href="/generator"
          className="btn-press flex min-h-[84px] items-center gap-3.5 rounded-[14px] bg-[linear-gradient(122deg,#00629e,#004775)] p-4 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16),0_6px_14px_-8px_#004775] transition hover:brightness-105"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/20" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-[16px] font-bold tracking-tight">Sesi RPS Baru</strong>
            <small className="mt-0.5 block truncate text-[12px] text-[#d9eefb]">
              Mulai penyusunan RPS mata kuliah
            </small>
          </span>
          <IconArrowRight size={18} className="ml-auto shrink-0 opacity-85" />
        </Link>

        <Link
          href="/kurikulum"
          className="btn-press flex min-h-[84px] items-center gap-3 rounded-[14px] border border-border bg-surface p-3.5 shadow-[var(--sh-card)] transition hover:border-border-strong hover:bg-surface-2"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e8f4fc] text-[#075985] ring-1 ring-inset ring-[#075985]/10" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
              <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
              <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
              <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
            </svg>
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-[13.5px] font-semibold text-ink">Peta Kurikulum</strong>
            <small className="mt-0.5 block truncate text-[11.5px] text-muted">CPL, Bahan Kajian, &amp; MK</small>
          </span>
        </Link>

        <Link
          href="/rps"
          className="btn-press flex min-h-[84px] items-center gap-3 rounded-[14px] border border-border bg-surface p-3.5 shadow-[var(--sh-card)] transition hover:border-border-strong hover:bg-surface-2"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e6f8ef] text-[#067647] ring-1 ring-inset ring-[#067647]/10" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.2 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.8L14.2 3Z" />
              <path d="M14 3v5h5M9 13h6M9 17h4" />
            </svg>
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-[13.5px] font-semibold text-ink">Dokumen RPS</strong>
            <small className="mt-0.5 block truncate text-[11.5px] text-muted">Cetak PDF &amp; unduh DOCX</small>
          </span>
        </Link>

        <Link
          href="/persetujuan"
          className="btn-press flex min-h-[84px] items-center gap-3 rounded-[14px] border border-border bg-surface p-3.5 shadow-[var(--sh-card)] transition hover:border-border-strong hover:bg-surface-2"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#fff5dd] text-[#97530b] ring-1 ring-inset ring-[#97530b]/10" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
              <path d="m8.4 12.3 2.5 2.5 4.9-5" />
            </svg>
          </span>
          <span className="min-w-0">
            <strong className="block truncate text-[13.5px] font-semibold text-ink">Persetujuan RPS</strong>
            <small className="mt-0.5 block truncate text-[11.5px] text-muted">Antrian tinjauan prodi</small>
          </span>
        </Link>
      </div>

      {/* Ringkasan Metrik Utama (Kartu Bergaris Atas ala SOP Maker v2.0.0) */}
      <div aria-label="Ringkasan status" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          href="/kurikulum"
          label="Kurikulum"
          value={numberFormat.format(kur.total)}
          detail="Payload kurikulum aktif & arsip"
          stripe="border-t-[#2696d0]"
          iconTone="bg-[#e8f5fc] text-[#075985]"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m12 3.2 8.5 4.7L12 12.6 3.5 7.9 12 3.2Z" />
              <path d="m3.5 12 8.5 4.7L20.5 12M3.5 16.1l8.5 4.7 8.5-4.7" />
            </svg>
          }
        />
        <MetricCard
          href="/generator"
          label="Sesi Generator"
          value={numberFormat.format(sesi.total)}
          detail={`${sesiAktif.length} sesi sedang berjalan`}
          stripe="border-t-[#e2a32f]"
          iconTone="bg-[#fff5dd] text-[#97530b]"
          action
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h4.2L20 8.2a2.1 2.1 0 0 0-3-3L5.2 17 4 20Z" />
              <path d="m14.4 6.6 3 3" />
            </svg>
          }
        />
        <MetricCard
          href="/rps"
          label="Dokumen RPS"
          value={numberFormat.format(rps.total)}
          detail="Versi resmi hasil commit"
          stripe="border-t-[#11ae84]"
          iconTone="bg-[#e6f8ef] text-[#067647]"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="m7.9 12.4 2.8 2.8 5.4-5.6" />
            </svg>
          }
        />
        <MetricCard
          href="/pengaturan-ai"
          label="Profil Model AI"
          value={<ProfilBadge />}
          detail="Jalur model penyusunan aktif"
          stripe="border-t-[#5b7192]"
          iconTone="bg-slate-100 text-slate-700"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3.5" y="4" width="17" height="7" rx="2" />
              <rect x="3.5" y="13" width="17" height="7" rx="2" />
              <path d="M7 7.5h.01M7 16.5h.01" />
            </svg>
          }
        />
      </div>

      {/* Panel Kerja: Kurikulum Terbaru & Sesi Penyusunan Berjalan */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card as="section" className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-ink">Kurikulum Terbaru</h2>
              <p className="text-xs text-muted">Struktur kurikulum program studi</p>
            </div>
            <Link href="/kurikulum" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
              Lihat semua <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {kurikulum.length === 0 ? (
            <EmptyState title="Belum ada kurikulum" hint="Tambahkan kurikulum atau impor CPL dan mata kuliah." />
          ) : (
            <ul className="divide-y divide-border/80">
              {kurikulum.map((k) => (
                <li key={k.id}>
                  <Link
                    href={`/kurikulum/${k.id}`}
                    className="group flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-surface-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-ink group-hover:text-brand-700">
                        {k.nama}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {k.kode ? `${k.kode} · ` : ""}Tahun {k.tahun}
                        {k.mata_kuliah_count != null ? ` · ${k.mata_kuliah_count} MK` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <StatusBadge status={k.status} />
                      <IconArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card as="section" className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-ink">Sesi Penyusunan Aktif</h2>
              <p className="text-xs text-muted">Draf RPS yang sedang disusun di generator</p>
            </div>
            <Link href="/generator" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
              Semua sesi <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {sesiAktif.length === 0 ? (
            <EmptyState title="Tidak ada draf tertunda" hint="Seluruh sesi sudah di-commit atau belum ada sesi baru." />
          ) : (
            <ul className="divide-y divide-border/80">
              {sesiAktif.slice(0, 5).map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/generator/${s.id}`}
                    className="group flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-surface-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-ink group-hover:text-brand-700">
                        {s.nama_mk ?? s.kode_mk ?? `MK #${s.mk_id}`}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {s.kode_mk ? `${s.kode_mk} · ` : ""}Tahap: <span className="font-medium text-ink-2">{s.tahap}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge tone={s.status === "berjalan" ? "warn" : "neutral"}>{s.status}</Badge>
                      <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 transition group-hover:bg-brand-100">
                        Lanjutkan
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Aktivitas Dokumen RPS Terbaru */}
      <Card as="section" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-tight text-ink">Dokumen RPS Terbaru</h2>
            <p className="text-xs text-muted">Versi RPS resmi yang terakhir diperbarui</p>
          </div>
          <Link
            href="/rps"
            className="inline-flex h-8 items-center rounded-lg border border-border-strong/80 bg-surface px-3 text-xs font-semibold text-ink-2 transition hover:bg-surface-2 hover:text-ink"
          >
            Lihat Semua RPS
          </Link>
        </div>

        {rpsList.length === 0 ? (
          <EmptyState title="Belum ada Dokumen RPS" hint="Susun mata kuliah lewat Generator RPS lalu commit hasilnya." />
        ) : (
          <ul className="grid gap-2.5">
            {rpsList.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/rps/${r.id}`}
                  className="btn-press group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border px-4 py-3 transition hover:border-border-strong hover:bg-surface-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-ink group-hover:text-brand-700">
                      {r.nama_mk ?? r.kode_mk}
                    </p>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      {r.nama_mk ? `${r.kode_mk} · ` : ""}Versi v{r.versi} · {r.minggu_count ?? 0} minggu · {r.komponen_count ?? 0} komponen nilai
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={rpsStatusTone(r.status)}>{rpsStatusLabel(r.status)}</Badge>
                  </div>
                  <IconArrowRight className="hidden h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600 sm:block" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function MetricCard({
  href,
  label,
  value,
  detail,
  stripe,
  iconTone,
  icon,
  action,
}: {
  href: string;
  label: string;
  value: React.ReactNode;
  detail: string;
  stripe: string;
  iconTone: string;
  icon: React.ReactNode;
  action?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`btn-press group flex min-h-[126px] flex-col justify-between rounded-[14px] border border-border border-t-[3.5px] ${stripe} bg-surface p-4 shadow-[var(--sh-card)] transition hover:bg-surface-2 hover:shadow-[var(--sh-raise)]`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-[12.5px] font-semibold text-ink-2">{label}</span>
          <div className="mt-1.5 text-[28px] font-bold leading-tight tracking-[-0.03em] tabular-nums text-ink">
            {value}
          </div>
        </div>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${iconTone}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <span
        className={`mt-2 inline-flex items-center gap-1 text-xs ${
          action ? "font-semibold text-[#97530b] group-hover:underline" : "text-muted"
        }`}
      >
        {detail}
        {action && <IconArrowRight className="h-3.5 w-3.5" />}
      </span>
    </Link>
  );
}

function IconArrowRight({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}

async function ProfilBadge() {
  let profil: string | null = null;
  try {
    const res = await apiGet<{ data: { profil_aktif: string } }>("/ai/pengaturan");
    profil = res.data.profil_aktif;
  } catch {
    profil = null;
  }
  return profil ? (
    <span className="text-[20px] capitalize tracking-normal">{profil.replace(/_/g, " ")}</span>
  ) : (
    <span className="text-muted">—</span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone = status === "berlaku" ? "ok" : status === "arsip" ? "neutral" : "warn";
  return <Badge tone={tone}>{status}</Badge>;
}
