<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property CarbonImmutable $cutoff_at
 * @property CarbonImmutable $target_month
 *
 * @phpstan-import-type Explanation from \App\Services\NearestNeighborArrivalModel
 *
 * @property array{
 *     unit: string|null, seasonal: int|null, arrivalsOnly: int|null, withWeather: int|null,
 *     arrivalsTraining: int, weatherTraining: int, weatherSource: string|null,
 *     uncertainty: array{lower: int, upper: int, sampleCount: int, level: int}|null,
 *     explanations?: array{arrivalsOnly: Explanation|null, withWeather: Explanation|null}|null,
 *     weatherLimitation?: string|null
 * } $result
 */
class DemandForecastRun extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['target_month' => 'immutable_date', 'cutoff_at' => 'immutable_datetime', 'result' => 'array'];
    }
}
