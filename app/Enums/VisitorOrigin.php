<?php

namespace App\Enums;

enum VisitorOrigin: string
{
    case All = 'all';
    case Domestic = 'domestic';
    case International = 'international';
}
