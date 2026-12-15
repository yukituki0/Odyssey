// 축제 당일 실행 스크립트 (총괄 노트북에서): 서버를 켜고,
// 이 노트북의 와이파이 IP 주소를 서버에 알려 공개 화면·운영진 화면에 QR로 띄운다.
//   사용: node tools/festival.mjs   (켜 둔 채로 코드를 고치면 바로 반영. 끄려면 --no-watch)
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

// 켜 둔 채로 고치기 (기본): 서버 코드(server/src, shared)를 저장하면 게임 상태를 저장한 뒤 서버만 다시 켜고,
// 화면 코드(client/src)를 저장하면 화면을 다시 빌드한다 (접속한 기기에 「새로고침」 안내가 뜸). 끄려면 --no-watch
const WATCH = !process.argv.includes('--no-watch');
let server = null, restarting = false, stopping = false;
function startServer() {
  server = spawn(process.execPath, ['src/index.js'], { cwd: path.join(root, 'server'), env: { ...process.env, PORT, LOCAL_TOKEN: TOKEN }, stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
  server.on('exit', code => {
    if (stopping) return;
    if (restarting) { restarting = false; startServer(); report(url); return; }
    // 코드를 고치다 실수로 서버가 죽으면: 켜 둔 채로 고치는 중이면 다시 고칠 때까지 기다린다
    if (WATCH) { console.error(`\n❌ 서버가 멈췄어요(${code}). 위의 오류를 고쳐 저장하면 다시 켜져요.`); server = null; return; }
    console.error(`서버 종료(${code})`); stop();
  });
}
function restartServer(why) {
  console.log(`\n🔄 ${why} 수정됨 → 서버를 다시 켜요 (게임 상태는 그대로)`);
  if (!server) { startServer(); report(url); return; }
  restarting = true;
  const old = server;
  ask(old);
  setTimeout(() => old.exitCode === null && old.kill(), 3000); // 3초 안에 안 꺼지면 강제로
}
// 서버에게 「저장하고 꺼」라고 부탁 (메시지를 못 받으면 강제로)
const ask = p => { try { p.send('shutdown'); } catch { p.kill(); } };
startServer();

let client = null;
if (WATCH) {
  let t = null;
  const onChange = why => () => { clearTimeout(t); t = setTimeout(() => restartServer(why), 400); };
  for (const dir of ['server/src', 'shared']) fs.watch(path.join(root, dir), { recursive: true }, onChange(dir));
  // 화면은 vite가 지켜보다 다시 빌드
  client = spawn(process.execPath, [path.join(root, 'client/node_modules/vite/bin/vite.js'), 'build', '--watch', '--logLevel', 'warn'], { cwd: path.join(root, 'client'), stdio: 'inherit' });
  console.log('✏️  켜 둔 채로 고치기: 서버·화면 코드를 저장하면 바로 반영돼요 (끄려면 --no-watch)');
}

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

function stop() {
  stopping = true; clearInterval(timer); client?.kill();
  if (!server) process.exit(0);
  server.on('exit', () => process.exit(0));
  ask(server); // 기다리던 저장을 마치고 끄게
  setTimeout(() => { server?.kill(); process.exit(0); }, 3000);
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
