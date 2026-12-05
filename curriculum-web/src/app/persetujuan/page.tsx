import Link from "next/link";
import { apiGet, resolvePerPage, type Paginated, type RpsVersion } from "@/lib/api";
import { rpsStatusLabel, rpsStatusTone } from "@/lib/rps-status";
import { PageHeader, Card, Table, Th, Td, SortableTh, Pagination, Badge, EmptyState } from "@/components/ui";
import { TinjauActions } from "./forms";

type SearchParams = Promise<{ sort?: string; dir?: string; page?: string; status?: string; per_page?: string }>;

const basePath = "/persetujuan";

const STATUS_FILTER: { value: string; label: string }[] = [
  { value: "review", label: "Menunggu Tinjauan" },
  { value: "revisi", label: "Perlu Revisi" },
  { value: "approved", label: "Disetujui" },
  { value: "draft", label: "Draf" },
];

export default async function PersetujuanPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const status = sp.status ?? "review";
  const sort = sp.sort ?? "submitted_at";
  const dir = sp.dir ?? "desc";
  const page = sp.page ?? "1";
  const perPage = resolvePerPage(sp.per_page);

  const list = await apiGet<Paginated<RpsVersion>>("/persetujuan", {
    status,
    sort,
    dir,
    page,
    per_page: perPage,
  }).catch(() => null);

  const params = { status, sort, dir, per_page: String(perPage) };

  return (
    <div>
      <PageHeader
        title="Persetujuan RPS"
        subtitle="Antrian tinjauan alur Dosen → Kaprodi/STPMP. Setujui untuk mengunci versi, atau minta revisi dengan catatan."
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <nav aria-label="Filter status persetujuan" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border/70">
            {STATUS_FILTER.map((f) => {
              const active = status === f.value;
              return (
                <a
                  key={f.value}
                  href={`${basePath}?status=${f.value}`}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-2.5 py-1 text-xs transition ${
                    active
                      ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                      : "font-medium text-muted hover:text-ink"
                  }`}
                >
                  {f.label}
                </a>
              );
            })}
          </nav>
        </div>

        {!list || list.data.length === 0 ? (
          <EmptyState
            title="Tidak ada RPS pada status ini"
            hint="Antrian tinjauan kosong. RPS yang diajukan dosen akan muncul di sini."
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <SortableTh label="Mata Kuliah" column="kode_mk" sort={sort} dir={dir} basePath={basePath} params={params} />
                  <SortableTh label="Versi" column="versi" sort={sort} dir={dir} basePath={basePath} params={params} />
                  <Th className="text-right">Minggu</Th>
                  <Th className="text-right">Komponen</Th>
                  <SortableTh label="Diajukan" column="submitted_at" sort={sort} dir={dir} basePath={basePath} params={params} />
                  <SortableTh label="Status" column="status" sort={sort} dir={dir} basePath={basePath} params={params} />
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((r) => (
                  <tr key={r.id} className="transition hover:bg-surface-2">
                    <Td className="font-semibold text-ink">
                      <Link href={`/rps/${r.id}`} className="text-brand-700 hover:underline">{r.nama_mk ?? r.kode_mk}</Link>
                      {r.nama_mk && <span className="mt-0.5 block text-xs font-normal text-muted">{r.kode_mk}</span>}
                    </Td>
                    <Td><Badge tone="brand">v{r.versi}</Badge></Td>
                    <Td className="text-right tabular-nums">{r.minggu_count ?? 0}</Td>
                    <Td className="text-right tabular-nums">{r.komponen_count ?? 0}</Td>
                    <Td className="tabular-nums text-muted">
                      {r.submitted_at ? new Date(r.submitted_at).toLocaleDateString("id-ID") : "—"}
                    </Td>
                    <Td><Badge tone={rpsStatusTone(r.status)}>{rpsStatusLabel(r.status)}</Badge></Td>
                    <Td className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          href={`/rps/${r.id}?tab=pratinjau`}
                          className="btn-press inline-flex h-8 items-center gap-1 rounded-[9px] border border-border-strong/80 bg-surface px-2.5 text-xs font-semibold text-ink-2 transition hover:bg-surface-2 hover:text-ink"
                        >
                          Pratinjau
                        </Link>
                        {r.status === "review" ? (
                          <TinjauActions id={r.id} />
                        ) : (
                          <Link
                            href={`/rps/${r.id}`}
                            className="btn-press inline-flex h-8 items-center gap-1 rounded-[9px] bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                          >
                            Buka <span aria-hidden="true">→</span>
                          </Link>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={list.meta} basePath={basePath} params={params} />
          </>
        )}
      </Card>
    </div>
  );
}
