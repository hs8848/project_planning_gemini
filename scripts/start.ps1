# Starts the Project Planning Application (Python FastAPI backend + Node.js Vite frontend)
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$PidDir = Join-Path $RootDir ".pids"
if (-not (Test-Path $PidDir)) {
    New-Item -ItemType Directory -Path $PidDir | Out-Null
}

$BackendPidFile = Join-Path $PidDir "backend.pid"
$FrontendPidFile = Join-Path $PidDir "frontend.pid"

if ((Test-Path $BackendPidFile) -or (Test-Path $FrontendPidFile)) {
    Write-Host "Application may already be running. Run scripts/stop.ps1 first if needed." -ForegroundColor Yellow
}

$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
$PythonExe = if (Test-Path $VenvPython) { $VenvPython } else { "python" }

Write-Host "Starting backend API on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$BackendProc = Start-Process -FilePath $PythonExe `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload" `
    -WorkingDirectory $BackendDir `
    -PassThru `
    -WindowStyle Hidden

$BackendProc.Id | Out-File -FilePath $BackendPidFile -Encoding ascii

Write-Host "Starting frontend UI on http://127.0.0.1:5173 ..." -ForegroundColor Cyan
$FrontendProc = Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173" `
    -WorkingDirectory $FrontendDir `
    -PassThru `
    -WindowStyle Hidden

$FrontendProc.Id | Out-File -FilePath $FrontendPidFile -Encoding ascii

Write-Host "Application started!" -ForegroundColor Green
Write-Host "  Backend PID : $($BackendProc.Id)  (http://127.0.0.1:8000/docs)"
Write-Host "  Frontend PID: $($FrontendProc.Id) (http://127.0.0.1:5173)"
