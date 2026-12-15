// 게임 상태 생성·저장·복구. 상태는 서버 메모리 하나만 진실로 두고,
// 변경될 때마다 data/state.json 에 저장해 서버가 죽어도 이어서 진행할 수 있게 한다.
import fs from 'node:fs';
import { RULES } from '../../shared/rules.js';

const MAP = JSON.parse(fs.readFileSync(new URL('../../shared/map.json', import.meta.url)));
const DATA = new URL('../data/', import.meta.url);
const FILE = new URL('state.json', DATA);

export const map = MAP;
// 수도 약탈전은 7곳 모두 '수도 탈환 게임'(스무고개). 주제는 그때마다 학생회가 줌 (인쇄물: docs/print/capital-raid-20q.pdf)
export const RAID_GAME = '수도 탈환 게임 (스무고개)';
// 예전 기본값 (수도마다 주제가 고정이던 때) → 새 이름으로 바꿈
const OLD_RAID_GAMES = ['동물', '음식', '물건·기계', '직업', '스포츠', '장소', '그리스 신화'].map(t => `스무고개 (${t})`);
// 저장본에 수도 미니게임 칸이 없거나 예전 기본값이면 채운다 (운영진이 직접 넣은 이름은 그대로)
export function withDefaults(s) {
  const m = (s.config.minigames ??= {});
  for (const n of MAP.nodes) {
    if (n.type !== 'capital') continue;
    if (!m[n.id]?.length) m[n.id] = [RAID_GAME];
    else m[n.id] = m[n.id].map(g => (OLD_RAID_GAMES.includes(g) ? RAID_GAME : g));
  }
  return s;
}

export function createState() {
  const teams = {};
  for (let i = 1; i <= 7; i++) {
    teams[`t${i}`] = {
      id: `t${i}`,
      name: `${i}팀`,
      capitalId: null, // 자리 배정 후 결정
      drachma: RULES.startDrachma,
      units: [], // 이번 라운드에 산 부대 { id, type }
      oracleId: null, // 비밀 신탁 카드
      stats: { raids: 0, raided: 0, channelsOpened: 0 },
    };
  }
  const regions = {};
  for (const n of MAP.nodes) if (n.type !== 'capital') regions[n.id] = { owner: null };

  return {
    version: 1,
    config: { rounds: RULES.rounds, phases: RULES.phases.map(p => ({ ...p })), minigames: Object.fromEntries(MAP.nodes.filter(n => n.type === 'capital').map(n => [n.id, [RAID_GAME]])) },
    round: 0, // 0 = 시작 전
    phase: 'lobby', // lobby | plan | orders | reveal | battle | settle | ended
    phaseEndsAt: null, // 타이머 종료 시각(ms)
    paused: null, // 일시정지 시 남은 ms
    teams,
    regions,
    orders: {}, // teamId → [{ unitId, from, to }] (공개 전까지 비공개)
    channels: [], // 외교 채널
    log: [],
  };
}

export function loadState() {
  let text;
  try { text = fs.readFileSync(FILE, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return createState(); throw e; }
  // 파일이 있는데 못 읽으면 새 게임으로 덮어쓰지 않고 멈춘다 (백업 data/snapshots/ 에서 되살리기)
  try { return withDefaults(JSON.parse(text)); } catch (e) { throw new Error(`state.json을 읽지 못했소 (${e.message}). data/snapshots/ 의 백업으로 바꾼 뒤 다시 켜시오`); }
}

let timer = null, latest = null, firstAt = 0;
export function saveState(state) {
  latest = state;
  // 200ms 동안 변화가 없으면 저장. 계속 바뀌어도 1초 안에는 반드시 저장
  if (timer && Date.now() - firstAt >= 1000) return;
  if (!timer) firstAt = Date.now();
  clearTimeout(timer);
  timer = setTimeout(writeLatest, 200);
}
// 꺼지기 직전(코드 수정으로 다시 켤 때 등) 기다리던 저장을 바로 한다
export function flushState() { if (timer) { clearTimeout(timer); writeLatest(); } }
function writeLatest() {
  timer = null; const state = latest;
  try {
    fs.mkdirSync(DATA, { recursive: true });
    const tmp = new URL('state.json.tmp', DATA);
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, FILE); // 쓰는 도중 꺼져도 파일이 깨지지 않게
  } catch (e) {
    // OneDrive 동기화·백신 등이 파일을 잡고 있으면 이름 바꾸기가 실패할 수 있음 → 바로 쓰기로 대신하고 게임은 계속
    try { fs.writeFileSync(FILE, JSON.stringify(state)); } catch (e2) { console.error('[저장 실패]', e2.message); }
  }
}

export function addLog(state, actor, action, detail = {}) {
  state.log.push({ at: Date.now(), actor, action, detail });
}

// ───────── 백업(스냅샷) ─────────
// 중요한 조작 직전마다 상태 전체를 파일로 남겨 두고, 운영진 화면에서 되돌릴 수 있게 한다.
const SNAP = new URL('snapshots/', DATA);
const KEEP = 120;

export function snapshot(state, label) {
  try { return writeSnapshot(state, label); } catch (e) { console.error('[백업 실패]', e.message); return null; }
}
function writeSnapshot(state, label) {
  fs.mkdirSync(SNAP, { recursive: true });
  const id = `${Date.now()}-${label.replace(/[^\w:-]/g, '')}`;
  fs.writeFileSync(new URL(`${id}.json`, SNAP), JSON.stringify(state));
  const files = fs.readdirSync(SNAP).filter(f => f.endsWith('.json')).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP))) fs.unlinkSync(new URL(f, SNAP));
  return id;
}

export function listSnapshots() {
  try {
    return fs.readdirSync(SNAP).filter(f => f.endsWith('.json')).sort().reverse().slice(0, 40).map(f => {
      const id = f.slice(0, -5), [at, ...rest] = id.split('-');
      let info = {};
      try { const s = JSON.parse(fs.readFileSync(new URL(f, SNAP))); info = { round: s.round, phase: s.phase }; } catch {}
      return { id, at: Number(at), label: rest.join('-'), ...info };
    });
  } catch { return []; }
}

export function readSnapshot(id) {
  if (!/^[\w:-]+$/.test(id)) throw new Error('잘못된 백업 이름');
  return JSON.parse(fs.readFileSync(new URL(`${id}.json`, SNAP)));
}
