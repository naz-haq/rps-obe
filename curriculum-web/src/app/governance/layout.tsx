"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const TABS = [
  { href: "/governance", label: "Dashboard Biaya" },
  { href: "/governance/audit", label: "Audit Log" },
  { href: "/governance/notifikasi", label: "Notifikasi" },
];

export default function GovernanceLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const isActive = (href: string) =>
    href === "/governance" ? path === "/governance" : path === href || path.startsWith(href + "/");

  return (
    <div>
      <nav aria-label="Navigasi Tata Kelola" className="mb-6 flex flex-wrap gap-1 border-b border-border">
        {TABS.map((t) => {
          const active = isActive(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`-mb-px border-b-2 px-3.5 py-2.5 text-[13px] transition ${
                active
                  ? "border-brand-600 font-semibold text-brand-700"
                  : "border-transparent font-medium text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
