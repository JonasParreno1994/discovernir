<?php

namespace App\Services;

use App\Models\ArrivalObservation;
use App\Models\DemandForecastRun;
use App\Models\Organization;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class DemandForecastRegistry
{
    public const VERSION = 'seasonal-naive-v1+'.NearestNeighborArrivalModel::VERSION.'+weather-v1';

    public function __construct(private ArrivalReadiness $readiness, private WeatherDemandEvaluation $evaluation) {}

    public function record(Organization $office, CarbonImmutable $cutoff): string
    {
        $lguId = (int) $office->lgu_id;
        $series = $this->readiness->scheduledSeries($office, 'visits', $cutoff);
        $records = $series['records'];
        $status = $series['status'];
        if (collect($records)->contains(fn (ArrivalObservation $row) => $row->source?->isTestData() ?? false)) {
            $status = 'test_data_only';
        }
        $evaluation = $status === 'ready' && $records !== [] ? $this->evaluation->run($lguId, $records, $cutoff) : null;
        if ($status === 'ready' && ($evaluation['seasonal'] ?? null) === null) {
            $status = 'seasonal_input_unavailable_at_cutoff';
        }
        $seasonal = $evaluation['seasonal'] ?? null;
        $unit = $records === [] ? null : $records[0]->metric()->firstOrFail(['id', 'unit'])->unit->value;
        $inputs = array_map(fn (ArrivalObservation $row) => [
            'id' => $row->id, 'value' => $row->value, 'month' => $row->period_start->toDateString(),
            'definition' => $row->metric_definition_id, 'protocol' => $row->source?->protocol_hash,
            'verifiedAt' => $row->reviewed_at?->toIso8601String(),
        ], $records);
        $weatherIds = $evaluation['weatherRecordIds'] ?? [];
        $result = [
            'unit' => $unit, 'horizonMonths' => 1,
            'seasonal' => $seasonal, 'arrivalsOnly' => $evaluation['arrivalsOnly'] ?? null, 'withWeather' => $evaluation['withWeather'] ?? null,
            'arrivalsTraining' => $evaluation['arrivalsTraining'] ?? 0, 'weatherTraining' => $evaluation['weatherTraining'] ?? 0,
            'weatherSource' => $evaluation['weatherSource'] ?? null,
            'weatherComparison' => $evaluation['comparison'] ?? null,
            'uncertainty' => $seasonal === null ? null : $this->uncertainty($seasonal, $evaluation['seasonalErrors'] ?? []),
            'arrivalInputs' => $inputs, 'weatherRecordIds' => $weatherIds,
            'explanations' => $evaluation['explanations'] ?? null,
            'weatherLimitation' => $evaluation['weatherLimitation'] ?? null,
        ];
        $digest = hash('sha256', json_encode([$cutoff->toIso8601String(), $status, $result], JSON_THROW_ON_ERROR));
        $now = CarbonImmutable::now('UTC');
        DB::table('demand_forecast_runs')->upsert([[
            'organization_id' => $office->id, 'lgu_id' => $lguId, 'metric' => 'visits',
            'target_month' => $cutoff->toDateString(), 'cutoff_at' => $cutoff->toIso8601String(),
            'model_version' => self::VERSION, 'dataset_version' => $digest, 'status' => $status,
            'result' => json_encode($result, JSON_THROW_ON_ERROR), 'created_at' => $now, 'updated_at' => $now->format('Y-m-d H:i:s.uP'),
        ]], ['organization_id', 'metric', 'target_month', 'model_version', 'dataset_version'], ['updated_at']);

        return $status;
    }

    /** @param Builder<Organization> $offices
     * @return list<array<string, mixed>>
     */
    public function recentRuns(Builder $offices, int $lguId, string $metric): array
    {
        $runs = DemandForecastRun::query()->where('lgu_id', $lguId)->where('metric', $metric)
            ->whereIn('organization_id', $offices->select('id'))->latest('updated_at')->orderByDesc('id')->limit(12)->get()
            ->map(fn (DemandForecastRun $run) => [
                'id' => $run->id, 'month' => $run->target_month->format('Y-m'), 'cutoff' => $run->cutoff_at->toIso8601String(),
                'modelVersion' => $run->model_version, 'datasetVersion' => $run->dataset_version, 'status' => $run->status,
                'unit' => $run->result['unit'], 'seasonal' => $run->result['seasonal'], 'arrivalsOnly' => $run->result['arrivalsOnly'],
                'withWeather' => $run->result['withWeather'], 'weatherSource' => $run->result['weatherSource'],
                'uncertainty' => $run->result['uncertainty'], 'sourceMonth' => $run->target_month->subYear()->format('Y-m'),
                'explanations' => $run->result['explanations'] ?? null, 'weatherLimitation' => $run->result['weatherLimitation'] ?? null,
            ]);

        return array_values($runs->all());
    }

    /**
     * @param  list<int>  $errors
     * @return array{lower: int, upper: int, sampleCount: int, level: int}|null
     */
    private function uncertainty(int $prediction, array $errors): ?array
    {
        $count = count($errors);
        if ($count < 10) {
            return null;
        }
        sort($errors, SORT_NUMERIC);
        $margin = $errors[(int) ceil(($count + 1) * 0.8) - 1];

        return ['lower' => max(0, $prediction - $margin), 'upper' => $prediction + $margin, 'sampleCount' => $count, 'level' => 80];
    }

    /** @return array{month: string, lower: int, upper: int, sampleCount: int, level: int}|null */
    public function dashboardRange(Organization $office, CarbonImmutable $month, ?int $forecast): ?array
    {
        if ($forecast === null) {
            return null;
        }
        $run = DemandForecastRun::query()->where('organization_id', $office->id)->where('lgu_id', $office->lgu_id)
            ->where('metric', 'visits')->where('target_month', $month->toDateString())
            ->latest('updated_at')->orderByDesc('id')->first();
        $range = $run?->result['uncertainty'];
        if ($range === null || $run->result['seasonal'] !== $forecast) {
            return null;
        }

        return ['month' => $month->format('Y-m'), ...$range];
    }
}
