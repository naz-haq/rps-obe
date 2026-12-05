<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pembekuan (snapshot) capaian pembelajaran (CPMK, pemetaan CPL, Sub-CPMK,
 * dan indikator) per versi dokumen RPS agar revisi versi baru (v2, v3, dst.)
 * dapat menyempurnakan capaian tanpa mengubah isi historis RPS versi lama
 * yang telah disetujui.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rps_version', function (Blueprint $table) {
            $table->json('capaian_snapshot')->nullable()->after('qrsign');
        });
    }

    public function down(): void
    {
        Schema::table('rps_version', function (Blueprint $table) {
            $table->dropColumn('capaian_snapshot');
        });
    }
};
