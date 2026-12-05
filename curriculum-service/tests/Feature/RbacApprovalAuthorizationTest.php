<?php

namespace Tests\Feature;

use App\Models\Institusi;
use App\Models\RpsVersion;
use App\Models\User;
use Database\Seeders\RbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RbacApprovalAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RbacSeeder::class);
    }

    public function test_dosen_dan_koordinator_tidak_dapat_menyetujui_atau_meminta_revisi_rps_sendiri(): void
    {
        $prodi = Institusi::create(['kode' => 'P-RBAC', 'nama' => 'Prodi RBAC', 'jenis' => 'prodi']);
        $rps = RpsVersion::create([
            'institusi_id' => $prodi->id,
            'kode_mk'      => 'FAR401',
            'versi'        => 1,
            'status'       => 'review',
            'submitted_at' => now(),
            'bahasa'       => 'id',
        ]);

        foreach (['dosen', 'koordinator-mk', 'admin-akademik', 'lpm'] as $roleName) {
            $user = User::factory()->create(['institusi_id' => $prodi->id]);
            $user->assignRole($roleName);
            Sanctum::actingAs($user);

            $this->postJson("/api/v1/rps-versions/{$rps->id}/setujui")->assertForbidden();
            $this->postJson("/api/v1/rps-versions/{$rps->id}/revisi", ['catatan' => 'Coba tolak tanpa hak'])->assertForbidden();
            $this->assertSame('review', $rps->fresh()->status);
        }
    }

    public function test_kaprodi_berhak_menyetujui_dan_identitas_aktor_audit_tidak_dapat_dipalsukan(): void
    {
        $prodi = Institusi::create(['kode' => 'P-KPR', 'nama' => 'Prodi Kaprodi', 'jenis' => 'prodi']);
        $dosen = User::factory()->create(['institusi_id' => $prodi->id, 'name' => 'Dosen Penyusun']);
        $dosen->assignRole('dosen');

        $kaprodi = User::factory()->create(['institusi_id' => $prodi->id, 'name' => 'Dr. apt. Ketua Prodi']);
        $kaprodi->assignRole('kaprodi');

        $rps = RpsVersion::create([
            'institusi_id' => $prodi->id,
            'kode_mk'      => 'FAR402',
            'versi'        => 1,
            'status'       => 'draft',
            'created_by'   => $dosen->id,
            'bahasa'       => 'id',
        ]);

        // Dosen mengajukan draf.
        Sanctum::actingAs($dosen);
        $this->postJson("/api/v1/rps-versions/{$rps->id}/ajukan", [
            'actor_id'   => 9999,
            'actor_nama' => 'Nama Palsu',
        ])->assertOk();

        // Kaprodi menyetujui; upaya memalsukan actor_id / actor_nama diabaikan.
        Sanctum::actingAs($kaprodi);
        $this->postJson("/api/v1/rps-versions/{$rps->id}/setujui", [
            'actor_id'   => $dosen->id,
            'actor_nama' => 'Nama Palsu Peninjau',
            'catatan'    => 'Telah sesuai pedoman OBE FF UMI.',
        ])->assertOk();

        $rps->refresh();
        $this->assertSame('approved', $rps->status);
        $this->assertSame($kaprodi->id, (int) $rps->approved_by);

        $logSetujui = $rps->approvalLogs()->where('aksi', 'setujui')->firstOrFail();
        $this->assertSame($kaprodi->id, (int) $logSetujui->actor_id);
        $this->assertSame('Dr. apt. Ketua Prodi', $logSetujui->actor_nama);
    }

    public function test_pengubahan_konfigurasi_ai_ditolak_tanpa_izin_kelola(): void
    {
        $prodi = Institusi::create(['kode' => 'P-AI', 'nama' => 'Prodi AI', 'jenis' => 'prodi']);
        $kaprodi = User::factory()->create(['institusi_id' => $prodi->id]);
        $kaprodi->assignRole('kaprodi');
        Sanctum::actingAs($kaprodi);

        // Pembacaan profil tetap diizinkan untuk indikator status, mutasi ditolak.
        $this->getJson('/api/v1/ai/pengaturan')->assertOk();
        $this->putJson('/api/v1/ai/pengaturan', ['profil' => 'simulasi'])->assertForbidden();
    }
}
