<?php

namespace App\Services;

use App\Models\ArrivalObservation;
use Carbon\CarbonImmutable;

/** @phpstan-import-type WeatherComparison from WeatherDemandEvaluation */
class ArrivalPilotBacktest
{
    private const INITIAL_MONTHS = 24;

    private const SEASON_MONTHS = 12;

    public function __construct(
        private ArrivalReadiness $readiness,
        private ArrivalAccommodationComparison $comparison,
        private WeatherDemandEvaluation $weather,
    ) {}

    /**
     * @return array{
     *     lgu: string,
     *     metric: string,
     *     unit: string,
     *     testData: bool,
     *     mae: float|null,
     *     retrospectiveMae: float,
     *     availableAtCutoffCount: int,
     *     months: list<array{month: string, actual: int, predicted: int, error: int, availableAtCutoff: bool}>,
     *     nextMonth: string,
     *     nextPrediction: int,
     *     comparison: array{months: list<array{month: string, actual: int, seasonal: int, arrivalsOnly: int, withAccommodation: int}>, seasonalMae: float|null, arrivalsOnlyMae: float|null, withAccommodationMae: float|null},
     *     weather: WeatherComparison
     * }|null
     */
    public function run(string $metric, int $lguId): ?array
    {
        $series = $this->readiness->pilotSeries($metric, $lguId);
        if ($series === null) {
            return null;
        }

        $records = $series['records'];
        if ($records === []) {
            return null;
        }
        $definition = $records[0]->metric()->firstOrFail(['id', 'name', 'unit']);
        $months = [];
        $availableAtCutoffCount = 0;
        $cutoffErrorTotal = 0;
        foreach (array_slice($records, self::INITIAL_MONTHS, preserve_keys: true) as $index => $actual) {
            $prior = $records[$index - self::SEASON_MONTHS];
            $cutoff = $actual->period_start->shiftTimezone('Asia/Manila');
            $availableAtCutoff = $prior->reviewed_at?->lessThanOrEqualTo($cutoff) ?? false;
            $error = abs($actual->value - $prior->value);
            if ($availableAtCutoff) {
                $availableAtCutoffCount++;
                $cutoffErrorTotal += $error;
            }
            $months[] = [
                'month' => $actual->period_start->format('Y-m'),
                'actual' => $actual->value,
                'predicted' => $prior->value,
                'error' => $error,
                'availableAtCutoff' => $availableAtCutoff,
            ];
        }

        return [
            'lgu' => $series['lgu'],
            'metric' => $definition->name,
            'unit' => $definition->unit->value,
            'testData' => collect($records)->contains(fn (ArrivalObservation $row) => $row->source?->isTestData() ?? false),
            'mae' => $availableAtCutoffCount > 0 ? $cutoffErrorTotal / $availableAtCutoffCount : null,
            'retrospectiveMae' => array_sum(array_column($months, 'error')) / count($months),
            'availableAtCutoffCount' => $availableAtCutoffCount,
            'months' => $months,
            'nextMonth' => $records[count($records) - 1]->period_start->addMonth()->format('Y-m'),
            'nextPrediction' => $records[count($records) - self::SEASON_MONTHS]->value,
            'comparison' => $this->comparison->run($lguId, $records, self::INITIAL_MONTHS, self::SEASON_MONTHS),
            'weather' => $this->weather->run($lguId, $records, CarbonImmutable::today('Asia/Manila')->startOfMonth())['comparison'],
        ];
    }
}
