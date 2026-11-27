<?php

namespace App\Console\Commands;

use App\Models\CatalogListing;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Throwable;

class PurgeCatalogMedia extends Command
{
    protected $signature = 'nir:purge-catalog-media {--dry-run : Count remaining archived photo files without deleting them}';

    protected $description = 'Retry removal of private photos belonging only to archived catalog listings';

    public function handle(): int
    {
        $files = 0;
        $failures = 0;
        CatalogListing::onlyTrashed()->with('media')->chunkById(100, function ($listings) use (&$files, &$failures) {
            foreach ($listings as $listing) {
                foreach ($listing->media as $media) {
                    try {
                        if (! Storage::disk('catalog')->exists($media->path)) {
                            continue;
                        }
                        $files++;
                        if (! $this->option('dry-run') && ! Storage::disk('catalog')->delete($media->path)) {
                            $failures++;
                        }
                    } catch (Throwable $exception) {
                        $failures++;
                        report($exception);
                    }
                }
            }
        });
        $this->info(($this->option('dry-run') ? 'Archived photo files found: ' : 'Archived photo files processed: ').$files);
        if ($failures > 0) {
            $this->error('Some files could not be removed. Check private operator logs and retry.');

            return self::FAILURE;
        }

        return self::SUCCESS;
    }
}
