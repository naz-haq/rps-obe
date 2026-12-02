import Link from "next/link";

const TABS = [
  { seg: "", label: "Ringkasan" },
  { seg: "profil-lulusan", label: "Profil Lulusan" },
  { seg: "cpl", label: "CPL" },
  { seg: "bahan-kajian", label: "Bahan Kajian" },
  { seg: "mata-kuliah", label: "Mata Kuliah" },
  { seg: "buku", label: "Buku Kurikulum" },
];

export function KurikulumTabs({ id, active }: { id: string; active: string }) {
  return (
    <nav aria-label="Bagian kurikulum" className="mb-6 flex flex-wrap gap-1 border-b border-border">
      {TABS.map((t) => {
        const href = t.seg ? `/kurikulum/${id}/${t.seg}` : `/kurikulum/${id}`;
        const on = t.seg === active;
        return (
          <Link
            key={t.seg || "ringkasan"}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`-mb-px border-b-2 px-3.5 py-2.5 text-[13px] transition ${
              on
                ? "border-brand-600 font-semibold text-brand-700"
                : "border-transparent font-medium text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
