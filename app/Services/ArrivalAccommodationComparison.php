<?php

namespace App\Services;

use App\Models\ArrivalObservation;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class ArrivalAccommodationComparison
{
    public function __construct(private ArrivalAccess $access) {}

    /**
     * @param  list<ArrivalObservation>  $records
     * @return array{months: list<array{month: string, actual: int, seasonal: int, arrivalsOnly: int, withAccommodation: int}>, seasonalMae: float|null, arrivalsOnlyMae: float|null, withAccommodationMae: float|null}
     */
    public function run(int $lguId, array $records, int $initialMonths, int $seasonMonths): array
    {
        $history = DB::table('accommodation_history_records as records')
            ->join('accommodation_history_batches as batches', 'batches.id', '=', 'records.batch_id')
            ->join('organizations as establishments', 'establishments.id', '=', 'batches.establishment_id')
            ->where('establishments.lgu_id', $lguId)->where('batches.status', 'verified')
            ->whereIn('batches.organization_id', $this->access->reportingOffices()->where('lgu_id', $lguId)->select('id'))
            ->where('period_end', '>=', $records[0]->period_start->toDateString())
            ->where('period_start', '<=', $records[count($records) - 1]->period_start->toDateString())
            ->get(['records.*', 'batches.kind', 'batches.establishment_id', 'batches.reviewed_at']);

        $samples = [];
        $months = [];
        foreach (array_slice($records, $seasonMonths, preserve_keys: true) as $index => $record) {
            $cutoff = $record->period_start->shiftTimezone('Asia/Manila');
            $prior = $records[$index - $seasonMonths];
            if (! $prior->reviewed_at?->lessThanOrEqualTo($cutoff)) {
                continue;
            }

            $features = $this->features($history, $cutoff);
            if ($features === null) {
                continue;
            }

            [$panel, $accommodation] = $features;
            $inputs = [$prior->value, ...$accommodation];
            if ($index >= $initialMonths) {
                $training = array_values(array_filter($samples, fn ($sample) => $sample['panel'] === $panel
                    && $sample['verifiedAt']?->lessThanOrEqualTo($cutoff)));
                if (count($training) >= 6) {
                    $months[] = [
                        'month' => $cutoff->format('Y-m'),
                        'actual' => $record->value,
                        'seasonal' => $prior->value,
                        'arrivalsOnly' => $this->predict($training, [$prior->value]),
                        'withAccommodation' => $this->predict($training, $inputs),
                    ];
                }
            }
            $samples[] = ['panel' => $panel, 'inputs' => $inputs, 'residual' => $record->value - $prior->value,
                'verifiedAt' => $record->reviewed_at];
        }

        return [
            'months' => $months,
            'seasonalMae' => $this->mae($months, 'seasonal'),
            'arrivalsOnlyMae' => $this->mae($months, 'arrivalsOnly'),
            'withAccommodationMae' => $this->mae($months, 'withAccommodation'),
        ];
    }

    /**
     * @param  Collection<int, \stdClass>  $history
     * @return array{list<array-key>, list<float|int>}|null
     */
    private function features(Collection $history, CarbonImmutable $cutoff): ?array
    {
        $date = $cutoff->toDateString();
        $lagMonth = $cutoff->subMonths(2)->toDateString();
        $known = $history->filter(fn ($row) => $row->report_available_on < $date
            && ($row->historical_verified_on !== null
                ? $row->historical_verified_on < $date
                : ($row->reviewed_at !== null && CarbonImmutable::parse($row->reviewed_at)->lessThanOrEqualTo($cutoff))));
        $occupancy = $known->where('kind', 'occupancy')->where('period_start', $lagMonth)
            ->where('available_room_nights', '>', 0)->keyBy('establishment_id')->sortKeys();
        $inventory = $known->where('kind', 'inventory')->where('period_start', '<=', $date)
            ->where('period_end', '>=', $date)->groupBy('establishment_id');
        $covered = $occupancy->intersectByKeys($inventory);
        if ($covered->isEmpty()) {
            return null;
        }

        $rooms = 0;
        $capacity = 0;
        foreach ($covered->keys() as $id) {
            foreach ($inventory[$id] as $row) {
                $rooms += $row->room_count;
                $capacity += $row->room_count * $row->max_guests_per_room;
            }
        }

        return [array_values($covered->keys()->all()), [
            $covered->sum('occupied_room_nights') / $covered->sum('available_room_nights'), $rooms, $capacity,
        ]];
    }

    /**
     * @param  non-empty-list<array{inputs: list<float|int>, residual: int, panel: list<array-key>, verifiedAt: CarbonImmutable|null}>  $training
     * @param  list<float|int>  $inputs
     */
    private function predict(array $training, array $inputs): int
    {
        $ranges = [];
        foreach ($inputs as $column => $value) {
            $min = $max = $training[0]['inputs'][$column];
            foreach ($training as $sample) {
                $min = min($min, $sample['inputs'][$column]);
                $max = max($max, $sample['inputs'][$column]);
            }
            $ranges[$column] = $max - $min;
        }

        $neighbors = [];
        foreach ($training as $sample) {
            $distance = 0;
            foreach ($inputs as $column => $value) {
                if ($ranges[$column] > 0) {
                    $distance += (($value - $sample['inputs'][$column]) / $ranges[$column]) ** 2;
                }
            }
            $neighbors[] = ['distance' => $distance, 'residual' => $sample['residual']];
        }
        usort($neighbors, fn ($left, $right) => $left['distance'] <=> $right['distance']);
        $adjustment = array_sum(array_column(array_slice($neighbors, 0, 3), 'residual')) / 3;

        return max(0, (int) round($inputs[0] + $adjustment));
    }

    /**
     * @param  list<array{actual: int, seasonal: int, arrivalsOnly: int, withAccommodation: int, month: string}>  $months
     * @param  'seasonal'|'arrivalsOnly'|'withAccommodation'  $prediction
     */
    private function mae(array $months, string $prediction): ?float
    {
        if ($months === []) {
            return null;
        }

        return array_sum(array_map(fn ($month) => abs($month['actual'] - $month[$prediction]), $months)) / count($months);
    }
}
