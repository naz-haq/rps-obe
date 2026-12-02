import Link from "next/link";
import { apiGet, resolvePerPage, type Paginated, type RpsVersion } from "@/lib/api";
import { rpsStatusLabel, rpsStatusTone } from "@/lib/rps-status";
import { PageHeader, Card, Table, Th, Td, SortableTh, Pagination, Badge, EmptyState, SearchBox } from "@/components/ui";
import { DeleteRpsButton } from "./delete-button";

type SearchParams = Promise<{ sort?: string; dir?: string; page?: string; status?: string; per_page?: string; q?: string }>;

export default async function RpsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const sort = sp.sort ?? "created_at";
  const dir = sp.dir ?? "desc";
  const page = sp.page ?? "1";
  const perPage = resolvePerPage(sp.per_page);

  let list: Paginated<RpsVersion> | null = null;
  let error: string | null = null;
  try {
    list = await apiGet<Paginated<RpsVersion>>("/rps-versions", { sort, dir, page, status: sp.status, q: sp.q, per_page: perPage });
  } catch {
    error = "Tidak dapat memuat dokumen RPS. Pastikan backend berjalan di :8100.";
  }

  const params = { sort, dir, status: sp.status, q: sp.q, per_page: String(perPage) };

  return (
    <div>
      <PageHeader
        title="Dokumen RPS"
        subtitle="Versi RPS resmi hasil commit generator, lengkap dengan traceability OBE."
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <nav aria-label="Filter status RPS" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border/70">
            {[
              { v: undefined, l: "Semua" },
              { v: "draft", l: "Draf" },
              { v: "review", l: "Menunggu Tinjauan" },
              { v: "revisi", l: "Perlu Revisi" },
              { v: "approved", l: "Disetujui" },
            ].map((f) => {
              const active = (sp.status || undefined) === f.v;
              const qs = new URLSearchParams();
              if (f.v) qs.set("status", f.v);
              if (sp.q) qs.set("q", sp.q);
              if (sp.per_page) qs.set("per_page", String(perPage));
              const href = `/rps${qs.toString() ? `?${qs.toString()}` : ""}`;
              return (
                <Link
                  key={f.l}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-2.5 py-1 text-xs transition ${
                    active
                      ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                      : "font-medium text-muted hover:text-ink"
                  }`}
                >
                  {f.l}
                </Link>
              );
            })}
          </nav>
          <SearchBox basePath="/rps" q={sp.q} params={params} />
        </div>

        {error ? (
          <div className="p-5 text-sm text-red-700">{error}</div>
        ) : !list || list.data.length === 0 ? (
          <EmptyState
            title={sp.q ? `Tidak ada dokumen RPS cocok “${sp.q}”` : "Belum ada dokumen RPS"}
            hint={sp.q ? "Coba kata kunci lain atau bersihkan pencarian." : "Commit sebuah sesi generator untuk membuat versi RPS."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <SortableTh label="Mata Kuliah" column="kode_mk" sort={sort} dir={dir} basePath="/rps" params={params} />
                  <SortableTh label="Versi" column="versi" sort={sort} dir={dir} basePath="/rps" params={params} />
                  <Th className="text-right">Minggu</Th>
                  <Th className="text-right">Komponen</Th>
                  <Th>Bahasa</Th>
                  <SortableTh label="Status" column="status" sort={sort} dir={dir} basePath="/rps" params={params} />
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((r) => (
                  <tr key={r.id} className="transition hover:bg-surface-2">
                    <Td>
                      <p className="font-semibold text-ink">{r.nama_mk ?? r.kode_mk}</p>
                      {r.nama_mk && <p className="mt-0.5 text-xs text-muted">{r.kode_mk}</p>}
                    </Td>
                    <Td><Badge tone="brand">v{r.versi}</Badge></Td>
                    <Td className="text-right tabular-nums">{r.minggu_count ?? 0}</Td>
                    <Td className="text-right tabular-nums">{r.komponen_count ?? 0}</Td>
                    <Td className="uppercase text-muted">{r.bahasa}</Td>
                    <Td><Badge tone={rpsStatusTone(r.status)}>{rpsStatusLabel(r.status)}</Badge></Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/rps/${r.id}`}
                          className="btn-press inline-flex h-7 items-center gap-1 rounded-lg bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                        >
                          Buka <span aria-hidden="true">→</span>
                        </Link>
                        <DeleteRpsButton rps={r} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={list.meta} basePath="/rps" params={params} />
          </>
        )}
      </Card>
    </div>
  );
}
