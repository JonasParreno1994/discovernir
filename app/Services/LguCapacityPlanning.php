<?php

namespace App\Services;

use App\Models\Organization;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class LguCapacityPlanning
{
    public const WARNING_PERCENT = 80;

    public function __construct(private Audit $audit) {}

    private function limits(Organization $office): Builder
    {
        return DB::table('lgu_monthly_visit_limits')->where('organization_id', $office->id);
    }

    public function save(Organization $office, string $month, int $visitLimit, string $sourceReference, User $actor): void
    {
        DB::transaction(function () use ($office, $month, $visitLimit, $sourceReference, $actor) {
            $limit = ['month' => $month, 'visit_limit' => $visitLimit, 'source_reference' => $sourceReference];
            $this->limits($office)->upsert([['organization_id' => $office->id, ...$limit]], ['organization_id', 'month'], ['visit_limit', 'source_reference']);
            $this->audit->record($actor, 'catalog.capacity_limit_saved', $office, $office->id, [...$limit, 'scope_confirmed' => true]);
        });
    }

    public function clear(Organization $office, string $month, User $actor): void
    {
        DB::transaction(function () use ($office, $month, $actor) {
            if ($this->limits($office)->where('month', $month)->delete()) {
                $this->audit->record($actor, 'catalog.capacity_limit_cleared', $office, $office->id, ['month' => $month]);
            }
        });
    }

    /**
     * @param  list<array{month: string, actual: int|null, forecast: int|null}>  $months
     * @return list<array{month: string, forecast: int|null, visitLimit: int|null, sourceReference: string|null, status: 'unassessed'|'at_or_above'|'approaching'|'below'}>
     */
    public function assess(Organization $office, CarbonImmutable $today, array $months): array
    {
        $limits = $this->limits($office)
            ->whereBetween('month', [$today->startOfMonth()->toDateString(), $today->endOfYear()->toDateString()])
            ->get()->keyBy('month');

        $currentMonth = $today->format('Y-m');
        $assessments = [];
        foreach ($months as ['month' => $month, 'forecast' => $forecast]) {
            if ($month < $currentMonth) {
                continue;
            }

            $limit = $limits->get($month.'-01');
            $visitLimit = $limit ? (int) $limit->visit_limit : null;
            $assessments[] = [
                'month' => $month,
                'forecast' => $forecast,
                'visitLimit' => $visitLimit,
                'sourceReference' => $limit?->source_reference,
                'status' => match (true) {
                    $visitLimit === null, $forecast === null => 'unassessed',
                    $forecast >= $visitLimit => 'at_or_above',
                    $forecast * 100 >= $visitLimit * self::WARNING_PERCENT => 'approaching',
                    default => 'below',
                },
            ];
        }

        return $assessments;
    }
}
