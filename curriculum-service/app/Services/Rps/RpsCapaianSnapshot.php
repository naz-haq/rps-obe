<?php

namespace App\Services\Rps;

use App\Models\Cpl;
use App\Models\Cpmk;
use App\Models\CpmkCpl;
use App\Models\Indikator;
use App\Models\RpsVersion;
use App\Models\SubCpmk;
use Illuminate\Support\Collection;

/**
 * Pembekuan & rehidrasi capaian pembelajaran (CPMK, CPL terkait, Sub-CPMK,
 * dan Indikator) per versi RPS (`rps_version.capaian_snapshot`).
 *
 * Menjamin RPS yang telah di-commit/disetujui (v1) tetap utuh selamanya
 * ketika versi berikutnya (v2, v3, dst.) memperbarui rumusan CPMK, Sub-CPMK,
 * pemetaan CPL, maupun indikator pada tabel master mata kuliah.
 */
class RpsCapaianSnapshot
{
    /**
     * Rekam kondisi capaian yang dirujuk oleh satu RpsVersion ke dalam array JSON.
     *
     * @return array<string, mixed>
     */
    public function capture(RpsVersion $rps): array
    {
        $rps->load([
            'minggu.subCpmk',
            'minggu.subCpmkSemua',
            'komponenPenilaian.subCpmk',
        ]);

        $mingguSubIds = [];
        $allSubIds = [];

        foreach ($rps->minggu as $m) {
            $ids = $m->subCpmkSemua->pluck('id')->map(fn($v) => (int) $v)->all();
            if ($m->sub_cpmk_id) {
                array_unshift($ids, (int) $m->sub_cpmk_id);
            }
            $ids = array_values(array_unique(array_filter($ids)));
            $mingguSubIds[(string) $m->id] = $ids;
            foreach ($ids as $sid) {
                $allSubIds[$sid] = $sid;
            }
        }

        $komponenSubIds = [];
        foreach ($rps->komponenPenilaian as $k) {
            $sid = $k->sub_cpmk_id ? (int) $k->sub_cpmk_id : null;
            $komponenSubIds[(string) $k->id] = $sid;
            if ($sid) {
                $allSubIds[$sid] = $sid;
            }
        }

        $subs = SubCpmk::whereIn('id', array_values($allSubIds))
            ->with(['indikator', 'taksonomi'])
            ->get()
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        // Sertakan juga seluruh CPMK MK apabila ada CPMK yang belum dirujuk pekan,
        // terutama yang menjadi induk Sub-CPMK versi ini.
        $cpmkIds = $subs->pluck('cpmk_id')->filter()->unique()->values();
        $cpmks = Cpmk::where('institusi_id', $rps->institusi_id)
            ->where('kode_mk', $rps->kode_mk)
            ->orWhereIn('id', $cpmkIds)
            ->get()
            ->filter(fn(Cpmk $c) => (int) $c->institusi_id === (int) $rps->institusi_id && $c->kode_mk === $rps->kode_mk || $cpmkIds->contains($c->id))
            ->unique('id')
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        $ccRows = CpmkCpl::whereIn('cpmk_id', $cpmks->pluck('id'))->get();
        $cpls = Cpl::whereIn('id', $ccRows->pluck('cpl_id')->unique())->get()->keyBy('id');

        $cpmkMap = [];
        foreach ($cpmks as $c) {
            $cplEntries = [];
            foreach ($ccRows->where('cpmk_id', $c->id) as $cc) {
                $cpl = $cpls->get($cc->cpl_id);
                if (! $cpl) {
                    continue;
                }
                $cplEntries[] = [
                    'id'        => (int) $cpl->id,
                    'kode'      => (string) $cpl->kode,
                    'deskripsi' => (string) $cpl->deskripsi,
                    'aspek'     => $cpl->aspek,
                    'bobot'     => $cc->bobot !== null ? (float) $cc->bobot : null,
                ];
            }

            $cpmkMap[(string) $c->id] = [
                'id'             => (int) $c->id,
                'kode'           => (string) $c->kode,
                'deskripsi'      => (string) $c->deskripsi,
                'bobot_persen'   => $c->bobot_persen !== null ? (float) $c->bobot_persen : null,
                'taksonomi_id'   => $c->taksonomi_id ? (int) $c->taksonomi_id : null,
                'taksonomi_kode' => $this->normalizeCodes($c->taksonomi_kode ?: $c->taksonomi?->kode),
                'cpl'            => $cplEntries,
            ];
        }

        $subMap = [];
        foreach ($subs as $s) {
            $subMap[(string) $s->id] = [
                'id'             => (int) $s->id,
                'cpmk_id'        => (int) $s->cpmk_id,
                'kode'           => (string) $s->kode,
                'deskripsi'      => (string) $s->deskripsi,
                'bobot_persen'   => $s->bobot_persen !== null ? (float) $s->bobot_persen : null,
                'taksonomi_id'   => $s->taksonomi_id ? (int) $s->taksonomi_id : null,
                'taksonomi_kode' => $this->normalizeCodes($s->taksonomi_kode ?: $s->taksonomi?->kode),
                'indikator'      => $s->indikator->sortBy('id')->pluck('deskripsi')->map(fn($d) => (string) $d)->values()->all(),
            ];
        }

        return [
            'cpmk'             => $cpmkMap,
            'sub_cpmk'         => $subMap,
            'minggu_sub_ids'   => $mingguSubIds,
            'komponen_sub_ids' => $komponenSubIds,
        ];
    }

    /**
     * Bekukan capaian untuk seluruh RpsVersion lama pada MK yang sama yang
     * belum memiliki `capaian_snapshot`, tepat SEBELUM tabel master dimutasi.
     */
    public function ensureOlderSnapshots(int $institusiId, string $kodeMk, ?int $excludeRpsId = null): void
    {
        $query = RpsVersion::query()
            ->where('institusi_id', $institusiId)
            ->where('kode_mk', $kodeMk)
            ->whereNull('capaian_snapshot');

        if ($excludeRpsId !== null) {
            $query->where('id', '!=', $excludeRpsId);
        }

        foreach ($query->lockForUpdate()->get() as $oldRps) {
            $oldRps->forceFill(['capaian_snapshot' => $this->capture($oldRps)])->save();
        }
    }

    /**
     * Hidrasi relasi `minggu` dan `komponenPenilaian` pada RpsVersion menggunakan
     * `capaian_snapshot` bila tersedia, atau jatuh kembali ke tabel database aktif.
     *
     * @return array{
     *   subs: Collection<int, SubCpmk>,
     *   cpmks: Collection<int, Cpmk>,
     *   cpls: Collection<int, Cpl>,
     *   cpmkCpl: Collection<int, CpmkCpl>,
     *   allCpmks: Collection<int, Cpmk>
     * }
     */
    public function hydrate(RpsVersion $rps): array
    {
        $rps->loadMissing([
            'minggu.subCpmk.cpmk.cpl',
            'minggu.subCpmk.indikator',
            'minggu.subCpmkSemua.cpmk',
            'komponenPenilaian.subCpmk.cpmk',
            'komponenPenilaian.rubrik.kriteria',
        ]);

        $snap = $rps->capaian_snapshot;
        if (! is_array($snap) || (! isset($snap['cpmk']) && ! isset($snap['sub_cpmk']))) {
            return $this->hydrateFromLiveDatabase($rps);
        }

        $cplModels = [];
        $cpmkModels = [];
        $cpmkCplRows = collect();

        foreach ((array) ($snap['cpmk'] ?? []) as $rawCpmk) {
            if (! is_array($rawCpmk) || empty($rawCpmk['id'])) {
                continue;
            }
            $cid = (int) $rawCpmk['id'];
            $cpmk = new Cpmk();
            $cpmk->forceFill([
                'id'             => $cid,
                'institusi_id'   => $rps->institusi_id,
                'kode_mk'        => $rps->kode_mk,
                'kode'           => (string) ($rawCpmk['kode'] ?? ''),
                'deskripsi'      => (string) ($rawCpmk['deskripsi'] ?? ''),
                'bobot_persen'   => $rawCpmk['bobot_persen'] ?? null,
                'taksonomi_id'   => $rawCpmk['taksonomi_id'] ?? null,
                'taksonomi_kode' => $rawCpmk['taksonomi_kode'] ?? null,
            ]);
            $cpmk->exists = true;

            $cplsForThisCpmk = collect();
            foreach ((array) ($rawCpmk['cpl'] ?? []) as $rawCpl) {
                if (! is_array($rawCpl) || empty($rawCpl['id'])) {
                    continue;
                }
                $cplId = (int) $rawCpl['id'];
                if (! isset($cplModels[$cplId])) {
                    $cpl = new Cpl();
                    $cpl->forceFill([
                        'id'        => $cplId,
                        'kode'      => (string) ($rawCpl['kode'] ?? ''),
                        'deskripsi' => (string) ($rawCpl['deskripsi'] ?? ''),
                        'aspek'     => $rawCpl['aspek'] ?? null,
                    ]);
                    $cpl->exists = true;
                    $cplModels[$cplId] = $cpl;
                }
                $cplsForThisCpmk->push($cplModels[$cplId]);

                $cc = new CpmkCpl();
                $cc->forceFill([
                    'institusi_id' => $rps->institusi_id,
                    'cpmk_id'      => $cid,
                    'cpl_id'       => $cplId,
                    'bobot'        => $rawCpl['bobot'] ?? null,
                ]);
                $cpmkCplRows->push($cc);
            }

            $cpmk->setRelation('cpl', $cplsForThisCpmk);
            $cpmkModels[$cid] = $cpmk;
        }

        $subModels = [];
        foreach ((array) ($snap['sub_cpmk'] ?? []) as $rawSub) {
            if (! is_array($rawSub) || empty($rawSub['id'])) {
                continue;
            }
            $sid = (int) $rawSub['id'];
            $parentId = (int) ($rawSub['cpmk_id'] ?? 0);
            $sub = new SubCpmk();
            $sub->forceFill([
                'id'             => $sid,
                'institusi_id'   => $rps->institusi_id,
                'cpmk_id'        => $parentId,
                'kode'           => (string) ($rawSub['kode'] ?? ''),
                'deskripsi'      => (string) ($rawSub['deskripsi'] ?? ''),
                'bobot_persen'   => $rawSub['bobot_persen'] ?? null,
                'taksonomi_id'   => $rawSub['taksonomi_id'] ?? null,
                'taksonomi_kode' => $rawSub['taksonomi_kode'] ?? null,
            ]);
            $sub->exists = true;
            $sub->setRelation('cpmk', $cpmkModels[$parentId] ?? null);

            $indModels = collect();
            foreach ((array) ($rawSub['indikator'] ?? []) as $idx => $teks) {
                $ind = new Indikator();
                $ind->forceFill([
                    'id'          => $idx + 1,
                    'sub_cpmk_id' => $sid,
                    'deskripsi'   => (string) $teks,
                ]);
                $ind->exists = true;
                $indModels->push($ind);
            }
            $sub->setRelation('indikator', $indModels);
            $subModels[$sid] = $sub;
        }

        foreach (array_keys($cpmkModels) as $cid) {
            $children = collect($subModels)->filter(fn(SubCpmk $s) => (int) $s->cpmk_id === $cid)->values();
            $cpmkModels[$cid]->setRelation('subCpmk', $children);
        }

        $mingguSubIds = is_array($snap['minggu_sub_ids'] ?? null) ? $snap['minggu_sub_ids'] : [];
        $usedSubIds = [];

        foreach ($rps->minggu as $m) {
            $ids = $mingguSubIds[(string) $m->id] ?? null;
            if (! is_array($ids)) {
                $ids = $m->subCpmkSemua->pluck('id')->map(fn($v) => (int) $v)->all();
                if ($m->sub_cpmk_id) {
                    array_unshift($ids, (int) $m->sub_cpmk_id);
                }
                $ids = array_values(array_unique(array_filter($ids)));
            }
            $primaryId = $ids[0] ?? ($m->sub_cpmk_id ? (int) $m->sub_cpmk_id : null);
            $m->sub_cpmk_id = $primaryId;
            $m->setRelation('subCpmk', $primaryId ? ($subModels[$primaryId] ?? null) : null);
            $m->setRelation(
                'subCpmkSemua',
                collect($ids)->map(fn($id) => $subModels[(int) $id] ?? null)->filter()->values()
            );
            foreach ($ids as $sid) {
                $usedSubIds[(int) $sid] = (int) $sid;
            }
        }

        $kompSubIds = is_array($snap['komponen_sub_ids'] ?? null) ? $snap['komponen_sub_ids'] : [];
        foreach ($rps->komponenPenilaian as $k) {
            $sid = array_key_exists((string) $k->id, $kompSubIds)
                ? ($kompSubIds[(string) $k->id] ? (int) $kompSubIds[(string) $k->id] : null)
                : ($k->sub_cpmk_id ? (int) $k->sub_cpmk_id : null);
            $k->sub_cpmk_id = $sid;
            $k->setRelation('subCpmk', $sid ? ($subModels[$sid] ?? null) : null);
            if ($sid) {
                $usedSubIds[$sid] = $sid;
            }
        }

        $usedSubs = collect($subModels)
            ->only(array_values($usedSubIds))
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();
        $usedCpmkIds = $usedSubs->pluck('cpmk_id')->filter()->unique()->values();
        $usedCpmks = collect($cpmkModels)
            ->only($usedCpmkIds->all())
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();
        $usedCpmkCpl = $cpmkCplRows->whereIn('cpmk_id', $usedCpmks->pluck('id'))->values();
        $usedCpls = collect($cplModels)
            ->only($usedCpmkCpl->pluck('cpl_id')->unique()->all())
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        return [
            'subs'     => $usedSubs,
            'cpmks'    => $usedCpmks,
            'cpls'     => $usedCpls,
            'cpmkCpl'  => $usedCpmkCpl,
            'allCpmks' => collect($cpmkModels)->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)->values(),
        ];
    }

    /** Fallback pembacaan langsung dari tabel master bila `capaian_snapshot` kosong. */
    private function hydrateFromLiveDatabase(RpsVersion $rps): array
    {
        $subIds = $rps->minggu
            ->flatMap(function ($m) {
                $ids = $m->subCpmkSemua->pluck('id')->map(fn($v) => (int) $v)->all();
                if ($m->sub_cpmk_id) {
                    array_unshift($ids, (int) $m->sub_cpmk_id);
                }
                return $ids;
            })
            ->merge($rps->komponenPenilaian->pluck('sub_cpmk_id'))
            ->filter()
            ->unique()
            ->values();

        $subs = SubCpmk::whereIn('id', $subIds)
            ->with(['cpmk', 'indikator'])
            ->get()
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        $cpmks = Cpmk::whereIn('id', $subs->pluck('cpmk_id')->filter()->unique())
            ->get()
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        $cpmkCpl = CpmkCpl::whereIn('cpmk_id', $cpmks->pluck('id'))->get();
        $cpls = Cpl::whereIn('id', $cpmkCpl->pluck('cpl_id')->unique())
            ->get()
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        $allCpmks = Cpmk::where('institusi_id', $rps->institusi_id)
            ->where('kode_mk', $rps->kode_mk)
            ->with(['cpl:id,kode', 'taksonomi:id,kode', 'subCpmk.taksonomi:id,kode', 'subCpmk.indikator:id,sub_cpmk_id,deskripsi'])
            ->get()
            ->sortBy('kode', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        return [
            'subs'     => $subs,
            'cpmks'    => $cpmks,
            'cpls'     => $cpls,
            'cpmkCpl'  => $cpmkCpl,
            'allCpmks' => $allCpmks,
        ];
    }

    /** @return list<string>|null */
    private function normalizeCodes(mixed $raw): ?array
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        $items = is_array($raw) ? $raw : [$raw];
        $out = [];
        foreach ($items as $k) {
            $k = trim((string) $k);
            if ($k !== '' && ! in_array($k, $out, true)) {
                $out[] = $k;
            }
        }

        return $out !== [] ? $out : null;
    }
}
