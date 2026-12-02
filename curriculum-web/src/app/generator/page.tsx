import Link from "next/link";
import { apiGet, resolvePerPage, type Paginated, type GenerateSession, type MataKuliah } from "@/lib/api";
import { PageHeader, Card, Table, Th, Td, SortableTh, Pagination, Badge, EmptyState, SearchBox } from "@/components/ui";
import { StartSessionButton } from "./start-button";
import { DeleteSessionButton } from "./delete-button";

type SearchParams = Promise<{ sort?: string; dir?: string; page?: string; status?: string; per_page?: string; q?: string }>;

const STATUS_TONE: Record<string, "ok" | "neutral" | "warn" | "brand"> = {
  committed: "ok",
  selesai: "brand",
  berjalan: "warn",
  draf: "neutral",
};

export default async function GeneratorPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const sort = sp.sort ?? "created_at";
  const dir = sp.dir ?? "desc";
  const page = sp.page ?? "1";
  const perPage = resolvePerPage(sp.per_page);

  let list: Paginated<GenerateSession> | null = null;
  let mataKuliah: MataKuliah[] = [];
  let sesiMkIds: number[] = [];
  let error: string | null = null;
  try {
    const [sesi, mk, semuaSesi] = await Promise.all([
      apiGet<Paginated<GenerateSession>>("/generate-sessions", { sort, dir, page, status: sp.status, q: sp.q, per_page: perPage }),
      apiGet<Paginated<MataKuliah>>("/mata-kuliah", { per_page: 200, sort: "kode_mk", dir: "asc" }),
      apiGet<Paginated<GenerateSession>>("/generate-sessions", { per_page: 1000 }),
    ]);
    list = sesi;
    mataKuliah = mk.data;
    // MK yang sudah punya sesi (versi manapun) — dikecualikan dari pemilih agar
    // tidak dobel; revisi/versi baru dilakukan lewat "Kembalikan ke draf".
    sesiMkIds = Array.from(new Set(semuaSesi.data.map((s) => s.mk_id)));
  } catch {
    error = "Tidak dapat memuat sesi generator. Pastikan backend berjalan di :8100.";
  }

  const params = { sort, dir, status: sp.status, q: sp.q, per_page: String(perPage) };

  return (
    <div>
      <PageHeader
        title="Generator RPS"
        subtitle="Susun RPS OBE bertahap: CPMK → Sub-CPMK → Rencana Mingguan → Penilaian, dengan bantuan AI."
        actions={<StartSessionButton mataKuliah={mataKuliah} excludeMkIds={sesiMkIds} />}
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <nav aria-label="Filter status sesi" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border/70">
            {[
              { v: undefined, l: "Semua" },
              { v: "berjalan", l: "Berjalan" },
              { v: "draf", l: "Draf" },
              { v: "committed", l: "Committed" },
            ].map((f) => {
              const active = (sp.status || undefined) === f.v;
              const qs = new URLSearchParams();
              if (f.v) qs.set("status", f.v);
              if (sp.q) qs.set("q", sp.q);
              if (sp.per_page) qs.set("per_page", String(perPage));
              const href = `/generator${qs.toString() ? `?${qs.toString()}` : ""}`;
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
          <SearchBox basePath="/generator" q={sp.q} params={params} />
        </div>

        {error ? (
          <div className="p-5 text-sm text-red-700">{error}</div>
        ) : !list || list.data.length === 0 ? (
          <EmptyState
            title={sp.q ? `Tidak ada sesi cocok “${sp.q}”` : "Belum ada sesi"}
            hint={sp.q ? "Coba kata kunci lain atau bersihkan pencarian." : "Mulai sesi baru untuk menyusun RPS sebuah mata kuliah."}
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Mata Kuliah</Th>
                  <SortableTh label="Tahap" column="tahap" sort={sort} dir={dir} basePath="/generator" params={params} />
                  <SortableTh label="Status" column="status" sort={sort} dir={dir} basePath="/generator" params={params} />
                  <Th>Sumber</Th>
                  <SortableTh label="Diperbarui" column="updated_at" sort={sort} dir={dir} basePath="/generator" params={params} />
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((s) => (
                  <tr key={s.id} className="transition hover:bg-surface-2">
                    <Td>
                      <p className="font-semibold text-ink">{s.nama_mk ?? s.kode_mk ?? `MK #${s.mk_id}`}</p>
                      <p className="mt-0.5 text-xs text-muted">{s.kode_mk ?? ""}</p>
                    </Td>
                    <Td><Badge tone="neutral">{s.tahap}</Badge></Td>
                    <Td><Badge tone={STATUS_TONE[s.status] ?? "neutral"}>{s.status}</Badge></Td>
                    <Td className="text-muted">{s.sumber}</Td>
                    <Td className="tabular-nums text-muted">
                      {s.updated_at ? new Date(s.updated_at).toLocaleDateString("id-ID") : "—"}
                    </Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/generator/${s.id}`}
                          className="btn-press inline-flex h-7 items-center gap-1 rounded-lg bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                        >
                          {s.status === "committed" ? "Buka" : "Lanjutkan"}
                          <span aria-hidden="true">→</span>
                        </Link>
                        <DeleteSessionButton sesi={s} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={list.meta} basePath="/generator" params={params} />
          </>
        )}
      </Card>
    </div>
  );
}
