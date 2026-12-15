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

## 축제 당일 실행 (총괄 노트북 + 같은 와이파이)

1. 노트북에 Node.js 22를 설치한다. 노트북과 팀 휴대폰·패드·공개 화면을 모두 **같은 와이파이**에 연결한다.
2. 의존성 설치(처음 한 번):

```bash
cd server && npm install && cd ../client && npm install && npm run build && cd ..
```

3. 실행:

```bash
node tools/festival.mjs
```

- 서버가 켜지고, 노트북 와이파이 주소(`http://192.168.x.x:3000`)가 출력된다.
- 이 주소는 공개 화면(시작 전)과 운영진 화면 「준비·설정」에 **QR로 자동 표시**된다.
- 5초마다 IP를 확인해, 바뀌면 화면의 QR도 새 주소로 바뀐다(이미 접속한 휴대폰은 새 주소로 다시 접속해야 함).
- 주소가 틀리게 잡히면(가상 어댑터 등) `HOST_IP=192.168.x.x node tools/festival.mjs`로 직접 지정한다.
- IP가 바뀌지 않게 공유기에서 노트북을 고정 IP로 예약(DHCP 예약)해 두면 가장 안전하다.
- 행사장 와이파이가 기기끼리 통신을 막는(AP 격리) 경우 접속이 안 되므로, 미리 휴대폰으로 접속해 볼 것.
- 노트북 절전·화면 잠금을 꺼 둘 것. 게임 상태는 `server/data/`에 계속 저장된다.

## 이미지 출처

- 드라크마 동전(`client/public/drachma*.png`, `docs/guide/logo.png`): 아테네 테트라드라크마 은화(기원전 5세기), 아테네 화폐 박물관 소장품 사진, Odysses, CC BY-SA 4.0 — [Wikimedia Commons: Athens tetradrachm.jpg](https://commons.wikimedia.org/wiki/File:Athens_tetradrachm.jpg). 배경을 지우고 앞·뒷면을 따로 잘라 씀
- 해안선: Natural Earth (퍼블릭 도메인)
