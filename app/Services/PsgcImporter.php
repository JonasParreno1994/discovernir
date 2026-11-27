<?php

namespace App\Services;

use App\Enums\LguClassification;
use App\Models\Barangay;
use App\Models\GeographyImport;
use App\Models\Lgu;
use App\Models\Province;
use App\Models\Region;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PsgcImporter
{
    private const HEADER = ['level', 'psgc_code', 'name', 'parent_code', 'classification', 'independent_admin_status'];

    /** @return array{import: GeographyImport, created: bool} */
    public function import(string $path, string $release, string $source, bool $fixture = false): array
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $release);
        $host = strtolower((string) parse_url($source, PHP_URL_HOST));
        $this->require($date !== false && $date->format('Y-m-d') === $release && $release <= now()->toDateString(), 'Invalid or future release date.');
        $this->require(parse_url($source, PHP_URL_SCHEME) === 'https' && ($host === 'psa.gov.ph' || str_ends_with($host, '.psa.gov.ph')) && ! parse_url($source, PHP_URL_USER) && ! parse_url($source, PHP_URL_PASS), 'Source must be an official HTTPS PSA URL.');
        $this->require(! $fixture || app()->environment('testing'), 'Fixture imports are restricted to the testing environment.');
        $this->require(is_file($path) && is_readable($path) && filesize($path) <= 20 * 1024 * 1024, 'CSV must be readable and at most 20 MB.');
        $content = file_get_contents($path);
        if ($content === false || strlen($content) > 20 * 1024 * 1024) {
            throw ValidationException::withMessages(['csv' => 'Unable to read a bounded CSV snapshot.']);
        }
        $checksum = hash('sha256', $content);
        $handle = fopen('php://temp', 'w+b');
        if ($handle === false) {
            throw ValidationException::withMessages(['csv' => 'Unable to open CSV.']);
        }
        fwrite($handle, $content);
        rewind($handle);
        $rows = [];
        $counts = ['region' => 0, 'province' => 0, 'lgu' => 0, 'barangay' => 0, 'cities' => 0, 'municipalities' => 0];
        try {
            $header = fgetcsv($handle, 0, ',', '"', '');
            if (is_array($header) && is_string($header[0])) {
                $header[0] = ltrim($header[0], "\xEF\xBB\xBF");
            }
            $this->require($header === self::HEADER, 'CSV header does not match the normalized PSGC contract.');
            while (($values = fgetcsv($handle, 0, ',', '"', '')) !== false) {
                $this->require(count($values) === 6 && ! in_array(null, $values, true), 'Every row must contain six values.');
                /** @var array{level:string,psgc_code:string,name:string,parent_code:string,classification:string,independent_admin_status:string} $row */
                $row = array_combine(self::HEADER, array_map(fn ($v) => trim((string) $v), $values));
                $code = $row['psgc_code'];
                $level = $row['level'];
                $this->require(in_array($level, ['region', 'province', 'lgu', 'barangay'], true), 'Unknown geographic level.');
                $this->require(preg_match('/^[0-9]{10}$/D', $code) === 1 && ! isset($rows['code:'.$code]), 'PSGC codes must be unique ten-digit strings.');
                $this->require($row['name'] !== '' && mb_strlen($row['name']) <= 255 && mb_check_encoding($row['name'], 'UTF-8'), 'Invalid geographic name.');
                $this->require(! $fixture || (str_starts_with($code, '99') && str_starts_with($row['name'], 'Synthetic ')), 'Fixtures must use clearly synthetic names and codes.');
                if ($level === 'lgu') {
                    $classification = LguClassification::tryFrom($row['classification']);
                    $this->require($classification !== null && in_array($row['independent_admin_status'], ['0', '1'], true), 'Invalid LGU classification or independence flag.');
                    $independent = in_array($classification, [LguClassification::HighlyUrbanizedCity, LguClassification::IndependentComponentCity], true);
                    $this->require(($row['independent_admin_status'] === '1') === $independent, 'Administrative independence must agree with LGU classification.');
                    $counts[$classification === LguClassification::Municipality ? 'municipalities' : 'cities']++;
                } else {
                    $this->require($row['classification'] === '' && $row['independent_admin_status'] === '', 'Classification and independence are LGU-only fields.');
                }
                $counts[$level]++;
                $rows['code:'.$code] = $row;
            }
        } finally {
            fclose($handle);
        }
        foreach ($rows as $row) {
            $parentLevel = match ($row['level']) {
                'region' => null, 'province' => 'region', 'lgu' => 'province', default => 'lgu'
            };
            $this->require($parentLevel === null ? $row['parent_code'] === '' : (($rows['code:'.$row['parent_code']]['level'] ?? null) === $parentLevel), 'Missing or incorrectly typed parent code.');
        }
        $this->require($counts['region'] === 1 && $counts['province'] > 0 && $counts['lgu'] > 0, 'A connected geographic hierarchy is required.');
        if (! $fixture) {
            $this->require(isset($rows['code:1800000000']) && $rows['code:1800000000']['level'] === 'region', 'The release must describe NIR.');
            $this->require($counts['province'] === 3 && $counts['cities'] === 19 && $counts['municipalities'] === 44, 'Expected NIR coverage: 3 provinces, 19 cities, 44 municipalities. Review changed releases before importing.');
            $provinces = array_map(fn ($r) => strtolower($r['name']), array_filter($rows, fn ($r) => $r['level'] === 'province'));
            sort($provinces);
            $this->require($provinces === ['negros occidental', 'negros oriental', 'siquijor'], 'Unexpected NIR province names.');
            $bacolod = array_values(array_filter($rows, fn ($r) => $r['level'] === 'lgu' && str_contains(strtolower($r['name']), 'bacolod')));
            $this->require(count($bacolod) === 1 && $bacolod[0]['classification'] === 'highly_urbanized_city' && $bacolod[0]['independent_admin_status'] === '1'
                && strtolower($rows['code:'.$bacolod[0]['parent_code']]['name']) === 'negros occidental', 'Bacolod must have independent HUC authority and geographic association with Negros Occidental.');
            $parentCodes = array_column(array_filter($rows, fn ($r) => $r['level'] === 'barangay'), 'parent_code');
            foreach ($rows as $row) {
                if ($row['level'] === 'lgu') {
                    $this->require(in_array($row['psgc_code'], $parentCodes, true), 'Each LGU requires its barangay entries.');
                }
            }
        }

        return DB::transaction(function () use ($rows, $counts, $release, $source, $checksum, $fixture) {
            DB::select('SELECT pg_advisory_xact_lock(1886300)');
            $existing = GeographyImport::query()->whereDate('release_date', $release)->first();
            if ($existing) {
                $this->require($existing->checksum === $checksum && $existing->is_fixture === $fixture, 'This release already exists with different content.');

                return ['import' => $existing, 'created' => false];
            }
            $this->require(! GeographyImport::query()->whereDate('release_date', '>', $release)->exists(), 'Older releases cannot replace the current registry.');
            $import = GeographyImport::query()->create(['release_date' => $release, 'source_url' => $source, 'checksum' => $checksum, 'row_counts' => $counts, 'is_fixture' => $fixture, 'imported_at' => now()]);
            $ids = [];
            foreach (['region' => Region::class, 'province' => Province::class, 'lgu' => Lgu::class, 'barangay' => Barangay::class] as $level => $model) {
                $levelRows = array_filter($rows, fn ($r) => $r['level'] === $level);
                $codes = array_column($levelRows, 'psgc_code');
                $this->require(! $model::query()->whereNotIn('psgc_code', $codes)->exists(), 'A new release cannot silently remove existing geography.');
                foreach ($levelRows as $row) {
                    $data = ['name' => $row['name'], 'geography_import_id' => $import->id];
                    $parent = match ($level) {
                        'province' => 'region_id', 'lgu' => 'province_id', 'barangay' => 'lgu_id', default => null
                    };
                    if ($parent) {
                        $data[$parent] = $ids[$row['parent_code']];
                    }
                    if ($level === 'lgu') {
                        $data['classification'] = $row['classification'];
                        $data['independent_admin_status'] = $row['independent_admin_status'] === '1';
                    }
                    $record = $model::query()->where('psgc_code', $row['psgc_code'])->first();
                    $this->require(! $record || ! $parent || (int) $record->getAttribute($parent) === ($ids[$row['parent_code']] ?? null), 'Reparenting requires a reviewed migration.');
                    $record = $model::query()->updateOrCreate(['psgc_code' => $row['psgc_code']], $data);
                    $ids[$row['psgc_code']] = $record->id;
                }
            }

            return ['import' => $import, 'created' => true];
        });
    }

    private function require(bool $condition, string $message): void
    {
        if (! $condition) {
            throw ValidationException::withMessages(['csv' => $message]);
        }
    }
}
