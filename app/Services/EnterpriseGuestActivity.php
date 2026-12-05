<?php

namespace App\Services;

use App\Models\TouristVisit;
use Illuminate\Database\Eloquent\Builder;

class EnterpriseGuestActivity
{
    /** @return Builder<TouristVisit> */
    public function dailyArrivals(int $organizationId): Builder
    {
        return TouristVisit::query()->where('organization_id', $organizationId)
            ->select('visit_date')->selectRaw('SUM(party_size) AS total')
            ->groupBy('visit_date')->orderByDesc('visit_date');
    }

    /** @return array{today: int, total: int, checkedIn: int} */
    public function totals(int $organizationId, string $date): array
    {
        $arrivals = TouristVisit::query()->where('organization_id', $organizationId)
            ->selectRaw('SUM(party_size) AS total, SUM(CASE WHEN visit_date = ? THEN party_size ELSE 0 END) AS today', [$date])
            ->selectRaw('SUM(CASE WHEN visit_type IS NOT NULL AND checked_out_at IS NULL THEN party_size ELSE 0 END) AS checked_in')
            ->first();

        return [
            'today' => (int) $arrivals?->getAttribute('today'),
            'total' => (int) $arrivals?->getAttribute('total'),
            'checkedIn' => (int) $arrivals?->getAttribute('checked_in'),
        ];
    }
}
