import Link from "next/link";
import type { ReactNode } from "react";

// ---- PageHeader ----
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[23px] font-bold tracking-[-0.02em] leading-tight text-ink">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-[13.5px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

// ---- Card ----
export function Card({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section";
}) {
  return (
    <Tag
      className={`rounded-[14px] border border-border bg-surface shadow-[var(--sh-card)] ${className}`}
    >
      {children}
    </Tag>
  );
}

export function CardBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}

// ---- Badge ----
const badgeTones: Record<string, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200/90",
  brand: "bg-brand-50 text-brand-700 ring-brand-200/80",
  ok: "bg-emerald-50 text-emerald-800 ring-emerald-200/80",
  warn: "bg-amber-50 text-amber-800 ring-amber-200/80",
  danger: "bg-red-50 text-red-700 ring-red-200/80",
};

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: keyof typeof badgeTones;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold leading-5 ring-1 ring-inset ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

// ---- Button & Link-button ----
const btnBase =
  "btn-press inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[9px] font-semibold whitespace-nowrap focus-ring disabled:cursor-not-allowed disabled:opacity-45 disabled:pointer-events-none";
const btnSizes = {
  xs: "h-6 px-2 text-[11.5px]",
  sm: "h-8 px-3 text-[12.5px]",
  md: "h-9 px-4 text-[13px]",
};
const btnVariants = {
  primary:
    "border border-transparent bg-brand-600 text-white shadow-[0_1px_2px_rgba(15,23,42,0.1)] hover:bg-brand-700",
  secondary:
    "border border-border-strong/80 bg-surface text-ink-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-border-strong hover:bg-surface-2 hover:text-ink",
  ghost: "border border-transparent text-ink-2 hover:bg-slate-200/60 hover:text-ink",
  danger: "border border-red-200 bg-surface text-red-700 hover:border-red-300 hover:bg-red-50",
  ai: "border border-brand-200 bg-brand-50/85 text-brand-700 hover:border-brand-300 hover:bg-brand-100/80",
};

export function buttonClass(
  variant: keyof typeof btnVariants = "primary",
  size: keyof typeof btnSizes = "md",
) {
  return `${btnBase} ${btnSizes[size]} ${btnVariants[variant]}`;
}

// Indikator loading kecil untuk tombol/aksi yang sedang berjalan.
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
  size = "md",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof btnVariants;
  size?: keyof typeof btnSizes;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size)}>
      {children}
    </Link>
  );
}

// ---- Table primitives ----
export function Table({ children, bordered = false }: { children: ReactNode; bordered?: boolean }) {
  return (
    <div className={`overflow-x-auto ${bordered ? "rounded-xl border border-border" : ""}`}>
      <table
        className={`w-full text-[13.5px] ${
          bordered
            ? "[&_td]:border-r [&_td]:border-border [&_td:last-child]:border-r-0 [&_th]:border-r [&_th]:border-border [&_th:last-child]:border-r-0"
            : ""
        }`}
      >
        {children}
      </table>
    </div>
  );
}

export function Th({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-border bg-surface-2 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-muted ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className = "", colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={`border-b border-border/80 px-4 py-3 align-middle ${className}`}>
      {children}
    </td>
  );
}

// ---- BulletCell ----
/** Pisah teks jadi item: per baris; bila satu baris, coba penomoran/butir/";". */
function splitItems(value?: string | null): string[] {
  if (!value) return [];
  const raw = String(value);
  let parts = raw.split(/\r?\n/);
  if (parts.length === 1) {
    if (/(?:^|\s)\d+[.)]\s+/.test(raw) || raw.includes("•")) {
      parts = raw.split(/\s*(?:•|\d+[.)])\s*/);
    } else if (raw.includes(";")) {
      parts = raw.split(/\s*;\s*/);
    }
  }
  return parts.map((s) => s.replace(/^\s*(?:\d+[.)]|[-–•*])\s*/, "").trim()).filter(Boolean);
}

/** Render teks multi-item sebagai daftar berbutir/bernomor; satu item → teks biasa. */
export function BulletCell({
  value,
  ordered = false,
  className = "",
  emptyText = "—",
}: {
  value?: string | null;
  ordered?: boolean;
  className?: string;
  emptyText?: string;
}) {
  const items = splitItems(value);
  if (items.length === 0) return <span className={className}>{emptyText}</span>;
  if (items.length === 1) return <span className={className}>{items[0]}</span>;
  const listCls = `space-y-0.5 pl-4 list-outside ${ordered ? "list-decimal" : "list-disc"} ${className}`;
  return ordered ? (
    <ol className={listCls}>
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ol>
  ) : (
    <ul className={listCls}>
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

// ---- SortableTh (server-rendered link toggling ?sort=&dir=) ----
export function SortableTh({
  label,
  column,
  sort,
  dir,
  basePath,
  params = {},
  className = "",
}: {
  label: string;
  column: string;
  sort?: string;
  dir?: string;
  basePath: string;
  params?: Record<string, string | undefined>;
  className?: string;
}) {
  const active = sort === column;
  const nextDir = active && dir === "asc" ? "desc" : "asc";
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  qs.set("sort", column);
  qs.set("dir", nextDir);
  return (
    <Th className={className}>
      <Link href={`${basePath}?${qs.toString()}`} className="inline-flex items-center gap-1.5 transition hover:text-ink">
        <span>{label}</span>
        <span className={active ? "text-brand-600" : "text-slate-300"} aria-hidden="true">
          {active ? (
            dir === "asc" ? (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 15 6-6 6 6" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            )
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="m8 9 4-4 4 4M16 15l-4 4-4-4" />
            </svg>
          )}
        </span>
      </Link>
    </Th>
  );
}

// ---- Kotak pencarian (GET form; filter lain dipertahankan lewat hidden input) ----
export function SearchBox({
  basePath,
  q,
  params = {},
  placeholder = "Cari kode atau nama mata kuliah…",
  className = "",
}: {
  basePath: string;
  q?: string;
  params?: Record<string, string | undefined>;
  placeholder?: string;
  className?: string;
}) {
  return (
    <form action={basePath} method="get" className={`flex flex-wrap items-center gap-2 ${className}`}>
      {Object.entries(params).map(([k, v]) =>
        v && k !== "q" && k !== "page" ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
      <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.8-3.8" />
        </svg>
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder={placeholder}
          className="h-9 w-full rounded-[9px] border border-border-strong/80 bg-surface pl-9 pr-3 text-[13px] text-ink transition placeholder:text-slate-400 hover:border-border-strong focus:border-brand-500 focus:outline-none"
        />
      </div>
      <button
        type="submit"
        className={buttonClass("secondary", "md")}
      >
        Cari
      </button>
      {q ? (
        <Link href={basePath} className="px-1.5 text-xs font-medium text-muted hover:text-ink hover:underline">
          Bersihkan
        </Link>
      ) : null}
    </form>
  );
}

// ---- Pagination footer ----
const PER_PAGE_OPTIONS = [15, 25, 50, 100];

export function Pagination({
  meta,
  basePath,
  params = {},
}: {
  meta: { total: number; per_page: number; current_page: number; last_page: number };
  basePath: string;
  params?: Record<string, string | undefined>;
}) {
  const build = (page: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    qs.set("page", String(page));
    return `${basePath}?${qs.toString()}`;
  };
  const buildPerPage = (perPage: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    qs.set("per_page", String(perPage));
    qs.set("page", "1");
    return `${basePath}?${qs.toString()}`;
  };
  const { current_page, last_page, total, per_page } = meta;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2/60 px-4 py-3 text-[12.5px] text-muted">
      <div className="flex flex-wrap items-center gap-3 tabular-nums">
        <span>
          Menampilkan <strong className="font-semibold text-ink-2">{total === 0 ? 0 : (current_page - 1) * per_page + 1}–{Math.min(current_page * per_page, total)}</strong> dari <strong className="font-semibold text-ink-2">{total}</strong> · Halaman {current_page}/{last_page || 1}
        </span>
        <span className="flex items-center gap-1 text-xs">
          <span className="text-muted">Per halaman:</span>
          {PER_PAGE_OPTIONS.map((opt) => (
            <Link
              key={opt}
              href={buildPerPage(opt)}
              className={
                opt === per_page
                  ? "rounded-md bg-brand-600 px-2 py-0.5 font-semibold text-white"
                  : "rounded-md border border-border bg-surface px-2 py-0.5 text-ink-2 hover:bg-surface-2"
              }
            >
              {opt}
            </Link>
          ))}
        </span>
      </div>
      <div className="flex gap-1.5">
        <PagerLink href={build(current_page - 1)} disabled={current_page <= 1}>
          Sebelumnya
        </PagerLink>
        <PagerLink href={build(current_page + 1)} disabled={current_page >= last_page}>
          Berikutnya
        </PagerLink>
      </div>
    </div>
  );
}

function PagerLink({ href, disabled, children }: { href: string; disabled?: boolean; children: ReactNode }) {
  if (disabled)
    return (
      <span className="cursor-not-allowed rounded-lg border border-border bg-surface/60 px-3 py-1.5 text-xs font-medium text-slate-300">
        {children}
      </span>
    );
  return (
    <Link href={href} className="rounded-lg border border-border-strong/80 bg-surface px-3 py-1.5 text-xs font-semibold text-ink-2 transition hover:bg-surface-2 hover:text-ink">
      {children}
    </Link>
  );
}

// ---- EmptyState ----
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-border bg-surface-2 text-slate-400">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.2 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.8L14.2 3Z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      </div>
      <p className="text-[13.5px] font-semibold text-ink">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">{hint}</p>}
    </div>
  );
}

// ---- Stat tile (gaya kartu metrik garis atas SOP Maker v2.0.0) ----
const statStripes = {
  brand: "border-t-[#0072b5]",
  ok: "border-t-[#0e9f6e]",
  warn: "border-t-[#d97706]",
  neutral: "border-t-slate-400",
};

export function Stat({
  label,
  value,
  hint,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: keyof typeof statStripes;
}) {
  return (
    <Card className={`animate-fade-up border-t-[3px] ${statStripes[tone]}`}>
      <CardBody className="py-4">
        <p className="text-[12px] font-semibold text-ink-2">{label}</p>
        <div className="mt-1.5 text-[28px] font-bold leading-tight tracking-[-0.03em] tabular-nums text-ink">
          {value}
        </div>
        {hint && <p className="mt-1.5 text-[12px] text-muted">{hint}</p>}
      </CardBody>
    </Card>
  );
}
