// 축제 당일 실행 스크립트 (총괄 노트북에서): 서버를 켜고,
// 이 노트북의 와이파이 IP 주소를 서버에 알려 공개 화면·운영진 화면에 QR로 띄운다.
//   사용: node tools/festival.mjs
//   IP를 직접 정하려면: HOST_IP=192.168.0.23 node tools/festival.mjs
// 팀 휴대폰은 모두 이 노트북과 같은 와이파이에 연결해야 한다.
import { spawn, execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 윈도우에서 URL.pathname은 /C:/... 가 되어 경로가 깨지므로 fileURLToPath 사용
const root = fileURLToPath(new URL('../', import.meta.url));
const PORT = process.env.PORT || 3000;
const TOKEN = randomBytes(16).toString('hex');

// 화면 파일이 없으면 먼저 빌드
if (!fs.existsSync(path.join(root, 'client', 'dist', 'index.html'))) {
  console.log('화면 빌드 중...');
  execSync('npm run build', { cwd: path.join(root, 'client'), stdio: 'inherit' });
}

const server = spawn(process.execPath, ['src/index.js'], { cwd: path.join(root, 'server'), env: { ...process.env, PORT, LOCAL_TOKEN: TOKEN }, stdio: 'inherit' });

// 가상 어댑터(WSL·도커·VM·VPN)는 휴대폰에서 닿지 않으므로 뺀다
const VIRTUAL = /vEthernet|WSL|Hyper-V|VMware|VirtualBox|vbox|docker|br-|veth|utun|tun|tap|Loopback|ZeroTier|Tailscale/i;
const isPrivate = ip => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function lanIps() {
  const list = Object.entries(os.networkInterfaces())
    .flatMap(([name, addrs]) => (addrs ?? []).map(a => ({ name, ...a })))
    .filter(a => a.family === 'IPv4' && !a.internal && !VIRTUAL.test(a.name));
  // 사설 IP(공유기가 준 주소)를 앞에, 그중 와이파이 이름이 붙은 것을 맨 앞에
  const score = a => (isPrivate(a.address) ? 2 : 0) + (/wi-?fi|wlan|wireless|en0/i.test(a.name) ? 1 : 0);
  return list.sort((a, b) => score(b) - score(a));
}

let url = null;
async function report(next) {
  for (let i = 0; i < 20; i++) {
    try {
      const r = await fetch(`http://localhost:${PORT}/api/public-url`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-local-token': TOKEN }, body: JSON.stringify({ url: next }) });
      if (r.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
}
// 5초마다 IP를 확인해, 바뀌면 화면의 QR도 바꾼다
function check() {
  const ips = lanIps();
  const ip = process.env.HOST_IP || ips[0]?.address;
  const next = ip ? `http://${ip}:${PORT}` : null;
  if (next === url) return;
  if (url) console.log(`\n⚠️  접속 주소가 바뀌었어요: ${url} → ${next ?? '(와이파이 연결 끊김)'}  화면의 QR도 새 주소로 바뀌어요.`);
  url = next;
  if (url) {
    console.log(`\n✅ 접속 주소: ${url}\n   팀 화면 ${url}/team · 공개 화면 ${url}/screen · 운영진 ${url}/admin`);
    if (!process.env.HOST_IP && ips.length > 1) console.log('   (다른 주소 후보: ' + ips.slice(1).map(a => `${a.address} [${a.name}]`).join(', ') + ' — 틀리면 HOST_IP로 지정)');
    console.log('   팀 휴대폰은 이 노트북과 같은 와이파이에 연결해야 해요.\n');
  } else {
    console.log('\n⚠️  와이파이 주소를 찾지 못했어요. 노트북이 와이파이에 연결됐는지 확인하세요.');
  }
  report(url);
}
check();
const timer = setInterval(check, 5000);

const stop = () => { clearInterval(timer); server.kill(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
server.on('exit', code => { console.error(`서버 종료(${code})`); stop(); });
