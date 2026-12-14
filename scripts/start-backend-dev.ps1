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
if (Test-Path ".env") {
    $dbKeys = @("SUPABASE_DB_URL", "SUPABASE_DB_USER", "SUPABASE_DB_PASSWORD")
    $runtimeKeys = @(
        "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET",
        "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET",
        "AUTH_COOKIE_SECURE", "AUTH_FRONTEND_CALLBACK_URL", "JWT_ISSUER",
        "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "CLOUDINARY_UPLOAD_PRESET", "CLOUDINARY_AVATAR_FOLDER",
        "JUDGE0_BASE_URL", "JUDGE0_AUTH_TOKEN"
    )
    Get-Content ".env" | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line -split "=", 2
            $key = $parts[0].Trim()
            $val = $parts[1].Trim()
            if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
                if ($val.Length -ge 2) { $val = $val.Substring(1, $val.Length - 2).Trim() }
            }
            if (-not $val -or $val -match "^(your-|placeholder|replace-with)") { return }
            if ($runtimeKeys -contains $key) {
                [Environment]::SetEnvironmentVariable($key, $val, "Process")
            } elseif ($pgReady -and ($dbKeys -contains $key)) {
                [Environment]::SetEnvironmentVariable($key, $val, "Process")
            }
        }
    }
    $googleOk = -not [string]::IsNullOrWhiteSpace($env:GOOGLE_CLIENT_ID)
    $githubOk = -not [string]::IsNullOrWhiteSpace($env:GITHUB_CLIENT_ID)
    if ($pgReady) {
        Write-Host "[backend] PostgreSQL :5433 ready. OAuth2 Google=$googleOk, GitHub=$githubOk."
    } else {
        Write-Host "[backend] PostgreSQL :5433 closed; using H2 mode. OAuth2 Google=$googleOk, GitHub=$githubOk."
    }
} else {
    Write-Host "[backend] .env not found; starting unified backend on :8080 in H2 PostgreSQL-mode."
}

& ".\backend\gradlew.bat" -p ".\backend" "bootRun" "--no-daemon"
exit $LASTEXITCODE
