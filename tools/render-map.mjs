// 실제 해안선(Natural Earth 50m) 위에 고지도 일러스트 스타일로 게임 지도를 그려
// docs/map.svg 와 렌더링용 tools/render.html 을 만든다.
import fs from 'node:fs';
import { feature } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';

const root = new URL('../', import.meta.url);
const map = JSON.parse(fs.readFileSync(new URL('shared/map.json', root)));
const topo = JSON.parse(fs.readFileSync(new URL('node_modules/world-atlas/land-50m.json', import.meta.url)));
const land = feature(topo, topo.objects.land);

const BASE = process.argv.includes('--base'); // 화면용 배경: 경로·지점·제목·범례 없이
const W = 1800, H = 1160;
const FR = 46; // 액자(그리스 문양 테두리) 두께 + 여백
const box = { type: 'MultiPoint', coordinates: [[14.2, 34.75], [28.9, 41.55]] };
const proj = geoMercator().fitExtent([[FR, FR], [W - FR, H - FR]], box);
const path = geoPath(proj);
const byId = Object.fromEntries(map.nodes.map(n => [n.id, n]));
const CLAMP = FR + 40;
const P = n => { const [x, y] = proj([n.lon, n.lat]); return [Math.max(CLAMP, x), y].map(v => Math.round(v * 10) / 10); };
const offmap = n => proj([n.lon, n.lat])[0] < CLAMP;

const C = {
  paper: '#ecdcb8', paperDark: '#d9c393', sea: '#c4d3c6', seaLine: '#6e8f86', land: '#efe0bb',
  ink: '#3d2f22', inkSoft: '#6b5640', wine: '#7b2d26', gold: '#a8791f',
  plain: '#3f5f22', mountain: '#6e3f1c', island: '#1f5566', route: '#3a2a1a', sea2: '#1f5566',
};
const TERR = { plain: C.plain, mountain: C.mountain, island: C.island };
const FONT_TITLE = "'Hahmlet', serif"; // 굵기 900으로 사용
const FONT = "'Hahmlet', serif";

// 결정적 의사난수 (렌더링마다 같은 결과)
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// 라벨 위치 (마커 기준 dx, dy)
const OFF = {
  phthia: [100, 2], troy: [0, -82], knossos: [0, 50], mycenae: [104, 2], sparta: [108, 14], pylos: [-100, 26], ithaca: [-108, -4],
  thrace: [0, -34], rhodes: [0, 38], naxos: [0, 38], arcadia: [-4, 40], taygetus: [0, 40], elis: [-98, -4], pindus: [-80, -6],
  delphi: [122, -8], cyclops: [0, 40], circe: [76, 0],
};

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const out = [];
const add = s => out.push(s);

// ───────── 정의(필터·패턴) ─────────
add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`);
add(`<defs>
  <filter id="paperTex" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="3" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .17  0 0 0 .22 0"/>
    <feComposite in2="SourceGraphic" operator="in"/>
  </filter>
  <filter id="blotch" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".004" numOctaves="4" seed="11"/>
    <feColorMatrix type="matrix" values="0 0 0 0 .45  0 0 0 0 .33  0 0 0 0 .18  0 0 0 -1.6 1.05"/>
  </filter>
  <filter id="rough" x="-2%" y="-2%" width="104%" height="104%">
    <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="5" result="t"/>
    <feDisplacementMap in="SourceGraphic" in2="t" scale="4.5" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="wash" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="21" result="t"/>
    <feDisplacementMap in="SourceGraphic" in2="t" scale="10" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feGaussianBlur in="d" stdDeviation="1.2"/>
  </filter>
  <radialGradient id="vignette" cx="50%" cy="50%" r="70%">
    <stop offset=".62" stop-color="#7a5a2e" stop-opacity="0"/><stop offset="1" stop-color="#7a5a2e" stop-opacity=".22"/>
  </radialGradient>
  <pattern id="meander" width="28" height="28" patternUnits="userSpaceOnUse">
    <rect width="28" height="28" fill="${C.wine}"/>
    <path d="M2 26 V2 H26 V22 H8 V8 H20 V16 H14" fill="none" stroke="${C.paper}" stroke-width="2.6" stroke-linecap="square"/>
  </pattern>
  <clipPath id="frameClip"><rect x="${FR}" y="${FR}" width="${W - 2 * FR}" height="${H - 2 * FR}"/></clipPath>
  <clipPath id="seaClip"><path d="M0 0H${W}V${H}H0Z ${path(land)}" clip-rule="evenodd"/></clipPath>
</defs>`);

// ───────── 바탕: 종이 ─────────
add(`<rect width="${W}" height="${H}" fill="${C.paper}"/>`);

add(`<g clip-path="url(#frameClip)">`);
// 바다 + 수채 얼룩
add(`<rect width="${W}" height="${H}" fill="${C.sea}"/>`);
add(`<rect width="${W}" height="${H}" filter="url(#blotch)" opacity=".28"/>`);
// 해안 물결선 (고지도식 등심선)
add(`<g clip-path="url(#seaClip)" fill="none" stroke="${C.seaLine}" stroke-linejoin="round">`);
[[34, .10], [24, .14], [15, .2], [7, .35]].forEach(([w, o]) => add(`<path d="${path(land)}" stroke-width="${w}" stroke-opacity="${o}"/>`));
add(`</g>`);
// 육지 (거친 해안선 + 수채 번짐)
add(`<g filter="url(#rough)">`);
add(`<path d="${path(land)}" fill="${C.land}"/>`);
add(`<path d="${path(land)}" fill="none" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/>`);
add(`</g>`);
add(`<path d="${path(land)}" fill="#c9a76a" opacity=".1" filter="url(#wash)"/>`);

// ───────── 장식: 산 그림 ─────────
const mtn = (x, y, s = 1, color = C.mountain) => {
  const w = 26 * s, h = 22 * s;
  return `<g><path d="M${x - w / 2},${y} L${x - w * .05},${y - h} L${x + w / 2},${y}" fill="${C.land}" stroke="${C.ink}" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M${x - w * .05},${y - h} L${x + w * .05},${y - h * .45} L${x + w * .2},${y - h * .5} L${x + w / 2},${y} Z" fill="${color}" opacity=".55"/>
  <path d="M${x - w * .22},${y - h * .58} l${w * .08},${h * .12} l${w * .06},-${h * .08}" fill="none" stroke="${C.ink}" stroke-width="1"/></g>`;
};
const range = (lon, lat, n, s, spread = 18) => { const [x, y] = proj([lon, lat]); let g = ''; for (let i = 0; i < n; i++) g += mtn(x + (i - n / 2) * spread + rnd() * 6, y + (i % 2) * 8 + rnd() * 4, s * (.75 + rnd() * .5)); return g; };
add(`<g opacity=".45">`);
add(range(21.3, 39.95, 5, 1.1));   // 핀도스
add(range(22.25, 38.62, 3, 1.15)); // 파르나소스(델포이 뒤)
add(range(22.3, 37.05, 3, .95, 14)); // 타이게토스
add(range(22.4, 37.85, 3, .8, 14)); // 아르카디아 고원
add(range(26.9, 39.75, 4, 1.0));  // 이다산(트로이 동쪽)
add(range(24.6, 35.2, 4, .9));    // 크레타 산지
add(range(16.3, 40.3, 4, .85));   // 아펜니노
add(range(15.0, 37.75, 2, 1.1));  // 에트나
add(range(28.2, 37.6, 5, .9));    // 아나톨리아
add(range(23.6, 41.6, 5, .9));    // 마케도니아 산지
add(range(21.6, 41.2, 4, .9));
add(`</g>`);

// 장식: 평야의 풀/나무
const tuft = (x, y) => `<path d="M${x - 5},${y} q2,-6 4,-8 M${x},${y} q0,-7 1,-10 M${x + 5},${y} q-1,-6 -3,-8" fill="none" stroke="${C.plain}" stroke-width="1.3" stroke-linecap="round"/>`;
const tree = (x, y) => `<g><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 7}" stroke="${C.ink}" stroke-width="1.2"/><circle cx="${x}" cy="${y - 11}" r="5.5" fill="${C.plain}" opacity=".7" stroke="${C.ink}" stroke-width="1"/></g>`;
const field = (lon, lat, n) => { const [x, y] = proj([lon, lat]); let g = ''; for (let i = 0; i < n; i++) { const a = x + (rnd() - .5) * 90, b = y + (rnd() - .5) * 40; g += i % 3 ? tuft(a, b) : tree(a, b); } return g; };
add(`<g opacity=".45">`);
add(field(24.9, 41.15, 7) + field(21.55, 37.8, 4) + field(22.05, 37.45, 4) + field(22.4, 39.4, 6));
add(`</g>`);

// 장식: 물결 표시
const wave = (x, y) => `<path d="M${x},${y} q6,-6 12,0 t12,0" fill="none" stroke="${C.seaLine}" stroke-width="1.5" stroke-linecap="round" opacity=".4"/>`;
[[18.6, 36.2], [19.6, 35.4], [17.0, 36.9], [24.0, 36.3], [27.3, 35.5], [20.2, 39.0], [16.7, 38.9], [26.2, 37.9], [21.0, 35.9], [25.0, 40.0], [18.0, 39.6]]
  .forEach(([lo, la]) => { const [x, y] = proj([lo, la]); add(wave(x, y) + wave(x + 16, y + 12)); });

// 장식: 갤리선
const ship = (lon, lat, s = 1, flip = 1) => {
  const [x, y] = proj([lon, lat]);
  return `<g transform="translate(${x},${y}) scale(${s * flip},${s})" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M-34,0 Q-30,12 -10,13 L22,13 Q34,12 40,-4 Q30,4 18,4 L-26,4 Z" fill="${C.wine}"/>
    <path d="M40,-4 q6,-4 4,-12" fill="none"/>
    <line x1="0" y1="4" x2="0" y2="-38"/>
    <path d="M-16,-34 Q0,-28 16,-34 L16,-8 Q0,-2 -16,-8 Z" fill="${C.paper}"/>
    <path d="M-6,-30 v18 M6,-30 v18" stroke="${C.wine}" stroke-width="3" opacity=".6"/>
    ${[-20, -10, 0, 10].map(d => `<line x1="${d}" y1="9" x2="${d - 8}" y2="24"/>`).join('')}
  </g>`;
};
add(`<g opacity=".6">` + ship(19.6, 36.55, 1, 1) + ship(26.6, 36.9, .8, -1) + `</g>`);

// 장식: 바다 괴물(꼬리 + 등)
{ const [x, y] = proj([21.2, 35.4]);
  add(`<g fill="none" stroke="${C.ink}" stroke-width="1.8" stroke-linecap="round">
    <path d="M${x},${y} q14,-26 30,0 q14,-24 30,0" fill="${C.island}" fill-opacity=".35"/>
    <path d="M${x + 70},${y} q10,-14 6,-28 q10,6 14,-4" />
    <path d="M${x - 8},${y + 6} q40,8 90,0" stroke="${C.seaLine}" opacity=".8"/></g>`); }

// 바다 이름
const seaLabel = (lon, lat, t, size = 30) => { const [x, y] = proj([lon, lat]); return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT}" font-style="italic" font-size="${size}" letter-spacing="10" fill="${C.island}" opacity=".45">${t}</text>`; };
add(seaLabel(25.1, 39.2, '에 게 해', 34) + seaLabel(19.1, 37.2, '이 오 니 아 해', 28) + seaLabel(23.4, 35.05, '크 레 타 해', 24) + seaLabel(15.8, 39.6, '티 레 니 아 해', 24));

// ───────── 경로 ─────────
const curve = (x1, y1, x2, y2, k) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1; return `M${x1},${y1} Q${mx - dy * k},${my + dx * k} ${x2},${y2}`; };
const layoutEdges = [];
map.edges.forEach((e, i) => {
  const [x1, y1] = P(byId[e.a]), [x2, y2] = P(byId[e.b]);
  const k = (i % 2 ? 1 : -1) * .07;
  const d = curve(x1, y1, x2, y2, k);
  layoutEdges.push({ a: e.a, b: e.b, route: e.route, d });
  if (BASE) return;
  if (e.route === 'land') {
    add(`<path d="${d}" fill="none" stroke="${C.paper}" stroke-width="10" stroke-linecap="round" opacity=".85"/>`);
    add(`<path d="${d}" fill="none" stroke="${C.route}" stroke-width="4.6" stroke-linecap="round" stroke-dasharray="16 6"/>`);
  } else {
    add(`<path d="${d}" fill="none" stroke="${C.sea2}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray=".1 11"/>`);
  }
});

// 모험의 바다 (나침반 + 두 섬 연결)
const gate = proj([17.9, 38.2]);
for (const a of map.nodes.filter(n => n.type === 'adventure')) { const [x, y] = P(a); add(`<path d="${curve(gate[0], gate[1], x, y, .08)}" fill="none" stroke="${C.sea2}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray=".1 11"/>`); }
{ const [x1, y1] = P(byId.cyclops), [x2, y2] = P(byId.circe); add(`<path d="${curve(x1, y1, x2, y2, -.1)}" fill="none" stroke="${C.sea2}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray=".1 11"/>`); }

// 나침반 장식
const compass = (x, y, r) => {
  let s = `<g transform="translate(${x},${y})" stroke="${C.ink}" stroke-width="1.2">`;
  s += `<circle r="${r}" fill="${C.paper}" fill-opacity=".85"/><circle r="${r * .8}" fill="none" stroke-dasharray="2 3"/>`;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? r * .55 : r * 1.05, w = r * .12; const c = Math.cos(a), sn = Math.sin(a);
    s += `<path d="M0,0 L${-sn * w},${c * w} L${c * L},${sn * L} Z" fill="${i % 2 ? C.paperDark : C.wine}"/><path d="M0,0 L${sn * w},${-c * w} L${c * L},${sn * L} Z" fill="${i % 2 ? C.paper : C.paper}"/>`; }
  s += `<circle r="${r * .1}" fill="${C.gold}"/><text y="${-r * 1.18}" text-anchor="middle" font-family="${FONT_TITLE}" font-weight="900" font-size="${r * .38}" fill="${C.ink}" stroke="none">北</text></g>`;
  return s;
};
add(compass(gate[0], gate[1], 30));
add(`<text x="${gate[0]}" y="${gate[1] + 58}" text-anchor="middle" font-family="${FONT_TITLE}" font-weight="900" font-size="20" fill="${C.island}" stroke="${C.paper}" stroke-width="4" paint-order="stroke">모험의 바다</text>`);
add(`<text x="${gate[0]}" y="${gate[1] + 80}" text-anchor="middle" font-family="${FONT}" font-size="14" fill="${C.inkSoft}" stroke="${C.paper}" stroke-width="4" paint-order="stroke">모든 수도에서 뱃길 한 칸</text>`);

// ───────── 지점 ─────────
const halo = (x, y, t, size, color, family = FONT, weight = 700, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${family}" font-weight="${weight}" font-size="${size}" fill="${color}" stroke="${C.paper}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>`;

// 라벨 판 (지역 이름)
const plate = (x, y, t, size, color) => {
  const w = t.length * size * .98 + 22, h = size + 14;
  return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="7" fill="#fbf4e2" fill-opacity=".95" stroke="${color}" stroke-width="2"/>
  <text x="${x}" y="${y + size * .36}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${size}" fill="${color}">${esc(t)}</text>`;
};
// 리본 배너 (수도 이름)
const banner = (x, y, text, sub) => {
  const w = Math.max(text.length * 28, 80) + 36, h = 40;
  const L = x - w / 2, R = x + w / 2, T = y - h / 2, B = y + h / 2;
  let s = `<g stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round">`;
  s += `<path d="M${L - 16},${T + 8} L${L},${T + 8} L${L},${B + 6} L${L - 16},${B + 6} L${L - 8},${(T + B) / 2 + 7} Z" fill="#5e211c"/>`;
  s += `<path d="M${R + 16},${T + 8} L${R},${T + 8} L${R},${B + 6} L${R + 16},${B + 6} L${R + 8},${(T + B) / 2 + 7} Z" fill="#5e211c"/>`;
  s += `<path d="M${L},${T} Q${x},${T - 7} ${R},${T} L${R},${B} Q${x},${B - 7} ${L},${B} Z" fill="${C.wine}"/>`;
  s += `</g>`;
  s += `<text x="${x}" y="${y + 6}" text-anchor="middle" font-family="${FONT_TITLE}" font-weight="900" font-size="27" fill="${C.paper}">${esc(text)}</text>`;
  if (sub) s += halo(x, B + 20, sub, 15, C.ink, FONT, 700);
  return s;
};
// 도시 그림 (수도 마커): 성벽 + 신전 지붕
const city = (x, y) => `<g stroke="${C.ink}" stroke-width="1.5" stroke-linejoin="round">
  <ellipse cx="${x}" cy="${y + 9}" rx="20" ry="5" fill="${C.ink}" opacity=".18" stroke="none"/>
  <rect x="${x - 15}" y="${y - 6}" width="30" height="15" fill="${C.paper}"/>
  <path d="M${x - 15},${y - 6} v-4 h5 v4 h5 v-4 h5 v4 h5 v-4 h5 v4" fill="${C.paper}"/>
  <path d="M${x - 9},${y - 10} L${x},${y - 19} L${x + 9},${y - 10} Z" fill="${C.wine}"/>
  <path d="M${x - 6},${y - 3} v10 M${x - 2},${y - 3} v10 M${x + 2},${y - 3} v10 M${x + 6},${y - 3} v10" stroke-width="1.2"/></g>`;
// 지역 인장
const seal = (x, y, color, kind) => {
  let icon = '';
  if (kind === 'mountain') icon = `<path d="M${x - 7},${y + 4} L${x - 1},${y - 6} L${x + 7},${y + 4} Z" fill="${C.paper}"/>`;
  else if (kind === 'plain') icon = `<path d="M${x - 6},${y + 4} q2,-6 3,-8 M${x},${y + 4} q0,-7 1,-10 M${x + 6},${y + 4} q-1,-6 -3,-8" stroke="${C.paper}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  else icon = `<path d="M${x - 7},${y + 1} q3.5,-4 7,0 t7,0" stroke="${C.paper}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M${x - 7},${y + 6} q3.5,-4 7,0 t7,0" stroke="${C.paper}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>`;
  return `<circle cx="${x}" cy="${y + 2}" r="16" fill="${C.ink}" opacity=".25"/><circle cx="${x}" cy="${y}" r="16" fill="${color}" stroke="${C.ink}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="12.5" fill="none" stroke="${C.paper}" stroke-width="1" stroke-dasharray="2 2" opacity=".7"/>${icon}`;
};
// 델포이: 옴팔로스 + 월계관
const omphalos = (x, y) => {
  let s = `<g stroke="${C.ink}" stroke-width="1.5">`;
  for (let i = 0; i < 14; i++) { const a = Math.PI * (0.15 + i * 0.05) , r = 30, side = i < 7 ? -1 : 1, j = i % 7; const ang = Math.PI / 2 + side * (0.5 + j * 0.32); const lx = x + Math.cos(ang) * r, ly = y + Math.sin(ang) * r;
    s += `<ellipse cx="${lx}" cy="${ly}" rx="7" ry="3.2" transform="rotate(${ang * 180 / Math.PI + 90 * side} ${lx} ${ly})" fill="${C.plain}" stroke-width="1"/>`; }
  s += `<circle cx="${x}" cy="${y}" r="21" fill="${C.gold}"/><path d="M${x - 12},${y + 8} Q${x - 12},${y - 14} ${x},${y - 14} Q${x + 12},${y - 14} ${x + 12},${y + 8} Z" fill="${C.paper}"/>`;
  s += `<path d="M${x - 11},${y - 2} q11,5 22,0 M${x - 10},${y - 9} q10,5 20,0" fill="none" stroke-width="1.1"/></g>`;
  return s;
};

const layoutNodes = {};
for (const n of map.nodes) {
  const [x, y] = P(n), [dx, dy] = OFF[n.id] ?? [0, -30];
  layoutNodes[n.id] = { x, y, lx: x + dx, ly: y + dy };
  if (BASE) continue;
  if (n.type === 'capital') { add(`<g transform="translate(${x},${y}) scale(1.35) translate(${-x},${-y})">${city(x, y)}</g>`); add(banner(x + dx, y + dy, n.name, n.hero)); }
  else if (n.type === 'center') {
    add(omphalos(x, y));
    add(`<rect x="${x + dx - 92}" y="${y + dy - 34}" width="184" height="72" rx="8" fill="#fbf4e2" fill-opacity=".95" stroke="${C.gold}" stroke-width="2.5"/>`);
    add(`<text x="${x + dx}" y="${y + dy + 4}" text-anchor="middle" font-family="${FONT_TITLE}" font-weight="900" font-size="32" fill="#8a5f0c">${n.name}</text>`);
    add(`<text x="${x + dx}" y="${y + dy + 27}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="14" fill="${C.ink}">세계의 배꼽 · 명성 +2</text>`);
  } else {
    add(seal(x, y, TERR[n.terrain], n.terrain));
    add(plate(x + dx, y + dy, (offmap(n) ? '← ' : '') + n.name, 20, TERR[n.terrain]));
  }
}
add(`</g>`);
add(`<rect x="${FR}" y="${FR}" width="${W - 2 * FR}" height="${H - 2 * FR}" filter="url(#paperTex)" fill="#000" opacity="1"/>`);
add(`<rect width="${W}" height="${H}" fill="url(#vignette)" pointer-events="none"/>`);

// ───────── 액자: 그리스 문양 테두리 ─────────
const b = 14, m = 18;
add(`<path d="M${m},${m}H${W - m}V${H - m}H${m}Z M${m + 28},${m + 28}V${H - m - 28}H${W - m - 28}V${m + 28}Z" fill="url(#meander)" fill-rule="evenodd"/>`);
add(`<rect x="${m}" y="${m}" width="${W - 2 * m}" height="${H - 2 * m}" fill="none" stroke="${C.ink}" stroke-width="2"/>`);
add(`<rect x="${m + 28}" y="${m + 28}" width="${W - 2 * m - 56}" height="${H - 2 * m - 56}" fill="none" stroke="${C.ink}" stroke-width="2"/>`);

// ───────── 제목 카르투슈 ─────────
if (!BASE) { const x = 560, y = FR + 34, w = 470, h = 128;
  add(`<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/>
  <rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" rx="3" fill="none" stroke="${C.wine}" stroke-width="1.2"/>
  <text x="${x + w / 2}" y="${y + 70}" text-anchor="middle" font-family="${FONT_TITLE}" font-weight="900" font-size="58" fill="${C.ink}">오디세이아</text>
  <text x="${x + w / 2}" y="${y + 104}" text-anchor="middle" font-family="${FONT}" font-size="19" letter-spacing="3" fill="${C.wine}">에게해 일곱 왕국의 영토</text></g>`); }

// ───────── 범례 ─────────
if (!BASE) { const w = 300, h = 236, x = FR + 40, y = H - FR - 30 - h;
  let s = `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.paper}" fill-opacity=".94" stroke="${C.ink}" stroke-width="2"/>
  <text x="${x + w / 2}" y="${y + 34}" text-anchor="middle" font-family="${FONT_TITLE}" font-weight="900" font-size="22" fill="${C.ink}">범 례</text>
  <line x1="${x + 24}" y1="${y + 46}" x2="${x + w - 24}" y2="${y + 46}" stroke="${C.wine}" stroke-width="1"/>`;
  const rows = [
    [city(x + 40, y + 78), '수도 (7)'],
    [omphalos(x + 40, y + 120).replace(/r="21"/, 'r="12"'), '델포이 (1)'],
  ];
  s += rows[0][0] + halo(x + 74, y + 84, rows[0][1], 17, C.ink, FONT, 700, 'start');
  s += `<g transform="translate(${x + 40},${y + 116}) scale(.55) translate(${-(x + 40)},${-(y + 116)})">${omphalos(x + 40, y + 116)}</g>` + halo(x + 74, y + 122, rows[1][1], 17, C.ink, FONT, 700, 'start');
  s += seal(x + 40, y + 152, C.plain, 'plain') + halo(x + 62, y + 158, '평야 3', 16, C.ink, FONT, 700, 'start');
  s += seal(x + 136, y + 152, C.mountain, 'mountain') + halo(x + 158, y + 158, '산 3', 16, C.ink, FONT, 700, 'start');
  s += seal(x + 222, y + 152, C.island, 'island') + halo(x + 244, y + 158, '섬 4', 16, C.ink, FONT, 700, 'start');
  s += `<path d="M${x + 26},${y + 196} h44" stroke="${C.route}" stroke-width="4.6" stroke-dasharray="16 6"/>` + halo(x + 78, y + 202, '육로', 16, C.ink, FONT, 700, 'start');
  s += `<path d="M${x + 160},${y + 196} h44" stroke="${C.sea2}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray=".1 11"/>` + halo(x + 212, y + 202, '뱃길', 16, C.ink, FONT, 700, 'start');
  s += `</g>`; add(s); }

add(`<text x="${W - m - 34}" y="${H - m - 34 - 4}" text-anchor="end" font-family="${FONT}" font-size="11" fill="${C.inkSoft}" opacity=".8">해안선: Natural Earth</text>`);
add(`</svg>`);
const svg = out.join('\n');

fs.mkdirSync(new URL('docs/', root), { recursive: true });
if (BASE) {
  fs.writeFileSync(new URL('shared/map-layout.json', root), JSON.stringify({ width: W, height: H, nodes: layoutNodes, edges: layoutEdges }));
} else fs.writeFileSync(new URL('docs/map.svg', root), svg);
const f = p => new URL(`node_modules/@fontsource/${p}`, import.meta.url).pathname;
fs.writeFileSync(new URL(BASE ? 'render-base.html' : 'render.html', import.meta.url), `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:'Hahmlet';font-weight:400;src:url(file://${f('hahmlet/files/hahmlet-korean-400-normal.woff2')})}
@font-face{font-family:'Hahmlet';font-weight:700;src:url(file://${f('hahmlet/files/hahmlet-korean-700-normal.woff2')})}
@font-face{font-family:'Hahmlet';font-weight:900;src:url(file://${f('hahmlet/files/hahmlet-korean-900-normal.woff2')})}
body{margin:0}</style>${svg}`);
console.log('ok');
