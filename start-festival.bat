@echo off
chcp 65001 >nul
cd /d %~dp0
echo === 오디세이아 실행 ===
where node >nul 2>nul || (echo [!] Node.js가 없어요. https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행하세요. & pause & exit /b)
where cloudflared >nul 2>nul || echo [!] cloudflared가 없어요. 외부 주소 없이 같은 와이파이에서만 접속돼요. 설치: winget install --id Cloudflare.cloudflared
if not exist server\node_modules (echo 서버 준비 중... & pushd server & call npm install & popd)
if not exist client\node_modules (echo 화면 준비 중... & pushd client & call npm install & popd)
if not exist client\dist\index.html (echo 화면 빌드 중... & pushd client & call npm run build & popd)
if not exist server\pins.json (copy server\pins.example.json server\pins.json >nul & echo [!] server\pins.json 을 만들었어요. 비밀번호를 꼭 바꾸세요.)
node tools\festival.mjs
pause
