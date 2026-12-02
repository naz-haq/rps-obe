/**
 * Identitas & branding aplikasi — UBAH DI SATU TEMPAT INI.
 *
 * LOGO:
 *   1. Letakkan berkas logo di folder `curriculum-web/public/`
 *      (mis. `public/logo.png` atau `public/logo.svg`).
 *   2. Isi `logoUrl` di bawah dengan path-nya, mis. "/logo.png".
 *   3. Biarkan kosong ("") untuk memakai ikon bawaan.
 *
 * FOOTER:
 *   Hanya dua teks: `copyright` (bar footer aplikasi) & `text` (footer login).
 */
export const branding = {
  appName: "RPS OBE",
  appVersion: "2.0",
  appTagline: "Fakultas Farmasi UMI",
  institution: "Fakultas Farmasi Universitas Muslim Indonesia",

  // Path logo di dalam folder public/. Kosongkan untuk ikon bawaan.
  logoUrl: "/logo-umi.png",

  // Kalimat ringkas di panel login.
  loginHeadline: "Penyusunan Kurikulum & RPS Berbasis OBE",
  loginPoints: [
    "Pemetaan kurikulum & keselarasan CPL–CPMK",
    "Penyusunan RPS bertahap dengan verifikasi rujukan",
    "Persetujuan, evaluasi OBAEI, dan tata kelola akademik",
  ] as string[],

  footer: {
    // Hak cipta — tampil di bar footer aplikasi (kiri bawah).
    copyright: "© 2026 Fakultas Farmasi Universitas Muslim Indonesia",
    // Label sistem — tampil di footer halaman login.
    text: "Sistem Kurikulum & RPS OBE",
  },
};
