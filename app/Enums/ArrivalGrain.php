<?php

namespace App\Enums;

enum ArrivalGrain: string
{
    case Daily = 'daily';
    case Monthly = 'monthly';
    case Annual = 'annual';
}
