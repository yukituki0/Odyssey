// 실제 해안선(Natural Earth 50m) 위에 게임 지도를 그려 docs/map.svg, docs/map.html 생성
import fs from 'node:fs';
import { feature } from 'topojson-client';
import { geoMercator, geoPath, geoGraticule10 } from 'd3-geo';

const root = new URL('../', import.meta.url);
const map = JSON.parse(fs.readFileSync(new URL('shared/map.json', root)));
const topo = JSON.parse(fs.readFileSync(new URL('node_modules/world-atlas/land-50m.json', import.meta.url)));
const land = feature(topo, topo.objects.land);

const W = 1800, H = 1120, PAD = 0;
const box = { type: 'MultiPoint', coordinates: [[14.2, 34.75], [28.9, 41.55]] };
const proj = geoMercator().fitExtent([[PAD, 140], [W - PAD, H - 20]], box);
const path = geoPath(proj);
const CLAMP = 64;
const P = n => { const [x, y] = proj([n.lon, n.lat]); return [Math.max(CLAMP, x), y].map(v => Math.round(v * 10) / 10); };
const offmap = n => proj([n.lon, n.lat])[0] < CLAMP;
const byId = Object.fromEntries(map.nodes.map(n => [n.id, n]));

const C = {
  sea: '#cddfdc', seaDeep: '#b7cfcc', land: '#efe4c9', landEdge: '#b49f74', grid: '#9fbab6',
  ink: '#2b2a33', capital: '#4a2c5e', plain: '#4f7a45', mountain: '#8b5a36', island: '#2c6a8a',
  center: '#b07d1c', landRoute: '#6d5b3c', seaRoute: '#2c6a8a', paper: '#f7f1e3',
};
const TERR = { plain: { c: C.plain, k: '평야' }, mountain: { c: C.mountain, k: '산' }, island: { c: C.island, k: '섬' } };

// 라벨 위치 보정 (dx, dy: 마커 기준)
const OFF = {
  phthia: [86, -2], troy: [0, -36], knossos: [0, 42], mycenae: [82, -4], sparta: [86, 16], pylos: [-78, 18], ithaca: [-78, -4],
  thrace: [0, -30], rhodes: [0, 32], naxos: [0, 32], arcadia: [10, 36], taygetus: [0, 34], elis: [-100, 0], pindus: [-84, -6],
  delphi: [118, -2], cyclops: [0, 34], circe: [62, -30],
};

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let svg = '';
svg += `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="'Noto Sans KR', sans-serif">`;
svg += `<defs>
  <radialGradient id="sea" cx="55%" cy="55%" r="75%"><stop offset="0" stop-color="${C.sea}"/><stop offset="1" stop-color="${C.seaDeep}"/></radialGradient>
  <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#2b2a33" flood-opacity=".28"/></filter>
  <filter id="landShade"><feDropShadow dx="0" dy="0" stdDeviation="3" flood-color="#8a7a55" flood-opacity=".45"/></filter>
  <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="8" stroke="#dccfae" stroke-width="1.2"/></pattern>
</defs>`;
svg += `<rect width="${W}" height="${H}" fill="${C.paper}"/>`;
// 지도 영역
svg += `<clipPath id="clip"><rect x="24" y="130" width="${W - 48}" height="${H - 154}" rx="14"/></clipPath>`;
svg += `<g clip-path="url(#clip)"><rect x="0" y="0" width="${W}" height="${H}" fill="url(#sea)"/>`;
svg += `<path d="${path(geoGraticule10())}" fill="none" stroke="${C.grid}" stroke-width=".8" stroke-dasharray="2 6" opacity=".7"/>`;
svg += `<path d="${path(land)}" fill="${C.land}" stroke="${C.landEdge}" stroke-width="1.2" filter="url(#landShade)"/>`;
svg += `<path d="${path(land)}" fill="url(#hatch)" opacity=".35"/>`;
// 바다 이름
const seaLabel = (lon, lat, t, size = 30, rot = 0) => { const [x, y] = proj([lon, lat]); return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" text-anchor="middle" font-family="'Noto Serif KR', serif" font-style="italic" font-size="${size}" letter-spacing="8" fill="#4d7c7a" opacity=".55">${t}</text>`; };
svg += seaLabel(25.0, 39.1, '에 게 해', 32);
svg += seaLabel(19.3, 36.9, '이 오 니 아 해', 26);
svg += seaLabel(23.2, 35.0, '크 레 타 해', 24);
svg += seaLabel(15.6, 39.9, '티 레 니 아 해', 24);

// 모험의 바다 항로: 각 수도 → 서쪽 바다 관문 (규칙: 모든 수도에서 뱃길 1칸)
const gate = proj([17.9, 38.2]);
for (const a of map.nodes.filter(n => n.type === 'adventure')) {
  const [x, y] = P(a);
  svg += `<path d="M${gate[0]},${gate[1]} L${x},${y}" stroke="${C.seaRoute}" stroke-width="2.2" stroke-dasharray="8 7" fill="none" opacity=".8"/>`;
}
svg += `<path d="M${P(byId.cyclops).join(',')} L${P(byId.circe).join(',')}" stroke="${C.seaRoute}" stroke-width="2.2" stroke-dasharray="8 7" fill="none" opacity=".8"/>`;
svg += `<g transform="translate(${gate[0]},${gate[1]})"><circle r="17" fill="${C.paper}" stroke="${C.seaRoute}" stroke-width="2"/><path d="M0,-11 L3,0 L0,11 L-3,0Z M-11,0 L0,3 L11,0 L0,-3Z" fill="${C.seaRoute}"/></g>`;
svg += `<text x="${gate[0]}" y="${gate[1] + 40}" text-anchor="middle" font-size="15" font-weight="700" fill="${C.seaRoute}">모험의 바다</text>`;
svg += `<text x="${gate[0]}" y="${gate[1] + 60}" text-anchor="middle" font-size="13" fill="${C.seaRoute}">모든 수도에서 뱃길 1칸</text>`;

// 경로
for (const e of map.edges) {
  const [x1, y1] = P(byId[e.a]), [x2, y2] = P(byId[e.b]);
  if (e.route === 'land') {
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.paper}" stroke-width="7" stroke-linecap="round" opacity=".8"/>`;
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.landRoute}" stroke-width="3.2" stroke-linecap="round"/>`;
  } else {
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.seaRoute}" stroke-width="2.8" stroke-dasharray="9 7" stroke-linecap="round"/>`;
  }
}

// 노드
const pill = (x, y, text, sub, fill, fg, size) => {
  const w = Math.max(text.length * size * 0.98, sub ? sub.length * 12 * 0.95 : 0) + 28, h = sub ? size + 26 : size + 16;
  let s = `<g filter="url(#shadow)"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" stroke="${fg === '#fff' ? 'none' : fill}" stroke-width="2"/></g>`;
  s += `<text x="${x}" y="${y + (sub ? -2 : size * 0.36)}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${fg}">${esc(text)}</text>`;
  if (sub) s += `<text x="${x}" y="${y + size * 0.36 + 11}" text-anchor="middle" font-size="12" fill="${fg}" opacity=".8">${esc(sub)}</text>`;
  return s;
};
for (const n of map.nodes) {
  const [x, y] = P(n); const [dx, dy] = OFF[n.id] ?? [0, -30];
  if (n.type === 'capital') {
    svg += `<g filter="url(#shadow)"><rect x="${x - 11}" y="${y - 11}" width="22" height="22" rx="4" transform="rotate(45 ${x} ${y})" fill="${C.capital}" stroke="${C.paper}" stroke-width="3"/></g>`;
    svg += `<circle cx="${x}" cy="${y}" r="4" fill="${C.paper}"/>`;
    svg += pill(x + dx, y + dy, n.name, n.hero, C.capital, '#fff', 20);
  } else if (n.type === 'center') {
    svg += `<g filter="url(#shadow)"><circle cx="${x}" cy="${y}" r="22" fill="${C.center}" stroke="${C.paper}" stroke-width="3"/></g>`;
    svg += `<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="${C.paper}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="4" fill="${C.paper}"/>`;
    svg += pill(x + dx, y + dy, n.name, '세계의 배꼽 · 명성 +2', C.center, '#fff', 20);
  } else {
    const t = TERR[n.terrain];
    svg += `<g filter="url(#shadow)"><circle cx="${x}" cy="${y}" r="11" fill="${C.paper}" stroke="${t.c}" stroke-width="4"/></g><circle cx="${x}" cy="${y}" r="4.5" fill="${t.c}"/>`;
    svg += pill(x + dx, y + dy, (offmap(n) ? '← ' : '') + n.name, null, C.paper, t.c, 16).replace(/fill="#f7f1e3" stroke="[^"]+"/, `fill="${C.paper}" stroke="${t.c}"`).replace(`fill="${t.c}">${esc(n.name)}`, `fill="${t.c}">${esc(n.name)}`);
  }
}
svg += `</g><rect x="24" y="130" width="${W - 48}" height="${H - 154}" rx="14" fill="none" stroke="${C.ink}" stroke-opacity=".25" stroke-width="1.5"/>`;

// 헤더 / 범례
svg += `<text x="40" y="78" font-family="'Noto Serif KR', serif" font-weight="900" font-size="54" fill="${C.ink}">오디세이아</text>`;
svg += `<text x="330" y="76" font-size="22" fill="#5a5866">에게해 7개국 영토 지도</text>`;
const lg = [[C.capital, '수도 7', 'cap'], [C.center, '델포이 1', 'ctr'], [C.plain, '평야 3', 'ter'], [C.mountain, '산 3', 'ter'], [C.island, '섬 4', 'ter']];
let lx = 880;
for (const [c, t, k] of lg) {
  if (k === 'cap') svg += `<rect x="${lx - 8}" y="58" width="16" height="16" rx="3" transform="rotate(45 ${lx} 66)" fill="${c}"/>`;
  else if (k === 'ctr') svg += `<circle cx="${lx}" cy="66" r="10" fill="${c}"/>`;
  else svg += `<circle cx="${lx}" cy="66" r="8" fill="${C.paper}" stroke="${c}" stroke-width="4"/>`;
  svg += `<text x="${lx + 18}" y="73" font-size="19" fill="${C.ink}">${t}</text>`; lx += 120;
}
svg += `<line x1="${lx + 10}" y1="66" x2="${lx + 54}" y2="66" stroke="${C.landRoute}" stroke-width="3.2"/><text x="${lx + 62}" y="73" font-size="19" fill="${C.ink}">육로</text>`;
lx += 130;
svg += `<line x1="${lx}" y1="66" x2="${lx + 44}" y2="66" stroke="${C.seaRoute}" stroke-width="2.8" stroke-dasharray="9 7"/><text x="${lx + 52}" y="73" font-size="19" fill="${C.ink}">뱃길</text>`;
svg += `<text x="40" y="${H - 2}" font-size="13" fill="#8a8794">해안선: Natural Earth · 위치는 실제 지명 기준 근사치</text>`;
svg += `</svg>`;

fs.mkdirSync(new URL('docs/', root), { recursive: true });
fs.writeFileSync(new URL('docs/map.svg', root), svg);
const f = p => new URL(`node_modules/@fontsource/${p}`, import.meta.url).pathname;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:'Noto Sans KR';font-weight:400;src:url(file://${f('noto-sans-kr/files/noto-sans-kr-korean-400-normal.woff2')})}
@font-face{font-family:'Noto Sans KR';font-weight:700;src:url(file://${f('noto-sans-kr/files/noto-sans-kr-korean-700-normal.woff2')})}
@font-face{font-family:'Noto Serif KR';font-weight:900;src:url(file://${f('noto-serif-kr/files/noto-serif-kr-korean-900-normal.woff2')})}
@font-face{font-family:'Noto Serif KR';font-weight:400;src:url(file://${f('noto-serif-kr/files/noto-serif-kr-korean-400-normal.woff2')})}
body{margin:0}</style>${svg}`;
fs.writeFileSync(new URL('render.html', import.meta.url), html);
console.log('ok');
