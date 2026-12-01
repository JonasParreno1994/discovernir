<?php

namespace App\Enums;

enum LguTourismEntryKind: string
{
    case Activity = 'activity';
    case Fiesta = 'fiesta';
    case Festival = 'festival';
    case Event = 'event';
    case Product = 'product';

    public function label(): string
    {
        return ucfirst($this->value);
    }
}
