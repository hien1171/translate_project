$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPath = Join-Path $root 'backend'
$frontendPath = Join-Path $root 'frontend'
$backendVenv = Join-Path $backendPath '.venv'

Write-Host 'Starting backend and frontend...'
Write-Host 'Backend: http://localhost:8000'
Write-Host 'Frontend: Expo dev server in a new window'

if (-not (Test-Path (Join-Path $frontendPath 'node_modules'))) {
  Push-Location $frontendPath
  npm install
  Pop-Location
}

if (-not (Test-Path $backendVenv)) {
  Push-Location $backendPath
  py -3 -m venv .venv
  Pop-Location
}

Push-Location $backendPath
& (Join-Path $backendVenv 'Scripts\Activate.ps1')
pip install -r requirements.txt
Pop-Location

$backendCmd = @"
Set-Location '$backendPath'
if (Test-Path '.venv\Scripts\Activate.ps1') {
  . .\.venv\Scripts\Activate.ps1
}
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
"@

$frontendCmd = @"
Set-Location '$frontendPath'
npm run start
"@

Start-Process powershell -ArgumentList '-NoExit', '-Command', $backendCmd
Start-Process powershell -ArgumentList '-NoExit', '-Command', $frontendCmd
