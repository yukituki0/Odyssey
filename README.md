# 오디세이아

축제 메인 게임(전략 땅따먹기) 운영 프로그램.

## 구조

| 폴더 | 내용 |
|---|---|
| `shared/` | 지도(`map.json`)와 규칙 수치(`rules.js`). 서버·화면이 함께 씀 |
| `server/` | Node.js + Socket.IO 게임 서버. 상태는 `server/data/state.json`에 자동 저장 |
| `client/` | React(Vite) 화면 5종: `/team` `/admin` `/arena` `/station` `/screen` |
| `tools/` | 지도 렌더링(`render-map.mjs`)과 공평성 검증(`verify-map.mjs`) |
| `docs/` | 지도 이미지 |

## 실행 (개발)

```bash
cd server && npm install && npm run dev
```

```bash
cd client && npm install && npm run dev
```

PIN은 `server/pins.json`에 둔다(커밋 안 함). 없으면 개발용 기본값을 쓴다.
