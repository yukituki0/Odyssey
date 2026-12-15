import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, map } from '../src/state.js';
import { buildGraph, reachable, submitOrders, resolveReveal, recordResult, settleIncome, assignGames, studyAnswer, studyCap, computeFame } from '../src/game.js';
import { RULES } from '../../shared/rules.js';

const graph = buildGraph(map);
const CAPS = ['phthia', 'troy', 'knossos', 'mycenae', 'sparta', 'pylos', 'ithaca'];

function setup(round = 2) {
  const s = createState();
  CAPS.forEach((c, i) => { s.teams[`t${i + 1}`].capitalId = c; });
  s.round = round; s.phase = 'orders'; s.battles = [];
  return s;
}
const give = (s, teamId, type) => { const id = `${teamId}-${type}-${s.teams[teamId].units.length}`; s.teams[teamId].units.push({ id, type }); return id; };

test('함선 2칸·크노소스–타이게토스 뱃길', () => {
  assert.ok(reachable(graph, 'knossos', 'ship').has('taygetus'));
  assert.ok(reachable(graph, 'troy', 'ship').has('knossos')); // 로도스를 거쳐 2칸
});

test('이동 범위: 병종별', () => {
  assert.deepEqual([...reachable(graph, 'phthia', 'infantry')].sort(), ['pindus', 'thrace']);
  assert.ok(reachable(graph, 'phthia', 'cavalry').has('delphi'));
  assert.ok(reachable(graph, 'phthia', 'cavalry').has('troy'));
  assert.deepEqual([...reachable(graph, 'knossos', 'infantry')], []); // 크노소스는 육로 없음
  assert.ok(reachable(graph, 'knossos', 'ship').has('cyclops'));
  assert.ok(!reachable(graph, 'cyclops', 'ship').has('troy')); // 모험의 섬 → 수도는 막음
});

test('명령 검사: 출발지·휴전·수도 침공 조건', () => {
  const s = setup(1);
  const cav = give(s, 't1', 'cavalry');
  assert.throws(() => submitOrders(s, graph, 't1', [{ unitId: cav, from: 'phthia', to: 'delphi' }]), /휴전/);
  s.round = 2;
  submitOrders(s, graph, 't1', [{ unitId: cav, from: 'phthia', to: 'delphi' }]);
  const inf = give(s, 't1', 'infantry');
  assert.throws(() => submitOrders(s, graph, 't1', [{ unitId: inf, from: 'thrace', to: 'troy' }]), /수도나 우리 땅/);
  s.regions.thrace.owner = 't1';
  s.teams.t1.drachma = 3;
  assert.throws(() => submitOrders(s, graph, 't1', [{ unitId: inf, from: 'thrace', to: 'troy' }]), /드라크마 4개/);
  s.teams.t1.drachma = 4;
  submitOrders(s, graph, 't1', [{ unitId: inf, from: 'thrace', to: 'troy' }]);
});

test('공개 → 전투 종류 판정', () => {
  const s = setup();
  s.regions.arcadia.owner = 't4'; // 미케네 팀 땅
  s.regions.taygetus.owner = 't5';
  // 아르카디아: t5 공격, 주인 t4가 자기 땅으로 보병 보냄(지키기) → multi
  submitOrders(s, graph, 't5', [{ unitId: give(s, 't5', 'infantry'), from: 'sparta', to: 'arcadia' }, { unitId: give(s, 't5', 'infantry'), from: 'sparta', to: 'taygetus' }]);
  submitOrders(s, graph, 't4', [{ unitId: give(s, 't4', 'infantry'), from: 'mycenae', to: 'arcadia' }]);
  // 타이게토스: t6 공격, 주인 t5는 자기 땅에 보병 보냄(방어로 취급) → multi
  submitOrders(s, graph, 't6', [{ unitId: give(s, 't6', 'infantry'), from: 'pylos', to: 'taygetus' }, { unitId: give(s, 't6', 'infantry'), from: 'pylos', to: 'elis' }]);
  // 엘리스: 주인 없음, t6 혼자 → 그냥 점령
  // 트라키아: 주인 없음, t1·t2 → multi
  submitOrders(s, graph, 't1', [{ unitId: give(s, 't1', 'infantry'), from: 'phthia', to: 'thrace' }]);
  submitOrders(s, graph, 't2', [{ unitId: give(s, 't2', 'infantry'), from: 'troy', to: 'thrace' }]);
  const b = Object.fromEntries(resolveReveal(s, graph).map(x => [x.target, x]));
  assert.equal(b.arcadia.kind, 'multi'); assert.deepEqual(b.arcadia.teams, ['t4', 't5']);
  assert.equal(b.taygetus.kind, 'multi'); assert.deepEqual(b.taygetus.teams.sort(), ['t5', 't6']);
  assert.equal(b.elis.kind, 'auto'); assert.equal(s.regions.elis.owner, 't6'); assert.equal(b.elis.solo, true); // 빈 땅 → 문제 풀이 상한 +2
  assert.equal(studyCap(s, 't6'), RULES.study.capPerRound + RULES.soloQuizCap); assert.equal(studyCap(s, 't1'), RULES.study.capPerRound);
  assert.equal(b.thrace.kind, 'multi'); assert.equal(b.thrace.arena, 'plain');
});

test('방어 안 한 땅은 자동 점령', () => {
  const s = setup();
  s.regions.pindus.owner = 't7';
  submitOrders(s, graph, 't1', [{ unitId: give(s, 't1', 'infantry'), from: 'phthia', to: 'pindus' }]);
  const [b] = resolveReveal(s, graph);
  assert.equal(b.kind, 'auto'); assert.equal(s.regions.pindus.owner, 't1');
});

test('결과 입력: 다팀전 보상·배상금, 수도 약탈 성공/실패', () => {
  const s = setup();
  submitOrders(s, graph, 't1', [{ unitId: give(s, 't1', 'infantry'), from: 'phthia', to: 'thrace' }]);
  submitOrders(s, graph, 't2', [{ unitId: give(s, 't2', 'infantry'), from: 'troy', to: 'thrace' }]);
  s.regions.thrace.owner = null;
  const before = { t1: s.teams.t1.drachma, t2: s.teams.t2.drachma };
  const [b] = resolveReveal(s, graph);
  recordResult(s, b.id, { ranking: ['t2', 't1'] });
  assert.equal(s.regions.thrace.owner, 't2');
  assert.equal(s.teams.t2.drachma, before.t2 + 1 + RULES.indemnity[2]); // 1등 +1, 2등 배상금
  assert.equal(s.teams.t1.drachma, before.t1 - RULES.indemnity[2]);
  assert.throws(() => recordResult(s, b.id, { ranking: ['t1', 't2'] }), /이미/);

  const r = setup();
  r.regions.thrace.owner = 't1';
  r.teams.t1.drachma = 10; r.teams.t3.drachma = 10; r.teams.t2.drachma = 5;
  submitOrders(r, graph, 't1', [{ unitId: give(r, 't1', 'infantry'), from: 'thrace', to: 'troy' }]);
  submitOrders(r, graph, 't3', [{ unitId: give(r, 't3', 'ship'), from: 'knossos', to: 'troy' }]);
  const [raid] = resolveReveal(r, graph);
  assert.equal(raid.kind, 'raid'); assert.equal(raid.defender, 't2');
  assert.throws(() => recordResult(r, raid.id, { ranking: ['t1', 't3'] }), /수비 팀/);
  recordResult(r, raid.id, { ranking: ['t1', 't2', 't3'] }); // t1 성공, t3는 수비보다 아래 → 실패
  assert.equal(r.teams.t1.drachma, 13);
  assert.equal(r.teams.t3.drachma, 10 - RULES.capitalRaid.failPenalty);
  assert.equal(r.teams.t2.drachma, 5 - 3 + RULES.capitalRaid.failPenalty);
  assert.equal(r.teams.t1.stats.raids, 1);
});

test('정산 수입, 문제 풀이 환전·상한, 명성', () => {
  const s = setup();
  s.regions.thrace.owner = 't1'; s.regions.rhodes.owner = 't1'; s.regions.delphi.owner = 't1';
  const d = s.teams.t1.drachma;
  assert.equal(settleIncome(s, graph).t1, 2 + 1 + 1 + 1);
  assert.equal(s.teams.t1.drachma, d + 5);

  const e = setup();
  const S = RULES.study, hardOne = () => { let p = 0; for (let i = 0; i < S.hard; i++) p += studyAnswer(e, 't1', 'hard', true).paid; return p; };
  for (let i = 0; i < S.easy - 1; i++) assert.equal(studyAnswer(e, 't1', 'easy', true).paid, 0);
  assert.equal(studyAnswer(e, 't1', 'easy', true).paid, 1);
  for (let i = 1; i < S.capPerRound; i++) assert.equal(hardOne(), 1);
  assert.throws(() => studyAnswer(e, 't1', 'hard', true), /상한/);

  s.teams.t1.stats.raids = 1;
  const f = computeFame(s, graph).t1;
  assert.deepEqual({ ...f, drachma: undefined }, { territory: 3, capital: 2, raid: 2, center: 2, oracle: 0, offering: 0, total: 9, lands: 3, drachma: undefined, rank: 1 });
});

test('수도 침공 여러 팀: 1등 공격 팀만 성공, 수비보다 위인 팀은 무사', () => {
  const r = setup();
  r.regions.thrace.owner = 't1'; r.regions.rhodes.owner = 't3';
  r.teams.t1.drachma = 10; r.teams.t3.drachma = 10; r.teams.t2.drachma = 2;
  submitOrders(r, graph, 't1', [{ unitId: give(r, 't1', 'infantry'), from: 'thrace', to: 'troy' }]);
  submitOrders(r, graph, 't3', [{ unitId: give(r, 't3', 'ship'), from: 'rhodes', to: 'troy' }]);
  const [raid] = resolveReveal(r, graph);
  recordResult(r, raid.id, { ranking: ['t3', 't1', 't2'] });
  assert.equal(r.teams.t3.drachma, 12); // 수비 팀에 2밖에 없어서 2만 약탈
  assert.equal(r.teams.t1.drachma, 10); // 수비보다 위 → 변화 없음
  assert.equal(r.teams.t2.drachma, 0);
  assert.deepEqual(raid.success, { t1: null, t3: true });
});

test('수도 침공 실패 벌금도 있는 만큼만 (마이너스 없음)', () => {
  const r = setup();
  r.regions.thrace.owner = 't1';
  r.teams.t1.drachma = 4; r.teams.t2.drachma = 5;
  submitOrders(r, graph, 't1', [{ unitId: give(r, 't1', 'infantry'), from: 'thrace', to: 'troy' }]);
  const [raid] = resolveReveal(r, graph);
  r.teams.t1.drachma = 1; // 공개 뒤 다른 전투 배상금 등으로 돈이 줄어든 상황
  recordResult(r, raid.id, { ranking: ['t2', 't1'] });
  assert.equal(r.teams.t1.drachma, 0);
  assert.equal(r.teams.t2.drachma, 6 + RULES.capitalRaid.defendPerAttacker); // 벌금 1 + 다 막은 보너스 (1나라분)
});

import { requestChannel, respondChannel, sendMessage } from '../src/game.js';

test('외교: 1:1 수락, 거절 시 일부 환불, 동맹방', () => {
  const s = setup(); s.phase = 'plan';
  const d = id => s.teams[id].drachma;
  const start = d('t1');
  const a = requestChannel(s, 't1', ['t2']);
  assert.equal(d('t1'), start - 2);
  assert.throws(() => sendMessage(s, 't1', a.id, '안녕'), /참여 중/);
  respondChannel(s, 't2', a.id, true);
  assert.equal(d('t2'), start - 2);
  sendMessage(s, 't2', a.id, '동맹하자');
  assert.equal(a.messages.length, 1);
  assert.throws(() => sendMessage(s, 't3', a.id, '엿보기'), /참여 중/);
  assert.equal(s.teams.t1.stats.channelsOpened, 1);

  const b = requestChannel(s, 't3', ['t4']);
  respondChannel(s, 't4', b.id, false);
  assert.equal(b.status, 'rejected');
  assert.equal(d('t3'), start - 2 + 1);

  const c = requestChannel(s, 't5', ['t6', 't7']);
  respondChannel(s, 't6', c.id, false);
  respondChannel(s, 't7', c.id, true);
  assert.equal(c.status, 'open'); assert.deepEqual(c.members, ['t5', 't7']);
  assert.equal(d('t5'), start - 2); // 한 팀이라도 수락하면 환불 없음

  s.round += 1;
  assert.throws(() => sendMessage(s, 't1', a.id, '다음 라운드'), /지난 라운드/);
});

import { sphinxAttempt, dealOracles, oracleAchieved, applySeatBonus } from '../src/game.js';
import { ORACLE_CARDS } from '../../shared/rules.js';

test('스핑크스: 비용·횟수·정보', () => {
  const s = setup(); s.phase = 'plan';
  s.teams.t2.units = [{ id: 'x', type: 'cavalry' }];
  const d = s.teams.t1.drachma;
  const r = sphinxAttempt(s, 't1', { correct: true, target: 't2', info: 'units' });
  assert.deepEqual(r.intel.value, ['cavalry']);
  assert.equal(s.teams.t1.drachma, d - 1);
  assert.throws(() => sphinxAttempt(s, 't1', { correct: false }), /이미 도전/);
  assert.equal(sphinxAttempt(s, 't3', { correct: false }).correct, false); // 틀려도 비용
});

test('비밀 신탁: 배분과 판정', () => {
  const s = setup();
  dealOracles(s, ORACLE_CARDS);
  const ids = Object.values(s.teams).map(t => t.oracleId);
  assert.equal(new Set(ids).size, 7);
  const t1 = s.teams.t1; // 프티아: 이웃 접경은 핀도스·트라키아
  t1.oracleId = 'expand';
  assert.equal(oracleAchieved(s, graph, t1, ['pindus']), false);
  assert.equal(oracleAchieved(s, graph, t1, ['pindus', 'thrace']), true);
  t1.oracleId = 'sea';
  assert.equal(oracleAchieved(s, graph, t1, ['rhodes', 'cyclops']), true);
  t1.oracleId = 'fortress';
  assert.equal(computeFame(s, graph).t1.oracle, 0); // 땅 0곳
  s.regions.thrace.owner = 't1'; s.regions.pindus.owner = 't1';
  assert.equal(computeFame(s, graph).t1.oracle, 1);
  t1.stats.raided = 1;
  assert.equal(computeFame(s, graph).t1.oracle, 0);
});

test('자리 배정 보너스: 5·6등 +1, 7등 +2, 한 번만', () => {
  const s = setup();
  const order = ['t3', 't1', 't2', 't4', 't5', 't6', 't7'];
  applySeatBonus(s, order);
  assert.equal(s.teams.t3.drachma, 8); assert.equal(s.teams.t5.drachma, 9); assert.equal(s.teams.t7.drachma, 10);
  assert.throws(() => applySeatBonus(s, order), /이미/);
});

import { setOrder, clearOrder } from '../src/game.js';

test('부대별 명령 저장·덮어쓰기·취소', () => {
  const s = setup();
  const a = give(s, 't1', 'infantry'), b = give(s, 't1', 'cavalry');
  setOrder(s, graph, 't1', { unitId: a, from: 'phthia', to: 'thrace' });
  setOrder(s, graph, 't1', { unitId: b, from: 'phthia', to: 'delphi' });
  setOrder(s, graph, 't1', { unitId: a, from: 'phthia', to: 'pindus' });
  assert.deepEqual(s.orders.t1.map(o => o.to).sort(), ['delphi', 'pindus']);
  clearOrder(s, 't1', b);
  assert.deepEqual(s.orders.t1.map(o => o.to), ['pindus']);
  assert.throws(() => setOrder(s, graph, 't1', { unitId: a, from: 'phthia', to: 'troy' }), /갈 수 없소/);
});

import { makeOffering } from '../src/game.js';

test('신전 봉헌: 돈 → 명성, 라운드당 1번', () => {
  const s = setup(); s.phase = 'plan'; s.teams.t1.drachma = 12;
  makeOffering(s, 't1');
  assert.equal(s.teams.t1.drachma, 7);
  assert.throws(() => makeOffering(s, 't1'), /이미/);
  s.round += 1; makeOffering(s, 't1');
  assert.equal(computeFame(s, graph).t1.offering, 2);
});

test('동점 순위: 명성 → 땅 → 약탈 → 남은 돈', () => {
  const s = setup();
  s.regions.thrace.owner = 't1'; s.regions.pindus.owner = 't1';           // t1: 땅 2
  s.regions.rhodes.owner = 't2'; s.teams.t2.stats.offerings = 1;          // t2: 땅 1 + 봉헌 1 → 명성 같음
  const f = computeFame(s, graph);
  assert.equal(f.t1.total, f.t2.total);
  assert.equal(f.t1.rank, 1); assert.equal(f.t2.rank, 2);                 // 땅이 많은 t1이 위
  s.teams.t3.drachma = 9; s.teams.t4.drachma = 9;
  const g = computeFame(s, graph);
  assert.equal(g.t3.rank, g.t4.rank);                                     // 다 같으면 공동
});

test('미니게임: 땅·수도마다 자기 목록을 전투 날 때마다 차례로 (2개면 번갈아)', () => {
  const s = setup();
  s.config.minigames = { thrace: ['가', '나'], arcadia: ['다', '라'], naxos: ['섬1'], troy: ['스무고개'], capital: ['약1', '약2'] };
  const B = (id, target, kind = 'multi') => ({ id, target, kind, teams: [], status: 'pending' });
  s.battles = [B('a', 'thrace'), B('b', 'arcadia'), B('c', 'naxos'), B('d', 'pindus'), B('e', 'thrace', 'auto'), B('r1', 'troy', 'raid'), B('r2', 'sparta', 'raid')];
  assignGames(s);
  assert.deepEqual(s.battles.map(b => b.game ?? null), ['가', '다', '섬1', null, null, '스무고개', '약1']); // 땅·수도마다 다른 게임, 싸움 없는 점령은 게임 없음, 수도 목록이 비면 예전 공통 목록
  s.battles = [B('f', 'thrace'), B('g', 'naxos')]; assignGames(s);
  assert.deepEqual(s.battles.map(b => b.game), ['나', '섬1']);
  s.battles = [B('h', 'thrace')]; assignGames(s);
  assert.equal(s.battles[0].game, '가'); // 번갈아
});

test('다팀전 배상금: 진 팀이 1등에게, 가진 만큼만', async () => {
  const { RULES } = await import('../../shared/rules.js');
  const keep = RULES.indemnity; RULES.indemnity = { 2: 2, 3: 3 };
  try {
    const s = setup();
    s.teams.t1.drachma = 0; s.teams.t2.drachma = 5; s.teams.t3.drachma = 1;
    s.battles = [{ id: 'x', kind: 'multi', target: 'thrace', teams: ['t1', 't2', 't3'], status: 'pending' }];
    const b = recordResult(s, 'x', { ranking: ['t1', 't2', 't3'] });
    assert.deepEqual(b.indemnity, { t2: 2, t3: 1 });
    assert.equal(s.teams.t1.drachma, 0 + RULES.battleReward[1] + 3);
    assert.equal(s.teams.t3.drachma, 0);
  } finally { RULES.indemnity = keep; }
});

test('수도 침공: 명령 뒤 돈을 써서 4개 미만이면 공개 때 취소', () => {
  const r = setup();
  r.regions.thrace.owner = 't1';
  r.teams.t1.drachma = 4; r.teams.t2.drachma = 5;
  submitOrders(r, graph, 't1', [{ unitId: give(r, 't1', 'infantry'), from: 'thrace', to: 'troy' }]);
  r.teams.t1.drachma = 1; // 명령을 넣은 뒤 부대·봉헌 등에 씀
  const bs = resolveReveal(r, graph);
  assert.equal(bs.length, 1);
  assert.equal(bs[0].kind, 'cancel'); assert.equal(bs[0].status, 'done');
  assert.deepEqual(bs[0].teams, ['t1']);
  assert.equal(r.teams.t1.drachma, 1); assert.equal(r.teams.t2.drachma, 5);
});

test('외교관 카드: 서로 다른 라운드에 2번', () => {
  const s = setup(1); s.phase = 'plan';
  respondChannel(s, 't2', requestChannel(s, 't1', ['t2']).id, true);
  respondChannel(s, 't3', requestChannel(s, 't1', ['t3']).id, true);
  assert.equal(s.teams.t1.stats.channelsOpened, 2);
  assert.equal(oracleAchieved(s, graph, { ...s.teams.t1, oracleId: 'diplomat' }, []), false); // 같은 라운드 2번은 1로 셈
  s.round = 2;
  respondChannel(s, 't2', requestChannel(s, 't1', ['t2']).id, true);
  assert.equal(oracleAchieved(s, graph, { ...s.teams.t1, oracleId: 'diplomat' }, []), true);
});

test('모험의 섬에서 수도로는 못 감 (섬을 거친 수도 공격 막기)', () => {
  const s = setup();
  const r = reachable(graph, 'troy', 'ship');
  assert.ok(r.has('cyclops') && r.has('circe'));                  // 수도 → 섬은 됨
  for (const c of ['phthia', 'knossos', 'mycenae', 'sparta', 'pylos', 'ithaca']) {
    if (c === 'knossos') continue;                               // 트로이–로도스–크노소스 뱃길은 원래 있음
    assert.ok(!r.has(c), `트로이 함선이 ${c}에 가면 안 됨`);
  }
  assert.ok(!reachable(graph, 'cyclops', 'ship').has('troy'));    // 섬에서 수도로 출발도 안 됨
});

test('싸움 없이 점령: 그 라운드 문제 풀이 상한 +2 (1곳마다)', () => {
  const s = createState();
  s.round = 2;
  s.battles = [
    { id: 'x', round: 2, kind: 'auto', solo: true, winner: 't1' },
    { id: 'y', round: 2, kind: 'auto', solo: true, winner: 't1' },
    { id: 'z', round: 1, kind: 'auto', solo: true, winner: 't1' }, // 지난 라운드는 안 침
    { id: 'w', round: 2, kind: 'multi', winner: 't1' }, // 다팀전 승리는 해당 없음
  ];
  const cap = RULES.study.capPerRound + 2 * RULES.soloQuizCap;
  assert.equal(studyCap(s, 't1'), cap);
  for (let i = 0; i < cap; i++) {
    for (let j = 1; j < RULES.study.hard; j++) assert.equal(studyAnswer(s, 't1', 'hard', true).paid, 0);
    assert.equal(studyAnswer(s, 't1', 'hard', true).paid, 1);
  }
  assert.throws(() => studyAnswer(s, 't1', 'hard', true), /상한/);
});

test('수도 약탈: 성공하면 다음 라운드 침공 쉬기, 수비가 1등이면 쳐들어온 나라 수만큼 보너스', () => {
  const { s, graph: g } = (() => { const s = setup(); return { s, graph }; })();
  s.phase = 'plan'; s.round = 2;
  for (const id of ['t1', 't3', 't2']) s.teams[id].drachma = 20;
  // t1(프티아) 기병으로 트로이, t3(크노소스) 함선으로 트로이 → 수비 t2가 1등
  submitOrders(s, g, 't1', [{ unitId: give(s, 't1', 'cavalry'), from: 'phthia', to: 'troy' }]);
  submitOrders(s, g, 't3', [{ unitId: give(s, 't3', 'ship'), from: 'knossos', to: 'troy' }]);
  let [raid] = resolveReveal(s, g);
  recordResult(s, raid.id, { ranking: ['t2', 't1', 't3'] });
  assert.equal(raid.defendBonus, 2 * RULES.capitalRaid.defendPerAttacker);
  assert.equal(s.teams.t2.drachma, 20 + 2 * RULES.capitalRaid.failPenalty + 2 * RULES.capitalRaid.defendPerAttacker); // 벌금 × 2 + 다 막은 보너스 × 2
  // 다음: t1이 성공 → 다음 라운드는 수도 침공 불가
  s.orders = {}; s.round = 3; s.phase = 'plan';
  submitOrders(s, g, 't1', [{ unitId: give(s, 't1', 'cavalry'), from: 'phthia', to: 'troy' }]);
  [raid] = resolveReveal(s, g);
  recordResult(s, raid.id, { ranking: ['t1', 't2'] });
  assert.equal(raid.defendBonus, undefined);
  s.orders = {}; s.round = 4; s.phase = 'plan';
  assert.throws(() => submitOrders(s, g, 't1', [{ unitId: give(s, 't1', 'cavalry'), from: 'phthia', to: 'troy' }]), /쉬오/);
  s.round = 5;
  submitOrders(s, g, 't1', [{ unitId: give(s, 't1', 'cavalry'), from: 'phthia', to: 'troy' }]); // 그다음 라운드는 다시 가능
});

test('문제를 틀리면 잠깐 새 문제를 못 받는다 (서버 처리 확인용 규칙 값)', () => {
  assert.ok(RULES.study.wrongWait >= 5 && RULES.study.wrongWait <= 10);
});

import { josa } from '../../shared/josa.js';
test('조사: 받침에 맞게', () => {
  assert.equal(josa('아킬레우스단', '은는'), '아킬레우스단은');
  assert.equal(josa('왕중왕', '을를'), '왕중왕을');
  assert.equal(josa('귀향자들', '이가'), '귀향자들이');
  assert.equal(josa('미노스 해군', '은는'), '미노스 해군은');
  assert.equal(josa('네스토르 학당', '과와'), '네스토르 학당과');
  assert.equal(josa('기병', '으로'), '기병으로');
  assert.equal(josa('전투', '으로'), '전투로');
  assert.equal(josa('명령 제출', '으로'), '명령 제출로');
  assert.equal(josa('Team7', '은는'), 'Team7는');
});

test('수도 침공은 한 라운드에 한 곳만 (같은 수도에 부대 2개는 괜찮음)', () => {
  const s = setup(); s.phase = 'plan'; s.teams.t5.drachma = 20;
  const a = give(s, 't5', 'cavalry'), b = give(s, 't5', 'cavalry');
  // 한 번에 제출: 미케네·필로스 동시 → 막음
  assert.throws(() => submitOrders(s, graph, 't5', [{ unitId: a, from: 'sparta', to: 'mycenae' }, { unitId: b, from: 'sparta', to: 'pylos' }]), /한 곳만/);
  // 부대 하나씩: 먼저 미케네, 다음 필로스 → 막음
  setOrder(s, graph, 't5', { unitId: a, from: 'sparta', to: 'mycenae' });
  assert.throws(() => setOrder(s, graph, 't5', { unitId: b, from: 'sparta', to: 'pylos' }), /한 곳만/);
  // 같은 수도에 2개는 괜찮음, 같은 부대의 목표를 다른 수도로 바꾸는 것도 괜찮음
  setOrder(s, graph, 't5', { unitId: b, from: 'sparta', to: 'mycenae' });
  clearOrder(s, 't5', b);
  setOrder(s, graph, 't5', { unitId: a, from: 'sparta', to: 'pylos' });
  assert.deepEqual(s.orders.t5.map(o => o.to), ['pylos']);
  // 수도 하나 + 일반 땅은 괜찮음
  setOrder(s, graph, 't5', { unitId: b, from: 'sparta', to: [...reachable(graph, 'sparta', 'cavalry')].find(x => graph.node[x].type === 'border') });
  assert.equal(s.orders.t5.length, 2);
});

test('수도 미니게임: 7곳 모두 수도 탈환 게임, 예전 저장본도 채우거나 새 이름으로', async () => {
  const { withDefaults, RAID_GAME } = await import('../src/state.js');
  const s = createState();
  for (const c of CAPS) assert.deepEqual(s.config.minigames[c], [RAID_GAME]);
  const old = { config: { minigames: { phthia: ['스무고개 (동물)'], troy: ['우리가 정한 게임'], thrace: ['땅 게임'] } } };
  withDefaults(old);
  assert.deepEqual(old.config.minigames.phthia, [RAID_GAME]); // 예전 기본값 → 새 이름
  assert.deepEqual(old.config.minigames.troy, ['우리가 정한 게임']); // 운영진이 넣은 것은 그대로
  assert.deepEqual(old.config.minigames.ithaca, [RAID_GAME]); // 없던 칸 채움
  assert.deepEqual(old.config.minigames.thrace, ['땅 게임']);
  const none = withDefaults({ config: {} }); // 미니게임 칸 자체가 없던 저장본
  assert.equal(Object.keys(none.config.minigames).length, 7);
});
