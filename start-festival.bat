@echo off
setlocal
cd /d "%~dp0"
echo === ODYSSEY START ===

where node >nul 2>nul
if errorlevel 1 goto NONODE

where cloudflared >nul 2>nul
if errorlevel 1 echo [WARN] cloudflared not found. Only same Wi-Fi access will work. Install: winget install --id Cloudflare.cloudflared

if not exist "server\node_modules" (
  echo Installing server...
  pushd server
  call npm install
  popd
)
if not exist "client\node_modules" (
  echo Installing client...
  pushd client
  call npm install
  popd
)
if not exist "client\dist\index.html" (
  echo Building screens...
  pushd client
  call npm run build
  popd
)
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
