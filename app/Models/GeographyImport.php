<?php

namespace App\Models;

use Database\Factories\GeographyImportFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon $release_date
 * @property string $source_url
 * @property string $checksum
 * @property array<string, int> $row_counts
 * @property bool $is_fixture
 * @property Carbon $imported_at
 */
class GeographyImport extends Model
{
    /** @use HasFactory<GeographyImportFactory> */
    use HasFactory;

    protected $fillable = ['release_date', 'source_url', 'checksum', 'row_counts', 'is_fixture', 'imported_at'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['release_date' => 'date', 'row_counts' => 'array', 'is_fixture' => 'boolean', 'imported_at' => 'datetime'];
    }
}
