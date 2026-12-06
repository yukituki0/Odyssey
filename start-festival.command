#!/bin/bash
# 맥용 실행 파일: 더블클릭으로 실행
cd "$(dirname "$0")"
echo "=== 오디세이아 실행 ==="
command -v node >/dev/null || { echo "[!] Node.js가 없어요. https://nodejs.org 에서 LTS 버전을 설치하세요."; read -r; exit 1; }
command -v cloudflared >/dev/null || echo "[!] cloudflared가 없어요. 같은 와이파이에서만 접속돼요. 설치: brew install cloudflared"
[ -d server/node_modules ] || (cd server && npm install)
[ -d client/node_modules ] || (cd client && npm install)
[ -f client/dist/index.html ] || (cd client && npm run build)
[ -f server/pins.json ] || { cp server/pins.example.json server/pins.json; echo "[!] server/pins.json 을 만들었어요. 비밀번호를 꼭 바꾸세요."; }
node tools/festival.mjs
