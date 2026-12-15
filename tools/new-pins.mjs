// 비밀번호를 전부 새로 무작위로 정해 server/pins.json에 쓰고, 나눠 줄 인쇄물(PDF)을 private/pins/에 만든다.
//   사용: node tools/new-pins.mjs            (그다음 서버를 껐다 켜야 새 비밀번호가 적용됨)
//   접속 주소를 직접 정하려면: node tools/new-pins.mjs http://192.168.0.23:3000
// 인쇄물에는 비밀번호가 그대로 있으므로 private/ (git 제외) 에만 둔다. 공개 저장소에 올리지 말 것.
import { randomInt } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(path.join(root, 'client/package.json'));
const QR = require('qrcode');

// 겹치지 않는 숫자 비밀번호 (0으로 시작해도 됨, 같은 숫자 반복·연속 숫자는 피함)
const used = new Set();
function pin(len) {
  for (;;) {
    const p = Array.from({ length: len }, () => randomInt(10)).join('');
    if (used.has(p) || /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p)) continue;
    used.add(p); return p;
  }
}
const pins = { admin: pin(8), arena: pin(6), screen: pin(6), staff: pin(6), teams: {} };
for (let i = 1; i <= 7; i++) pins.teams[`t${i}`] = pin(6);

// 팀 이름 (지금 저장된 게임에서)
let teams = {};
try { teams = JSON.parse(fs.readFileSync(path.join(root, 'server/data/state.json'), 'utf8')).teams; } catch {}

// 접속 주소
const VIRTUAL = /vEthernet|WSL|Hyper-V|VMware|VirtualBox|vbox|docker|br-|veth|utun|tun|tap|Loopback|ZeroTier|Tailscale/i;
const ip = Object.entries(os.networkInterfaces()).flatMap(([n, a]) => (a ?? []).map(x => ({ n, ...x })))
  .filter(a => a.family === 'IPv4' && !a.internal && !VIRTUAL.test(a.n) && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))[0]?.address;
const base = (process.argv[2] || (ip ? `http://${ip}:${process.env.PORT || 3000}` : 'http://(노트북 주소):3000')).replace(/\/$/, '');

// 저장 (예전 것은 private/pins/ 에 백업)
const out = path.join(root, 'private/pins');
fs.mkdirSync(out, { recursive: true });
const file = path.join(root, 'server/pins.json');
if (fs.existsSync(file)) fs.copyFileSync(file, path.join(out, `pins-old-${Date.now()}.json`));
fs.writeFileSync(file, JSON.stringify(pins, null, 2));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const qr = url => QR.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
const made = new Date().toLocaleString('ko-KR');

const staffRows = [
  ['운영 본부 (총괄)', '/admin', pins.admin, '총괄 1명만. 다른 사람에게 보여 주지 않음'],
  ['수도 담당 (나라 전담 운영진 7명)', '/staff', pins.staff, '접속 후 맡은 나라를 고르고 이 비밀번호'],
  ['전장 담당 (미니게임 진행)', '/arena', pins.arena, '전장 화면'],
  ['공개 화면 (빔 프로젝터)', '/screen', pins.screen, '강당·복도 큰 화면'],
];

const teamSlips = await Promise.all(Object.entries(pins.teams).map(async ([id, p], i) => `
  <div class="slip">
    <div class="qr">${await qr(`${base}/team`)}</div>
    <div class="info">
      <div class="who">${i + 1}번 팀 <small>로그인 화면에서 「${esc(teams[id]?.name ?? `${i + 1}팀`)}」 선택</small></div>
      <div class="pin">${p}</div>
      <div class="url">${esc(base)}/team</div>
      <div class="note">이 쪽지는 우리 팀만 봅니다. 잃어버리면 학생회에 말하세요.</div>
    </div>
  </div>`));

const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>오디세이아 비밀번호</title>
<style>
@page { size: A4; margin: 12mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Noto Sans KR', 'Malgun Gothic', sans-serif; color: #2a1d12; font-size: 11pt; }
.page { page-break-after: always; } .page:last-child { page-break-after: auto; }
h1 { font-size: 19pt; margin: 0 0 1mm; } h1 small { font-size: 10pt; color: #7b2d26; margin-left: 2mm; }
.secret { display: inline-block; font-size: 9pt; font-weight: 700; color: #fff; background: #7b2d26; padding: .8mm 2.5mm; border-radius: 1.5mm; }
p.lead { margin: 2mm 0 4mm; font-size: 9.8pt; color: #4a3a2a; line-height: 1.5; }
table { width: 100%; border-collapse: collapse; }
th, td { border: .8pt solid #6b5a46; padding: 3mm; text-align: left; vertical-align: middle; }
th { background: #efe4cf; font-size: 9.5pt; }
td.pin { font: 700 17pt Consolas, monospace; letter-spacing: 1.5pt; white-space: nowrap; }
td.url { font-family: Consolas, monospace; font-size: 9.5pt; }
td.memo { font-size: 9pt; color: #5b4b3a; }
.slips { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
.slip { display: flex; gap: 4mm; align-items: center; border: 1pt dashed #8a7860; padding: 5mm; height: 64mm; }
.qr { width: 30mm; flex: none; } .qr svg { width: 30mm; height: 30mm; display: block; }
.who { font-size: 14pt; font-weight: 700; } .who small { display: block; font-size: 9pt; font-weight: 400; color: #5b4b3a; margin-top: .5mm; }
.slip .pin { font: 700 24pt Consolas, monospace; letter-spacing: 3pt; margin: 2.5mm 0 1.5mm; color: #7b2d26; }
.url { font-family: Consolas, monospace; font-size: 8.5pt; color: #4a3a2a; word-break: break-all; }
.note { font-size: 8pt; color: #7d6d5c; margin-top: 2mm; }
.foot { font-size: 8.5pt; color: #7d6d5c; margin-top: 3mm; }
</style></head><body>
<section class="page">
  <h1>오디세이아 운영진 비밀번호 <small>${esc(made)} 새로 만듦</small></h1>
  <span class="secret">학생회 · 운영진 전용 — 학생에게 보여 주지 마세요</span>
  <p class="lead">접속 주소: <b>${esc(base)}</b> 뒤에 아래 주소를 붙입니다. 노트북·폰이 총괄 노트북과 <b>같은 와이파이</b>여야 합니다.<br>
  비밀번호가 새어 나가면 총괄이 <code>node tools/new-pins.mjs</code>로 전부 새로 만들고 서버를 다시 켭니다 (팀 비밀번호 하나만이면 운영 본부에서 바꿀 수 있음).</p>
  <table>
    <tr><th>누가</th><th>주소</th><th>비밀번호</th><th>메모</th></tr>
    ${staffRows.map(([w, u, p, m]) => `<tr><td>${w}</td><td class="url">${u}</td><td class="pin">${p}</td><td class="memo">${m}</td></tr>`).join('')}
  </table>
  <h1 style="margin-top:7mm;font-size:14pt">팀 비밀번호 목록 <small>확인용 — 팀에는 다음 장 쪽지를 잘라서 줍니다</small></h1>
  <table>
    <tr><th>팀</th><th>로그인 화면 이름</th><th>비밀번호</th><th>받은 사람 서명</th></tr>
    ${Object.entries(pins.teams).map(([id, p], i) => `<tr><td>${i + 1}번 팀</td><td>${esc(teams[id]?.name ?? `${i + 1}팀`)}</td><td class="pin">${p}</td><td></td></tr>`).join('')}
  </table>
  <p class="foot">팀 이름은 만든 시점 기준입니다. 이름을 바꿔도 「몇 번째 팀」인지는 그대로입니다 (로그인 화면 목록 순서).</p>
</section>
<section class="page">
  <h1>팀 비밀번호 쪽지 <small>점선을 따라 잘라 팀마다 한 장</small></h1>
  <div class="slips">${teamSlips.join('')}</div>
</section>
</body></html>`;

const htmlFile = path.join(out, 'pins.html');
fs.writeFileSync(htmlFile, html);
const pdf = path.join(out, 'pins.pdf');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => fs.existsSync(f));
if (chrome) {
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(htmlFile).href], { stdio: 'ignore' });
  console.log(`인쇄물: ${pdf}`);
} else console.log(`인쇄물(브라우저로 열어 인쇄): ${htmlFile}`);
console.log('새 비밀번호를 server/pins.json에 저장했어요. 서버를 껐다 켜야 적용돼요.');
