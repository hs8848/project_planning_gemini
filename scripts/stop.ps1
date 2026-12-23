# Stops the Project Planning Application (Python backend + Node.js frontend)
$ErrorActionPreference = "SilentlyContinue"

$RootDir = Split-Path -Parent $PSScriptRoot
$PidDir = Join-Path $RootDir ".pids"

function Stop-TrackedProcess {
    param (
        [string]$Name,
        [string]$PidFile
    )
    if (Test-Path $PidFile) {
        $ProcessId = (Get-Content $PidFile -Raw).Trim()
        if ($ProcessId -match '^\d+$') {
            $Proc = Get-Process -Id ([int]$ProcessId) -ErrorAction SilentlyContinue
            if ($Proc) {
                Write-Host "Stopping $Name (PID $ProcessId)..." -ForegroundColor Cyan
                # Kill process tree on Windows so uvicorn reload / vite child processes exit cleanly
                taskkill /PID $ProcessId /T /F | Out-Null
            } else {
                Write-Host "$Name (PID $ProcessId) is not running." -ForegroundColor Yellow
            }
        }
        Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
    } else {
        Write-Host "No PID file found for $Name." -ForegroundColor Yellow
    }
}

Stop-TrackedProcess -Name "Backend" -PidFile (Join-Path $PidDir "backend.pid")
Stop-TrackedProcess -Name "Frontend" -PidFile (Join-Path $PidDir "frontend.pid")

Write-Host "Application stopped." -ForegroundColor Green
