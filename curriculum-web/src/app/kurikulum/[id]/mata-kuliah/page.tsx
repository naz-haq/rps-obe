import Link from "next/link";
import { notFound } from "next/navigation";
import {
  apiGet,
  resolvePerPage,
  type Single,
  type Paginated,
  type Kurikulum,
  type MataKuliah,
  type InstitusiData,
  type KonfigurasiAturan,
  type GenerateSession,
  type RpsVersion,
} from "@/lib/api";
import { rpsStatusLabel, rpsStatusTone } from "@/lib/rps-status";
import { PageHeader, Card, Table, Th, Td, SortableTh, Pagination, Badge, EmptyState, SearchBox } from "@/components/ui";
import { KurikulumTabs } from "../tabs";
import { CreateMkButton, EditMkButton, DeleteMkButton } from "./forms";
import { QuickStartRpsButton } from "@/app/generator/start-button";
import { ImportExcelButton } from "@/components/import-excel";

type SearchParams = Promise<{ sort?: string; dir?: string; page?: string; jenis_mk?: string; semester?: string; q?: string; per_page?: string }>;

const JENIS_LABEL: Record<string, string> = { murni: "Teori", praktikum: "Praktikum" };

export default async function MataKuliahPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const sort = sp.sort ?? "kode_mk";
  const dir = sp.dir ?? "asc";
  const page = sp.page ?? "1";
  const perPage = resolvePerPage(sp.per_page);

  let kurikulum: Kurikulum;
  try {
    const res = await apiGet<Single<Kurikulum>>(`/kurikulum/${id}`);
    kurikulum = res.data;
  } catch {
    notFound();
  }

  const [list, instRes, kfRes, sesiRes, rpsRes] = await Promise.all([
    apiGet<Paginated<MataKuliah>>("/mata-kuliah", {
      kurikulum_id: id,
      sort,
      dir,
      page,
      jenis_mk: sp.jenis_mk,
      semester: sp.semester,
      q: sp.q,
      per_page: perPage,
    }).catch(() => null),
    apiGet<{ data: InstitusiData[] }>("/institusi").catch(() => null),
    apiGet<{ data: KonfigurasiAturan[] }>("/konfigurasi-aturan", {
      institusi_id: kurikulum.institusi_id,
    }).catch(() => null),
    apiGet<Paginated<GenerateSession>>("/generate-sessions", { per_page: 1000 }).catch(() => null),
    apiGet<Paginated<RpsVersion>>("/rps-versions", { per_page: 1000 }).catch(() => null),
  ]);

  // Daftar Program Studi untuk penautan mata kuliah.
  const prodiOptions = (instRes?.data ?? [])
    .filter((i) => i.jenis === "prodi")
    .map((i) => ({ value: String(i.id), label: i.nama }));

  // Aturan efektif (untuk pratinjau di form MK) — cocokkan dgn resolver backend.
  const val = (j: string) => kfRes?.data.find((k) => k.jenis_aturan === j)?.nilai as Record<string, number> | undefined;
  const jm = val("jumlah_minggu");
  const kp = val("konversi_minggu_profesi");
  const ds = val("durasi_sesi");
  const ks = val("konversi_sks");
  const aturan = {
    mingguEfektif: Number(jm?.minggu_efektif) || 16,
    mingguPerSks: Number(kp?.minggu_per_sks) || 1,
    durasiSesi: Number(ds?.menit_per_sesi) || 50,
    hariPerMinggu: Number(kp?.hari_per_minggu) || 5,
    tmPerSks: Number(ks?.teori_tatap_muka) || 50,
    praktikPerSks: Number(ks?.praktik) || 170,
  };

  // Petakan sesi generator aktif & versi RPS terbaru per MK agar dosen/kaprodi
  // langsung mengetahui status RPS dan dapat membukanya 1 klik dari tabel MK.
  const sessionByMkId = new Map<number, GenerateSession>();
  for (const s of sesiRes?.data ?? []) {
    if (!sessionByMkId.has(s.mk_id)) sessionByMkId.set(s.mk_id, s);
  }
  const latestRpsByKode = new Map<string, RpsVersion>();
  for (const r of rpsRes?.data ?? []) {
    const existing = latestRpsByKode.get(r.kode_mk);
    if (!existing || r.versi > existing.versi) latestRpsByKode.set(r.kode_mk, r);
  }

  const params2 = { sort, dir, jenis_mk: sp.jenis_mk, semester: sp.semester, q: sp.q, per_page: String(perPage) };
  const basePath = `/kurikulum/${id}/mata-kuliah`;

  const buildFilterHref = (patch: { semester?: string; jenis_mk?: string }) => {
    const qs = new URLSearchParams();
    if (sort !== "kode_mk") qs.set("sort", sort);
    if (dir !== "asc") qs.set("dir", dir);
    if (sp.q) qs.set("q", sp.q);
    if (sp.per_page) qs.set("per_page", String(perPage));
    const sem = "semester" in patch ? patch.semester : sp.semester;
    const jns = "jenis_mk" in patch ? patch.jenis_mk : sp.jenis_mk;
    if (sem) qs.set("semester", sem);
    if (jns) qs.set("jenis_mk", jns);
    const str = qs.toString();
    return str ? `${basePath}?${str}` : basePath;
  };

  return (
    <div>
      <PageHeader
        title={`Mata Kuliah — ${kurikulum.nama}`}
        subtitle="Kelola daftar mata kuliah pada kurikulum ini."
        actions={
          <>
            <ImportExcelButton
              jenis="mata_kuliah"
              kurikulumId={kurikulum.id}
              institusiId={kurikulum.institusi_id}
              label="Mata Kuliah"
              fields={[
                { name: "kode_mk", wajib: true },
                { name: "nama", wajib: true },
                { name: "jenis_mk" },
                { name: "sifat" },
                { name: "sks_teori" },
                { name: "sks_praktik" },
                { name: "semester" },
                { name: "rumpun" },
                { name: "deskripsi_singkat" },
                { name: "prodi_kode" },
                { name: "prasyarat_kode" },
              ]}
              contoh={"kode_mk,nama,sks_teori,sks_praktik,semester\nFAR101,Kimia Dasar,2,1,1"}
            />
            <CreateMkButton kurikulumId={kurikulum.id} prodiOptions={prodiOptions} aturan={aturan} />
          </>
        }
      />
      <KurikulumTabs id={id} active="mata-kuliah" />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Filter semester" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border/70">
              <Link
                href={buildFilterHref({ semester: undefined })}
                aria-current={!sp.semester ? "page" : undefined}
                className={`rounded-lg px-2.5 py-1 text-xs transition ${
                  !sp.semester
                    ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "font-medium text-muted hover:text-ink"
                }`}
              >
                Semua Smt
              </Link>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((smt) => {
                const active = sp.semester === String(smt);
                return (
                  <Link
                    key={smt}
                    href={buildFilterHref({ semester: String(smt) })}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg px-2 py-1 text-xs tabular-nums transition ${
                      active
                        ? "bg-surface font-semibold text-brand-700 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                        : "font-medium text-muted hover:text-ink"
                    }`}
                  >
                    {smt}
                  </Link>
                );
              })}
            </nav>

            <nav aria-label="Filter jenis MK" className="flex gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border/70">
              {[
                { v: undefined, l: "Semua Jenis" },
                { v: "murni", l: "Teori" },
                { v: "praktikum", l: "Praktikum" },
              ].map((j) => {
                const active = (sp.jenis_mk || undefined) === j.v;
                return (
                  <Link
                    key={j.l}
                    href={buildFilterHref({ jenis_mk: j.v })}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg px-2.5 py-1 text-xs transition ${
                      active
                        ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                        : "font-medium text-muted hover:text-ink"
                    }`}
                  >
                    {j.l}
                  </Link>
                );
              })}
            </nav>
          </div>

          <SearchBox basePath={basePath} q={sp.q} params={params2} />
        </div>

        {!list || list.data.length === 0 ? (
          <EmptyState
            title={sp.q || sp.semester || sp.jenis_mk ? "Tidak ada mata kuliah pada filter ini" : "Belum ada mata kuliah"}
            hint={sp.q || sp.semester || sp.jenis_mk ? "Ubah pilihan semester/jenis atau bersihkan pencarian." : "Tambahkan mata kuliah atau impor lewat Excel."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <SortableTh label="Kode" column="kode_mk" sort={sort} dir={dir} basePath={basePath} params={params2} />
                  <SortableTh label="Nama" column="nama" sort={sort} dir={dir} basePath={basePath} params={params2} />
                  <Th>Prodi</Th>
                  <SortableTh label="Jenis" column="jenis_mk" sort={sort} dir={dir} basePath={basePath} params={params2} />
                  <Th className="text-right">SKS</Th>
                  <SortableTh label="Smt" column="semester" sort={sort} dir={dir} basePath={basePath} params={params2} className="text-right" />
                  <Th>Durasi &amp; Beban</Th>
                  <Th>Status RPS</Th>
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((m) => {
                  const rpsDoc = latestRpsByKode.get(m.kode_mk);
                  const sesi = sessionByMkId.get(m.id);
                  return (
                    <tr key={m.id} className="transition hover:bg-surface-2">
                      <Td className="font-mono text-xs font-semibold text-ink">{m.kode_mk}</Td>
                      <Td className="max-w-sm">
                        <p className="font-medium text-ink">{m.nama}</p>
                        {m.sifat && <p className="text-xs text-muted capitalize">{m.sifat}</p>}
                        {m.deskripsi_singkat && <p className="mt-0.5 text-xs text-muted line-clamp-2">{m.deskripsi_singkat}</p>}
                      </Td>
                      <Td>{m.institusi_nama ? <span className="text-ink">{m.institusi_nama}</span> : <span className="text-amber-600">Belum ditautkan</span>}</Td>
                      <Td>{m.jenis_mk ? <Badge tone="neutral">{JENIS_LABEL[m.jenis_mk] ?? m.jenis_mk}</Badge> : <span className="text-muted">—</span>}</Td>
                      <Td className="text-right tabular-nums">{m.sks ?? (m.sks_teori ?? 0) + (m.sks_praktik ?? 0)}</Td>
                      <Td className="text-right tabular-nums">{m.semester ?? "—"}</Td>
                      <Td className="max-w-xs">
                        <p className="text-ink tabular-nums">
                          {m.jumlah_minggu_efektif ?? "—"} pekan
                          {m.jumlah_minggu != null ? (
                            <span className="ml-1 text-[11px] text-amber-600">(manual)</span>
                          ) : (
                            <span className="ml-1 text-[11px] text-muted">(aturan)</span>
                          )}
                        </p>
                        {m.estimasi_waktu?.teks && (
                          <p className="text-xs text-muted line-clamp-1">{m.estimasi_waktu.teks}</p>
                        )}
                      </Td>
                      <Td>
                        {rpsDoc ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={rpsStatusTone(rpsDoc.status)}>{rpsStatusLabel(rpsDoc.status)}</Badge>
                            <Link
                              href={`/rps/${rpsDoc.id}`}
                              className="text-xs font-semibold text-brand-700 hover:underline"
                            >
                              v{rpsDoc.versi} →
                            </Link>
                          </div>
                        ) : sesi ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="warn">Draf ({sesi.tahap})</Badge>
                            <Link
                              href={`/generator/${sesi.id}`}
                              className="text-xs font-semibold text-brand-700 hover:underline"
                            >
                              Lanjutkan →
                            </Link>
                          </div>
                        ) : (
                          <QuickStartRpsButton mk={m} />
                        )}
                      </Td>
                      <Td>
                        <div className="flex justify-end gap-1">
                          <EditMkButton m={m} kurikulumId={kurikulum.id} prodiOptions={prodiOptions} aturan={aturan} />
                          <DeleteMkButton m={m} kurikulumId={kurikulum.id} />
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination meta={list.meta} basePath={basePath} params={params2} />
          </>
        )}
      </Card>
    </div>
  );
}
