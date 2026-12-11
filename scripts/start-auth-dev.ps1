$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

function Test-LocalPortOpen {
    param(
        [string]$HostName = "127.0.0.1",
        [int]$Port
    )
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect($HostName, $Port, $null, $null)
        $connected = $async.AsyncWaitHandle.WaitOne(500, $false)
        if ($connected -and $client.Connected) {
            $client.EndConnect($async) | Out-Null
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

$pgReady = Test-LocalPortOpen -Port 5433
if ($pgReady -and (Test-Path ".env")) {
    $allowedKeys = @("SUPABASE_DB_URL", "SUPABASE_DB_USER", "SUPABASE_DB_PASSWORD", "AUTH_COOKIE_SECURE", "AUTH_FRONTEND_CALLBACK_URL", "JWT_ISSUER")
    Get-Content ".env" | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line -split "=", 2
            $key = $parts[0].Trim()
            $val = $parts[1].Trim()
            if ($allowedKeys -contains $key -and $val) {
                [Environment]::SetEnvironmentVariable($key, $val, "Process")
            }
        }
    }
    Write-Host "[auth-service] Detected PostgreSQL on :5433. Loaded DB config from .env."
} else {
    Write-Host "[auth-service] PostgreSQL :5433 is not listening; starting in local H2 PostgreSQL-mode with 4 seeded QA accounts."
}

$eurekaReady = Test-LocalPortOpen -Port 8761
$bootArgs = @()
if (-not $eurekaReady) {
    Write-Host "[auth-service] Eureka :8761 is not running; launching standalone with eureka.client.enabled=false."
    $bootArgs += "--eureka.client.enabled=false"
}

$argsParam = if ($bootArgs.Count -gt 0) { "--args=$($bootArgs -join ' ')" } else { "" }

if ($argsParam) {
    & ".\backend\gradlew.bat" -p ".\backend" ":auth-service:bootRun" $argsParam "--no-daemon"
} else {
    & ".\backend\gradlew.bat" -p ".\backend" ":auth-service:bootRun" "--no-daemon"
}
exit $LASTEXITCODE
