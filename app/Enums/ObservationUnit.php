<?php

namespace App\Enums;

enum ObservationUnit: string
{
    case UniqueVisitors = 'unique_visitors';
    case Visits = 'visits';
    case AccommodationCheckins = 'accommodation_checkins';
    case OvernightGuests = 'overnight_guests';
    case Tickets = 'tickets';
}
