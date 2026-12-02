<?php

use App\Broadcasting\EnterpriseReservationsChannel;
use App\Broadcasting\TouristReservationsChannel;
use Illuminate\Support\Facades\Broadcast;

/*
| Private channels for live page updates. Each class mirrors the access rule of
| the page that listens, so a channel never reveals more than its page.
*/

Broadcast::channel('enterprises.{organization}.reservations', EnterpriseReservationsChannel::class);
Broadcast::channel('tourists.{touristProfile}.reservations', TouristReservationsChannel::class);
