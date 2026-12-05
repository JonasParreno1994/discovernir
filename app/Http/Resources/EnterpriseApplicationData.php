<?php

namespace App\Http\Resources;

use App\Models\EnterpriseApplication;

class EnterpriseApplicationData
{
    /** @return array<string, mixed> */
    public static function summary(EnterpriseApplication $application): array
    {
        return [
            ...$application->only(['reference', 'trade_name', 'establishment_type', 'is_example']),
            'status' => $application->status->value, 'lgu' => $application->lgu->name, 'province' => $application->lgu->province->name,
            'created_at' => $application->created_at->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    public static function fields(EnterpriseApplication $application): array
    {
        return [...self::summary($application), ...$application->only([
            'version', 'category_id', 'lgu_id', 'barangay_id', 'legal_name', 'address', 'latitude', 'longitude', 'business_phone', 'business_email',
            'representative_name', 'representative_position', 'representative_phone', 'submission_email', 'permit_number', 'accreditation_number',
        ]),
            'barangay' => $application->barangay->name, 'category' => $application->category->name,
            'permit_expires_on' => $application->permit_expires_on?->toDateString(), 'has_permit' => (bool) $application->permit_path,
            'accreditation_expires_on' => $application->accreditation_expires_on?->toDateString(), 'has_authorization' => (bool) $application->authorization_path,
            'has_directory_link' => $application->directory_listing_id !== null,
        ];
    }
}
