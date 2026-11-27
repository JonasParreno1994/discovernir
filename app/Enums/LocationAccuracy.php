<?php

namespace App\Enums;

enum LocationAccuracy: string
{
    case Approximate = 'approximate';
    case Gps = 'gps';
    case Surveyed = 'surveyed';
}
