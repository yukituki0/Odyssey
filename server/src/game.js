// 게임 규칙 로직 (소켓과 무관한 순수 함수). 테스트: server/test/game.test.js
import { josa } from '../../shared/josa.js';
import { RULES } from '../../shared/rules.js';

import { buildGraph, reachable } from '../../shared/graph.js';
export { buildGraph, reachable };

const capitalOwner = (s, nodeId) => Object.values(s.teams).find(t => t.capitalId === nodeId)?.id ?? null;
const ownerOf = (s, nodeId) => s.regions[nodeId]?.owner ?? capitalOwner(s, nodeId);

// ───────── 명령 검사 ─────────
// order: { unitId, from, to }   우리 땅으로 보내면 그 땅을 지키는 것
// others: 이 나라의 다른 부대 명령 (한 라운드에 수도 침공은 한 곳만 검사용)
export function validateOrder(s, graph, teamId, order, others = (s.orders[teamId] ?? []).filter(o => o.unitId !== order.unitId)) {
  const t = s.teams[teamId];
  const unit = t.units.find(u => u.id === order.unitId);
  if (!unit) throw new Error('이번 라운드에 모집한 부대가 아니오');
  const to = order.to;
  if (!graph.node[to]) throw new Error('없는 땅이오');

  const from = order.from;
  if (!(from === t.capitalId || s.regions[from]?.owner === teamId)) throw new Error('수도나 우리 땅에서만 출발할 수 있소');
  if (!reachable(graph, from, unit.type).has(to)) throw new Error(`${josa(RULES.units[unit.type].name, '으로')}는 거기까지 갈 수 없소`);
  if (to === graph.center && s.round <= RULES.truceRound) throw new Error('신성 휴전 중이오. 이번 라운드에는 델포이에 들어갈 수 없소');
  if (to === t.capitalId) throw new Error('우리 수도로는 출전할 수 없소');
  if (graph.node[to].type === 'capital') {
    if (!capitalOwner(s, to)) throw new Error('주인 없는 수도요');
    if (t.drachma < RULES.capitalRaid.minDrachma) throw new Error(`수도 침공은 드라크마 ${RULES.capitalRaid.minDrachma}개 이상 있어야 하오`);
    if (raidResting(s, teamId)) throw new Error('지난 라운드에 수도를 털었으니 이번 라운드는 수도 침공을 쉬오');
    // 한 라운드에 수도 두 곳 동시 침공 금지 (같은 수도에 부대 2개는 괜찮음)
    if (others.some(o => o.to !== to && graph.node[o.to]?.type === 'capital')) throw new Error('수도 침공은 한 라운드에 한 곳만 할 수 있소');
  }
}

// 약탈 성공 다음 라운드는 수도 침공 쉬기
export const raidResting = (s, teamId) => (s.teams[teamId].raidRestUntil ?? 0) >= s.round;

// 팀이 명령 전체를 한 번에 제출 (다시 내면 덮어씀)
export function submitOrders(s, graph, teamId, orders) {
  if (s.phase !== 'orders' && s.phase !== 'plan') throw new Error('명령은 작전·명령 제출 때만 내릴 수 있소');
  const used = new Set();
  for (const o of orders) {
    if (used.has(o.unitId)) throw new Error('한 부대에 명령을 두 번 내릴 수 없소');
    used.add(o.unitId);
    validateOrder(s, graph, teamId, o, orders.filter(x => x.unitId !== o.unitId));
  }
  s.orders[teamId] = orders.map(o => ({ unitId: o.unitId, from: o.from ?? null, to: o.to }));
}

// 부대 하나씩 명령 저장/취소 (팀 기기 여러 대가 같은 명령을 함께 보도록 서버에 바로 저장)
export function setOrder(s, graph, teamId, order) {
  if (s.phase !== 'orders' && s.phase !== 'plan') throw new Error('명령은 작전·명령 제출 때만 내릴 수 있소');
  validateOrder(s, graph, teamId, order);
  const list = (s.orders[teamId] ?? []).filter(o => o.unitId !== order.unitId);
  list.push({ unitId: order.unitId, from: order.from ?? null, to: order.to });
  s.orders[teamId] = list;
}
export function clearOrder(s, teamId, unitId) {
  if (s.phase !== 'orders' && s.phase !== 'plan') throw new Error('명령은 작전·명령 제출 때만 바꿀 수 있소');
  s.orders[teamId] = (s.orders[teamId] ?? []).filter(o => o.unitId !== unitId);
}

// ───────── 공개: 명령 → 전투 목록 ─────────
// 전투 종류
//  multi : 2팀 이상 → 순위 입력, 1등이 차지
//  raid  : 남의 수도 침공 → 공격 팀마다 성공/실패
//  auto  : 1팀만 온 땅 (빈 땅이거나 주인이 안 지킴) → 그냥 점령 (미니게임·문제 없음)
//  cancel: 공개 때 드라크마가 침공 최소치보다 적은 수도 침공 → 취소 (명령 뒤에 돈을 써서 조건을 피하는 것 방지)
export function resolveReveal(s, graph) {
  const at = {}; // 목표 지역 → { attackers:Set, defended:bool }
  const cancels = new Map(); // 공개 시점에 드라크마가 모자란 수도 침공 → 취소 (부대는 소멸)
  for (const [teamId, orders] of Object.entries(s.orders)) {
    const t = s.teams[teamId];
    for (const o of orders) {
      if (graph.node[o.to]?.type === 'capital' && t.drachma < RULES.capitalRaid.minDrachma) {
        cancels.set(`${teamId}>${o.to}`, { teamId, target: o.to });
        continue;
      }
      const slot = (at[o.to] ??= { attackers: new Set(), defended: false });
      if (s.regions[o.to]?.owner === teamId) slot.defended = true;
      else slot.attackers.add(teamId);
    }
  }
  const battles = [];
  let n = 0;
  for (const [target, { attackers, defended }] of Object.entries(at)) {
    const node = graph.node[target];
    const arena = node.type === 'capital' ? 'capital' : node.terrain;
    const owner = ownerOf(s, target);
    const atk = [...attackers];
    if (!atk.length) continue; // 방어만 하고 아무도 안 옴
    const base = { id: `b${s.round}-${++n}`, round: s.round, target, arena, status: 'pending' };
    if (node.type === 'capital') battles.push({ ...base, kind: 'raid', defender: owner, teams: atk });
    else if (owner && defended) battles.push({ ...base, kind: 'multi', teams: [owner, ...atk] });
    else if (atk.length >= 2) battles.push({ ...base, kind: 'multi', teams: atk });
    else battles.push({ ...base, kind: 'auto', teams: atk, status: 'done', winner: atk[0], solo: true }); // 싸움 없이 점령(빈 땅이든 남의 땅이든): 출전 인원 복귀, 문제 풀이 상한 +2
  }
  for (const { teamId, target } of cancels.values()) {
    battles.push({ id: `b${s.round}-${++n}`, round: s.round, target, arena: 'capital', kind: 'cancel', teams: [teamId], status: 'done', winner: null });
  }
  s.battles = battles;
  for (const b of battles) if (b.kind === 'auto') s.regions[b.target].owner = b.winner;
  return battles;
}

// ───────── 전투 결과 입력 ─────────
// multi·raid: { ranking: [teamId...] } (raid는 수비 팀 포함) / quiz: { win: bool }
// 미니게임 배정: 땅마다 자기 게임 목록이 있고, 그 땅에서 전투가 날 때마다 목록을 차례로 돌린다 (2개면 번갈아).
// 수도 약탈전도 수도마다 자기 목록 (예전 저장본의 공통 'capital' 목록은 수도 목록이 비었을 때만 씀)
export const gameKey = (b, lists) => (b.kind === 'raid' && !lists[b.target]?.length ? 'capital' : b.target);
export function assignGames(s) {
  const lists = s.config.minigames ?? {};
  const next = (s.gameNext ??= {});
  for (const b of s.battles ?? []) {
    if (b.kind !== 'multi' && b.kind !== 'raid') continue;
    const k = gameKey(b, lists), list = lists[k] ?? [];
    if (!list.length) continue;
    const i = (next[k] ?? 0) % list.length;
    b.game = list[i]; next[k] = i + 1;
  }
}

export function recordResult(s, battleId, result) {
  const b = s.battles.find(x => x.id === battleId);
  if (!b) throw new Error('없는 전투요');
  if (b.status === 'done') throw new Error('이미 결과가 들어간 전투요');
  const T = id => s.teams[id];

  if (b.kind === 'multi') {
    const r = result.ranking ?? [];
    if (r.length !== b.teams.length || !b.teams.every(t => r.includes(t))) throw new Error('참가 팀 전체의 순위를 넣으시오');
    s.regions[b.target].owner = r[0];
    r.forEach((id, i) => { T(id).drachma += RULES.battleReward[i + 1] ?? 0; });
    b.indemnity = {};
    r.slice(1).forEach((id, i) => { // 배상금: 진 팀이 1등에게
      const pay = Math.min(RULES.indemnity[i + 2] ?? 0, Math.max(T(id).drachma, 0));
      if (pay) { T(id).drachma -= pay; T(r[0]).drachma += pay; b.indemnity[id] = pay; }
    });
    b.ranking = r; b.winner = r[0];
  } else if (b.kind === 'quiz') {
    if (typeof result.win !== 'boolean') throw new Error('정답 여부를 넣으시오');
    if (result.win) s.regions[b.target].owner = b.teams[0];
    b.winner = result.win ? b.teams[0] : null;
  } else if (b.kind === 'raid') {
    // 공격 팀이 여럿이어도 수비 팀과 한 판. 순위로 판정:
    //  1등이 공격 팀 → 그 팀만 약탈 성공
    //  수비 팀보다 아래인 공격 팀 → 실패 (벌금을 수비 팀에게)
    //  수비 팀보다 위지만 1등이 아닌 공격 팀 → 아무 일 없음
    const R = RULES.capitalRaid, def = T(b.defender);
    const all = [b.defender, ...b.teams];
    const r = result.ranking ?? [];
    if (r.length !== all.length || !all.every(t => r.includes(t))) throw new Error('수비 팀을 포함한 전체 순위를 넣으시오');
    const defRank = r.indexOf(b.defender);
    b.success = {};
    for (const id of b.teams) {
      const rank = r.indexOf(id);
      if (rank === 0) {
        const steal = Math.min(R.successSteal, Math.max(def.drachma, 0)); // 있는 만큼만
        def.drachma -= steal; T(id).drachma += steal;
        T(id).stats.raids += 1; def.stats.raided += 1;
        T(id).raidRestUntil = s.round + R.cooldown; // 다음 라운드는 수도 침공 쉬기
        b.success[id] = true;
      } else if (rank > defRank) {
        const pay = Math.min(R.failPenalty, Math.max(T(id).drachma, 0)); // 마이너스 없이 있는 만큼만
        T(id).drachma -= pay; def.drachma += pay;
        b.success[id] = false;
      } else b.success[id] = null;
    }
    if (defRank === 0) { // 수비 팀이 1등: 다 막음 → 쳐들어온 나라 수 × 2 추가
      b.defendBonus = b.teams.length * R.defendPerAttacker;
      def.drachma += b.defendBonus;
    }
    b.ranking = r; b.winner = r[0];
  }
  b.status = 'done';
  return b;
}

// ───────── 정산: 라운드 수입 ─────────
export function settleIncome(s, graph) {
  const report = {};
  for (const t of Object.values(s.teams)) {
    let gain = t.capitalId ? RULES.income.capital : 0;
    for (const [id, r] of Object.entries(s.regions)) {
      if (r.owner !== t.id) continue;
      gain += graph.node[id].terrain === 'island' ? RULES.income.island : RULES.income.territory;
    }
    t.drachma += gain;
    report[t.id] = gain;
    if (graph.center && s.regions[graph.center]?.owner === t.id) t.stats.centerRounds = (t.stats.centerRounds ?? 0) + 1;
  }
  return report;
}

// ───────── 문제 풀이 (주둔 인원, 팀 자리에서) ─────────
// 이번 라운드 상한: 기본 + 빈 땅 단독 점령 1곳마다 soloQuizCap
export function studyCap(s, teamId) {
  const solo = (s.battles ?? []).filter(b => b.round === s.round && b.kind === 'auto' && b.winner === teamId).length;
  return RULES.study.capPerRound + solo * RULES.soloQuizCap;
}
export function studyAnswer(s, teamId, level, correct) {
  const per = RULES.study[level];
  if (!per) throw new Error('난이도는 easy/normal/hard 중 하나여야 하오');
  const t = s.teams[teamId];
  const ex = (t.study ??= { round: s.round, earned: 0, count: { easy: 0, normal: 0, hard: 0 } });
  if (ex.round !== s.round) Object.assign(ex, { round: s.round, earned: 0, count: { easy: 0, normal: 0, hard: 0 } });
  if (!correct) return { paid: 0, ...ex };
  const cap = studyCap(s, teamId);
  if (ex.earned >= cap) throw new Error(`이번 라운드 문제 풀이 상한(${cap})에 도달했소`);
  ex.count[level] += 1;
  let paid = 0;
  if (ex.count[level] >= per) { ex.count[level] -= per; t.drachma += 1; ex.earned += 1; paid = 1; }
  return { paid, ...ex };
}

// ───────── 명성 (게임 종료 시점) ─────────
export function computeFame(s, graph, oracleCheck = (t, owned) => oracleAchieved(s, graph, t, owned)) {
  const F = RULES.fame, out = {};
  for (const t of Object.values(s.teams)) {
    const owned = Object.entries(s.regions).filter(([, r]) => r.owner === t.id).map(([id]) => id);
    const parts = {
      territory: owned.length * F.territory,
      capital: t.capitalId ? F.capital : 0,
      raid: t.stats.raids * F.raid,
      center: owned.includes(graph.center) ? F.centerBonus : 0,
      oracle: oracleCheck(t, owned) ? F.oracle : 0,
      offering: (t.stats.offerings ?? 0) * RULES.offering.fame,
    };
    out[t.id] = { ...parts, total: Object.values(parts).reduce((a, b) => a + b, 0), lands: owned.length, drachma: t.drachma };
  }
  // 순위: 명성 → 땅 개수 → 수도 약탈 횟수 → 남은 드라크마. 그래도 같으면 공동 순위
  const key = id => [out[id].total, out[id].lands, s.teams[id].stats.raids, out[id].drachma];
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
  const order = Object.keys(out).sort(cmp);
  order.forEach((id, i) => { out[id].rank = i > 0 && cmp(order[i - 1], id) === 0 ? out[order[i - 1]].rank : i + 1; });
  return out;
}

// ───────── 신전 봉헌: 돈 → 명성 ─────────
export function makeOffering(s, teamId) {
  if (s.phase !== 'plan') throw new Error('봉헌은 작전·외교 때만 할 수 있소');
  const O = RULES.offering, t = s.teams[teamId];
  const used = t.offeringRound === s.round ? t.offeringUsed : 0;
  if (used >= O.perRound) throw new Error('이번 라운드에는 이미 봉헌했소');
  if (t.drachma < O.cost) throw new Error(`봉헌하려면 드라크마 ${O.cost}개가 필요하오`);
  t.drachma -= O.cost;
  t.offeringRound = s.round; t.offeringUsed = used + 1;
  t.stats.offerings = (t.stats.offerings ?? 0) + 1;
}

// ───────── 비밀 외교 ─────────
// 요청 팀이 비용을 내고 1팀 이상 초대 → 수락한 팀도 비용을 내고 참여.
// 초대받은 팀이 모두 거절하면 요청 팀에 일부 환불. 채널은 그 라운드 동안만 쓸 수 있다.
const D = () => RULES.diplomacy;
const activeRound = s => {
  if (s.phase === 'lobby' || s.phase === 'ended') throw new Error('라운드 중에만 외교할 수 있소');
};

export function requestChannel(s, fromId, inviteIds) {
  activeRound(s);
  const invited = [...new Set(inviteIds)].filter(id => id !== fromId);
  if (!invited.length) throw new Error('밀사를 보낼 나라를 고르시오');
  if (!invited.every(id => s.teams[id])) throw new Error('없는 팀이 섞여 있소');
  const t = s.teams[fromId];
  if (t.drachma < D().cost) throw new Error(`밀사를 보내려면 드라크마 ${D().cost}개가 필요하오`);
  t.drachma -= D().cost;
  const ch = {
    id: `c${s.round}-${s.channels.length + 1}`, round: s.round, owner: fromId,
    members: [fromId], invited, declined: [], status: 'pending', messages: [],
  };
  s.channels.push(ch);
  return ch;
}

const findChannel = (s, id) => {
  const ch = s.channels.find(c => c.id === id);
  if (!ch) throw new Error('없는 회담이오');
  if (ch.round !== s.round) throw new Error('지난 라운드의 회담이오');
  return ch;
};

function settleInvites(s, ch) {
  if (ch.invited.length) return; // 아직 답 안 한 팀이 있음
  if (ch.members.length >= 2) return;
  ch.status = 'rejected';
  s.teams[ch.owner].drachma += D().refundOnReject;
}

export function respondChannel(s, teamId, channelId, accept) {
  activeRound(s);
  const ch = findChannel(s, channelId);
  if (!ch.invited.includes(teamId)) throw new Error('초대받은 회담이 아니오');
  if (accept) {
    const t = s.teams[teamId];
    if (t.drachma < D().cost) throw new Error(`수락하려면 드라크마 ${D().cost}개가 필요하오`);
    t.drachma -= D().cost;
    ch.members.push(teamId);
    if (ch.status === 'pending') {
      ch.status = 'open';
      const st = s.teams[ch.owner].stats;
      st.channelsOpened += 1;
      st.channelRounds = [...new Set([...(st.channelRounds ?? []), s.round])]; // 외교관 카드: 서로 다른 라운드 수
    }
  } else ch.declined.push(teamId);
  ch.invited = ch.invited.filter(id => id !== teamId);
  settleInvites(s, ch);
  return ch;
}

export function sendMessage(s, teamId, channelId, text) {
  activeRound(s);
  const ch = findChannel(s, channelId);
  if (ch.status !== 'open' || !ch.members.includes(teamId)) throw new Error('참여 중인 회담이 아니오');
  const body = String(text ?? '').trim().slice(0, 300);
  if (!body) throw new Error('전할 말을 적으시오');
  const msg = { from: teamId, text: body, at: Date.now() };
  ch.messages.push(msg);
  return msg;
}

// ───────── 스핑크스의 수수께끼 (첩보) ─────────
// 팀 전담 운영진이 정답 여부를 승인. 시도마다 비용, 라운드당 횟수 제한.
// 맞히면 고른 팀의 정보(drachma: 현재 드라크마 / units: 이번 라운드에 산 부대)를 돌려준다.
export function sphinxAttempt(s, teamId, { correct, target, info }) {
  if (s.phase !== 'plan') throw new Error('작전·외교 때만 도전할 수 있소');
  const S = RULES.sphinx, t = s.teams[teamId];
  const used = t.sphinx?.round === s.round ? t.sphinx.used : 0;
  if (used >= S.perRound) throw new Error('이번 라운드에는 이미 도전했소');
  if (correct && (!s.teams[target] || target === teamId)) throw new Error('엿볼 나라를 고르시오');
  if (correct && !['drachma', 'units'].includes(info)) throw new Error('알아낼 것을 고르시오');
  if (t.drachma < S.cost) throw new Error(`도전하려면 드라크마 ${S.cost}개가 필요하오`);
  t.drachma -= S.cost;
  t.sphinx = { round: s.round, used: used + 1 };
  if (!correct) return { correct: false };
  const o = s.teams[target];
  const value = info === 'drachma' ? o.drachma : o.units.map(u => u.type);
  const intel = { round: s.round, target, info, value, at: Date.now() };
  (t.intel ??= []).push(intel);
  return { correct: true, intel };
}

// ───────── 비밀 신탁 ─────────
export function dealOracles(s, cards, rand = Math.random) {
  const deck = cards.map(c => c.id);
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  Object.values(s.teams).forEach((t, i) => { t.oracleId = deck[i]; });
}

export function oracleAchieved(s, graph, t, owned) {
  const terr = k => owned.filter(id => graph.node[id].terrain === k).length;
  const st = t.stats;
  switch (t.oracleId) {
    case 'sea': return terr('island') >= 1;
    case 'plain': return terr('plain') + terr('mountain') >= 2; // 땅(평야·산)으로만 2곳
    case 'center': return (st.centerRounds ?? 0) >= 1; // 정산 때 델포이를 한 번이라도 가짐
    case 'raider': return st.raids >= 1;
    case 'fortress': return st.raided === 0 && owned.length >= 2;
    case 'expand': { const near = graph.adj[t.capitalId]?.filter(e => graph.node[e.to].type === 'border').map(e => e.to) ?? []; return near.some(id => owned.includes(id)) && owned.length >= 2; }
    case 'diplomat': return (st.channelRounds?.length ?? 0) >= 2; // 서로 다른 라운드에 2번
    case 'rich': return (st.offerings ?? 0) >= 2;
    default: return false;
  }
}

// ───────── 자리 배정 보너스 ─────────
// order: 자리 고른 순서대로 teamId 배열 (1등부터). 한 번만 지급.
export function applySeatBonus(s, order) {
  if (s.seatBonusApplied) throw new Error('자리 배정 보너스는 이미 지급했소');
  const ids = Object.keys(s.teams);
  if (order.length !== ids.length || !ids.every(id => order.includes(id))) throw new Error('7팀 전체의 순서를 넣으시오');
  order.forEach((id, i) => { s.teams[id].drachma += RULES.seatBonus[i + 1] ?? 0; });
  s.seatOrder = order;
  s.seatBonusApplied = true;
}
