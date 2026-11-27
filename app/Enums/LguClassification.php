<?php

namespace App\Enums;

enum LguClassification: string
{
    case Municipality = 'municipality';
    case ComponentCity = 'component_city';
    case HighlyUrbanizedCity = 'highly_urbanized_city';
    case IndependentComponentCity = 'independent_component_city';
}
