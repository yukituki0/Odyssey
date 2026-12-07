#!/bin/bash
# 맥용 업데이트: 더블클릭
cd "$(dirname "$0")"
echo "=== 오디세이아 업데이트 ==="
git pull || { echo "[!] git pull 실패. 이 창을 캡처해서 보내 주세요."; read -r; exit 1; }
(cd server && npm install --no-audit --no-fund)
(cd client && npm install --no-audit --no-fund && npm run build)
echo "[OK] 업데이트 완료. 비밀번호(server/pins.json)와 게임 기록(server/data)은 그대로예요."
read -r
