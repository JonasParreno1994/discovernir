<?php

namespace App\Enums;

enum ObservationStatus: string
{
    case Draft = 'draft';
    case Submitted = 'submitted';
    case Verified = 'verified';
    case Rejected = 'rejected';
    case Corrected = 'corrected';
    case Voided = 'voided';
}
