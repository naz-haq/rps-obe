<?php

namespace App\Console\Commands;

use App\Models\RpsVersion;
use App\Services\QrSign\RpsQrSignService;
use Illuminate\Console\Command;
use Throwable;

class SyncRpsQrSignCommand extends Command
{
    protected $signature = 'rps:sync-qrsign
        {--status=approved : Status RPS yang disinkronkan (approved, review, atau all)}
        {--force : Terbitkan/perbarui ulang walau status QR sudah valid}';

    protected $description = 'Sinkronkan tanda tangan QR Code (berlogo Fakultas Farmasi UMI) ke layanan AplikasiTTD';

    public function handle(RpsQrSignService $qrSign): int
    {
        if (! $qrSign->isEnabled()) {
            $this->error('Integrasi QR-Sign belum aktif. Isi QRSIGN_ENABLED=true, QRSIGN_BASE_URL, dan QRSIGN_API_TOKEN pada .env.');

            return self::FAILURE;
        }

        $status = (string) $this->option('status');
        $force = (bool) $this->option('force');

        $query = RpsVersion::query()->orderBy('id');
        if ($status === 'all') {
            $query->whereIn('status', ['review', 'approved']);
        } else {
            $query->where('status', $status);
        }

        $berhasil = 0;
        $gagal = 0;

        foreach ($query->cursor() as $rps) {
            if (! $force && ($rps->qrsign['status'] ?? null) === 'valid') {
                continue;
            }
            try {
                $qrSign->syncSignatures($rps, true);
                $berhasil++;
                $this->line("✓ {$rps->kode_mk} v{$rps->versi} (#{$rps->id})");
            } catch (Throwable $e) {
                $gagal++;
                $this->warn("✗ {$rps->kode_mk} v{$rps->versi} (#{$rps->id}): {$e->getMessage()}");
            }
        }

        $this->info("Selesai: {$berhasil} disinkronkan, {$gagal} gagal.");

        return $gagal > 0 ? self::FAILURE : self::SUCCESS;
    }
}
