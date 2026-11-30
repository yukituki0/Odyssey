// 게임 상태 생성·저장·복구. 상태는 서버 메모리 하나만 진실로 두고,
// 변경될 때마다 data/state.json 에 저장해 서버가 죽어도 이어서 진행할 수 있게 한다.
import fs from 'node:fs';
import { RULES } from '../../shared/rules.js';

const MAP = JSON.parse(fs.readFileSync(new URL('../../shared/map.json', import.meta.url)));
const DATA = new URL('../data/', import.meta.url);
const FILE = new URL('state.json', DATA);

export const map = MAP;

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
    config: { rounds: RULES.rounds, phases: RULES.phases.map(p => ({ ...p })) },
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
  try { return JSON.parse(fs.readFileSync(FILE)); } catch { return createState(); }
}

let timer = null;
export function saveState(state) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    fs.mkdirSync(DATA, { recursive: true });
    const tmp = new URL('state.json.tmp', DATA);
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, FILE); // 쓰는 도중 꺼져도 파일이 깨지지 않게
  }, 200);
}

export function addLog(state, actor, action, detail = {}) {
  state.log.push({ at: Date.now(), actor, action, detail });
}
