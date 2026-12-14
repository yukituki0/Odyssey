@echo off
setlocal
cd /d "%~dp0"
echo === ODYSSEY START ===

where node >nul 2>nul
if errorlevel 1 goto NONODE

where cloudflared >nul 2>nul
if errorlevel 1 echo [WARN] cloudflared not found. Only same Wi-Fi access will work. Install: winget install --id Cloudflare.cloudflared

where git >nul 2>nul
if errorlevel 1 goto NOPULL
echo Getting latest version...
git pull
if errorlevel 1 echo [WARN] git pull failed. Starting with the current version.
:NOPULL

echo Installing server...
pushd server
call npm install --no-audit --no-fund
popd
echo Installing client...
pushd client
call npm install --no-audit --no-fund
echo Building screens...
call npm run build
if errorlevel 1 echo [WARN] Build failed. Send a screenshot of this window.
popd

if not exist "server\pins.json" (
  copy "server\pins.example.json" "server\pins.json" >nul
  echo [WARN] Created server\pins.json - change the passwords!
)

node tools\festival.mjs
pause
exit /b

:NONODE
echo [ERROR] Node.js is not installed.
echo Install the LTS version from nodejs.org, then run this file again.
pause
exit /b 1
