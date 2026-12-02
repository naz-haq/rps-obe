import { branding } from "@/lib/branding";

function DocumentMark() {
  return (
    <svg width="58%" height="58%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v5h5" />
      <path d="M9 13h6M9 17h4" />
    </svg>
  );
}

/**
 * Logo aplikasi. Menampilkan lambang resmi dari `branding.logoUrl` bila diisi,
 * atau ikon dokumen sederhana sebagai fallback.
 */
export function Logo({
  size = 36,
  className = "",
  rounded = "",
}: {
  size?: number;
  className?: string;
  rounded?: string;
}) {
  if (branding.logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={branding.logoUrl}
        alt={branding.appName}
        width={size}
        height={Math.round(size * 1.12)}
        className={`shrink-0 object-contain ${rounded} ${className}`.trim()}
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className={`grid shrink-0 place-items-center ${rounded || "rounded-lg"} bg-brand-600 text-white ${className}`}
    >
      <DocumentMark />
    </div>
  );
}

/** Teks footer umum: nama sistem + versi. Satu sumber, dipakai di AppFooter & login. */
export const footerText = `${branding.footer.text} · v${branding.appVersion}`;

/** Footer aplikasi: copyright (kiri) + teks footer umum berversi (kanan). */
export function AppFooter({ className = "" }: { className?: string }) {
  const { copyright } = branding.footer;
  return (
    <footer className={`border-t border-border bg-surface/60 px-6 py-3.5 md:px-8 ${className}`}>
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-1 text-[12px] text-muted sm:flex-row">
        <span>{copyright}</span>
        <span className="tabular-nums">{footerText}</span>
      </div>
    </footer>
  );
}
