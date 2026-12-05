<?php

namespace App\Services\QrSign;

use App\Models\Institusi;
use App\Models\MataKuliah;
use App\Models\RpsVersion;
use App\Models\User;
use App\Services\Rps\RpsPrintContext;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Orkestrasi tanda tangan QR Code terpusat untuk dokumen RPS.
 *
 * - Menghitung sidik jari kanonik SHA-256 isi RPS.
 * - Mendaftarkan penandatangan yang tahapnya telah selesai ke AplikasiTTD.
 * - Menyimpan citra PNG QR berlogo Fakultas Farmasi UMI di disk privat `local`.
 * - Menangani pencabutan (`revoke`) saat pengajuan ditarik/direvisi dan
 *   penggantian versi (`supersede`) saat versi RPS baru disahkan.
 */
class RpsQrSignService
{
    public function __construct(
        private QrSignClient $client,
        private QrLogoStamper $stamper,
        private RpsPrintContext $printContext,
    ) {}

    public function isEnabled(): bool
    {
        return $this->client->isEnabled();
    }

    /** Hitung hash SHA-256 deterministik atas konten inti versi RPS. */
    public function computeDocumentHash(RpsVersion $rps): string
    {
        $rps->loadMissing([
            'minggu.subCpmk',
            'minggu.subCpmkSemua',
            'komponenPenilaian.subCpmk',
            'komponenPenilaian.rubrik.kriteria',
        ]);
        app(\App\Services\Rps\RpsCapaianSnapshot::class)->hydrate($rps);

        $canonical = [
            'ulid'               => $rps->ulid,
            'institusi_id'       => (int) $rps->institusi_id,
            'kode_mk'            => (string) $rps->kode_mk,
            'versi'              => (int) $rps->versi,
            'kode_dokumen'       => $rps->kode_dokumen,
            'tahun_akademik'     => $rps->tahun_akademik,
            'tanggal_penyusunan' => $rps->tanggal_penyusunan?->format('Y-m-d'),
            'berlaku_mulai'      => $rps->berlaku_mulai?->format('Y-m-d'),
            'kelengkapan'        => $rps->kelengkapan ?? [],
            'minggu'             => $rps->minggu->sortBy('minggu_ke')->values()->map(fn($m) => [
                'minggu_ke'          => (int) $m->minggu_ke,
                'sub_cpmk'           => $m->subCpmk?->kode,
                'indikator'          => $m->indikator,
                'kriteria'           => $m->teknik_kriteria_penilaian,
                'metode'             => $m->metode_pembelajaran,
                'luring'             => $m->bentuk_luring,
                'daring'             => $m->bentuk_daring,
                'pengalaman'         => $m->pengalaman_belajar,
                'media_sumber'       => $m->media_sumber,
                'bukti_produk'       => $m->bukti_produk,
                'materi_pustaka'     => $m->materi_pustaka,
                'bobot'              => (float) ($m->bobot_penilaian ?? 0),
            ])->all(),
            'komponen'           => $rps->komponenPenilaian->sortBy('id')->values()->map(fn($k) => [
                'nama'      => $k->nama,
                'jenis'     => $k->jenis,
                'instrumen' => $k->instrumen,
                'bobot'     => (float) ($k->bobot_persen ?? 0),
                'sub_cpmk'  => $k->subCpmk?->kode,
                'minggu_ke' => $k->minggu_ke,
            ])->all(),
        ];

        return hash('sha256', (string) json_encode($canonical, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    /**
     * Kumpulkan slot penandatangan yang tahap pengesahannya telah selesai.
     *
     * @return list<array{slot_key:string,role_title:string,name:string,nidn:?string,signed_at:string}>
     */
    public function resolveEligibleSigners(RpsVersion $rps): array
    {
        $kel = is_array($rps->kelengkapan) ? $rps->kelengkapan : [];
        $o = is_array($kel['otorisasi'] ?? null) ? $kel['otorisasi'] : [];
        $final = $rps->pernahDisetujui();

        $base = $this->printContext->build($rps);
        $pengampu = $base['pengampu'] ?? [];
        $akunNidn = fn(?string $nidn) => $nidn ? User::where('nidn', $nidn)->first() : null;

        $koor = collect($pengampu)->firstWhere('peran', 'koordinator');
        $koorAkun = $koor ? $akunNidn($koor['nidn'] ?? null) : null;
        if (! $koor && $rps->koordinator_mk) {
            $koorAkun = User::find($rps->koordinator_mk);
            $koor = $koorAkun ? ['nama' => $koorAkun->name, 'nidn' => $koorAkun->nidn] : null;
        }
        if (! $koor && $rps->created_by) {
            $creator = User::find($rps->created_by);
            $koor = $creator ? ['nama' => $creator->name, 'nidn' => $creator->nidn] : null;
            $koorAkun = $creator;
        }

        $kaprodiAkun = $rps->approved_by ? User::find($rps->approved_by) : null;
        $kaprodi = $kaprodiAkun ? ['nama' => $kaprodiAkun->name, 'nidn' => $kaprodiAkun->nidn] : null;

        $candidates = [
            ['koordinator_mk', 'Koordinator Mata Kuliah', $koor, $koorAkun, $rps->submitted_at ?? ($final ? $rps->approved_at : null)],
            ['koordinator_bk', 'Koordinator Bidang Keahlian', null, null, $final ? $rps->approved_at : null],
            ['ketua_prodi', 'Ketua Program Studi', $kaprodi, $kaprodiAkun, $final ? $rps->approved_at : null],
        ];

        $signers = [];
        foreach ($candidates as [$slotKey, $roleTitle, $turunan, $akunTurunan, $waktu]) {
            if (! $waktu instanceof Carbon) {
                continue;
            }
            $manual = array_filter(array_map(fn($v) => trim((string) $v), is_array($o[$slotKey] ?? null) ? $o[$slotKey] : []));

            // Aturan keamanan atribusi: isian manual tanpa NIDN tidak boleh mengambil
            // tanda tangan akun lain secara diam-diam.
            if ($manual !== [] && empty($manual['nidn'])) {
                continue;
            }

            $nidn = $manual !== [] ? ($manual['nidn'] ?? null) : ($turunan['nidn'] ?? $akunTurunan?->nidn);
            $akun = $manual !== [] ? $akunNidn($nidn) : $akunTurunan;
            $nama = $manual !== []
                ? ($manual['nama'] ?? $akun?->name)
                : ($turunan['nama'] ?? $akun?->name);

            $nama = trim((string) $nama);
            if ($nama === '') {
                continue;
            }

            $signers[] = [
                'slot_key'   => $slotKey,
                'role_title' => $roleTitle,
                'name'       => $nama,
                'nidn'       => $nidn ?: null,
                'signed_at'  => $waktu->toIso8601String(),
            ];
        }

        return $signers;
    }

    /**
     * Sinkronkan tanda tangan QR versi RPS ke layanan AplikasiTTD.
     * Bila layanan belum aktif, fungsi ini menjadi no-op yang aman.
     */
    public function syncSignatures(RpsVersion $rps, bool $throwOnError = false): RpsVersion
    {
        if (! $this->client->isEnabled()) {
            return $rps;
        }

        $rps = $rps->fresh() ?? $rps;
        $signers = $this->resolveEligibleSigners($rps);
        if ($signers === []) {
            return $rps;
        }

        $sha256 = $this->computeDocumentHash($rps);
        $mk = MataKuliah::where('kode_mk', $rps->kode_mk)
            ->where('institusi_id', $rps->institusi_id)
            ->first()
            ?? MataKuliah::where('kode_mk', $rps->kode_mk)->first();

        $unitParts = [];
        foreach (Institusi::idsHierarkiKeAtas($rps->institusi_id) as $instId) {
            if ($namaUnit = Institusi::whereKey($instId)->value('nama')) {
                $unitParts[] = $namaUnit;
            }
        }

        $payload = [
            'app_code'     => $this->client->appCode(),
            'external_id'  => $rps->ulid,
            'doc_type'     => 'RPS',
            'doc_number'   => $rps->kode_dokumen ?: sprintf('RPS-%s-v%d', $rps->kode_mk, $rps->versi),
            'doc_title'    => trim(sprintf('RPS %s (%s)', $mk?->nama ?? $rps->kode_mk, $rps->kode_mk)),
            'version'      => (int) $rps->versi,
            'unit_name'    => $unitParts !== [] ? implode(' · ', $unitParts) : null,
            'sha256'       => $sha256,
            'logo_variant' => $this->client->logoVariant(),
            'metadata'     => [
                'rps_id'         => $rps->id,
                'kode_mk'        => $rps->kode_mk,
                'tahun_akademik' => $rps->tahun_akademik,
                'status_rps'     => $rps->status,
            ],
            'signers'      => $signers,
        ];

        $idempotencyKey = sprintf('rps:%s:v%d:%s:%d', $rps->ulid, $rps->versi, $rps->status, count($signers));

        try {
            $res = $this->client->signDocument($payload, $idempotencyKey);
            $existingSlots = is_array($rps->qrsign['slots'] ?? null) ? $rps->qrsign['slots'] : [];
            $slots = $existingSlots;
            $signerBySlot = collect($signers)->keyBy('slot_key');

            foreach ((array) ($res['signatures'] ?? []) as $sig) {
                if (! is_array($sig) || empty($sig['slot_key']) || empty($sig['code'])) {
                    continue;
                }
                $slotKey = (string) $sig['slot_key'];
                $qrPng = null;
                if (! empty($sig['qr_png_base64']) && is_string($sig['qr_png_base64'])) {
                    $rawB64 = preg_replace('#^data:image/\w+;base64,#i', '', $sig['qr_png_base64']) ?? $sig['qr_png_base64'];
                    $decoded = base64_decode($rawB64, true);
                    if ($decoded !== false && $decoded !== '') {
                        $qrPng = $decoded;
                    }
                }
                if ($qrPng === null && ! empty($sig['qr_image_url'])) {
                    $qrPng = $this->client->downloadQrPng((string) $sig['qr_image_url']);
                }

                $qrPath = $existingSlots[$slotKey]['qr_path'] ?? null;
                if ($qrPng !== null) {
                    $logoEmbedded = (bool) ($sig['logo_embedded'] ?? false);
                    if (! $logoEmbedded && $this->client->logoVariant() === 'umi') {
                        $qrPng = $this->stamper->stamp($qrPng);
                    }
                    $qrPath = "qrsign/{$rps->ulid}/{$slotKey}.png";
                    Storage::disk('local')->put($qrPath, $qrPng);
                }

                $metaSigner = $signerBySlot->get($slotKey, []);
                $slots[$slotKey] = [
                    'code'       => (string) $sig['code'],
                    'verify_url' => $sig['verify_url'] ?? null,
                    'signed_at'  => $sig['signed_at'] ?? ($metaSigner['signed_at'] ?? now()->toIso8601String()),
                    'qr_path'    => $qrPath,
                    'nama'       => $metaSigner['name'] ?? null,
                    'nidn'       => $metaSigner['nidn'] ?? null,
                    'jabatan'    => $metaSigner['role_title'] ?? null,
                ];
            }

            $rps->forceFill([
                'qrsign' => [
                    'provider'            => 'qrsign',
                    'document_id'         => $res['document_id'] ?? ($rps->qrsign['document_id'] ?? null),
                    'status'              => $res['status'] ?? 'valid',
                    'document_verify_url' => $res['document_verify_url'] ?? null,
                    'sha256'              => $res['sha256'] ?? $sha256,
                    'synced_at'           => now()->toIso8601String(),
                    'last_error'          => null,
                    'slots'               => $slots,
                ],
            ])->save();
        } catch (Throwable $e) {
            Log::warning('Sinkronisasi QR-Sign RPS tertunda', [
                'rps_id'  => $rps->id,
                'kode_mk' => $rps->kode_mk,
                'error'   => $e->getMessage(),
            ]);

            $prev = is_array($rps->qrsign) ? $rps->qrsign : [];
            $rps->forceFill([
                'qrsign' => array_merge($prev, [
                    'provider'   => 'qrsign',
                    'status'     => ($prev['status'] ?? null) === 'valid' ? 'valid' : 'pending_sync',
                    'sha256'     => $sha256,
                    'last_error' => $e->getMessage(),
                ]),
            ])->save();

            if ($throwOnError) {
                throw $e;
            }
        }

        return $rps->fresh() ?? $rps;
    }

    /** Cabut tanda tangan QR saat RPS belum final ditarik, diminta revisi, atau dihapus. */
    public function revokeSignatures(RpsVersion $rps, string $reason): void
    {
        $prev = is_array($rps->qrsign) ? $rps->qrsign : null;
        if (! $prev && ! $this->client->isEnabled()) {
            return;
        }

        Storage::disk('local')->deleteDirectory("qrsign/{$rps->ulid}");

        if ($this->client->isEnabled() && $prev) {
            try {
                $this->client->updateStatus([
                    'app_code'    => $this->client->appCode(),
                    'external_id' => $rps->ulid,
                    'version'     => (int) $rps->versi,
                    'action'      => 'revoke',
                    'reason'      => $reason,
                ]);
            } catch (Throwable $e) {
                Log::warning('Gagal mencabut status dokumen di QR-Sign', [
                    'rps_id' => $rps->id,
                    'error'  => $e->getMessage(),
                ]);
            }
        }

        if ($prev && $rps->exists) {
            $rps->forceFill([
                'qrsign' => [
                    'provider'    => 'qrsign',
                    'document_id' => $prev['document_id'] ?? null,
                    'status'      => 'revoked',
                    'revoked_at'  => now()->toIso8601String(),
                    'reason'      => $reason,
                    'slots'       => [],
                ],
            ])->save();
        }
    }

    /** Tandai versi RPS terdahulu sebagai `superseded` saat versi baru disetujui. */
    public function supersedeOlderVersions(RpsVersion $approvedRps): void
    {
        $olderVersions = RpsVersion::query()
            ->where('institusi_id', $approvedRps->institusi_id)
            ->where('kode_mk', $approvedRps->kode_mk)
            ->where('versi', '<', $approvedRps->versi)
            ->where('id', '!=', $approvedRps->id)
            ->whereNotNull('qrsign')
            ->get();

        foreach ($olderVersions as $old) {
            $q = is_array($old->qrsign) ? $old->qrsign : [];
            if (($q['status'] ?? null) !== 'valid') {
                continue;
            }

            if ($this->client->isEnabled()) {
                try {
                    $this->client->updateStatus([
                        'app_code'                => $this->client->appCode(),
                        'external_id'             => $old->ulid,
                        'version'                 => (int) $old->versi,
                        'action'                  => 'supersede',
                        'reason'                  => "Digantikan oleh RPS {$approvedRps->kode_mk} versi {$approvedRps->versi}",
                        'replaced_by_external_id' => $approvedRps->ulid,
                        'replaced_by_version'     => (int) $approvedRps->versi,
                    ]);
                } catch (Throwable $e) {
                    Log::warning('Gagal menandai supersede di QR-Sign', [
                        'old_rps_id' => $old->id,
                        'new_rps_id' => $approvedRps->id,
                        'error'      => $e->getMessage(),
                    ]);
                }
            }

            $q['status'] = 'superseded';
            $q['replaced_by_versi'] = (int) $approvedRps->versi;
            $q['replaced_by_ulid'] = $approvedRps->ulid;
            $old->forceFill(['qrsign' => $q])->save();
        }
    }
}
