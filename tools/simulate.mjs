// 밸런스 시뮬레이터: 서버의 실제 규칙 코드(game.js)로 봇 7팀이 게임을 N판 돌리고 통계를 낸다.
// 사용: node tools/simulate.mjs [판수=2000] [라운드=5] [시작드라크마=8]
// 미니게임 결과는 실력 차이 없이 무작위(운영진전은 난이도별 승률)로 가정한다.
import { createState, map } from '../server/src/state.js';
import { RULES } from '../shared/rules.js';
import {
  buildGraph, reachable, setOrder, resolveReveal, recordResult, settleIncome,
  studyAnswer, computeFame, dealOracles, applySeatBonus, makeOffering,
} from '../server/src/game.js';
import { ORACLE_CARDS } from '../shared/rules.js';

const GAMES = Number(process.argv[2] ?? 2000);
const ROUNDS = Number(process.argv[3] ?? 5);
RULES.startDrachma = Number(process.argv[4] ?? RULES.startDrachma);
// 실험용: ISLAND=1 node tools/simulate.mjs → 섬 수입 바꿔 보기
if (process.env.ISLAND) RULES.income.island = Number(process.env.ISLAND);
if (process.env.CAPITAL) RULES.income.capital = Number(process.env.CAPITAL);
if (process.env.OFFER) RULES.offering.cost = Number(process.env.OFFER);
if (process.env.OFFER === '0') RULES.offering.perRound = 0;
if (process.env.REWARD) RULES.battleReward = JSON.parse(process.env.REWARD);
if (process.env.INDEMNITY) RULES.indemnity = JSON.parse(process.env.INDEMNITY);
if (process.env.SHIP_RANGE) RULES.units.ship.range = Number(process.env.SHIP_RANGE);
if (process.env.SHIP_COST) RULES.units.ship.cost = Number(process.env.SHIP_COST);

// 실험용: EDGES="naxos-rhodes:sea,thrace-pindus:land" 처럼 길을 더해 보기
if (process.env.EDGES) for (const e of process.env.EDGES.split(',')) { const [ab, route] = e.split(':'); const [a, b] = ab.split('-'); map.edges.push({ a, b, route }); }
const graph = buildGraph(map);
const CAPS = map.nodes.filter(n => n.type === 'capital').map(n => n.id);
const QUIZ_WIN = { border: .7, adventure: .5, center: .35 }; // 단독 진입 문제 정답률 가정 (하·중·상)
const rnd = () => Math.random();
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 봇 성향: 공격형 / 균형형 / 수비형
const STYLES = ['aggressive', 'balanced', 'defensive'];

function botTurn(s, t, style) {
  const owned = () => Object.keys(s.regions).filter(id => s.regions[id].owner === t.id);
  const origins = () => [t.capitalId, ...owned()];
  const maxUnits = Number(process.env.UNITS ?? RULES.maxUnitsPerRound); // 라운드당 부대 수 상한
  const plans = [];

  // 1) 지키기: 가진 땅 중 일부로 보병(안 되면 기병·함선)을 보낸다
  const defendRate = { aggressive: .15, balanced: .3, defensive: .5 }[style];
  for (const id of shuffle(owned())) {
    if (plans.length >= maxUnits) break;
    if (rnd() >= defendRate) continue;
    const spent = plans.reduce((a, p) => a + RULES.units[p.type].cost, 0);
    const way = ['infantry', 'cavalry', 'ship'].flatMap(type => origins().filter(f => f !== id && reachable(graph, f, type).has(id)).map(from => ({ type, from })))
      .find(w => t.drachma - spent >= RULES.units[w.type].cost);
    if (way) plans.push({ ...way, to: id, defend: true });
  }

  // 2) 공격: 갈 수 있는 곳 중 목표 고르기
  const attackN = { aggressive: 3, balanced: 2, defensive: 1 }[style];
  let tries = 0;
  while (plans.length < maxUnits && plans.filter(p => !p.defend).length < attackN && tries++ < 20) {
    const spent = plans.reduce((a, p) => a + RULES.units[p.type].cost, 0);
    const opts = [];
    // 모든 병종 × 출발지 × 목적지 중에서 고른다 (병종을 먼저 정하지 않음)
    for (const type of ['infantry', 'cavalry', 'ship']) {
      const cost = RULES.units[type].cost;
      if (t.drachma - spent < cost) continue;
      for (const from of origins()) for (const to of reachable(graph, from, type)) {
        const n = graph.node[to];
        if (to === t.capitalId || s.regions[to]?.owner === t.id) continue;
        if (to === graph.center && s.round <= RULES.truceRound) continue;
        let w = 1;
        if (n.type === 'capital') { if (t.drachma - spent < RULES.capitalRaid.minDrachma + cost) continue; w = style === 'aggressive' ? .8 : .2; }
        else if (!s.regions[to].owner) w = 3; // 빈 땅 선호
        if (n.type === 'center') w *= 2.5;
        opts.push({ type, from, to, w: w / cost });
      }
    }
    if (!opts.length) continue;
    const total = opts.reduce((a, o) => a + o.w, 0);
    let r = rnd() * total, o = opts[0];
    for (const x of opts) { r -= x.w; if (r <= 0) { o = x; break; } }
    if (plans.some(p => p.to === o.to)) continue;
    plans.push({ type: o.type, from: o.from, to: o.to });
  }

  // 구매 + 명령
  for (const p of plans) {
    const u = RULES.units[p.type];
    if (t.drachma < u.cost) break;
    t.drachma -= u.cost;
    const id = `${t.id}-${s.round}-${t.units.length}`;
    t.units.push({ id, type: p.type });
    try { setOrder(s, graph, t.id, { unitId: id, from: p.from, to: p.to }); } catch { /* 규칙상 불가하면 버림 */ }
  }
}

function botOffer(s, t) {
  const reserve = t.style === 'aggressive' ? RULES.capitalRaid.minDrachma : 2;
  if (t.drachma - RULES.offering.cost >= reserve) { try { makeOffering(s, t.id); } catch {} }
}

function resolveBattles(s) {
  for (const b of s.battles) {
    if (b.status === 'done') continue;
    if (b.kind === 'quiz') recordResult(s, b.id, { win: rnd() < QUIZ_WIN[graph.node[b.target].type] });
    else if (b.kind === 'raid') recordResult(s, b.id, { ranking: shuffle([b.defender, ...b.teams]) });
    else recordResult(s, b.id, { ranking: shuffle([...b.teams]) });
  }
}

function playGame() {
  const s = createState();
  const seats = shuffle([...CAPS]);
  const teams = Object.values(s.teams);
  teams.forEach((t, i) => { t.capitalId = seats[i]; t.style = pick(STYLES); });
  applySeatBonus(s, teams.map(t => t.id)); // 자리 고른 순서 = 팀 순서로 가정
  dealOracles(s, ORACLE_CARDS);
  s.config.rounds = ROUNDS;
  const perRound = [];

  for (let r = 1; r <= ROUNDS; r++) {
    s.round = r; s.phase = 'plan'; s.orders = {}; s.battles = [];
    teams.forEach(t => { t.units = []; });
    for (const t of shuffle([...teams])) { botTurn(s, t, t.style); botOffer(s, t); }
    s.phase = 'reveal'; resolveReveal(s, graph);
    s.phase = 'battle'; resolveBattles(s);
    // 주둔 문제 풀이: 팀마다 0~4 드라크마 (난이도 섞어서)
    for (const t of teams) {
      const solved = 2 + Math.floor(rnd() * 7);
      for (let k = 0; k < solved; k++) { try { studyAnswer(s, t.id, pick(['easy', 'easy', 'normal', 'hard']), rnd() < .75); } catch { break; } }
    }
    s.phase = 'settle'; settleIncome(s, graph);
    perRound.push({
      drachma: teams.reduce((a, t) => a + t.drachma, 0) / 7,
      units: s.battles.length,
      owned: Object.values(s.regions).filter(x => x.owner).length,
      raids: s.battles.filter(b => b.kind === 'raid').length,
      games: s.battles.filter(b => b.kind === 'multi').length, quiz: s.battles.filter(b => b.kind === 'quiz').length,
      maxArena: Math.max(0, ...['plain', 'mountain', 'island'].map(a => s.battles.filter(b => b.kind === 'multi' && b.arena === a).length)),
    });
    gameHist[Math.min(perRound.at(-1).games, 12)] = (gameHist[Math.min(perRound.at(-1).games, 12)] ?? 0) + 1;
  }
  s.phase = 'ended';
  const fame = computeFame(s, graph);
  return { s, fame, perRound, teams };
}

// ───────── 실행 ─────────
const gameHist = {};
const agg = { byCap: {}, winsByCap: {}, winsByStyle: {}, gamesByStyle: {}, fameTotals: [], margins: [], perRound: [], tie: 0, endDrachma: [], oracleRate: {}, oracleN: {}, centerOwned: 0, zero: 0 };
for (let g = 0; g < GAMES; g++) {
  const { fame, perRound, teams, s } = playGame();
  const sorted = [...teams].sort((a, b) => fame[a.id].rank - fame[b.id].rank);
  const top = fame[sorted[0].id].total, second = fame[sorted[1].id].total;
  if (fame[sorted[1].id].rank === 1) agg.tie++;
  const winners = sorted.filter(t => fame[t.id].rank === 1);
  for (const w of winners) { agg.winsByCap[w.capitalId] = (agg.winsByCap[w.capitalId] ?? 0) + 1 / winners.length; agg.winsByStyle[w.style] = (agg.winsByStyle[w.style] ?? 0) + 1 / winners.length; }
  for (const t of teams) {
    const c = (agg.byCap[t.capitalId] ??= { terr: 0, raided: 0, raids: 0, n: 0 }); c.n++; c.terr += fame[t.id].territory; c.raided += t.stats.raided; c.raids += t.stats.raids;
    agg.gamesByStyle[t.style] = (agg.gamesByStyle[t.style] ?? 0) + 1;
    agg.fameTotals.push(fame[t.id].total); agg.endDrachma.push(t.drachma);
    agg.oracleN[t.oracleId] = (agg.oracleN[t.oracleId] ?? 0) + 1;
    agg.oracleRate[t.oracleId] = (agg.oracleRate[t.oracleId] ?? 0) + fame[t.id].oracle;
    if (Object.values(s.regions).every(r => r.owner !== t.id)) agg.zero++;
  }
  if (s.regions[graph.center].owner) agg.centerOwned++;
  agg.margins.push(top - second);
  perRound.forEach((p, i) => { const a = (agg.perRound[i] ??= { drachma: 0, units: 0, owned: 0, raids: 0, games: 0, quiz: 0, maxArena: 0 }); for (const k in p) a[k] += p[k] / GAMES; });
}

const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const pct = x => `${(x * 100).toFixed(1)}%`;
const name = id => graph.node[id]?.name ?? id;
console.log(`\n=== ${GAMES}판 · ${ROUNDS}라운드 · 시작 드라크마 ${RULES.startDrachma} ===\n`);
console.log('라운드별 평균 (팀 평균 드라크마 / 전투 수 / 주인 있는 지역 / 수도 침공)');
agg.perRound.forEach((p, i) => console.log(`  ${i + 1}R  Δ${p.drachma.toFixed(1)}  전투 ${p.units.toFixed(1)}  전장 미니게임 ${p.games.toFixed(1)} (한 전장 최대 ${p.maxArena.toFixed(1)})  자리 문제 ${p.quiz.toFixed(1)}  점령 ${p.owned.toFixed(1)}/11  침공 ${p.raids.toFixed(2)}`));
console.log('라운드당 미니게임 수 분포(전장 운영진이 맡는 다팀전):', Object.entries(gameHist).map(([k, v]) => `${k}개 ${pct(v / (GAMES * ROUNDS))}`).join(' · '));
console.log('\n수도별 우승 확률 (공평하면 모두 14.3% 근처)');
for (const c of CAPS) { const b = agg.byCap[c]; console.log(`  ${name(c).padEnd(5)} ${pct((agg.winsByCap[c] ?? 0) / GAMES)}   (끝날 때 땅 ${(b.terr / b.n).toFixed(2)} · 약탈 ${(b.raids / b.n).toFixed(2)} · 약탈당함 ${(b.raided / b.n).toFixed(2)})`); }
console.log('\n성향별 우승 확률 (한 팀이 그 성향일 때, 공평하면 14.3%)');
for (const st of STYLES) console.log(`  ${({ aggressive: '공격형', balanced: '균형형', defensive: '수비형' })[st].padEnd(5)} ${pct((agg.winsByStyle[st] ?? 0) / agg.gamesByStyle[st])}`);
console.log('\n명성: 평균', avg(agg.fameTotals).toFixed(1), '· 최고', Math.max(...agg.fameTotals), '· 1·2위 차이 평균', avg(agg.margins).toFixed(2), '· 동점 규칙 적용 후 공동 1위', pct(agg.tie / GAMES));
console.log('종료 시 드라크마 평균', avg(agg.endDrachma).toFixed(1), '· 영토 0인 팀 비율', pct(agg.zero / (GAMES * 7)), '· 델포이 주인 있음', pct(agg.centerOwned / GAMES));
console.log('\n비밀 신탁 달성률');
for (const c of ORACLE_CARDS) console.log(`  ${c.text.padEnd(26)} ${pct((agg.oracleRate[c.id] ?? 0) / (agg.oracleN[c.id] || 1))}`);
