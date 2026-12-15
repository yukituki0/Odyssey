@echo off
setlocal
cd /d "%~dp0"
echo === ODYSSEY UPDATE ===

where git >nul 2>nul
if errorlevel 1 goto NOGIT

git pull
if errorlevel 1 goto PULLFAIL

echo Installing server...
pushd server
call npm install --no-audit --no-fund
popd
echo Installing client...
pushd client
call npm install --no-audit --no-fund
echo Building screens...
call npm run build
popd

echo.
echo [OK] Updated. Your passwords (server\pins.json) and game data (server\data) were kept.
pause
exit /b

:NOGIT
echo [ERROR] Git is not installed. Install: winget install --id Git.Git
pause
exit /b 1

:PULLFAIL
echo [ERROR] git pull failed. Send a screenshot of this window.
pause
exit /b 1
