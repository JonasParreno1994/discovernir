<?php

namespace App\Services;

use App\Models\ArrivalObservation;
use App\Models\Organization;
use Carbon\CarbonImmutable;

class LguVisitForecast
{
    /** @return array{year: int, testData: bool, months: list<array{month: string, actual: int|null, forecast: int|null}>} */
    public function calendar(Organization $office, CarbonImmutable $today): array
    {
        $yearStart = $today->startOfYear();
        $currentMonth = $today->startOfMonth();
        $observations = ArrivalObservation::query()->verifiedMonthlyLgu('visits')
            ->where('organization_id', $office->id)->where('lgu_id', $office->lgu_id)
            ->where('period_start', '>=', $yearStart->subYear()->toDateString())
            ->where('period_end', '<', $currentMonth->toDateString())
            ->with('source:id,agency,document_ref,methodology,coverage')
            ->get(['period_start', 'value', 'source_id'])->toBase()
            ->groupBy(fn (ArrivalObservation $record) => $record->period_start->format('Y-m'));

        $months = [];
        $testData = false;
        for ($offset = 0; $offset < 12; $offset++) {
            $month = $yearStart->addMonths($offset);
            $completed = $month->lessThan($currentMonth);
            $sourceMonth = $completed ? $month : $month->subYear();
            $records = $observations->get($sourceMonth->format('Y-m'), collect());
            $record = $records->count() === 1 ? $records->first() : null;
            $value = $record?->value;
            $testData = $testData || ($record?->source?->isTestData() ?? false);
            $months[] = [
                'month' => $month->format('Y-m'),
                'actual' => $completed ? $value : null,
                'forecast' => $completed ? null : $value,
            ];
        }

        return ['year' => $yearStart->year, 'testData' => $testData, 'months' => $months];
    }
}
