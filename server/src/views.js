// 역할별로 볼 수 있는 정보만 잘라서 보낸다.
// 숨긴 정보(다른 팀 드라크마·부대·명령·채팅)는 서버 밖으로 나가지 않는다.

import { ORACLE_CARDS } from '../../shared/rules.js';
import { publicQuiz, bankStats } from './quiz.js';
import { studyCap, computeFame, buildGraph } from './game.js';
import { map } from './state.js';

const graph = buildGraph(map);

const publicTeam = t => ({ id: t.id, name: t.name, capitalId: t.capitalId });

const common = s => ({
  now: Date.now(), // 화면 시계 보정용
  round: s.round,
  rounds: s.config.rounds,
  phase: s.phase,
  phases: s.config.phases.map(({ id, name }) => ({ id, name })),
  phaseEndsAt: s.phaseEndsAt,
  paused: s.paused,
  regions: s.regions, // 지도 소유 현황은 공개
  battles: s.phase === 'plan' || s.phase === 'orders' ? [] : (s.battles ?? []), // 공개 단계부터 전투 공개
  fame: s.phase === 'ended' && s.fameRevealed ? s.fame : null, // 최종 순위는 운영 본부가 「결과 공개」를 눌러야 팀·공개 화면에 나감
  teams: Object.values(s.teams).map(publicTeam),
  notice: s.notice ?? null, // 운영진 공지 (공개 화면·팀 화면 상단)
  rooms: s.config.rooms ?? {}, // 땅·수도별 미니게임 교실 (공개)
});

export function viewFor(s, who, presence = {}) {
  switch (who.role) {
    case 'admin':
      return { ...common(s), role: 'admin', full: s, presence, quizBank: bankStats(),
        fameNow: computeFame(s, graph) }; // 운영 본부만: 지금 끝나면 받을 명성 (팀·공개 화면엔 안 보냄)
    case 'team': {
      const me = s.teams[who.teamId];
      return {
        ...common(s),
        role: 'team',
        devices: presence[who.teamId] ?? 0,
        me: { ...me, oracle: ORACLE_CARDS.find(c => c.id === me.oracleId) ?? null,
          quiz: me.quiz?.round === s.round ? publicQuiz(me.quiz) : null, quizSeen: undefined, // 정답은 보내지 않음
          quizLast: me.quizLast?.round === s.round ? me.quizLast : null, studyCap: studyCap(s, me.id) },
        myOrders: s.orders[who.teamId] ?? [],
        channels: s.channels.filter(c => c.round === s.round && (c.members.includes(who.teamId) || c.invited.includes(who.teamId)))
          .map(c => c.members.includes(who.teamId) ? c : { ...c, messages: [] }), // 수락 전에는 대화 내용을 보내지 않음
      };
    }
    case 'staff': {
      const t = s.teams[who.teamId];
      return { ...common(s), role: 'staff', me: {
        id: t.id, name: t.name, capitalId: t.capitalId, study: t.study ?? null, studyCap: studyCap(s, t.id),
        quizLast: t.quizLast?.round === s.round ? { kind: t.quizLast.kind, level: t.quizLast.level, correct: t.quizLast.correct } : null,
        // 스핑크스: 이번 라운드 도전 여부와 팀이 고른 대상 (결과 값은 보내지 않음)
        sphinxUsed: t.sphinx?.round === s.round,
        sphinxPick: t.sphinxPick?.round === s.round ? { target: t.sphinxPick.target, info: t.sphinxPick.info } : null,
      } };
    }
    case 'arena':
    case 'screen':
    default:
      return { ...common(s), role: who.role };
  }
}
