<?php

namespace App\Console\Commands;

use App\Enums\CatalogKind;
use App\Models\CatalogCategory;
use App\Models\EnterpriseApplication;
use App\Models\Lgu;
use App\Models\User;
use App\Services\EnterpriseApplications;
use Illuminate\Console\Command;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SeedHinobaanEnterpriseExample extends Command
{
    private const REFERENCE = '01KATE00000000000000000001';

    protected $signature = 'nir:seed-hinobaan-enterprise-example';

    protected $description = 'Add a fictional Hinoba-an resort application to the local LGU review queue';

    public function handle(EnterpriseApplications $applications): int
    {
        if (! app()->environment('local')) {
            $this->error('The fictional resort can only be added to a local environment.');

            return self::FAILURE;
        }

        $example = EnterpriseApplication::query()->where('reference', self::REFERENCE)->first();
        if (! $example) {
            $lgu = Lgu::query()->where('psgc_code', '1804512000')->first();
            $barangay = $lgu?->barangays()->where('psgc_code', '1804512002')->first();
            $category = CatalogCategory::query()->where('kind', CatalogKind::Enterprise)->where('slug', 'accommodation')->where('is_active', true)->first();
            if (! $lgu || ! $barangay || ! $category) {
                $this->error('The local database needs the official Hinoba-an geography and the active Accommodation category.');

                return self::FAILURE;
            }

            $tempPath = tempnam(sys_get_temp_dir(), 'nir-permit-');
            throw_if($tempPath === false, RuntimeException::class, 'Could not create a temporary permit file.');
            try {
                file_put_contents($tempPath, $this->samplePermit());
                $example = DB::transaction(function () use ($applications, $lgu, $barangay, $category, $tempPath) {
                    DB::select('SELECT pg_advisory_xact_lock(1886304)');
                    $existing = EnterpriseApplication::query()->where('reference', self::REFERENCE)->first();
                    if ($existing) {
                        return $existing;
                    }
                    $user = User::create(['name' => 'Sample Resort Representative', 'email' => 'hinobaan-resort-sample@example.invalid', 'password' => Str::random(64)]);
                    $application = $applications->save($user, [
                        'lgu_id' => $lgu->id, 'barangay_id' => $barangay->id, 'category_id' => $category->id,
                        'legal_name' => 'Sample Coast Hospitality', 'trade_name' => 'Hinoba-an Coastal Haven Resort',
                        'establishment_type' => 'Resort', 'address' => 'Demo Coastal Road, Barangay Asia',
                        'business_email' => 'coastal-haven@example.invalid', 'representative_name' => $user->name,
                        'representative_position' => 'Resort manager', 'representative_phone' => '00000000000',
                        'permit_number' => 'DEMO-HIN-RESORT-001', 'permit_expires_on' => today()->addYear()->toDateString(),
                        'permit_document' => new UploadedFile($tempPath, 'sample-permit.pdf', 'application/pdf', test: true),
                    ]);
                    $application->update(['reference' => self::REFERENCE, 'is_example' => true]);

                    return $application;
                });
            } finally {
                unlink($tempPath);
            }
        }

        $this->info($example->trade_name.' · Hinoba-an, Negros Occidental');
        $this->line('Registration status: '.$example->status->value);
        $this->line(route('enterprise-reviews.show', $example));

        return self::SUCCESS;
    }

    private function samplePermit(): string
    {
        $text = "BT /F1 16 Tf 60 760 Td (FICTIONAL SAMPLE - NOT A VALID PERMIT) Tj\n"
            ."0 -28 Td (Hinoba-an Coastal Haven Resort) Tj\n"
            ."0 -28 Td (DEMO-HIN-RESORT-001) Tj ET\n";
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
            '<< /Length '.strlen($text)." >>\nstream\n".$text.'endstream',
        ];
        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $index => $object) {
            $offsets[] = strlen($pdf);
            $pdf .= ($index + 1)." 0 obj\n".$object."\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 6\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf."trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n".$xref."\n%%EOF\n";
    }
}
