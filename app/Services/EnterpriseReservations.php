<?php

namespace App\Services;

use App\Enums\AccountStatus;
use App\Enums\EnterpriseApplicationStatus;
use App\Enums\OperatingStatus;
use App\Models\CatalogListing;
use App\Models\EnterpriseOffer;
use App\Models\EnterpriseReservation;
use App\Models\Organization;
use App\Models\TouristProfile;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class EnterpriseReservations
{
    public function __construct(private OrganizationContext $context) {}

    public function owner(): Organization
    {
        abort_unless($this->context->hasEnterpriseApplicationApproval(), 403);

        return $this->context->membership()->organization;
    }

    public function pendingCount(int $organizationId): int
    {
        return EnterpriseReservation::query()->forEnterprise($organizationId)->where('status', 'pending')->count();
    }

    public function listingOrganization(CatalogListing $listing): ?Organization
    {
        if (in_array($listing->publishedRevision?->data['operating_status'] ?? null, [OperatingStatus::TemporarilyClosed->value, OperatingStatus::PermanentlyClosed->value], true)) {
            return null;
        }

        return $listing->approvedEnterpriseOrganization();
    }

    /** @return Collection<int, EnterpriseOffer> */
    public static function publicOffers(Organization $organization): Collection
    {
        return EnterpriseOffer::query()->where('organization_id', $organization->id)
            ->where('is_active', true)->with('photos:id,enterprise_offer_id')->orderBy('name')->get(EnterpriseOffer::DETAILS);
    }

    /** @param  array<string, mixed>  $data */
    public function saveOffer(Organization $organization, array $data, ?EnterpriseOffer $offer = null): void
    {
        $photos = array_map(fn ($file) => PageImage::encode($file, 'photos'), $data['photos'] ?? []);
        $remove = $data['remove_photos'] ?? [];
        $data = Arr::except($data, ['photos', 'remove_photos']);

        DB::transaction(function () use ($organization, $data, $offer, $photos, $remove) {
            $this->lockOrganization($organization->id);
            if ($offer) {
                $offer = EnterpriseOffer::query()->where('organization_id', $organization->id)->lockForUpdate()->findOrFail($offer->id);
                $today = today('Asia/Manila')->toDateString();
                $future = $offer->reservations()->where('status', 'confirmed')->where('ends_on', '>', $today);
                if ($data['kind'] !== $offer->kind && $offer->reservations()->where('status', 'pending')->exists()) {
                    throw ValidationException::withMessages(['kind' => 'Resolve pending requests before changing the reservation type.']);
                }
                if ($data['units'] < $offer->units && ($last = $future->max('ends_on'))
                    && $this->peakUnits($offer, $today, $last) > $data['units']) {
                    throw ValidationException::withMessages(['units' => 'The available units cannot be lower than your confirmed reservations.']);
                }
                $offer->update($data);
            } else {
                $offer = EnterpriseOffer::create([...$data, 'organization_id' => $organization->id]);
            }

            if ($remove !== []) {
                $offer->photos()->whereKey($remove)->delete();
            }
            if ($photos !== []) {
                if ($offer->photos()->count() + count($photos) > EnterpriseOffer::PHOTO_LIMIT) {
                    throw ValidationException::withMessages(['photos' => 'An offer can have up to '.EnterpriseOffer::PHOTO_LIMIT.' photos.']);
                }
                $offer->photos()->createMany(array_map(fn ($jpeg) => ['jpeg' => $jpeg], $photos));
            }
        });
    }

    public function deleteOffer(Organization $organization, EnterpriseOffer $offer): void
    {
        DB::transaction(function () use ($organization, $offer) {
            $this->lockOrganization($organization->id);
            $offer = EnterpriseOffer::query()->where('organization_id', $organization->id)->lockForUpdate()->findOrFail($offer->id);
            if ($offer->reservations()->exists()) {
                throw ValidationException::withMessages(['offer' => 'This offer has reservation history. Pause it in Edit to stop taking new requests.']);
            }

            $offer->delete();
        });
    }

    /** @param  array<string, mixed>  $data */
    public function reserve(Organization $organization, TouristProfile $tourist, array $data): void
    {
        DB::transaction(function () use ($organization, $tourist, $data) {
            $this->lockOrganization($organization->id);
            $offer = EnterpriseOffer::query()->where('organization_id', $organization->id)
                ->where('is_active', true)->whereKey($data['offer_id'])->lockForUpdate()->firstOrFail();
            $start = Carbon::parse($data['starts_on'], 'Asia/Manila');
            $end = $offer->kind === 'day_use' ? $start->copy()->addDay() : Carbon::parse($data['ends_on'] ?? $data['starts_on'], 'Asia/Manila');
            $days = (int) $start->diffInDays($end, false);
            if ($days < 1) {
                throw ValidationException::withMessages(['ends_on' => 'Choose a checkout date after arrival.']);
            }
            if ($data['guests'] > $data['units'] * $offer->capacity) {
                throw ValidationException::withMessages(['guests' => 'The selected units cannot accommodate this group.']);
            }
            $dates = ['starts_on' => $start->toDateString(), 'ends_on' => $end->toDateString()];
            if ($offer->reservations()->where('tourist_profile_id', $tourist->id)->where($dates)->whereIn('status', ['pending', 'confirmed'])->exists()) {
                throw ValidationException::withMessages(['starts_on' => 'You already have a reservation for this offer and dates.']);
            }
            $this->assertCapacity($offer, $dates['starts_on'], $dates['ends_on'], (int) $data['units']);
            $total = bcmul($offer->price, (string) ($days * $data['units']), 2);
            if (bccomp($total, '9999999999999.99', 2) === 1) {
                throw ValidationException::withMessages(['ends_on' => 'The total is too high. Choose a shorter stay.']);
            }
            $offer->reservations()->create([...$dates,
                'reference' => (string) Str::ulid(), 'tourist_profile_id' => $tourist->id,
                'units' => $data['units'], 'guests' => $data['guests'], 'offer_name' => $offer->name, 'offer_kind' => $offer->kind,
                'unit_price' => $offer->price, 'total' => $total, 'status' => 'pending',
            ]);
        });
    }

    public function decide(Organization $organization, EnterpriseReservation $reservation, string $decision): void
    {
        DB::transaction(function () use ($organization, $reservation, $decision) {
            $this->lockOrganization($organization->id);
            $offer = EnterpriseOffer::query()->where('organization_id', $organization->id)->lockForUpdate()->findOrFail($reservation->enterprise_offer_id);
            $reservation = $offer->reservations()->lockForUpdate()->findOrFail($reservation->id);
            $allowed = match ($reservation->status) {
                'pending' => ['confirmed', 'declined'],
                'confirmed' => ['cancelled'],
                default => [],
            };
            if (! in_array($decision, $allowed, true)) {
                throw ValidationException::withMessages(['status' => 'This reservation no longer accepts that decision.']);
            }
            if ($decision === 'confirmed') {
                if (! $offer->is_active || $reservation->tourist?->user?->status !== AccountStatus::Active || $reservation->starts_on->toDateString() < today('Asia/Manila')->toDateString()
                    || $reservation->guests > $reservation->units * $offer->capacity) {
                    throw ValidationException::withMessages(['status' => 'The offer, dates, guest account, or capacity no longer allows confirmation.']);
                }
                $this->assertCapacity($offer, $reservation->starts_on->toDateString(), $reservation->ends_on->toDateString(), $reservation->units);
            }
            $reservation->update(['status' => $decision]);
        });
    }

    public function cancel(TouristProfile $tourist, EnterpriseReservation $reservation): void
    {
        DB::transaction(function () use ($tourist, $reservation) {
            EnterpriseOffer::query()->lockForUpdate()->findOrFail($reservation->enterprise_offer_id);
            $reservation = EnterpriseReservation::query()->where('tourist_profile_id', $tourist->id)->lockForUpdate()->findOrFail($reservation->id);
            if (! $reservation->canBeCancelledByTourist(today('Asia/Manila')->toDateString())) {
                throw ValidationException::withMessages(['status' => 'This reservation can no longer be cancelled online.']);
            }
            $reservation->update(['status' => 'cancelled']);
        });
    }

    private function lockOrganization(int $id): void
    {
        Organization::query()->available()->whereHas('enterpriseApplication', fn ($query) => $query
            ->where('status', EnterpriseApplicationStatus::Approved))->lockForUpdate()->findOrFail($id);
    }

    private function assertCapacity(EnterpriseOffer $offer, string $start, string $end, int $units): void
    {
        if ($this->peakUnits($offer, $start, $end) + $units > $offer->units) {
            throw ValidationException::withMessages(['units' => 'There are not enough units available for all of those dates.']);
        }
    }

    private function peakUnits(EnterpriseOffer $offer, string $start, string $end): int
    {
        $changes = [];
        foreach ($offer->reservations()->where('status', 'confirmed')->where('starts_on', '<', $end)->where('ends_on', '>', $start)
            ->get(['starts_on', 'ends_on', 'units']) as $reservation) {
            $from = max($start, $reservation->starts_on->toDateString());
            $until = min($end, $reservation->ends_on->toDateString());
            $changes[$from] = ($changes[$from] ?? 0) + $reservation->units;
            $changes[$until] = ($changes[$until] ?? 0) - $reservation->units;
        }
        ksort($changes);
        $used = $peak = 0;
        foreach ($changes as $change) {
            $used += $change;
            $peak = max($peak, $used);
        }

        return $peak;
    }
}
