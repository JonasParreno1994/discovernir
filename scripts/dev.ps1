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

Push-Location $projectDirectory
try {
    & powershell -NoProfile -ExecutionPolicy Bypass -File scripts/postgres.ps1 start
    if ($LASTEXITCODE -ne 0) { throw 'Could not start the project database.' }

    & corepack pnpm exec concurrently --kill-others -c '#93c5fd,#c4b5fd,#fdba74' --names=server,queue,vite `
        'php artisan serve --host=127.0.0.1 --port=8001' `
        'php artisan queue:listen --tries=1 --timeout=0' `
        'corepack pnpm dev'
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
