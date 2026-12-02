<?php

namespace App\Services\QrSign;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Klien HTTP ke layanan terpusat Aplikasi TTD QR Code (`qrsign-service`).
 * Mengikuti kontrak OpenAPI v1 di `AplikasiTTD/docs/api/qrsign-v1.openapi.yaml`.
 */
class QrSignClient
{
    public function isEnabled(): bool
    {
        return (bool) config('qrsign.enabled', false)
            && $this->baseUrl() !== ''
            && $this->apiToken() !== '';
    }

    public function appCode(): string
    {
        return (string) config('qrsign.app_code', 'rps-obe');
    }

    public function logoVariant(): string
    {
        return (string) config('qrsign.logo_variant', 'umi');
    }

    /**
     * Daftarkan/perbarui dokumen dan terbitkan tanda tangan QR per slot.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function signDocument(array $payload, ?string $idempotencyKey = null): array
    {
        $req = $this->http();
        if ($idempotencyKey) {
            $req = $req->withHeaders(['X-Idempotency-Key' => $idempotencyKey]);
        }

        $res = $req->post('/api/v1/documents/sign', $payload);
        if (! $res->successful()) {
            $msg = $res->json('message') ?: ('HTTP ' . $res->status());
            throw new RuntimeException("Layanan QR-Sign menolak penerbitan tanda tangan: {$msg}");
        }

        $data = $res->json('data');
        if (! is_array($data)) {
            throw new RuntimeException('Respons layanan QR-Sign tidak valid (field data kosong).');
        }

        return $data;
    }

    /**
     * Ubah status siklus hidup dokumen (`revoke` atau `supersede`).
     * HTTP 404 dianggap idempoten (dokumen belum pernah terdaftar di QR-Sign).
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>|null
     */
    public function updateStatus(array $payload): ?array
    {
        $res = $this->http()->post('/api/v1/documents/status', $payload);
        if ($res->status() === 404) {
            return null;
        }
        if (! $res->successful()) {
            $msg = $res->json('message') ?: ('HTTP ' . $res->status());
            throw new RuntimeException("Gagal memperbarui status dokumen di QR-Sign: {$msg}");
        }

        return is_array($res->json('data')) ? $res->json('data') : null;
    }

    /** Unduh citra PNG QR apabila respons tidak menyertakan `qr_png_base64` inline. */
    public function downloadQrPng(string $urlOrCode): ?string
    {
        $target = str_starts_with($urlOrCode, 'http://') || str_starts_with($urlOrCode, 'https://')
            ? $urlOrCode
            : $this->baseUrl() . '/api/v1/qr/' . rawurlencode($urlOrCode) . '.png';

        $res = Http::withToken($this->apiToken())
            ->timeout((int) config('qrsign.timeout', 10))
            ->get($target);

        if (! $res->successful() || $res->body() === '') {
            return null;
        }

        return $res->body();
    }

    private function http(): PendingRequest
    {
        $attempts = max(1, (int) config('qrsign.max_attempts', 2));

        return Http::baseUrl($this->baseUrl())
            ->withToken($this->apiToken())
            ->acceptJson()
            ->asJson()
            ->timeout((int) config('qrsign.timeout', 10))
            ->retry($attempts, 200, throw: false);
    }

    private function baseUrl(): string
    {
        return rtrim((string) config('qrsign.base_url', ''), '/');
    }

    private function apiToken(): string
    {
        return trim((string) config('qrsign.api_token', ''));
    }
}
