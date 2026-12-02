<?php

namespace App\Events;

use App\Models\EnterpriseOffer;
use App\Models\EnterpriseReservation;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Tells the enterprise and the tourist that a reservation was created or changed status,
 * so their open pages refresh without polling. The payload carries no personal details;
 * pages reload their own authorized data.
 */
class ReservationUpdated implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable, InteractsWithSockets;

    public function __construct(
        public int $organizationId,
        public int $touristProfileId,
        public string $reference,
        public string $status,
    ) {}

    public static function forReservation(EnterpriseReservation $reservation): self
    {
        return new self(
            (int) EnterpriseOffer::query()->whereKey($reservation->enterprise_offer_id)->value('organization_id'),
            (int) $reservation->tourist_profile_id,
            $reservation->reference,
            $reservation->status,
        );
    }

    public static function enterpriseChannel(int $organizationId): string
    {
        return "enterprises.{$organizationId}.reservations";
    }

    public static function touristChannel(int $touristProfileId): string
    {
        return "tourists.{$touristProfileId}.reservations";
    }

    /** @return list<PrivateChannel> */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel(self::enterpriseChannel($this->organizationId)),
            new PrivateChannel(self::touristChannel($this->touristProfileId)),
        ];
    }

    public function broadcastAs(): string
    {
        return 'reservation.updated';
    }

    /** @return array{reference: string, status: string} */
    public function broadcastWith(): array
    {
        return ['reference' => $this->reference, 'status' => $this->status];
    }
}
