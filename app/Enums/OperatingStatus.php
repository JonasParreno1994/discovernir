<?php

namespace App\Enums;

enum OperatingStatus: string
{
    case Open = 'open';
    case TemporarilyClosed = 'temporarily_closed';
    case PermanentlyClosed = 'permanently_closed';
    case Seasonal = 'seasonal';
}
