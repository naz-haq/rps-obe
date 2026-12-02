import Link from "next/link";
import { apiGet, type Paginated, type Kurikulum } from "@/lib/api";
import { PageHeader, Card, Table, Th, Td, SortableTh, Pagination, Badge, EmptyState, SearchBox } from "@/components/ui";
import { CreateKurikulumButton, EditKurikulumButton, DeleteKurikulumButton } from "./forms";

type SearchParams = Promise<{ sort?: string; dir?: string; page?: string; status?: string; q?: string }>;

const STATUS_TONE: Record<string, "ok" | "neutral" | "warn"> = {
  berlaku: "ok",
  arsip: "neutral",
  draft: "warn",
};

export default async function KurikulumPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const sort = sp.sort ?? "tahun";
  const dir = sp.dir ?? "desc";
  const page = sp.page ?? "1";

  let list: Paginated<Kurikulum> | null = null;
  let error: string | null = null;
  try {
    list = await apiGet<Paginated<Kurikulum>>("/kurikulum", {
      sort,
      dir,
      page,
      status: sp.status,
      q: sp.q,
      per_page: 15,
    });
  } catch {
    error = "Tidak dapat memuat daftar kurikulum. Pastikan backend berjalan di :8100.";
  }

  const params = { sort, dir, status: sp.status, q: sp.q };

  return (
    <div>
      <PageHeader
        title="Peta Kurikulum"
        subtitle="Kelola kurikulum, capaian pembelajaran, dan pemetaan CPL × mata kuliah."
        actions={<CreateKurikulumButton />}
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <nav aria-label="Filter status kurikulum" className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-border/70">
            {[
              { v: undefined, l: "Semua" },
              { v: "berlaku", l: "Berlaku" },
              { v: "draft", l: "Draf" },
              { v: "arsip", l: "Arsip" },
            ].map((f) => {
              const active = (sp.status || undefined) === f.v;
              const qs = new URLSearchParams();
              if (f.v) qs.set("status", f.v);
              if (sp.q) qs.set("q", sp.q);
              const href = `/kurikulum${qs.toString() ? `?${qs.toString()}` : ""}`;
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
          <SearchBox basePath="/kurikulum" q={sp.q} params={params} placeholder="Cari nama atau kode kurikulum…" />
        </div>

        {error ? (
          <div className="p-5 text-sm text-red-700">{error}</div>
        ) : !list || list.data.length === 0 ? (
          <EmptyState title="Belum ada kurikulum" hint="Tambahkan kurikulum atau impor lewat Onboarding." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <SortableTh label="Nama" column="nama" sort={sort} dir={dir} basePath="/kurikulum" params={params} />
                  <Th>Kode</Th>
                  <SortableTh label="Tahun" column="tahun" sort={sort} dir={dir} basePath="/kurikulum" params={params} />
                  <Th className="text-right">MK</Th>
                  <Th className="text-right">CPL</Th>
                  <SortableTh label="Status" column="status" sort={sort} dir={dir} basePath="/kurikulum" params={params} />
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((k) => (
                  <tr key={k.id} className="transition hover:bg-surface-2">
                    <Td>
                      <Link href={`/kurikulum/${k.id}`} className="font-semibold text-brand-700 hover:underline">
                        {k.nama}
                      </Link>
                    </Td>
                    <Td className="text-muted">{k.kode ?? "—"}</Td>
                    <Td className="tabular-nums">{k.tahun}</Td>
                    <Td className="text-right tabular-nums">{k.mata_kuliah_count ?? 0}</Td>
                    <Td className="text-right tabular-nums">{k.cpl_count ?? 0}</Td>
                    <Td>
                      <Badge tone={STATUS_TONE[k.status] ?? "neutral"}>{k.status}</Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/kurikulum/${k.id}`}
                          className="btn-press inline-flex h-7 items-center gap-1 rounded-lg bg-brand-50 px-2.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                        >
                          Buka <span aria-hidden="true">→</span>
                        </Link>
                        <EditKurikulumButton k={k} />
                        <DeleteKurikulumButton k={k} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={list.meta} basePath="/kurikulum" params={params} />
          </>
        )}
      </Card>
    </div>
  );
}
