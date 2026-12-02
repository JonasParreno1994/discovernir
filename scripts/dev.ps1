$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$localActivation = Join-Path $projectDirectory '.local/activate.ps1'

if (Test-Path -LiteralPath $localActivation) {
    . $localActivation
}

$phpCommand = Get-Command php -CommandType Application -ErrorAction Stop | Select-Object -First 1
$phpVersion = & $phpCommand.Source -r 'echo PHP_VERSION;'
if ($LASTEXITCODE -ne 0 -or [version]$phpVersion -lt [version]'8.4.1') {
    throw 'Development requires PHP 8.4.1 or newer. Activate a compatible PHP runtime before running composer dev.'
}

# The server, queue listener, Vite and Wayfinder all inherit this PHP runtime.
$phpDirectory = Split-Path -Parent $phpCommand.Source
$env:Path = "$phpDirectory;$env:Path"
# Composer exports its own PHP_BINARY; Laravel uses it for child processes.
$env:PHP_BINARY = $phpCommand.Source
Write-Output "Using PHP $phpVersion ($($phpCommand.Source))"

# Reads a value from .env the way Laravel does: the first definition wins.
function Get-DotEnvValue([string] $name) {
    $line = Get-Content -LiteralPath (Join-Path $projectDirectory '.env') -ErrorAction SilentlyContinue |
        Where-Object { $_ -match "^\s*$name\s*=" } | Select-Object -First 1
    if (-not $line) { return '' }
    return ($line -replace "^\s*$name\s*=\s*", '').Trim().Trim('"').Trim("'")
}

function Test-TcpPort([string] $hostName, [int] $port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $attempt = $client.BeginConnect($hostName, $port, $null, $null)
        return $attempt.AsyncWaitHandle.WaitOne(500) -and $client.Connected
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

Push-Location $projectDirectory
try {
    & powershell -NoProfile -ExecutionPolicy Bypass -File scripts/postgres.ps1 start
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the project database.' }

    $names = @('server', 'queue', 'vite')
    $colors = @('#93c5fd', '#c4b5fd', '#fdba74')
    $commands = @(
        'php artisan serve --host=127.0.0.1 --port=8001',
        'php artisan queue:listen --tries=1 --timeout=0',
        'corepack pnpm dev'
    )

    $queueConnection = Get-DotEnvValue 'QUEUE_CONNECTION'
    if ((Get-DotEnvValue 'CACHE_STORE') -in @('failover', 'redis') -or $queueConnection -in @('failover', 'redis')) {
        $redisHost = Get-DotEnvValue 'REDIS_HOST'
        $redisPort = Get-DotEnvValue 'REDIS_PORT'
        if (-not $redisHost) { $redisHost = '127.0.0.1' }
        if (-not $redisPort) { $redisPort = '6379' }
        if (-not (Test-TcpPort $redisHost ([int]$redisPort))) {
            Write-Warning "Redis is not reachable at ${redisHost}:${redisPort}. Cache and queue fall back to PostgreSQL, which is slower. Start Memurai or Redis."
        }
    }

    # Jobs land in the database queue while Redis is down; drain them slowly.
    if ($queueConnection -eq 'failover') {
        $names += 'queue-db'
        $colors += '#fca5a5'
        $commands += 'php artisan queue:listen database --tries=1 --timeout=0 --sleep=30'
    }

    # Live updates need the Reverb WebSocket server and its keys (php artisan reverb:install).
    if ((Get-DotEnvValue 'BROADCAST_CONNECTION') -eq 'reverb' -and (Get-DotEnvValue 'REVERB_APP_KEY')) {
        $names += 'reverb'
        $colors += '#86efac'
        $commands += 'php artisan reverb:start'
    }

    & corepack pnpm exec concurrently --kill-others -c ($colors -join ',') "--names=$($names -join ',')" @commands
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
