<?php

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

require dirname(__DIR__).'/vendor/autoload.php';

$app = require dirname(__DIR__).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

try {
    $connection = DB::connection()->getConfig();

    if (! is_array($connection) || ($connection['driver'] ?? null) !== 'pgsql') {
        throw new RuntimeException('The backup command requires PostgreSQL.');
    }

    $binDirectory = env('PG_BIN') ?: null;
    $finder = new ExecutableFinder;
    $dumpExecutable = $binDirectory ? $binDirectory.DIRECTORY_SEPARATOR.'pg_dump'.(PHP_OS_FAMILY === 'Windows' ? '.exe' : '') : $finder->find('pg_dump');

    if (! $dumpExecutable && PHP_OS_FAMILY === 'Windows') {
        $candidates = glob((getenv('ProgramFiles') ?: 'C:/Program Files').'/PostgreSQL/*/bin/pg_dump.exe') ?: [];
        usort($candidates, static fn (string $left, string $right): int => version_compare(basename(dirname(dirname($right))), basename(dirname(dirname($left)))));
        $dumpExecutable = $candidates[0] ?? null;
    }

    if (! $dumpExecutable || ! is_file($dumpExecutable)) {
        throw new RuntimeException('Install PostgreSQL client tools or set PG_BIN in .env.');
    }

    $restoreExecutable = dirname($dumpExecutable).DIRECTORY_SEPARATOR.'pg_restore'.(PHP_OS_FAMILY === 'Windows' ? '.exe' : '');
    $backupDirectory = base_path('.local/backups');

    if (! is_dir($backupDirectory) && ! mkdir($backupDirectory, 0700, true)) {
        throw new RuntimeException('Could not create the local backup directory.');
    }

    $archivePath = $backupDirectory.'/discover-nir-'.gmdate('Ymd-His').'-'.bin2hex(random_bytes(3)).'.dump';
    $process = new Process([
        $dumpExecutable, '--format=custom', '--no-owner', '--no-acl', '--file='.$archivePath,
    ], base_path(), [
        'PGHOST' => (string) ($connection['host'] ?? '127.0.0.1'),
        'PGPORT' => (string) ($connection['port'] ?? '5432'),
        'PGDATABASE' => (string) $connection['database'],
        'PGUSER' => (string) $connection['username'],
        'PGPASSWORD' => (string) $connection['password'],
    ]);
    $process->setTimeout(300);
    $process->run();

    if (! $process->isSuccessful()) {
        throw new RuntimeException('PostgreSQL backup failed. Check the connection and client/server compatibility.');
    }

    $verification = new Process([$restoreExecutable, '--list', $archivePath]);
    $verification->setTimeout(30);
    $verification->run();

    if (! $verification->isSuccessful()) {
        throw new RuntimeException('The archive was created but pg_restore could not read it.');
    }

    fwrite(STDOUT, 'Backup created and archive inventory verified: '.$archivePath.PHP_EOL);
    fwrite(STDOUT, 'A restore into an isolated database is still required to prove recoverability.'.PHP_EOL);
} catch (Throwable $exception) {
    fwrite(STDERR, 'Backup failed. Check PostgreSQL client tools, PG_BIN, connection settings, and backup directory permissions.'.PHP_EOL);
    exit(1);
}
