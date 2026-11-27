param(
    [ValidateSet('setup', 'start', 'stop', 'status')]
    [string]$Action = 'start',
    [string]$BinDirectory = $env:PG_BIN
)

$ErrorActionPreference = 'Stop'
$projectDirectory = Split-Path -Parent $PSScriptRoot
$localDirectory = Join-Path $projectDirectory '.local/postgres'
$dataDirectory = Join-Path $localDirectory 'data'
$passwordFile = Join-Path $localDirectory 'admin-password'
$envFile = Join-Path $projectDirectory '.env'
$utf8 = New-Object System.Text.UTF8Encoding($false)

if (-not $BinDirectory) {
    $pgCommand = Get-Command pg_ctl -ErrorAction SilentlyContinue
    if ($pgCommand) {
        $BinDirectory = Split-Path -Parent $pgCommand.Source
    } else {
        $installation = Get-ChildItem -LiteralPath "$env:ProgramFiles/PostgreSQL" -Directory -ErrorAction SilentlyContinue |
            Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin/pg_ctl.exe') } |
            Sort-Object { [version]($_.Name + '.0') } -Descending |
            Select-Object -First 1
        if ($installation) { $BinDirectory = Join-Path $installation.FullName 'bin' }
    }
}

if (-not $BinDirectory -or -not (Test-Path -LiteralPath (Join-Path $BinDirectory 'pg_ctl.exe'))) {
    throw 'Install PostgreSQL or set PG_BIN to the directory containing pg_ctl.exe.'
}

$pgCtl = Join-Path $BinDirectory 'pg_ctl.exe'
$initialized = Test-Path -LiteralPath (Join-Path $dataDirectory 'PG_VERSION')
if ($Action -eq 'status') {
    if (-not $initialized) { Write-Output 'Project database has not been initialized.'; exit 1 }
    & $pgCtl status -D $dataDirectory
    exit $LASTEXITCODE
}

if ($Action -eq 'stop') {
    if (-not $initialized) { Write-Output 'Project database has not been initialized.'; exit 0 }
    & $pgCtl status -D $dataDirectory *> $null
    if ($LASTEXITCODE -eq 0) {
        & $pgCtl stop -D $dataDirectory -m fast -w
        if ($LASTEXITCODE -ne 0) { throw 'Could not stop the project database.' }
    } else { Write-Output 'Project database is already stopped.' }
    exit 0
}

function New-DatabasePassword {
    $bytes = New-Object byte[] 32
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    return ([System.BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

if (-not (Test-Path -LiteralPath $envFile)) {
    Copy-Item -LiteralPath (Join-Path $projectDirectory '.env.example') -Destination $envFile
}

$settings = @{}
foreach ($line in Get-Content -LiteralPath $envFile) {
    if ($line -match '^([A-Z_]+)=(.*)$') {
        $settings[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
    }
}

if ($settings['DB_CONNECTION'] -ne 'pgsql' -or $settings['DB_HOST'] -ne '127.0.0.1' -or $settings['DB_PORT'] -ne '5433') {
    throw 'This helper manages only the project PostgreSQL instance at 127.0.0.1:5433. Check .env.'
}

$appUser = $settings['DB_USERNAME']
$appDatabase = $settings['DB_DATABASE']
if ($appUser -notmatch '^[a-z_][a-z0-9_]{0,49}$' -or $appDatabase -notmatch '^[a-z_][a-z0-9_]{0,49}$') {
    throw 'Use lowercase letters, digits and underscores for DB_USERNAME and DB_DATABASE.'
}

if (-not $initialized -and $Action -ne 'setup') {
    throw 'Run composer db:setup first to initialize the project database.'
}

if (-not $initialized) {
    New-Item -ItemType Directory -Path $localDirectory -Force | Out-Null
    [System.IO.File]::WriteAllText($passwordFile, (New-DatabasePassword), $utf8)
    & (Join-Path $BinDirectory 'initdb.exe') -D $dataDirectory -U discovernir_admin --auth=scram-sha-256 --encoding=UTF8 --locale=C "--pwfile=$passwordFile"
    if ($LASTEXITCODE -ne 0) { throw 'Could not initialize the project PostgreSQL cluster.' }
    [System.IO.File]::AppendAllText((Join-Path $dataDirectory 'postgresql.conf'), "`nlisten_addresses = '127.0.0.1'`nport = 5433`n", $utf8)
}

& $pgCtl status -D $dataDirectory *> $null
if ($LASTEXITCODE -ne 0) {
    & $pgCtl start -D $dataDirectory -l (Join-Path $localDirectory 'postgres.log') -w -t 30
    if ($LASTEXITCODE -ne 0) { throw 'Could not start PostgreSQL. Check .local/postgres/postgres.log and port 5433.' }
} else { Write-Output 'Project PostgreSQL is already running at 127.0.0.1:5433.' }

if ($Action -eq 'setup') {
    $appPassword = $settings['DB_PASSWORD']
    if (-not $appPassword) {
        $appPassword = New-DatabasePassword
        $envContent = [System.IO.File]::ReadAllText($envFile)
        if ($envContent -match '(?m)^DB_PASSWORD=') {
            $envContent = [regex]::Replace($envContent, '(?m)^DB_PASSWORD=.*$', "DB_PASSWORD=$appPassword")
        } else { $envContent += "`nDB_PASSWORD=$appPassword`n" }
        [System.IO.File]::WriteAllText($envFile, $envContent, $utf8)
    }
    $sqlPassword = $appPassword.Replace("'", "''")
    $bootstrapSql = @"
SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L', '$appUser', '$sqlPassword')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$appUser')
\gexec
SELECT format('CREATE DATABASE %I OWNER %I', '$appDatabase', '$appUser')
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$appDatabase')
\gexec
SELECT format('CREATE DATABASE %I OWNER %I', '${appDatabase}_test', '$appUser')
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${appDatabase}_test')
\gexec
"@
    $previousPassword = $env:PGPASSWORD
    try {
        $env:PGPASSWORD = [System.IO.File]::ReadAllText($passwordFile).Trim()
        $bootstrapSql | & (Join-Path $BinDirectory 'psql.exe') --no-password --host=127.0.0.1 --port=5433 --username=discovernir_admin --dbname=postgres --set=ON_ERROR_STOP=1 --file=-
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the application databases.' }
    } finally { $env:PGPASSWORD = $previousPassword }
    Write-Output "Ready: $appDatabase and ${appDatabase}_test at 127.0.0.1:5433. Credentials are in .env."
}
