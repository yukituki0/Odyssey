# 오디세이아

축제 메인 게임(전략 땅따먹기) 운영 프로그램.

## 구조

| 폴더 | 내용 |
|---|---|
| `shared/` | 지도(`map.json`)와 규칙 수치(`rules.js`). 서버·화면이 함께 씀 |
| `server/` | Node.js + Socket.IO 게임 서버. 상태는 `server/data/state.json`에 자동 저장 |
| `client/` | React(Vite) 화면: `/team` 팀 노트북, `/admin` 운영 본부, `/arena` 전장 결과 입력(폰·패드), `/staff` 수도 전담 운영진(폰·패드), `/screen` 공개 화면 |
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

## 축제 당일 실행 (총괄 노트북 + Cloudflare 터널)

1. 노트북에 Node.js 22와 `cloudflared`를 설치한다 ([설치 안내](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)).
2. 의존성 설치(처음 한 번):

```bash
cd server && npm install && cd ../client && npm install && npm run build && cd ..
```

3. 실행:

```bash
node tools/festival.mjs
```

- 서버와 터널이 함께 켜지고, `https://xxxx.trycloudflare.com` 주소가 출력된다.
- 이 주소는 공개 화면(시작 전)과 운영진 화면 「준비·설정」에 **QR로 자동 표시**된다.
- 터널이 끊기면 5초 뒤 다시 연결한다. 주소가 바뀌면 화면의 QR도 바뀐다.
- 노트북 절전·화면 잠금을 꺼 둘 것. 게임 상태는 `server/data/`에 계속 저장된다.

## 이미지 출처

- 드라크마 동전(`client/public/drachma*.png`, `docs/guide/logo.png`): 아테네 테트라드라크마 은화(기원전 5세기), 아테네 화폐 박물관 소장품 사진, Odysses, CC BY-SA 4.0 — [Wikimedia Commons: Athens tetradrachm.jpg](https://commons.wikimedia.org/wiki/File:Athens_tetradrachm.jpg). 배경을 지우고 앞·뒷면을 따로 잘라 씀
- 해안선: Natural Earth (퍼블릭 도메인)
