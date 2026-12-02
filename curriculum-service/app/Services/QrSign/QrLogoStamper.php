<?php

namespace App\Services\QrSign;

/**
 * Menyematkan lambang resmi Fakultas Farmasi / UMI di tengah citra PNG QR Code
 * dengan bantalan putih bersudut tumpul (~21% lebar QR, aman untuk QR Level H 30%).
 *
 * Dipakai otomatis apabila layanan TTD QR mengembalikan citra QR mentah
 * (`logo_embedded = false`) sementara `logo_variant = 'umi'`.
 */
class QrLogoStamper
{
    private const BADGE_RATIO = 0.21;
    private const PAD_RATIO = 0.14;

    public function stamp(string $qrPngBytes, ?string $logoPath = null): string
    {
        if (! function_exists('imagecreatefromstring') || $qrPngBytes === '') {
            return $qrPngBytes;
        }

        $logoFile = ($logoPath && is_file($logoPath))
            ? $logoPath
            : resource_path('images/logo-umi.png');

        if (! is_file($logoFile)) {
            return $qrPngBytes;
        }

        $qrImg = @imagecreatefromstring($qrPngBytes);
        $logoRaw = @file_get_contents($logoFile);
        $logoImg = $logoRaw !== false ? @imagecreatefromstring($logoRaw) : false;

        if (! $qrImg || ! $logoImg) {
            if ($qrImg) {
                imagedestroy($qrImg);
            }
            if ($logoImg) {
                imagedestroy($logoImg);
            }

            return $qrPngBytes;
        }

        $srcW = imagesx($qrImg);
        $srcH = imagesy($qrImg);
        // Pastikan resolusi kanvas cukup tinggi agar logo UMI tetap tajam saat dicetak kecil.
        $targetSize = max(512, $srcW, $srcH);

        $canvas = imagecreatetruecolor($targetSize, $targetSize);
        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        $white = imagecolorallocatealpha($canvas, 255, 255, 255, 0);
        imagefilledrectangle($canvas, 0, 0, $targetSize, $targetSize, $white);
        imagealphablending($canvas, true);

        // Salin QR tanpa blur antar-modul (nearest-neighbor menjaga tepi piksel QR tajam).
        imagecopyresized($canvas, $qrImg, 0, 0, 0, 0, $targetSize, $targetSize, $srcW, $srcH);

        $badgeSize = (int) round($targetSize * self::BADGE_RATIO);
        $bx = (int) round(($targetSize - $badgeSize) / 2);
        $by = (int) round(($targetSize - $badgeSize) / 2);
        $radius = max(6, (int) round($badgeSize * 0.18));

        $borderColor = imagecolorallocate($canvas, 226, 232, 240);
        $this->filledRoundedRect($canvas, $bx - 1, $by - 1, $badgeSize + 2, $badgeSize + 2, $radius + 1, $borderColor);
        $this->filledRoundedRect($canvas, $bx, $by, $badgeSize, $badgeSize, $radius, $white);

        $innerPad = max(4, (int) round($badgeSize * self::PAD_RATIO));
        $avail = max(12, $badgeSize - ($innerPad * 2));
        $lw = imagesx($logoImg);
        $lh = imagesy($logoImg);
        $scale = min($avail / max(1, $lw), $avail / max(1, $lh));
        $dw = max(1, (int) round($lw * $scale));
        $dh = max(1, (int) round($lh * $scale));
        $dx = (int) round($bx + ($badgeSize - $dw) / 2);
        $dy = (int) round($by + ($badgeSize - $dh) / 2);

        imagecopyresampled($canvas, $logoImg, $dx, $dy, 0, 0, $dw, $dh, $lw, $lh);

        ob_start();
        imagepng($canvas, null, 6);
        $out = (string) ob_get_clean();

        imagedestroy($qrImg);
        imagedestroy($logoImg);
        imagedestroy($canvas);

        return $out !== '' ? $out : $qrPngBytes;
    }

    private function filledRoundedRect(\GdImage $img, int $x, int $y, int $w, int $h, int $r, int $color): void
    {
        $r = min($r, (int) floor(min($w, $h) / 2));
        imagefilledrectangle($img, $x + $r, $y, $x + $w - $r, $y + $h, $color);
        imagefilledrectangle($img, $x, $y + $r, $x + $w, $y + $h - $r, $color);
        $d = $r * 2;
        imagefilledellipse($img, $x + $r, $y + $r, $d, $d, $color);
        imagefilledellipse($img, $x + $w - $r, $y + $r, $d, $d, $color);
        imagefilledellipse($img, $x + $r, $y + $h - $r, $d, $d, $color);
        imagefilledellipse($img, $x + $w - $r, $y + $h - $r, $d, $d, $color);
    }
}
