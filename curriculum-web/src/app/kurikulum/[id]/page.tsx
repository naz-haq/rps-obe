import Link from "next/link";
import { notFound } from "next/navigation";
import {
  apiGet,
  BACKEND_PROXY,
  type Single,
  type Kurikulum,
  type Matriks,
  type Traceability,
  type MatriksProfilLulusan,
  type MatriksBahanKajian,
  type MatriksMkBahanKajian,
  type BukuKelengkapan,
} from "@/lib/api";
import { PageHeader, Card, CardBody, Stat, Badge, Table, Th, Td, EmptyState, buttonClass } from "@/components/ui";
import { KurikulumTabs } from "./tabs";
import { KelengkapanRpsModal } from "./kelengkapan-rps";
import { MatrixSwitcher } from "./matrix-switcher";
import { ProfilLulusanCplMatrix } from "./profil-lulusan/matriks";
import { CplBahanKajianMatrix } from "./bahan-kajian/matriks";
import { CplMataKuliahMatrix } from "./mata-kuliah/matriks";
import { MkBahanKajianMatrix } from "./mata-kuliah/matriks-bk";

export default async function KurikulumDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let kurikulum: Kurikulum;
  try {
    const res = await apiGet<Single<Kurikulum>>(`/kurikulum/${id}`);
    kurikulum = res.data;
  } catch {
    notFound();
  }

  const [matriksRes, traceRes, plRes, bkRes, mkBkRes, buku] = await Promise.all([
    apiGet<Single<Matriks>>(`/kurikulum/${id}/matriks`).catch(() => null),
    apiGet<Single<Traceability>>(`/kurikulum/${id}/traceability`).catch(() => null),
    apiGet<Single<MatriksProfilLulusan>>(`/kurikulum/${id}/matriks-profil-lulusan`).catch(() => null),
    apiGet<Single<MatriksBahanKajian>>(`/kurikulum/${id}/matriks-bahan-kajian`).catch(() => null),
    apiGet<Single<MatriksMkBahanKajian>>(`/kurikulum/${id}/matriks-mk-bahan-kajian`).catch(() => null),
    apiGet<Single<BukuKelengkapan>>(`/kurikulum/${id}/buku/kelengkapan`)
      .then((r) => r.data)
      .catch(() => null),
  ]);
  const matriks = matriksRes?.data ?? null;
  const trace = traceRes?.data ?? null;
  const plMatriks = plRes?.data ?? null;
  const bkMatriks = bkRes?.data ?? null;
  const mkBkMatriks = mkBkRes?.data ?? null;
  const rpsPct = buku && buku.total_mk > 0 ? Math.round((buku.mk_ada_rps / buku.total_mk) * 100) : 0;

  return (
    <div>
      <PageHeader
        title={kurikulum.nama}
        subtitle={`${kurikulum.kode ? kurikulum.kode + " · " : ""}Tahun ${kurikulum.tahun}`}
        actions={
          <div className="flex items-center gap-2">
            <Link href={`/kurikulum/${id}/mata-kuliah`} className={buttonClass("secondary", "sm")}>
              Kelola Mata Kuliah &amp; RPS →
            </Link>
            <Link href="/kurikulum" className="px-1.5 text-sm font-medium text-brand-700 hover:underline">
              ← Semua kurikulum
            </Link>
          </div>
        }
      />

      <KurikulumTabs id={id} active="" />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Mata Kuliah" value={matriks?.mata_kuliah.length ?? kurikulum.mata_kuliah_count ?? 0} tone="brand" />
        <Stat label="CPL" value={matriks?.cpl.length ?? kurikulum.cpl_count ?? 0} tone="brand" />
        <Stat label="Tautan MK×CPL" value={matriks?.links.length ?? 0} tone="ok" />
        <Stat
          label="CPL Yatim"
          value={trace?.cpl_yatim.length ?? 0}
          hint={trace && trace.cpl_yatim.length > 0 ? "Perlu ditautkan ke MK" : "Semua CPL terpetakan"}
          tone={trace && trace.cpl_yatim.length > 0 ? "warn" : "ok"}
        />
      </div>

      {/* Buku Kurikulum — ekspor dokumen kurikulum prodi (.docx) */}
      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Kesiapan RPS &amp; Buku Kurikulum</h2>
            <p className="mt-0.5 text-xs text-muted">
              Dokumen kurikulum prodi (identitas, profil lulusan, CPL, matriks, sebaran MK, ringkasan RPS) — pratinjau, susun narasi, lalu ekspor .docx.
            </p>
          </div>
          {buku?.lengkap ? (
            <div className="flex items-center gap-2">
              <Link href={`/kurikulum/${id}/buku`} className={buttonClass("primary", "sm")}>
                Pratinjau &amp; Unduh
              </Link>
              <a href={`${BACKEND_PROXY}/kurikulum/${id}/buku/docx`} className={buttonClass("secondary", "sm")}>
                Unduh DOCX
              </a>
            </div>
          ) : (
            <Badge tone="warn">Belum lengkap ({rpsPct}%)</Badge>
          )}
        </div>
        <CardBody>
          {buku ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-ink">
                  <span className="font-semibold tabular-nums">{buku.mk_ada_rps}</span> dari{" "}
                  <span className="font-semibold tabular-nums">{buku.total_mk}</span> mata kuliah sudah memiliki Dokumen RPS
                </span>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  {buku.lengkap ? (
                    <span className="font-semibold text-emerald-700">✓ Buku Kurikulum siap diunduh</span>
                  ) : (
                    <>
                      <span className="font-medium text-amber-700 tabular-nums">
                        {buku.mk_belum_rps.length} MK belum ber-RPS
                      </span>
                      <KelengkapanRpsModal kelengkapan={buku} />
                    </>
                  )}
                </div>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
                  style={{ width: `${rpsPct}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Status kelengkapan belum tersedia.</p>
          )}
        </CardBody>
      </Card>

      <MatrixSwitcher
        cplMk={
          <Card>
            {matriks ? (
              <CplMataKuliahMatrix
                kurikulumId={kurikulum.id}
                matriks={matriks}
                title="Matriks CPL × Mata Kuliah"
                subtitle="Klik sel untuk menautkan CPL ke mata kuliah pengembannya. CPL bertanda ⚠ (yatim) belum diampu mata kuliah mana pun — tautkan minimal ke satu MK."
              />
            ) : (
              <>
                <div className="border-b border-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-ink">Matriks CPL × Mata Kuliah</h2>
                </div>
                <EmptyState title="Matriks belum tersedia" hint="Tambahkan mata kuliah & CPL terlebih dahulu." />
              </>
            )}
          </Card>
        }
        plCpl={
          <Card>
            {plMatriks ? (
              <ProfilLulusanCplMatrix
                kurikulumId={kurikulum.id}
                matriks={plMatriks}
                title="Matriks Profil Lulusan × CPL"
                subtitle="Klik sel untuk menautkan CPL yang mendukung profil lulusan."
              />
            ) : (
              <>
                <div className="border-b border-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-ink">Matriks Profil Lulusan × CPL</h2>
                </div>
                <EmptyState title="Matriks belum tersedia" hint="Tambahkan profil lulusan & CPL terlebih dahulu." />
              </>
            )}
          </Card>
        }
        cplBk={
          <Card>
            {bkMatriks ? (
              <CplBahanKajianMatrix
                kurikulumId={kurikulum.id}
                matriks={bkMatriks}
                title="Matriks CPL × Bahan Kajian"
                subtitle="Klik sel untuk menautkan bahan kajian ke CPL yang ditopangnya."
              />
            ) : (
              <>
                <div className="border-b border-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-ink">Matriks CPL × Bahan Kajian</h2>
                </div>
                <EmptyState title="Matriks belum tersedia" hint="Tambahkan bahan kajian & CPL terlebih dahulu." />
              </>
            )}
          </Card>
        }
        mkBk={
          <Card>
            {mkBkMatriks ? (
              <MkBahanKajianMatrix
                kurikulumId={kurikulum.id}
                matriks={mkBkMatriks}
                title="Matriks Bahan Kajian × Mata Kuliah"
                subtitle="Acuan peninjauan kembali: klik sel untuk menandai bahan kajian yang dibungkus tiap mata kuliah. Bahan kajian bertanda ⚠ (yatim) belum masuk mata kuliah mana pun."
              />
            ) : (
              <>
                <div className="border-b border-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-ink">Matriks Bahan Kajian × Mata Kuliah</h2>
                </div>
                <EmptyState title="Matriks belum tersedia" hint="Tambahkan mata kuliah & bahan kajian terlebih dahulu." />
              </>
            )}
          </Card>
        }
      />

      {/* Traceability */}
      <Card className="mt-6">
        <div className="border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Traceability CPL</h2>
          <p className="text-xs text-muted">Tiap CPL beserta mata kuliah pengembannya.</p>
        </div>
        {!trace || trace.peta.length === 0 ? (
          <EmptyState title="Belum ada CPL" hint="Tambahkan CPL untuk melihat keterlacakan." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>CPL</Th>
                <Th>Deskripsi</Th>
                <Th>Mata Kuliah Pengemban</Th>
                <Th className="text-right">Status</Th>
              </tr>
            </thead>
            <tbody>
              {trace.peta.map((p) => (
                <tr key={p.cpl_id} className="hover:bg-gray-50">
                  <Td className="font-medium text-ink">{p.kode}</Td>
                  <Td className="max-w-md text-muted">{p.deskripsi}</Td>
                  <Td>
                    {p.mata_kuliah.length === 0 ? (
                      <span className="text-xs text-muted">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {p.mata_kuliah.map((m) => (
                          <Badge key={m.kode_mk} tone="neutral">{m.kode_mk}</Badge>
                        ))}
                      </div>
                    )}
                  </Td>
                  <Td className="text-right">
                    {p.yatim ? <Badge tone="danger">Yatim</Badge> : <Badge tone="ok">Terpetakan</Badge>}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card className="mt-6">
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Siapkan RPS untuk mata kuliah pada kurikulum ini.</p>
          <Link href="/generator" className="text-sm font-medium text-brand-700 hover:underline">
            Buka Generator RPS →
          </Link>
        </CardBody>
      </Card>
    </div>
  );
}
