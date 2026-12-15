// 타임랩스용 라운드별 기록. 정산이 끝날 때마다 한 장씩 state.history 에 쌓는다.
// 기록이 없는 라운드(이 기능 전에 한 게임 등)는 data/snapshots/ 의 정산 단계 백업에서 채운다.
import fs from 'node:fs';
import { computeFame } from './game.js';

const SNAP = new URL('../data/snapshots/', import.meta.url);

export function makeFrame(s, graph) {
  return {
    round: s.round,
    regions: Object.fromEntries(Object.entries(s.regions).map(([id, r]) => [id, r.owner ?? null])),
    fame: computeFame(s, graph),
    drachma: Object.fromEntries(Object.values(s.teams).map(t => [t.id, t.drachma])),
    battles: (s.battles ?? []).filter(b => b.round === s.round && b.status === 'done').map(b => ({
      kind: b.kind, target: b.target, teams: b.teams ?? [], defender: b.defender ?? null, winner: b.winner ?? null,
      success: b.success ?? null, ranking: b.ranking ?? null,
      arena: b.arena ?? null, game: b.game ?? null, indemnity: b.indemnity ?? null, defendBonus: b.defendBonus ?? 0,
    })),
  };
}

// 정산 단계에 들어설 때 부름. 같은 라운드 기록은 덮어쓴다 (되돌리기 후 다시 정산해도 하나만)
export function recordFrame(s, graph) {
  s.history = (s.history ?? []).filter(f => f.round !== s.round);
  s.history.push(makeFrame(s, graph));
  s.history.sort((a, b) => a.round - b.round);
}

function snapshotFrames(graph) {
  let files;
  try { files = fs.readdirSync(SNAP).filter(f => f.endsWith('.json')).sort(); } catch { return {}; }
  // 마지막 초기화 이후 것만
  const lastReset = files.map(f => f.includes('-reset')).lastIndexOf(true);
  const out = {};
  for (const f of files.slice(lastReset + 1)) {
    let s; try { s = JSON.parse(fs.readFileSync(new URL(f, SNAP))); } catch { continue; }
    if (s.phase === 'settle') out[s.round] = makeFrame(s, graph);
    else if (s.phase === 'lobby') out[0] = makeFrame({ ...s, round: 0, battles: [] }, graph);
  }
  return out;
}

// 0라운드(시작) ~ 마지막 정산까지. 저장된 기록 우선, 빈 라운드는 백업에서
export function collectFrames(state, graph) {
  const byRound = snapshotFrames(graph);
  for (const f of state.history ?? []) byRound[f.round] = f;
  if (!byRound[0]) { // 시작 장면: 수도만 가진 상태
    const regions = Object.fromEntries(Object.keys(state.regions).map(id => [id, null]));
    for (const t of Object.values(state.teams)) if (t.capitalId) regions[t.capitalId] = t.id;
    const fame = Object.fromEntries(Object.values(state.teams).map(t => [t.id, { territory: 0, capital: 0, raid: 0, center: 0, oracle: 0, offering: 0, total: 0, rank: 1, lands: 0, drachma: 0 }]));
    byRound[0] = { round: 0, regions, fame, drachma: {}, battles: [] };
  }
  return Object.values(byRound).filter(f => f.round <= state.round).sort((a, b) => a.round - b.round);
}
