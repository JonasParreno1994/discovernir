<?php

use App\Models\Barangay;
use App\Models\GeographyImport;
use App\Models\Lgu;
use App\Models\Organization;
use App\Models\Region;
use App\Services\PsgcImporter;
use Illuminate\Validation\ValidationException;

function psgcFixture(string $extra = ''): string
{
    $file = tempnam(sys_get_temp_dir(), 'nir-psgc-');
    file_put_contents($file, "level,psgc_code,name,parent_code,classification,independent_admin_status\nregion,9900000000,Synthetic region,,,\nprovince,9901000000,Synthetic province,9900000000,,\nlgu,9901010000,Synthetic independent city,9901000000,highly_urbanized_city,1\nbarangay,9901010001,Synthetic barangay,9901010000,,\n".$extra);

    return $file;
}
test('PSGC fixture imports are atomic traceable idempotent and do not onboard LGUs', function () {
    $file = psgcFixture();
    try {
        $service = app(PsgcImporter::class);
        $result = $service->import($file, '2026-01-01', 'https://psa.gov.ph/synthetic-test', true);
        expect($result['created'])->toBeTrue()->and(Lgu::query()->sole()->independent_admin_status)->toBeTrue()->and(Organization::query()->count())->toBe(0);
        expect($result['import']->checksum)->toBe(hash_file('sha256', $file));
        expect($service->import($file, '2026-01-01', 'https://psa.gov.ph/synthetic-test', true)['created'])->toBeFalse();
        expect(GeographyImport::query()->count())->toBe(1);
    } finally {
        unlink($file);
    }
});
test('duplicate or numeric-truncated codes are rejected before writes', function () {
    $file = psgcFixture('lgu,9901010000,Synthetic duplicate,9901000000,municipality,0');
    try {
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test', true))->toThrow(ValidationException::class);
        expect(Region::query()->count())->toBe(0);
    } finally {
        unlink($file);
    }
});
test('official import requires the complete NIR totals and administrative structure', function () {
    $file = psgcFixture();
    try {
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test'))->toThrow(ValidationException::class);
        expect(GeographyImport::query()->count())->toBe(0);
    } finally {
        unlink($file);
    }
});
test('PSGC imports reject non PSA provenance and malformed parent hierarchy', function () {
    $file = psgcFixture();
    try {
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph.evil.test/test', true))->toThrow(ValidationException::class);
        file_put_contents($file, str_replace('Synthetic barangay,9901010000', 'Synthetic barangay,9900000000', file_get_contents($file)));
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test', true))->toThrow(ValidationException::class);
    } finally {
        unlink($file);
    }
});
test('an importer persistence failure rolls back all geography and provenance', function () {
    $file = psgcFixture();
    Barangay::creating(fn () => throw new RuntimeException('Synthetic storage failure'));
    try {
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test', true))->toThrow(RuntimeException::class);
        expect(Region::query()->count())->toBe(0)->and(GeographyImport::query()->count())->toBe(0);
    } finally {
        Barangay::flushEventListeners();
        unlink($file);
    }
});
test('an existing release cannot be silently replaced', function () {
    $file = psgcFixture();
    try {
        app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test', true);
        file_put_contents($file, str_replace('Synthetic region', 'Synthetic renamed region', file_get_contents($file)));
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test', true))->toThrow(ValidationException::class);
        expect(Region::query()->sole()->name)->toBe('Synthetic region');
    } finally {
        unlink($file);
    }
});

test('official registry import explicitly rejects incomplete NIR totals', function () {
    $file = psgcFixture();
    try {
        file_put_contents($file, str_replace('9900000000', '1800000000', file_get_contents($file)));
        try {
            app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test');
            $this->fail('Incomplete coverage was accepted.');
        } catch (ValidationException $exception) {
            expect($exception->errors()['csv'][0])->toContain('3 provinces, 19 cities, 44 municipalities');
        }
    } finally {
        unlink($file);
    }
});
test('fixture mode is unavailable outside the isolated testing environment', function () {
    $file = psgcFixture();
    app()->detectEnvironment(fn () => 'local');
    try {
        expect(fn () => app(PsgcImporter::class)->import($file, '2026-01-01', 'https://psa.gov.ph/test', true))->toThrow(ValidationException::class);
    } finally {
        app()->detectEnvironment(fn () => 'testing');
        unlink($file);
    }
});
test('newer releases retain organizations and require explicit review for hierarchy changes', function () {
    $file = psgcFixture();
    try {
        $service = app(PsgcImporter::class);
        $service->import($file, '2026-01-01', 'https://psa.gov.ph/test', true);
        $lgu = Lgu::query()->sole();
        $org = Organization::factory()->create(['lgu_id' => $lgu->id]);
        file_put_contents($file, str_replace('Synthetic independent city', 'Synthetic renamed independent city', file_get_contents($file)));
        $service->import($file, '2026-02-01', 'https://psa.gov.ph/test', true);
        expect($org->fresh()->lgu_id)->toBe($lgu->id)->and($lgu->fresh()->name)->toBe('Synthetic renamed independent city');
        expect(fn () => $service->import($file, '2025-01-01', 'https://psa.gov.ph/test', true))->toThrow(ValidationException::class);
    } finally {
        unlink($file);
    }
});
