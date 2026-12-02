import { Logo, footerText } from "@/components/branding";
import { branding } from "@/lib/branding";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  // Dibaca saat runtime (server component) agar bisa dikonfigurasi lewat env
  // container tanpa rebuild. Kosongkan untuk menonaktifkan Turnstile.
  const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY || undefined;

  return (
    <main className="flex min-h-screen flex-col bg-bg">
      {/* Pita aksen institusional UMI */}
      <div className="h-1 w-full bg-sidebar" aria-hidden="true" />

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo size={54} className="mb-3.5" />
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-700">
              {branding.appTagline}
            </p>
            <h1 className="mt-1 text-[22px] font-bold tracking-tight text-ink">
              {branding.appName}
            </h1>
            <p className="mt-1 text-[13.5px] text-muted">
              Masuk untuk mengakses ruang kerja kurikulum dan RPS.
            </p>
          </div>

          <LoginForm turnstileSiteKey={turnstileSiteKey} />

          <p className="mt-6 text-center text-[12px] text-muted">{footerText}</p>
        </div>
      </div>
    </main>
  );
}
