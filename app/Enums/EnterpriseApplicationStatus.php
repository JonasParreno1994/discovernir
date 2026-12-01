<?php

namespace App\Enums;

enum EnterpriseApplicationStatus: string
{
    case Pending = 'pending';
    case CorrectionsRequested = 'corrections_requested';
    case Verified = 'verified';
    case Approved = 'approved';
    case Rejected = 'rejected';
    case Suspended = 'suspended';
    case Cancelled = 'cancelled';

    /** @return array<string, self> */
    public function decisions(): array
    {
        return match ($this) {
            self::Pending => ['request_corrections' => self::CorrectionsRequested, 'verify' => self::Verified, 'reject' => self::Rejected],
            self::CorrectionsRequested => ['reject' => self::Rejected],
            self::Verified => ['request_corrections' => self::CorrectionsRequested, 'approve' => self::Approved, 'reject' => self::Rejected],
            self::Approved => ['suspend' => self::Suspended, 'cancel' => self::Cancelled],
            self::Suspended => ['reinstate' => self::Approved, 'cancel' => self::Cancelled],
            self::Rejected, self::Cancelled => [],
        };
    }
}
