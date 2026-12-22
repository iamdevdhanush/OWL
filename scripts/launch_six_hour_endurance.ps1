<#
.SYNOPSIS
    Independent Night Shift 6-hour endurance launcher for OWL.
    Run this script directly from a standalone Windows PowerShell / Windows Terminal
    session (NOT inside an IDE/agent runner) so child processes survive independently.
#>
param(
    [int]$DurationSeconds = 21600,
    [ValidateSet("preflight", "official")]
    [string]$Mode = "official",
    [string]$ExpectedCommit = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = "D:\OWL"
Set-Location $RepoRoot

Write-Host "=== OWL Night Shift Independent Endurance Launcher ===" -ForegroundColor Cyan

# 1. Verify Git Commit SHA
$CurrentSha = (& git -c "safe.directory=D:/OWL" -C $RepoRoot rev-parse HEAD).Trim()
if ($ExpectedCommit -and ($CurrentSha -ne $ExpectedCommit)) {
    throw "Commit SHA mismatch! Expected $ExpectedCommit but HEAD is $CurrentSha"
}
Write-Host "Commit SHA : $CurrentSha"

# 2. Load .env into current process (never print secret values)
$EnvFile = Join-Path $RepoRoot ".env"
if (Test-Path $EnvFile) {
    Get-Content $EnvFile | ForEach-Object {
        if ($_ -match '^\s*([^#=]+?)\s*=\s*(.*)\s*$') {
            $k = $matches[1].Trim()
            $v = $matches[2].Trim('"').Trim("'")
            [Environment]::SetEnvironmentVariable($k, $v, "Process")
        }
    }
}

# 3. Verify Docker & PostgreSQL
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$null = docker info 2>&1
$dockerOk = ($LASTEXITCODE -eq 0)
if (-not $dockerOk) {
    $ErrorActionPreference = $prevPref
    throw "Docker daemon is not reachable. Start Docker Desktop (and 'Start-Service com.docker.service') before launching endurance."
}
docker compose -f (Join-Path $RepoRoot "docker-compose.yml") up -d postgres sonarqube 2>&1 | Out-Null
$ErrorActionPreference = $prevPref

# 4. Run Alembic migrations & prerequisite check
python (Join-Path $RepoRoot "scripts\check_prerequisites.py")
Push-Location (Join-Path $RepoRoot "apps\api")
python -m alembic upgrade head
Pop-Location

# 5. Prepare isolated run log directory
$RunId = "owl-$Mode-" + (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$SubDir = if ($Mode -eq "official") { "evidence" } else { "preflight" }
$RunDir = Join-Path $RepoRoot "runs\$SubDir\$RunId"
New-Item -ItemType Directory -Force -Path $RunDir | Out-Null
Write-Host "Run ID     : $RunId"
Write-Host "Evidence   : $RunDir"

# 6. Start API & Runner as independent processes in this standalone terminal
$ApiOut = Join-Path $RunDir "api.out.log"
$ApiErr = Join-Path $RunDir "api.err.log"
$RunnerOut = Join-Path $RunDir "runner.out.log"
$RunnerErr = Join-Path $RunDir "runner.err.log"

$env:OWL_SANDBOX_MODE = "docker"
$ApiProc = Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory (Join-Path $RepoRoot "apps\api") -RedirectStandardOutput $ApiOut -RedirectStandardError $ApiErr -PassThru -NoNewWindow
$RunnerProc = Start-Process -FilePath "python" -ArgumentList "runner.py" -WorkingDirectory (Join-Path $RepoRoot "apps\runner") -RedirectStandardOutput $RunnerOut -RedirectStandardError $RunnerErr -PassThru -NoNewWindow

Write-Host "Started API (PID $($ApiProc.Id)) and Runner (PID $($RunnerProc.Id))."
Write-Host "TIP: Keep Windows plugged in and prevent sleep/hibernation during the run." -ForegroundColor Yellow

try {
    python (Join-Path $RepoRoot "scripts\run_six_hour_endurance.py") --mode $Mode --duration-seconds $DurationSeconds --run-id $RunId
    $ExitCode = $LASTEXITCODE
} finally {
    Write-Host "Stopping API & Runner processes..."
    if ($RunnerProc -and -not $RunnerProc.HasExited) { Stop-Process -Id $RunnerProc.Id -Force -ErrorAction SilentlyContinue }
    if ($ApiProc -and -not $ApiProc.HasExited) { Stop-Process -Id $ApiProc.Id -Force -ErrorAction SilentlyContinue }
}

exit $ExitCode

