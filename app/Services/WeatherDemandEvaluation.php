<?php

namespace App\Services;

use App\Models\ArrivalObservation;
use Carbon\CarbonImmutable;

/**
 * @phpstan-type Scores array{mae: float, rmse: float, wape: float|null}
 *
 * @phpstan-import-type Explanation from NearestNeighborArrivalModel
 *
 * @phpstan-type WeatherComparison array{
 *     evaluatedMonths: int, weatherCoveredMonths: int, eligibleMonths: int,
 *     seasonal: Scores|null, arrivalsOnly: Scores|null, withWeather: Scores|null,
 *     months: list<array{month: string, source: string, actual: int, seasonal: int, arrivalsOnly: int, withWeather: int}>
 * }
 */
class WeatherDemandEvaluation
{
    public const SEASON_MONTHS = 12;

    public const HOLDOUT_START = 24;

    private const MIN_TRAINING = 6;

    public function __construct(private MonthlyWeatherArchive $archive, private NearestNeighborArrivalModel $model) {}

    /**
     * @param  non-empty-list<ArrivalObservation>  $records
     * @return array{
     *     comparison: WeatherComparison,
     *     seasonalErrors: list<int>, seasonal: int|null, arrivalsOnly: int|null, withWeather: int|null,
     *     arrivalsTraining: int, weatherTraining: int, weatherSource: string|null, weatherRecordIds: list<int>,
     *     explanations: array{arrivalsOnly: Explanation|null, withWeather: Explanation|null},
     *     weatherLimitation: string|null
     * }
     */
    public function run(int $lguId, array $records, CarbonImmutable $target): array
    {
        $history = $this->archive->history($lguId, $records[0]->period_start, $target);
        $samples = [];
        $months = [];
        $covered = 0;
        $seasonalErrors = [];
        $usedWeather = [];
        $seasonal = $arrivalsOnly = $withWeather = $weatherSource = null;
        $arrivalsTraining = $weatherTraining = 0;
        $arrivalsExplanation = $weatherExplanation = $weatherLimitation = null;
        for ($index = self::SEASON_MONTHS; $index <= count($records); $index++) {
            $actual = $records[$index] ?? null;
            $cutoff = $actual?->period_start->shiftTimezone('Asia/Manila') ?? $target;
            $prior = $records[$index - self::SEASON_MONTHS];
            $features = $this->archive->features($history, $cutoff);
            $holdout = $actual !== null && $index >= self::HOLDOUT_START;
            if ($holdout && $features !== []) {
                $covered++;
            }
            if (! $prior->reviewed_at?->lessThanOrEqualTo($cutoff)) {
                continue;
            }

            $training = array_values(array_filter($samples, fn ($row) => $row['verified']?->lessThanOrEqualTo($cutoff) ?? false));
            $pair = $this->matchedTraining($training, $features);
            if ($actual === null) {
                $seasonal = $prior->value;
                $arrivalsTraining = count($training);
                if ($arrivalsTraining >= self::MIN_TRAINING) {
                    $arrivalsExplanation = $this->model->explain($training, [$prior->value]);
                    $arrivalsOnly = $arrivalsExplanation['prediction'];
                }
                if ($pair !== null) {
                    $weatherSource = $pair['source'];
                    $weatherTraining = count($pair['training']);
                    $weatherExplanation = $this->model->explain($pair['training'], [$prior->value, ...$pair['inputs']]);
                    $withWeather = $weatherExplanation['prediction'];
                    array_push($usedWeather, ...$pair['ids']);
                } else {
                    $weatherLimitation = $features === [] ? 'No matching observed and forecast weather was available at the cutoff.'
                        : 'Fewer than six eligible training months had comparable weather from the same source.';
                }
            } elseif ($holdout && $actual->reviewed_at?->lessThanOrEqualTo($target)) {
                $seasonalErrors[] = abs($actual->value - $prior->value);
                if ($pair !== null) {
                    $months[] = [
                        'month' => $cutoff->format('Y-m'), 'source' => $pair['source'], 'actual' => $actual->value, 'seasonal' => $prior->value,
                        'arrivalsOnly' => $this->model->predict($pair['training'], [$prior->value]),
                        'withWeather' => $this->model->predict($pair['training'], [$prior->value, ...$pair['inputs']]),
                    ];
                    array_push($usedWeather, ...$pair['ids']);
                }
            }
            if ($actual !== null) {
                $samples[] = ['inputs' => [$prior->value], 'residual' => $actual->value - $prior->value,
                    'verified' => $actual->reviewed_at, 'features' => $features, 'month' => $cutoff->format('Y-m')];
            }
        }

        return [
            'comparison' => [
                'evaluatedMonths' => count($records) - self::HOLDOUT_START,
                'weatherCoveredMonths' => $covered, 'eligibleMonths' => count($months),
                'seasonal' => $this->scores($months, 'seasonal'),
                'arrivalsOnly' => $this->scores($months, 'arrivalsOnly'),
                'withWeather' => $this->scores($months, 'withWeather'),
                'months' => $months,
            ],
            'seasonalErrors' => $seasonalErrors, 'seasonal' => $seasonal, 'arrivalsOnly' => $arrivalsOnly, 'withWeather' => $withWeather,
            'arrivalsTraining' => $arrivalsTraining, 'weatherTraining' => $weatherTraining, 'weatherSource' => $weatherSource,
            'weatherRecordIds' => array_values(array_unique($usedWeather)),
            'explanations' => ['arrivalsOnly' => $arrivalsExplanation, 'withWeather' => $weatherExplanation],
            'weatherLimitation' => $weatherLimitation,
        ];
    }

    /**
     * @param  list<array{inputs: list<int>, residual: int, month: string, verified: CarbonImmutable|null, features: array<string, array{values: list<float>, ids: list<int>}>}>  $training
     * @param  array<string, array{values: list<float>, ids: list<int>}>  $features
     * @return array{source: string, inputs: list<float>, ids: list<int>, training: non-empty-list<array{inputs: list<float|int>, residual: int, month: string}>}|null
     */
    private function matchedTraining(array $training, array $features): ?array
    {
        $best = null;
        $bestCount = self::MIN_TRAINING - 1;
        foreach ($features as $source => $target) {
            $matched = [];
            $ids = $target['ids'];
            foreach ($training as $row) {
                $weather = $row['features'][$source] ?? null;
                if ($weather !== null) {
                    $matched[] = ['inputs' => [...$row['inputs'], ...$weather['values']], 'residual' => $row['residual'], 'month' => $row['month']];
                    array_push($ids, ...$weather['ids']);
                }
            }
            if ($matched !== [] && count($matched) > $bestCount) {
                $bestCount = count($matched);
                $best = ['source' => (string) $source, 'inputs' => $target['values'], 'ids' => $ids, 'training' => $matched];
            }
        }

        return $best;
    }

    /**
     * @param  list<array{month: string, source: string, actual: int, seasonal: int, arrivalsOnly: int, withWeather: int}>  $months
     * @param  'seasonal'|'arrivalsOnly'|'withWeather'  $prediction
     * @return Scores|null
     */
    private function scores(array $months, string $prediction): ?array
    {
        if ($months === []) {
            return null;
        }
        $errors = array_map(fn ($row) => abs($row['actual'] - $row[$prediction]), $months);
        $actual = array_sum(array_column($months, 'actual'));

        return [
            'mae' => array_sum($errors) / count($errors),
            'rmse' => sqrt(array_sum(array_map(fn (int $error) => $error ** 2, $errors)) / count($errors)),
            'wape' => $actual > 0 ? array_sum($errors) / $actual : null,
        ];
    }
}
