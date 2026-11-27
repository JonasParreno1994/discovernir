<?php

namespace Tests;

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Fortify\Features;
use LogicException;

abstract class TestCase extends BaseTestCase
{
    public function createApplication(): Application
    {
        $application = parent::createApplication();
        $connection = $application->make('db')->connection();

        self::requireIsolatedDatabase($connection->getDriverName(), $connection->getDatabaseName(), $application->environment());

        return $application;
    }

    public static function requireIsolatedDatabase(string $driver, string $database, string $environment): void
    {
        if ($environment !== 'testing' || $driver !== 'pgsql' || $database !== 'discovernir_test') {
            throw new LogicException('Tests require the isolated discovernir_test PostgreSQL database in the testing environment.');
        }
    }

    protected function skipUnlessFortifyHas(string $feature, ?string $message = null): void
    {
        if (! Features::enabled($feature)) {
            $this->markTestSkipped($message ?? "Fortify feature [{$feature}] is not enabled.");
        }
    }
}
