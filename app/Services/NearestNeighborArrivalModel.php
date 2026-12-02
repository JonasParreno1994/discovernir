<?php

namespace App\Services;

class NearestNeighborArrivalModel
{
    public const VERSION = 'knn-residual-3-v1';

    /**
     * @param  non-empty-list<array{inputs: list<float|int>, residual: int}>  $training
     * @param  list<float|int>  $inputs
     */
    public function predict(array $training, array $inputs): int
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
}
