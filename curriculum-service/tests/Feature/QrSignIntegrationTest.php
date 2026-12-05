<?php

namespace Tests\Feature;

use App\Models\Dosen;
use App\Models\Institusi;
use App\Models\MataKuliah;
use App\Models\MkPengampu;
use App\Models\RpsVersion;
use App\Models\User;
use App\Services\Rps\RpsObeContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Permission;
use Tests\TestCase;

class QrSignIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        config([
            'qrsign.enabled'      => true,
            'qrsign.base_url'     => 'https://qrsign.example.test',
            'qrsign.api_token'    => 'svc-rps-secret-token',
            'qrsign.app_code'     => 'rps-obe',
            'qrsign.logo_variant' => 'umi',
            'qrsign.max_attempts' => 1,
        ]);
    }

    /** Buat PNG kotak hitam-putih sederhana sebagai simulasi QR mentah sebelum distempel logo UMI. */
    private function rawQrBase64(): string
    {
        $im = imagecreatetruecolor(120, 120);
        $white = imagecolorallocate($im, 255, 255, 255);
        $navy = imagecolorallocate($im, 14, 28, 48);
        imagefilledrectangle($im, 0, 0, 120, 120, $white);
        imagefilledrectangle($im, 12, 12, 108, 108, $navy);
        ob_start();
        imagepng($im);
        $bytes = (string) ob_get_clean();
        imagedestroy($im);

        return base64_encode($bytes);
    }

    public function test_ajukan_dan_setujui_menerbitkan_qr_berlogo_umi_serta_supersede_versi_lama(): void
    {
        $rawQr = $this->rawQrBase64();
        $calls = [];

        Http::fake(function (ClientRequest $req) use ($rawQr, &$calls) {
            $calls[] = ['url' => $req->url(), 'body' => $req->data(), 'auth' => $req->header('Authorization')[0] ?? ''];

            if (str_ends_with($req->url(), '/api/v1/documents/sign')) {
                $body = $req->data();
                $sigs = array_map(fn($s) => [
                    'slot_key'      => $s['slot_key'],
                    'code'          => 'UMI-' . strtoupper(substr(md5($body['external_id'] . ':' . $s['slot_key']), 0, 8)),
                    'verify_url'    => 'https://qrsign.example.test/v/UMI-' . strtoupper(substr(md5($body['external_id'] . ':' . $s['slot_key']), 0, 8)),
                    'signed_at'     => $s['signed_at'],
                    'logo_embedded' => false,
                    'qr_png_base64' => $rawQr,
                ], $body['signers'] ?? []);

                return Http::response([
                    'data' => [
                        'document_id'         => 'doc_' . $body['external_id'],
                        'status'              => 'valid',
                        'document_verify_url' => 'https://qrsign.example.test/v/DOC-' . $body['version'],
                        'sha256'              => $body['sha256'],
                        'signatures'          => $sigs,
                    ],
                ], 200);
            }

            if (str_ends_with($req->url(), '/api/v1/documents/status')) {
                return Http::response([
                    'data' => [
                        'document_id' => 'doc_' . ($req->data()['external_id'] ?? ''),
                        'status'      => $req->data()['action'] === 'supersede' ? 'superseded' : 'revoked',
                    ],
                ], 200);
            }

            return Http::response([], 404);
        });

        $prodi = Institusi::create(['kode' => 'PSSF', 'nama' => 'Sarjana Farmasi', 'jenis' => 'prodi']);
        MataKuliah::create([
            'institusi_id' => $prodi->id,
            'kode_mk'      => 'FAR301',
            'nama'         => 'Farmakoterapi',
            'sks_teori'    => 2,
            'sks_praktik'  => 1,
        ]);
        Dosen::create(['institusi_id' => $prodi->id, 'nidn' => '0911111111', 'nama' => 'Dr. apt. Koordinator, M.Farm.']);
        MkPengampu::create(['institusi_id' => $prodi->id, 'kode_mk' => 'FAR301', 'dosen_nidn' => '0911111111', 'peran' => 'koordinator']);

        $koor = User::factory()->create(['institusi_id' => $prodi->id, 'nidn' => '0911111111', 'name' => 'Dr. apt. Koordinator, M.Farm.']);
        $kaprodi = User::factory()->create(['institusi_id' => $prodi->id, 'nidn' => '0922222222', 'name' => 'apt. Ketua Prodi, Ph.D.']);
        $kaprodi->givePermissionTo(Permission::firstOrCreate(['name' => 'persetujuan.approve', 'guard_name' => 'web']));

        // Versi 1 diajukan lalu disetujui (tanpa mengunggah spesimen ttd_path sama sekali).
        $v1 = RpsVersion::create(['institusi_id' => $prodi->id, 'kode_mk' => 'FAR301', 'versi' => 1, 'status' => 'draft', 'bahasa' => 'id']);

        Sanctum::actingAs($koor);
        $this->postJson("/api/v1/rps-versions/{$v1->id}/ajukan")->assertOk();

        $v1->refresh();
        $this->assertSame('valid', $v1->qrsign['status']);
        $this->assertArrayHasKey('koordinator_mk', $v1->qrsign['slots']);
        $this->assertArrayNotHasKey('ketua_prodi', $v1->qrsign['slots']);

        $qrPath = $v1->qrsign['slots']['koordinator_mk']['qr_path'];
        Storage::disk('local')->assertExists($qrPath);
        // Pastikan QrLogoStamper meningkatkan kanvas ke >= 512px dengan bantalan putih logo UMI di tengah.
        $stamped = imagecreatefromstring(Storage::disk('local')->get($qrPath));
        $this->assertSame(512, imagesx($stamped));
        imagedestroy($stamped);

        Sanctum::actingAs($kaprodi);
        $this->postJson("/api/v1/rps-versions/{$v1->id}/setujui")->assertOk();

        $v1->refresh();
        $this->assertArrayHasKey('ketua_prodi', $v1->qrsign['slots']);
        $ctx = app(RpsObeContext::class)->build($v1, true);
        $this->assertSame('qr', $ctx['otorisasi'][0]['ttd']['jenis']);
        $this->assertSame('qr', $ctx['otorisasi'][2]['ttd']['jenis']);

        // Pastikan HTML cetak (OBE & KPT) serta DOCX (OBE & KPT) merender QR dengan sukses.
        $htmlObe = $this->get("/api/v1/rps-versions/{$v1->id}/cetak")->assertOk()->getContent();
        $this->assertStringContainsString('Ditandatangani elektronik (QR)', $htmlObe);
        $htmlKpt = $this->get("/api/v1/rps-versions/{$v1->id}/cetak?format=kpt")->assertOk()->getContent();
        $this->assertStringContainsString($ctx['otorisasi'][2]['ttd']['kode'], $htmlKpt);
        $this->get("/api/v1/rps-versions/{$v1->id}/docx")->assertOk();
        $this->get("/api/v1/rps-versions/{$v1->id}/docx?format=kpt")->assertOk();

        // Versi 2 disetujui -> otomatis menandai Versi 1 sebagai superseded.
        $v2 = RpsVersion::create(['institusi_id' => $prodi->id, 'kode_mk' => 'FAR301', 'versi' => 2, 'status' => 'review', 'submitted_at' => now(), 'bahasa' => 'id']);
        $this->postJson("/api/v1/rps-versions/{$v2->id}/setujui")->assertOk();

        $v1->refresh();
        $this->assertSame('superseded', $v1->qrsign['status']);
        $this->assertSame(2, $v1->qrsign['replaced_by_versi']);

        $supersedeCall = collect($calls)->first(fn($c) => str_ends_with($c['url'], '/api/v1/documents/status') && ($c['body']['action'] ?? '') === 'supersede');
        $this->assertNotNull($supersedeCall);
        $this->assertSame('Bearer svc-rps-secret-token', $supersedeCall['auth']);
        $this->assertSame($v1->ulid, $supersedeCall['body']['external_id']);
        $this->assertSame($v2->ulid, $supersedeCall['body']['replaced_by_external_id']);
    }

    public function test_tarik_mencabut_qr_dan_gangguan_jaringan_dapat_disinkronkan_ulang(): void
    {
        $prodi = Institusi::create(['kode' => 'PSPA', 'nama' => 'Profesi Apoteker', 'jenis' => 'prodi']);
        $koor = User::factory()->create(['institusi_id' => $prodi->id, 'nidn' => '0933333333', 'name' => 'apt. Penyusun']);
        $kaprodi = User::factory()->create(['institusi_id' => $prodi->id, 'nidn' => '0944444444', 'name' => 'apt. Kaprodi']);
        $kaprodi->givePermissionTo(Permission::firstOrCreate(['name' => 'persetujuan.approve', 'guard_name' => 'web']));
        Dosen::create(['institusi_id' => $prodi->id, 'nidn' => '0933333333', 'nama' => 'apt. Penyusun']);
        MkPengampu::create(['institusi_id' => $prodi->id, 'kode_mk' => 'APO101', 'dosen_nidn' => '0933333333', 'peran' => 'koordinator']);

        $rps = RpsVersion::create(['institusi_id' => $prodi->id, 'kode_mk' => 'APO101', 'versi' => 1, 'status' => 'draft', 'bahasa' => 'id']);

        // 1) Saat server QR-Sign gangguan (503), pengajuan RPS tetap berhasil & dicatat pending_sync.
        $failMode = true;
        $rawQr = $this->rawQrBase64();
        Http::fake(function (ClientRequest $req) use (&$failMode, $rawQr) {
            if ($failMode) {
                return Http::response(['message' => 'Service maintenance'], 503);
            }
            if (str_ends_with($req->url(), '/api/v1/documents/sign')) {
                $body = $req->data();

                return Http::response([
                    'data' => [
                        'document_id'         => 'doc_' . $body['external_id'],
                        'status'              => 'valid',
                        'document_verify_url' => 'https://qrsign.example.test/v/DOC-APO',
                        'sha256'              => $body['sha256'],
                        'signatures'          => array_map(fn($s) => [
                            'slot_key'      => $s['slot_key'],
                            'code'          => 'UMI-RECOVER1',
                            'verify_url'    => 'https://qrsign.example.test/v/UMI-RECOVER1',
                            'signed_at'     => $s['signed_at'],
                            'logo_embedded' => true,
                            'qr_png_base64' => $rawQr,
                        ], $body['signers'] ?? []),
                    ],
                ], 200);
            }

            return Http::response(['data' => ['status' => 'revoked']], 200);
        });

        Sanctum::actingAs($koor);
        $this->postJson("/api/v1/rps-versions/{$rps->id}/ajukan")->assertOk();
        $this->assertSame('pending_sync', $rps->fresh()->qrsign['status']);

        // 2) Ketika server QR-Sign kembali pulih, endpoint sync-qrsign memulihkan status menjadi valid.
        $failMode = false;
        $this->postJson("/api/v1/rps-versions/{$rps->id}/sync-qrsign")->assertOk();
        $rps->refresh();
        $this->assertSame('valid', $rps->qrsign['status']);
        Storage::disk('local')->assertExists($rps->qrsign['slots']['koordinator_mk']['qr_path']);

        // 3) Menarik pengajuan mencabut QR dan membersihkan berkas PNG QR dari disk.
        $qrPath = $rps->qrsign['slots']['koordinator_mk']['qr_path'];
        $this->postJson("/api/v1/rps-versions/{$rps->id}/tarik")->assertOk();
        $rps->refresh();
        $this->assertSame('revoked', $rps->qrsign['status']);
        Storage::disk('local')->assertMissing($qrPath);

        // 4) Nama manual tanpa NIDN tetap tidak boleh ditempeli tanda tangan QR penyetuju.
        $rps->update([
            'status'       => 'review',
            'submitted_at' => now(),
            'kelengkapan'  => ['otorisasi' => ['ketua_prodi' => ['nama' => 'Pejabat Manual Tanpa NIDN']]],
        ]);
        Sanctum::actingAs($kaprodi);
        $this->postJson("/api/v1/rps-versions/{$rps->id}/setujui")->assertOk();
        $rps->refresh();
        $this->assertArrayNotHasKey('ketua_prodi', $rps->qrsign['slots'] ?? []);
    }
}
