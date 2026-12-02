"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { AuthUser } from "@/lib/auth";
import { logoutAction } from "@/app/logout/actions";
import { Logo, AppFooter } from "@/components/branding";
import { useConfirm } from "@/components/confirm";
import { SidebarTooltip } from "@/components/sidebar-tooltip";
import { branding } from "@/lib/branding";

type NavItem = { href: string; label: string; icon: ReactNode; perm: string };
type NavSection = {
  title: string;
  defaultCollapsed?: boolean;
  dividerBefore?: boolean;
  items: NavItem[];
};

const sections: NavSection[] = [
  {
    title: "Ruang Kerja",
    items: [
      { href: "/dashboard", label: "Beranda", icon: <IconDashboard />, perm: "dashboard.view" },
      { href: "/generator", label: "Generator RPS", icon: <IconFilePlus />, perm: "generator.view" },
      { href: "/rps", label: "Dokumen RPS", icon: <IconDocuments />, perm: "rps.view" },
      { href: "/persetujuan", label: "Persetujuan RPS", icon: <IconFileCheck />, perm: "persetujuan.view" },
    ],
  },
  {
    title: "Kurikulum & Pustaka",
    items: [
      { href: "/kurikulum", label: "Peta Kurikulum", icon: <IconNetwork />, perm: "kurikulum.view" },
      { href: "/dokumen-rujukan", label: "Dokumen Rujukan", icon: <IconLibrary />, perm: "dokumen-rujukan.view" },
      { href: "/checklist-acuan", label: "Checklist Acuan", icon: <IconClipboardCheck />, perm: "checklist-acuan.view" },
      { href: "/validasi-overlap", label: "Validator Overlap", icon: <IconOverlap />, perm: "overlap.view" },
    ],
  },
  {
    title: "Evaluasi & Mutu",
    items: [
      { href: "/obaei", label: "Evaluasi OBAEI", icon: <IconBarChart />, perm: "obaei.view" },
      { href: "/governance", label: "Tata Kelola & Audit", icon: <IconShield />, perm: "governance.view" },
    ],
  },
  {
    title: "Konfigurasi & Master",
    defaultCollapsed: true,
    dividerBefore: true,
    items: [
      { href: "/konfigurasi-aturan", label: "Aturan Akademik", icon: <IconSliders />, perm: "konfigurasi-aturan.view" },
      { href: "/taksonomi", label: "Master Taksonomi", icon: <IconLayers />, perm: "taksonomi.view" },
      { href: "/template-rps", label: "Template RPS", icon: <IconTemplate />, perm: "template-rps.view" },
      { href: "/pengaturan-dokumen", label: "Logo & Kop Dokumen", icon: <IconCrestImage />, perm: "prodi.view" },
      { href: "/pengaturan-ai", label: "Konfigurasi AI", icon: <IconCpu />, perm: "konfigurasi-ai.view" },
      { href: "/prompts", label: "Prompt AI", icon: <IconPrompt />, perm: "prompt-ai.view" },
    ],
  },
  {
    title: "Administrasi",
    defaultCollapsed: true,
    items: [
      { href: "/prodi", label: "Prodi & Unit", icon: <IconBuilding />, perm: "prodi.view" },
      { href: "/pengguna", label: "Pengguna", icon: <IconUsers />, perm: "user.view" },
      { href: "/peran", label: "Peran & Hak Akses", icon: <IconKey />, perm: "role.view" },
    ],
  },
];

const SIDEBAR_RAIL_KEY = "rps-obe:sidebar-rail";
const SIDEBAR_GROUPS_KEY = "rps-obe:sidebar-groups:v2";
const SIDEBAR_STORE_EVENT = "rps-obe:sidebar-change";

function subscribeSidebarStore(onStoreChange: () => void) {
  window.addEventListener(SIDEBAR_STORE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(SIDEBAR_STORE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function writeSidebarStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(SIDEBAR_STORE_EVENT));
  } catch {
    // Abaikan bila localStorage dibatasi browser.
  }
}

const EXTRA_BREADCRUMBS: Record<string, { group: string; label: string }> = {
  "/profil-saya": { group: "Akun", label: "Profil Saya" },
};

export function Shell({ children, user }: { children: ReactNode; user: AuthUser }) {
  const path = usePathname();
  const { confirm } = useConfirm();
  const sidebarRef = useRef<HTMLElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const logoutFormRef = useRef<HTMLFormElement>(null);

  const rail = useSyncExternalStore(
    subscribeSidebarStore,
    () => {
      try {
        return localStorage.getItem(SIDEBAR_RAIL_KEY) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );

  const collapsedJson = useSyncExternalStore(
    subscribeSidebarStore,
    () => {
      try {
        return localStorage.getItem(SIDEBAR_GROUPS_KEY) ?? "{}";
      } catch {
        return "{}";
      }
    },
    () => "{}",
  );

  const collapsed: Record<string, boolean> = (() => {
    try {
      const parsed: unknown = JSON.parse(collapsedJson);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  })();

  // Ikat status buka menu ke path aktif sehingga otomatis tertutup saat pindah rute tanpa useEffect.
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [profileOpenPath, setProfileOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath === path;
  const profileOpen = profileOpenPath === path;
  const setMobileOpen = (open: boolean) => setMobileOpenPath(open ? path : null);
  const setProfileOpen = (open: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof open === "function" ? open(profileOpen) : open;
    setProfileOpenPath(next ? path : null);
  };

  useEffect(() => {
    if (!profileOpen && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpenPath(null);
        setMobileOpenPath(null);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (profileOpen && profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpenPath(null);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [profileOpen, mobileOpen]);

  const toggleRail = () => {
    writeSidebarStorage(SIDEBAR_RAIL_KEY, rail ? "0" : "1");
  };

  const toggleSection = (section: NavSection) => {
    const currentCollapsed = collapsed[section.title] ?? Boolean(section.defaultCollapsed);
    const next = { ...collapsed, [section.title]: !currentCollapsed };
    writeSidebarStorage(SIDEBAR_GROUPS_KEY, JSON.stringify(next));
  };

  // Saring menu sesuai izin pengguna; sembunyikan seksi yang kosong.
  const visibleSections = sections
    .map((s) => ({ ...s, items: s.items.filter((i) => user.permissions.includes(i.perm)) }))
    .filter((s) => s.items.length > 0);

  // Hanya tandai item yang paling spesifik (prefix terpanjang) agar induk seperti
  // /obaei tidak ikut aktif saat berada di /obaei/target.
  const bestMatch = visibleSections
    .flatMap((s) => s.items.map((i) => i.href))
    .filter((href) => path === href || path.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === bestMatch;

  // Breadcrumb kontekstual untuk topbar
  const activeEntry = (() => {
    for (const sec of visibleSections) {
      for (const item of sec.items) {
        if (item.href === bestMatch) return { group: sec.title, label: item.label };
      }
    }
    if (EXTRA_BREADCRUMBS[path]) return EXTRA_BREADCRUMBS[path];
    return { group: "Ruang Kerja", label: branding.appName };
  })();

  const handleLogoutClick = async () => {
    setProfileOpen(false);
    const ok = await confirm({
      title: "Keluar dari sesi kerja?",
      message: "Seluruh perubahan yang telah disimpan tetap aman di server. Anda perlu masuk kembali untuk melanjutkan penyusunan.",
      confirmLabel: "Ya, keluar",
      cancelLabel: "Batal",
    });
    if (ok) logoutFormRef.current?.requestSubmit();
  };

  const renderNav = (compactRail: boolean, onNavigate?: () => void) => (
    <nav
      aria-label="Navigasi utama"
      className={`sidebar-scroll flex-1 overflow-y-auto ${compactRail ? "px-2 py-3" : "px-3 py-3.5"}`}
    >
      {visibleSections.map((section, secIdx) => {
        const hasActive = section.items.some((i) => isActive(i.href));
        const isSectionCollapsed = collapsed[section.title] ?? Boolean(section.defaultCollapsed);
        const open = compactRail || hasActive || !isSectionCollapsed;

        if (compactRail) {
          return (
            <div
              key={section.title}
              className={secIdx > 0 ? "mt-2.5 border-t border-sidebar-border pt-2.5" : ""}
            >
              <ul className="flex flex-col items-center gap-1">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href} className="w-full flex justify-center">
                      <Link
                        href={item.href}
                        data-rail-tooltip={item.label}
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
                        className={`relative grid h-10 w-10 place-items-center rounded-lg transition ${
                          active
                            ? "bg-sidebar-active text-white shadow-[inset_3px_0_0_var(--color-umi-gold)]"
                            : "text-sidebar-muted hover:bg-sidebar-elevated hover:text-white"
                        }`}
                      >
                        {item.icon}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        }

        return (
          <div
            key={section.title}
            className={
              secIdx === 0
                ? ""
                : section.dividerBefore
                  ? "mt-4 border-t border-sidebar-border pt-3.5"
                  : "mt-3.5"
            }
          >
            <button
              type="button"
              onClick={() => toggleSection(section)}
              aria-expanded={open}
              className="group flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7890af] transition hover:text-slate-200"
            >
              <span>{section.title}</span>
              <span
                className={`text-[#5d7595] transition-transform duration-150 group-hover:text-slate-300 ${
                  open ? "" : "-rotate-90"
                }`}
              >
                <IconChevron />
              </span>
            </button>
            {open && (
              <ul className="mt-1 space-y-0.5">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={`group flex min-h-[37px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] leading-snug transition ${
                          active
                            ? "bg-sidebar-active font-semibold text-white shadow-[inset_3px_0_0_var(--color-umi-gold)]"
                            : "font-medium text-[#b8c7dc] hover:bg-sidebar-elevated hover:text-white"
                        }`}
                      >
                        <span
                          className={`shrink-0 transition-colors ${
                            active ? "text-[#63c3ff]" : "text-[#7f95b5] group-hover:text-slate-200"
                          }`}
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );

  const userRoleText = roleLabel(user.roles[0]);

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Form logout tersembunyi (dipicu konfirmasi modal atau menu) */}
      <form ref={logoutFormRef} action={logoutAction} className="hidden" />

      {/* Sidebar Desktop — kontras tinggi (institutional deep navy) & bisa diringkas ke icon rail */}
      <aside
        ref={sidebarRef}
        aria-label="Menu utama"
        className={`relative sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-ink transition-[width] duration-200 ease-out md:flex ${
          rail ? "w-[68px]" : "w-[264px]"
        }`}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-sidebar-border ${
            rail ? "justify-center px-2" : "justify-between gap-2 px-4"
          }`}
        >
          <Link
            href="/dashboard"
            data-rail-tooltip={rail ? `${branding.appName} — ${branding.appTagline}` : undefined}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <Logo size={rail ? 32 : 34} />
            {!rail && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[15px] font-bold tracking-tight text-white">
                  {branding.appName}
                </p>
                <p className="truncate text-[11.5px] text-sidebar-muted">{branding.appTagline}</p>
              </div>
            )}
          </Link>

          {/* Tombol lipat ditempatkan di sebelah KANAN identitas (bukan di kiri logo) */}
          {!rail && (
            <button
              type="button"
              onClick={toggleRail}
              title="Ringkas navigasi"
              aria-label="Ringkas navigasi"
              aria-expanded={!rail}
              className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sidebar-muted transition hover:bg-sidebar-elevated hover:text-white"
            >
              <IconPanelFold />
            </button>
          )}
        </div>

        {/* Saat diringkas, tombol buka berada tepat di tepi kanan panel agar logo tetap utuh di tengah */}
        {rail && (
          <button
            type="button"
            onClick={toggleRail}
            data-rail-tooltip="Bentangkan navigasi"
            aria-label="Bentangkan navigasi"
            aria-expanded={!rail}
            className="absolute -right-3 top-[18px] z-40 grid h-6 w-6 place-items-center rounded-full border border-border-strong bg-surface text-ink-2 shadow-sm transition hover:border-brand-400 hover:text-brand-600"
          >
            <IconChevronRight />
          </button>
        )}

        {renderNav(rail)}

        {/* Kaki sidebar: informasi unit/institusi ringkas atau tombol bentangkan */}
        <div className="shrink-0 border-t border-sidebar-border p-3">
          {rail ? (
            <button
              type="button"
              onClick={toggleRail}
              data-rail-tooltip="Bentangkan navigasi"
              aria-label="Bentangkan navigasi"
              className="mx-auto grid h-9 w-9 place-items-center rounded-lg text-sidebar-muted transition hover:bg-sidebar-elevated hover:text-white"
            >
              <IconPanelOpen />
            </button>
          ) : (
            <div className="rounded-lg border border-sidebar-border bg-[#12233c] px-3 py-2.5">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-[#8ca3c3]">
                Unit Aktif
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-200">
                {user.institusi?.nama ?? branding.appTagline}
              </p>
            </div>
          )}
        </div>
      </aside>

      <SidebarTooltip sidebarRef={sidebarRef} enabled={rail} />

      {/* Laci Navigasi Mobile (< 768px) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigasi utama">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            ref={mobileDrawerRef}
            className="fixed inset-y-0 left-0 z-10 flex w-[min(280px,84vw)] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-ink shadow-2xl"
          >
            <div className="flex h-16 items-center justify-between gap-2 border-b border-sidebar-border px-4">
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex min-w-0 items-center gap-2.5"
              >
                <Logo size={32} />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[15px] font-bold tracking-tight text-white">
                    {branding.appName}
                  </p>
                  <p className="truncate text-[11.5px] text-sidebar-muted">{branding.appTagline}</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup navigasi"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sidebar-muted hover:bg-sidebar-elevated hover:text-white"
              >
                <IconClose />
              </button>
            </div>
            {renderNav(false, () => setMobileOpen(false))}
            <div className="border-t border-sidebar-border p-3">
              <button
                type="button"
                onClick={handleLogoutClick}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-elevated px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-sidebar-active hover:text-white"
              >
                <IconLogout />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Kolom Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Tombol buka menu mobile */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-ink-2 transition hover:bg-surface-2 hover:text-ink md:hidden"
            >
              <IconMenu />
            </button>
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <Logo size={28} />
              <span className="truncate text-sm font-bold tracking-tight text-ink">
                {branding.appName}
              </span>
            </div>

            {/* Breadcrumbs bergaya SOP Maker v2.0.0 di layar desktop */}
            <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[12.5px] text-muted md:flex">
              <span className="truncate">{activeEntry.group}</span>
              <span className="text-slate-300" aria-hidden="true">
                <IconChevronRight />
              </span>
              <span className="truncate font-semibold text-ink">{activeEntry.label}</span>
            </nav>
          </div>

          {/* Akun Pengguna & Menu Profil (pojok kanan atas seperti SOP Maker v2.0.0) */}
          <div ref={profileMenuRef} className="relative ml-auto flex items-center gap-2">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((v) => !v)}
              className="flex max-w-[260px] items-center gap-2.5 rounded-xl border border-transparent px-2 py-1.5 text-left transition hover:border-border hover:bg-surface-2"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-700 text-[11.5px] font-bold tracking-wide text-white">
                {initials(user.name)}
              </span>
              <span className="hidden min-w-0 leading-tight sm:block">
                <span className="block truncate text-[13px] font-semibold text-ink">{user.name}</span>
                <span className="block truncate text-[11px] text-muted">
                  {userRoleText}
                  {user.institusi ? ` · ${user.institusi.nama}` : ""}
                </span>
              </span>
              <span
                className={`hidden text-slate-400 transition-transform duration-150 sm:block ${
                  profileOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              >
                <IconChevron />
              </span>
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Menu akun"
                className="animate-fade-up absolute right-0 top-[calc(100%+6px)] z-40 w-60 rounded-xl border border-border bg-surface p-1.5 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.2)]"
              >
                <div className="mb-1 border-b border-border px-3 py-2.5">
                  <p className="truncate text-[13px] font-semibold text-ink">{user.name}</p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {userRoleText}
                    {user.nidn ? ` · NIDN ${user.nidn}` : ""}
                  </p>
                </div>
                <Link
                  role="menuitem"
                  href="/profil-saya"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-ink-2 transition hover:bg-surface-2 hover:text-ink"
                >
                  <span className="text-muted">
                    <IconUserSingle />
                  </span>
                  Profil &amp; Tanda Tangan
                </Link>
                {user.permissions.includes("konfigurasi-ai.view") && (
                  <Link
                    role="menuitem"
                    href="/pengaturan-ai"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-ink-2 transition hover:bg-surface-2 hover:text-ink"
                  >
                    <span className="text-muted">
                      <IconCpu />
                    </span>
                    Konfigurasi AI
                  </Link>
                )}
                <div className="my-1 border-t border-border" />
                <button
                  role="menuitem"
                  type="button"
                  onClick={handleLogoutClick}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-red-700 transition hover:bg-red-50"
                >
                  <IconLogout />
                  Keluar
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
        <AppFooter />
      </div>
    </div>
  );
}

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

const ROLE_LABELS: Record<string, string> = {
  "super-admin": "Super Admin",
  "admin-akademik": "Admin Akademik",
  "pimpinan-fakultas": "Pimpinan Fakultas",
  kaprodi: "Kaprodi/Sekprodi",
  "koordinator-mk": "Koordinator MK",
  dosen: "Dosen",
  stpmp: "STPMP (Mutu Prodi)",
  psmf: "PSMF (Mutu Fakultas)",
  lpm: "LPM (Mutu Universitas)",
};

function roleLabel(role?: string): string {
  if (!role) return "Pengguna";
  return ROLE_LABELS[role] ?? role;
}

// ---- Ikon navigasi Lucide seragam (stroke 1.75px, konsisten dengan SOP Maker v2.0.0) ----
function IconBase({ children }: { children: ReactNode }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function IconDashboard() {
  return (
    <IconBase>
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </IconBase>
  );
}
function IconFilePlus() {
  return (
    <IconBase>
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.7.7l3.6 3.6A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5M9 15h6m-3 3v-6" />
    </IconBase>
  );
}
function IconDocuments() {
  return (
    <IconBase>
      <path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8" />
      <path d="M16.7 2.7A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.7-1.7z" />
      <path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.7-1" />
    </IconBase>
  );
}
function IconFileCheck() {
  return (
    <IconBase>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="m9 15 2 2 4-4" />
    </IconBase>
  );
}
function IconNetwork() {
  return (
    <IconBase>
      <rect x="9" y="2" width="6" height="5" rx="1" />
      <rect x="3" y="17" width="6" height="5" rx="1" />
      <rect x="15" y="17" width="6" height="5" rx="1" />
      <path d="M12 7v5M6 17v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" />
    </IconBase>
  );
}
function IconLibrary() {
  return (
    <IconBase>
      <path d="m16 6 4 14M12 6v14M8 8v12M4 4v16" />
    </IconBase>
  );
}
function IconClipboardCheck() {
  return (
    <IconBase>
      <rect width="8" height="4" x="8" y="2" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </IconBase>
  );
}
function IconOverlap() {
  return (
    <IconBase>
      <circle cx="9.5" cy="12" r="6" />
      <circle cx="14.5" cy="12" r="6" />
    </IconBase>
  );
}
function IconBarChart() {
  return (
    <IconBase>
      <path d="M3 3v18h18" />
      <path d="M8 17v-4M13 17V9M18 17V6" />
    </IconBase>
  );
}
function IconShield() {
  return (
    <IconBase>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </IconBase>
  );
}
function IconSliders() {
  return (
    <IconBase>
      <line x1="21" x2="14" y1="4" y2="4" />
      <line x1="10" x2="3" y1="4" y2="4" />
      <line x1="21" x2="12" y1="12" y2="12" />
      <line x1="8" x2="3" y1="12" y2="12" />
      <line x1="21" x2="16" y1="20" y2="20" />
      <line x1="12" x2="3" y1="20" y2="20" />
      <line x1="14" x2="14" y1="2" y2="6" />
      <line x1="8" x2="8" y1="10" y2="14" />
      <line x1="16" x2="16" y1="18" y2="22" />
    </IconBase>
  );
}
function IconLayers() {
  return (
    <IconBase>
      <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
      <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
      <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
    </IconBase>
  );
}
function IconTemplate() {
  return (
    <IconBase>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </IconBase>
  );
}
function IconCrestImage() {
  return (
    <IconBase>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" />
    </IconBase>
  );
}
function IconCpu() {
  return (
    <IconBase>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2" />
    </IconBase>
  );
}
function IconPrompt() {
  return (
    <IconBase>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <path d="m10 8-2 2 2 2M14 12h2" />
    </IconBase>
  );
}
function IconUsers() {
  return (
    <IconBase>
      <path d="M18 21a8 8 0 0 0-16 0" />
      <circle cx="10" cy="8" r="5" />
      <path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3" />
    </IconBase>
  );
}
function IconUserSingle() {
  return (
    <IconBase>
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </IconBase>
  );
}
function IconKey() {
  return (
    <IconBase>
      <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
      <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
    </IconBase>
  );
}
function IconBuilding() {
  return (
    <IconBase>
      <path d="M10 12h4m-4-4h4m0 13v-3a2 2 0 0 0-4 0v3" />
      <path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2" />
      <path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
    </IconBase>
  );
}
function IconLogout() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
      <path d="M10 16l-4-4 4-4M6 12h10" />
    </svg>
  );
}
function IconPanelFold() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2.5" />
      <path d="M9 3v18M16 15l-3-3 3-3" />
    </svg>
  );
}
function IconPanelOpen() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="18" x="3" y="3" rx="2.5" />
      <path d="M9 3v18M13 9l3 3-3 3" />
    </svg>
  );
}
function IconMenu() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
function IconChevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
function IconChevronRight() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}