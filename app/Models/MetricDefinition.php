<?php

namespace App\Models;

use App\Enums\ObservationUnit;
use Database\Factories\MetricDefinitionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * @property list<string> $reporting_units
 * @property ObservationUnit $unit
 */
class MetricDefinition extends Model
{
    /** @use HasFactory<MetricDefinitionFactory> */
    use HasFactory;

    protected $fillable = ['code', 'version', 'name', 'unit', 'aggregation_rule', 'definition', 'reporting_units'];

    /** @return array<string,string> */
    protected function casts(): array
    {
        return ['unit' => ObservationUnit::class, 'reporting_units' => 'array'];
    }
}
