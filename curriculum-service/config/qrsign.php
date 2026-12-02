<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Integrasi Layanan TTD QR Code Terpusat (AplikasiTTD / qrsign-service)
    |--------------------------------------------------------------------------
    |
    | Saat diaktifkan, persetujuan/pengajuan RPS menerbitkan tanda tangan QR
    | berlogo Fakultas Farmasi UMI melalui REST API /api/v1 layanan TTD QR,
    | sehingga dosen/pejabat tidak perlu mengunggah spesimen tanda tangan
    | terpisah di setiap aplikasi ekosistem.
    |
    */

    'enabled' => (bool) env('QRSIGN_ENABLED', false),

    'base_url' => rtrim((string) env('QRSIGN_BASE_URL', ''), '/'),

    'api_token' => (string) env('QRSIGN_API_TOKEN', ''),

    'app_code' => (string) env('QRSIGN_APP_CODE', 'rps-obe'),

    // 'umi' menyematkan lambang resmi Fakultas Farmasi / UMI di tengah QR Code (Level H).
    'logo_variant' => (string) env('QRSIGN_LOGO_VARIANT', 'umi'),

    'timeout' => (int) env('QRSIGN_TIMEOUT', 10),

    'max_attempts' => (int) env('QRSIGN_MAX_ATTEMPTS', 2),
];
