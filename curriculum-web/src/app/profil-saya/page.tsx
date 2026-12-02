import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BACKEND_PROXY } from "@/lib/api";
import { PageHeader, Card, CardBody } from "@/components/ui";
import { GambarUnggah } from "@/components/gambar-unggah";
import { ProfilForm, PasswordForm } from "./forms";
import { unggahTtd, hapusTtd } from "./actions";

export default async function ProfilSayaPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Profil Saya"
        subtitle="Perbarui data akun serta ganti email dan kata sandi Anda."
      />

      <div className="space-y-6">
        <Card>
          <CardBody className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Identitas Akun</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">NIDN</dt>
              <dd className="text-ink">{user.nidn ?? "\u2014"}</dd>
              <dt className="text-muted">Jabatan</dt>
              <dd className="text-ink">{user.jabatan ?? "\u2014"}</dd>
              <dt className="text-muted">Unit / Institusi</dt>
              <dd className="text-ink">{user.institusi?.nama ?? "\u2014"}</dd>
            </dl>
            <p className="mt-2 text-xs text-muted">NIDN dan peran hanya dapat diubah oleh administrator.</p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="mb-4 text-sm font-semibold text-ink">Data Profil</h2>
            <ProfilForm nama={user.name} email={user.email ?? ""} />
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="mb-1 text-sm font-semibold text-ink">Ubah Kata Sandi</h2>
            <p className="mb-4 text-xs text-muted">
              Setelah kata sandi diubah, sesi login lain akan keluar otomatis; sesi ini tetap aktif.
            </p>
            <PasswordForm />
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="mb-1 text-sm font-semibold text-ink">Tanda Tangan Elektronik &amp; QR Verifikasi</h2>
            <p className="mb-4 text-xs leading-relaxed text-muted">
              Apabila layanan <b>TTD QR Code Terpusat Fakultas Farmasi UMI</b> diaktifkan pada server, kolom pengesahan RPS
              otomatis menerbitkan <b>QR Code berlogo UMI</b> berdasarkan NIDN pejabat saat pengajuan maupun persetujuan—tanpa
              perlu mengunggah berkas tanda tangan. Gambar spesimen di bawah ini hanya digunakan sebagai <i>cadangan lokal</i>{" "}
              apabila layanan QR-Sign belum diaktifkan.
            </p>
            <GambarUnggah
              src={user.ttd_versi ? `${BACKEND_PROXY}/auth/profile/ttd?v=${user.ttd_versi}` : null}
              alt="Tanda tangan"
              kosong="Belum ada tanda tangan"
              unggah={unggahTtd}
              hapus={hapusTtd}
            />
            {!user.nidn && (
              <p className="mt-2 text-xs text-amber-700">Akun belum ber-NIDN, sehingga tanda tangan tidak dapat dicocokkan ke dokumen. Minta administrator mengisi NIDN.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
