// 축제 당일 실행 스크립트 (총괄 노트북에서): 서버 + Cloudflare 터널을 함께 켜고,
// 터널이 만든 외부 주소를 서버에 알려 공개 화면·운영진 화면에 QR로 띄운다.
//   사용: node tools/festival.mjs
//   준비: cloudflared 설치 (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
import { spawn, execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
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

let tunnel = null, url = null;
let stopping = false, missing = false;
function startTunnel() {
  // --protocol http2: 학교망에서 UDP(QUIC)가 막혀도 TCP로 연결되게
  tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', `http://localhost:${PORT}`]);
  tunnel.on('error', e => {
    missing = true;
    console.error('\n⚠️  cloudflared를 실행하지 못했어요. 설치했는지 확인하세요:', e.message);
    console.error('    지금은 같은 와이파이 안에서만 접속할 수 있어요: http://<이 노트북 IP>:' + PORT);
  });
  const onData = async buf => {
    // 안내 문구 속 api.trycloudflare.com 은 건너뛰고, 실제 발급된 주소(단어-단어-....trycloudflare.com)만 잡는다
    const m = String(buf).match(/https:\/\/(?!api\.)[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/);
    if (!m || m[0] === url) return;
    url = m[0];
    console.log(`\n✅ 외부 접속 주소: ${url}\n   팀 화면 ${url}/team · 공개 화면 ${url}/screen · 운영진 ${url}/admin\n`);
    for (let i = 0; i < 20; i++) {
      try {
        const r = await fetch(`http://localhost:${PORT}/api/public-url`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-local-token': TOKEN }, body: JSON.stringify({ url }) });
        if (r.ok) break;
      } catch {}
      await new Promise(r => setTimeout(r, 500));
    }
  };
  tunnel.stdout.on('data', onData);
  tunnel.stderr.on('data', onData);
  // 터널이 끊기면 다시 연결 (주소가 바뀌면 화면에 새 QR이 뜸)
  tunnel.on('exit', code => { if (!stopping && !missing) { console.log(`터널 종료(${code}), 5초 후 다시 연결`); setTimeout(startTunnel, 5000); } });
}
startTunnel();

const stop = () => { stopping = true; tunnel?.kill(); server.kill(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
server.on('exit', code => { console.error(`서버 종료(${code})`); stop(); });
