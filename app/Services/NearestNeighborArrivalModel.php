<?php

namespace App\Services;

/**
 * @phpstan-type Sample array{inputs: list<float|int>, residual: int, month?: string}
 * @phpstan-type Explanation array{prediction: int, baseline: int|float, adjustment: float, inputs: list<int|float>, ranges: list<int|float>, neighbors: list<array{month: string|null, inputs: list<int|float>, residual: int, distance: int|float}>}
 */
class NearestNeighborArrivalModel
{
    public const VERSION = 'knn-residual-3-v1';

    /**
     * @param  non-empty-list<Sample>  $training
     * @param  list<float|int>  $inputs
     */
    public function predict(array $training, array $inputs): int
    {
        return $this->explain($training, $inputs)['prediction'];
    }

    /**
     * @param  non-empty-list<Sample>  $training
     * @param  list<float|int>  $inputs
     * @return Explanation
     */
    public function explain(array $training, array $inputs): array
    {
        $ranges = [];
        foreach ($inputs as $column => $value) {
            $min = $max = $training[0]['inputs'][$column];
            foreach ($training as $sample) {
                $min = min($min, $sample['inputs'][$column]);
                $max = max($max, $sample['inputs'][$column]);
            }
            $ranges[] = $max - $min;
        }

        $neighbors = [];
        foreach ($training as $sample) {
            $distance = 0;
            foreach ($inputs as $column => $value) {
                if ($ranges[$column] > 0) {
                    $distance += (($value - $sample['inputs'][$column]) / $ranges[$column]) ** 2;
                }
            }
            $neighbors[] = [
                'month' => $sample['month'] ?? null, 'inputs' => $sample['inputs'],
                'residual' => $sample['residual'], 'distance' => $distance,
            ];
        }
        usort($neighbors, fn ($left, $right) => $left['distance'] <=> $right['distance']);
        $selected = array_slice($neighbors, 0, 3);
        $adjustment = array_sum(array_column($selected, 'residual')) / 3.0;

        return [
            'prediction' => max(0, (int) round($inputs[0] + $adjustment)),
            'baseline' => $inputs[0], 'adjustment' => $adjustment, 'inputs' => $inputs,
            'ranges' => $ranges, 'neighbors' => $selected,
        ];
    }
}
