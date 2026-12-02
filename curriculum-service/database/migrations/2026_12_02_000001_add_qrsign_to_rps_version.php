<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Menyimpan metadata & status sinkronisasi tanda tangan QR Code terpusat
 * (AplikasiTTD) pada setiap versi dokumen RPS, terpisah dari kolom `kelengkapan`
 * agar penyuntingan kelengkapan dokumen tidak menimpa status tanda tangan.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rps_version', function (Blueprint $table) {
            $table->json('qrsign')->nullable()->after('kelengkapan');
        });
    }

    public function down(): void
    {
        Schema::table('rps_version', function (Blueprint $table) {
            $table->dropColumn('qrsign');
        });
    }
};
