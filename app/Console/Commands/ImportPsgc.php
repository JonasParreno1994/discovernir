<?php

namespace App\Console\Commands;

use App\Services\PsgcImporter;
use Illuminate\Console\Command;
use Illuminate\Validation\ValidationException;

class ImportPsgc extends Command
{
    protected $signature = 'nir:import-psgc {file} {--release=} {--source=} {--fixture : Testing environment only}';

    protected $description = 'Validate and atomically import a normalized official NIR PSGC release';

    public function handle(PsgcImporter $importer): int
    {
        try {
            $result = $importer->import((string) $this->argument('file'), (string) $this->option('release'), (string) $this->option('source'), (bool) $this->option('fixture'));
        } catch (ValidationException $exception) {
            foreach ($exception->errors() as $messages) {
                foreach ($messages as $message) {
                    $this->error($message);
                }
            }

            return self::FAILURE;
        }
        $this->info($result['created'] ? 'Release imported. Geography does not activate participation.' : 'Identical release already imported; no changes.');
        $this->line(json_encode($result['import']->row_counts, JSON_THROW_ON_ERROR));

        return self::SUCCESS;
    }
}
