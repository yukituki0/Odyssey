// 오디세이아 게임 서버: Express(정적 파일) + Socket.IO(실시간)
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Server } from 'socket.io';
import { fileURLToPath } from 'node:url';
import { loadState, saveState, flushState, addLog, map, createState, snapshot, listSnapshots, readSnapshot, withDefaults } from './state.js';
import { viewFor } from './views.js';
import { loadBank, setBank, bankStats, questionsFromCsv, drawQuestion, checkAnswer } from './quiz.js';
import { RULES, ORACLE_CARDS } from '../../shared/rules.js';
import { makeOffering, setOrder, clearOrder, sphinxAttempt, dealOracles, applySeatBonus, requestChannel, respondChannel, sendMessage, buildGraph, submitOrders, resolveReveal, recordResult, settleIncome, studyAnswer, studyCap, computeFame, assignGames } from './game.js';

const graph = buildGraph(map);

const PORT = process.env.PORT || 3000;
// 역할별 PIN. 실제 값은 server/pins.json (커밋하지 않음), 없으면 개발용 기본값.
const PINS = (() => {
  try { return JSON.parse(fs.readFileSync(new URL('../pins.json', import.meta.url))); }
  catch { return { admin: '0000', arena: '1111', screen: '3333', staff: '5555', teams: { t1: '1001', t2: '1002', t3: '1003', t4: '1004', t5: '1005', t6: '1006', t7: '1007' } }; }
})();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.get('/api/map', (_, res) => res.json(map));
app.get('/api/rules', (_, res) => res.json(RULES));
// 로그인 화면용: 팀 이름만 공개
app.get('/api/teams', (_, res) => res.json(Object.values(state.teams).map(t => ({ id: t.id, name: t.name }))));
// 접속 주소(노트북 와이파이 IP)를 실행 스크립트가 알려준다. 이 노트북 안에서 온 요청만 받는다.
let publicUrl = process.env.PUBLIC_URL ?? null;
app.post('/api/public-url', express.json(), (req, res) => {
  const ip = req.socket.remoteAddress ?? '';
  // 같은 노트북의 실행 스크립트만 주소를 알릴 수 있음 (토큰이 다르거나 프록시 헤더가 있으면 거부)
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip) && !req.headers['cf-connecting-ip'];
  if (!local || !process.env.LOCAL_TOKEN || req.headers['x-local-token'] !== process.env.LOCAL_TOKEN) return res.status(403).end();
  publicUrl = String(req.body?.url ?? '') || null;
  broadcast();
  res.json({ ok: true });
});
// 윈도우에서도 맞는 경로가 되도록 fileURLToPath 사용 (URL.pathname은 /C:/... 가 됨)
const DIST = fileURLToPath(new URL('../../client/dist/', import.meta.url));
app.use(express.static(DIST));
// 화면을 다시 빌드하면(실행 중 수정) 접속한 기기에 '새로고침' 안내를 띄우려고 빌드 시각을 함께 보낸다
const buildStamp = () => { try { return fs.statSync(path.join(DIST, 'index.html')).mtimeMs; } catch { return 0; } };
app.get(/^(?!\/api|\/socket\.io).*/, (_, res) => res.sendFile(path.join(DIST, 'index.html')));

let state = loadState();
loadBank();

// 상태가 바뀌면 저장하고, 접속한 모두에게 각자 볼 수 있는 화면만 보낸다.
// 접속 중인 기기 수 (팀별·역할별)
function presence() {
  const p = {};
  for (const s of io.sockets.sockets.values()) { const w = s.data.who; if (!w) continue; const k = w.role === 'team' ? w.teamId : w.role; p[k] = (p[k] ?? 0) + 1; }
  return p;
}
let snaps = listSnapshots();
let build = buildStamp();
// 화면 빌드가 바뀌었는지 5초마다 확인 (fs.watch는 윈도우에서 빌드 도중 여러 번 울려서 대신 사용)
setInterval(() => { const b = buildStamp(); if (b && b !== build) { build = b; broadcast(); } }, 5000).unref();
function broadcast() {
  const p = presence();
  for (const s of io.sockets.sockets.values()) {
    const w = s.data.who; if (!w) continue;
    const v = viewFor(state, w, p);
    v.publicUrl = publicUrl;
    v.build = build;
    if (w.role === 'admin') Object.assign(v, { pins: PINS, snapshots: snaps });
    s.emit('state', v);
  }
}
const savePins = () => fs.writeFileSync(new URL('../pins.json', import.meta.url), JSON.stringify(PINS, null, 2));
function commit() {
  saveState(state);
  broadcast();
}

// 비밀번호를 계속 틀리면(마구 넣어 보기) 그 기기는 30초 동안 로그인 금지
const fails = new Map(); // ip → { n, until }
// 로그인: { role, pin, teamId? }
io.use((socket, next) => {
  const ipKey = socket.handshake.address;
  const f = fails.get(ipKey);
  if (f?.until > Date.now()) return next(new Error('비밀번호를 너무 많이 틀렸소. 30초 뒤에 다시 하시오'));
  const { role, pin, teamId } = socket.handshake.auth ?? {};
  // staff = 수도(팀) 전담 운영진: 운영진 비밀번호 + 맡은 팀
  const isTeam = typeof teamId === 'string' && Object.hasOwn(state.teams, teamId);
  const good = want => typeof pin === 'string' && pin !== '' && typeof want === 'string' && want === pin;
  const ok = role === 'team' ? isTeam && good(Object.hasOwn(PINS.teams ?? {}, teamId) ? PINS.teams[teamId] : undefined)
    : role === 'staff' ? isTeam && good(PINS.staff)
    : ['admin', 'arena', 'screen'].includes(role) && good(PINS[role]);
  if (!ok) {
    const g = f && f.until ? { n: 0 } : (f ?? { n: 0 });
    if (++g.n >= 8) { g.until = Date.now() + 30000; g.n = 0; } else delete g.until;
    fails.set(ipKey, g);
    return next(new Error('비밀번호가 틀렸소'));
  }
  fails.delete(ipKey);
  socket.data.who = { role, teamId: role === 'team' || role === 'staff' ? teamId : null };
  next();
});

io.on('connection', socket => {
  const who = socket.data.who;
  const safeBroadcast = () => { try { broadcast(); } catch (e) { console.error('[화면 갱신 실패]', e.message); } };
  safeBroadcast(); // 새 기기 접속을 같은 팀 기기·운영진에게도 알림
  socket.on('disconnect', safeBroadcast);

  // 요청 처리 공통: 실패하면 이유를 돌려준다.
  // 되돌릴 수 있게, 운영진·결과 입력 조작 직전에 백업을 남긴다
  const SNAP_EVENTS = /^(admin:(nextPhase|adjust|setTeam|seatBonus|dealOracles|reset|restore|restoreJson)|battle:result|staff:battleResult)$/;
  const on = (event, roles, fn) => socket.on(event, (payload, ack) => {
    if (typeof payload === 'function') { ack = payload; payload = {}; } // 내용 없이 응답만 받는 경우
    if (payload === null || typeof payload !== 'object') payload = {}; // null·숫자 등이 와도 서버가 죽지 않게
    if (typeof ack !== 'function') ack = () => {};
    if (!roles.includes(who.role)) return ack({ ok: false, error: '권한이 없소' });
    try {
      if (SNAP_EVENTS.test(event)) { snapshot(state, `${event.split(':')[1]}`); snaps = listSnapshots(); }
      const r = fn(payload); commit(); ack({ ok: true, ...r });
    }
    catch (e) { ack({ ok: false, error: e.message }); }
  });

  // ── 운영진 ──
  on('admin:setTeam', ['admin'], ({ teamId, name, capitalId }) => {
    const t = state.teams[teamId]; if (!t) throw new Error('없는 팀이오');
    if (name !== undefined) t.name = String(name).slice(0, 20);
    if (capitalId !== undefined) t.capitalId = capitalId;
    addLog(state, 'admin', 'setTeam', { teamId, name, capitalId });
  });
  on('admin:adjust', ['admin'], ({ teamId, drachma = 0, reason = '' }) => {
    state.teams[teamId].drachma += Number(drachma);
    addLog(state, 'admin', 'adjust', { teamId, drachma, reason });
  });
  on('admin:nextPhase', ['admin'], ({ from, round } = {}) => {
    // 두 번 눌러 단계를 건너뛰지 않게: 화면이 보고 있던 단계·라운드가 지금과 다르면 무시
    if (from !== undefined && (from !== state.phase || round !== state.round)) throw new Error('이미 다음 단계로 넘어갔소');
    const ids = state.config.phases.map(p => p.id);
    if (state.phase === 'lobby' || state.phase === 'settle') {
      if (state.round >= state.config.rounds) { state.phase = 'ended'; state.phaseEndsAt = null; state.fame = computeFame(state, graph); state.fameRevealed = false; return; }
      state.round += 1; state.phase = ids[0];
      for (const t of Object.values(state.teams)) t.units = []; // 부대는 라운드마다 새로 구매
      state.orders = {}; state.battles = [];
    } else if (state.phase !== 'ended') {
      state.phase = ids[ids.indexOf(state.phase) + 1];
    }
    // 단계에 들어갈 때 자동 처리
    if (state.phase === 'reveal') { addLog(state, 'system', 'reveal', { battles: resolveReveal(state, graph).length }); assignGames(state); }
    if (state.phase === 'settle') {
      const pending = (state.battles ?? []).filter(b => b.status !== 'done');
      if (pending.length) { state.phase = 'battle'; throw new Error(`결과가 안 들어간 전투가 ${pending.length}개 남았소`); }
      addLog(state, 'system', 'income', settleIncome(state, graph));
    }
    if (state.phase === 'ended') state.fame = computeFame(state, graph);
    const p = state.config.phases.find(p => p.id === state.phase);
    state.phaseEndsAt = p ? Date.now() + p.seconds * 1000 : null;
    state.paused = null;
    addLog(state, 'admin', 'phase', { round: state.round, phase: state.phase });
  });
  // 미니게임 목록 (지형별, 한 줄에 하나). 공개 때 전투마다 안 쓴 것부터 차례로 배정
  on('admin:setMinigames', ['admin'], ({ arena, list }) => {
    if (arena !== 'capital' && !graph.node[arena]) throw new Error('없는 땅이오'); // arena = 땅·수도 id ('capital'은 예전 공통 목록)
    (state.config.minigames ??= {})[arena] = (list ?? []).map(x => String(x).trim()).filter(Boolean).slice(0, 50);
    addLog(state, 'admin', 'setMinigames', { arena, n: state.config.minigames[arena].length });
  });
  // 땅·수도마다 미니게임을 하는 교실(장소). 바꾸면 모든 화면에 바로 뜬다 (비우면 지움)
  on('admin:setRoom', ['admin'], ({ place, room }) => {
    if (!graph.node[place]) throw new Error('없는 땅이오');
    const r = String(room ?? '').trim().slice(0, 30);
    const rooms = (state.config.rooms ??= {});
    if (r) rooms[place] = r; else delete rooms[place];
    addLog(state, 'admin', 'setRoom', { place, room: r });
  });
  on('admin:setGame', ['admin'], ({ battleId, game }) => {
    const b = (state.battles ?? []).find(x => x.id === battleId); if (!b) throw new Error('없는 전투요');
    const g = String(game ?? '').slice(0, 40) || null; // 땅마다 게임이 따로라 그 전투만 바꾼다
    b.game = g;
    addLog(state, 'admin', 'setGame', { battleId, arena: b.arena, game: g });
  });
  on('admin:dealOracles', ['admin'], () => {
    // 시작 전에는 몇 번이든 다시 섞을 수 있고, 시작 뒤에는 아직 아무도 못 받았을 때 한 번만
    if (state.phase !== 'lobby' && Object.values(state.teams).some(t => t.oracleId)) throw new Error('게임이 시작된 뒤에는 다시 섞을 수 없소');
    dealOracles(state, ORACLE_CARDS);
    addLog(state, 'admin', 'dealOracles', {});
  });
  on('admin:revealFame', ['admin'], ({ on: show }) => {
    if (state.phase !== 'ended') throw new Error('게임이 끝난 뒤에만 공개할 수 있소');
    state.fameRevealed = !!show;
    addLog(state, 'admin', 'revealFame', { on: !!show });
  });
  on('admin:seatBonus', ['admin'], ({ order }) => {
    applySeatBonus(state, order ?? []);
    addLog(state, 'admin', 'seatBonus', { order });
  });
  on('admin:notice', ['admin'], ({ text }) => {
    const t = String(text ?? '').trim().slice(0, 120);
    state.notice = t ? { text: t, at: Date.now() } : null;
  });
  on('admin:setTeamPin', ['admin'], ({ teamId, pin }) => {
    if (!state.teams[teamId]) throw new Error('없는 팀이오');
    const p = String(pin ?? '').trim();
    if (p.length < 4) throw new Error('비밀번호는 4자 이상이어야 하오');
    PINS.teams[teamId] = p; savePins();
    for (const s of io.sockets.sockets.values()) if (s.data.who?.role === 'team' && s.data.who.teamId === teamId) s.disconnect(true); // 기존 접속 끊기
    addLog(state, 'admin', 'setTeamPin', { teamId });
  });
  on('admin:backup', ['admin'], () => ({ backup: state }));
  on('admin:restore', ['admin'], ({ id }) => {
    const s = readSnapshot(id);
    addLog(s, 'admin', 'restore', { id });
    state = withDefaults(s);
    if (state.phaseEndsAt) state.phaseEndsAt = Date.now() + 60 * 1000; // 시계는 1분으로 다시
  });
  on('admin:restoreJson', ['admin'], ({ json }) => {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    const okShape = s && typeof s === 'object' && s.teams && s.regions && s.config?.phases && Number.isFinite(s.config?.rounds)
      && Array.isArray(s.log) && Array.isArray(s.channels) && s.orders && typeof s.orders === 'object'
      && Object.values(s.teams).every(t => t && Number.isFinite(t.drachma) && t.stats && Array.isArray(t.units ?? []));
    if (!okShape) throw new Error('오디세이아 백업 파일이 아니오');
    addLog(s, 'admin', 'restoreJson', {});
    state = withDefaults(s);
    if (state.phaseEndsAt) state.phaseEndsAt = Date.now() + 60 * 1000; // 시계는 1분으로 다시 (운영진이 일시정지·조정)
  });
  on('admin:reset', ['admin'], ({ confirm }) => {
    if (confirm !== '초기화') throw new Error('확인 문구를 넣으시오');
    const names = Object.fromEntries(Object.values(state.teams).map(t => [t.id, { name: t.name, capitalId: t.capitalId }]));
    const config = state.config;
    state = createState();
    state.config = config; // 미니게임 목록·시간 설정도 유지
    for (const [id, v] of Object.entries(names)) Object.assign(state.teams[id], v); // 팀 이름·수도는 유지
    addLog(state, 'admin', 'reset', {});
  });
  on('admin:pause', ['admin'], () => {
    if (state.paused === null && state.phaseEndsAt) { state.paused = state.phaseEndsAt - Date.now(); state.phaseEndsAt = null; }
    else if (state.paused !== null) { state.phaseEndsAt = Date.now() + state.paused; state.paused = null; }
  });
  on('admin:config', ['admin'], ({ rounds, phases }) => {
    const n = v => { const x = Math.round(Number(v)); return Number.isFinite(x) && x > 0 ? x : null; };
    if (rounds !== undefined && rounds !== '') { const r = n(rounds); if (!r || r > 20) throw new Error('라운드 수가 이상하오'); state.config.rounds = r; }
    if (phases) for (const p of state.config.phases) if (phases[p.id] !== undefined && phases[p.id] !== '') { const sec = n(phases[p.id]); if (!sec || sec > 3600) throw new Error('시간(초)이 이상하오'); p.seconds = sec; }
    addLog(state, 'admin', 'config', { rounds, phases });
  });

  // ── 팀 ──
  on('team:buy', ['team'], ({ type }) => {
    if (state.phase !== 'plan') throw new Error('부대는 작전·외교 때만 모집할 수 있소');
    const u = RULES.units[type]; if (!u) throw new Error('없는 병종이오');
    const t = state.teams[who.teamId];
    if (t.drachma < u.cost) throw new Error('드라크마가 모자라오');
    // 라운드당 부대 수 상한 (전장 미니게임 수 조절)
    if (t.units.length >= RULES.maxUnitsPerRound) throw new Error(`부대는 한 라운드에 ${RULES.maxUnitsPerRound}개까지만 모을 수 있소`);
    t.drachma -= u.cost;
    t.unitSeq = (t.unitSeq ?? 0) + 1; // 팔았다 다시 사도 번호가 겹치지 않게
    t.units.push({ id: `${who.teamId}-r${state.round}-${t.unitSeq}`, type });
    addLog(state, who.teamId, 'buy', { type });
  });
  // 작전·외교 동안은 산 부대를 되팔 수 있음 (값 전액 환불, 내린 명령도 지움)
  on('team:sell', ['team'], ({ unitId }) => {
    if (state.phase !== 'plan') throw new Error('부대는 작전·외교 때만 되팔 수 있소');
    const t = state.teams[who.teamId];
    const i = t.units.findIndex(u => u.id === unitId);
    if (i < 0) throw new Error('없는 부대요');
    const [u] = t.units.splice(i, 1);
    t.drachma += RULES.units[u.type].cost;
    state.orders[who.teamId] = (state.orders[who.teamId] ?? []).filter(o => o.unitId !== unitId);
    addLog(state, who.teamId, 'sell', { type: u.type });
  });
  on('team:setOrder', ['team'], ({ unitId, from, to }) => {
    setOrder(state, graph, who.teamId, { unitId, from, to });
  });
  on('team:clearOrder', ['team'], ({ unitId }) => {
    clearOrder(state, who.teamId, unitId);
  });
  on('team:offering', ['team'], () => {
    makeOffering(state, who.teamId);
    addLog(state, who.teamId, 'offering', {});
  });
  on('team:orders', ['team'], ({ orders }) => {
    submitOrders(state, graph, who.teamId, orders ?? []);
    addLog(state, who.teamId, 'orders', { count: orders?.length ?? 0 });
  });

  // ── 비밀 외교 (라운드 내내 가능, 채널은 그 라운드 동안만) ──
  on('team:channelRequest', ['team'], ({ invite }) => {
    const ch = requestChannel(state, who.teamId, invite ?? []);
    addLog(state, who.teamId, 'channelRequest', { channel: ch.id, invite });
    return { channelId: ch.id };
  });
  on('team:channelRespond', ['team'], ({ channelId, accept }) => {
    respondChannel(state, who.teamId, channelId, !!accept);
    addLog(state, who.teamId, 'channelRespond', { channelId, accept: !!accept });
  });
  on('team:message', ['team'], ({ channelId, text }) => {
    sendMessage(state, who.teamId, channelId, text);
  });

  // ── 스핑크스의 수수께끼: 팀이 노트북에서 엿볼 나라·알아낼 것을 고르고, 수도 담당이 자기 폰에서 정답/오답 ──
  on('team:sphinxPick', ['team'], ({ target, info }) => {
    if (state.phase !== 'plan') throw new Error('작전·외교 때만 고를 수 있소');
    if (!state.teams[target] || target === who.teamId) throw new Error('엿볼 나라를 고르시오');
    if (!['drachma', 'units'].includes(info)) throw new Error('알아낼 것을 고르시오');
    state.teams[who.teamId].sphinxPick = { round: state.round, target, info };
  });
  on('staff:sphinx', ['staff'], ({ correct }) => {
    const t = state.teams[who.teamId];
    const pick = t.sphinxPick?.round === state.round ? t.sphinxPick : null;
    if (correct && !pick) throw new Error('팀 노트북 신탁 탭에서 엿볼 나라를 먼저 고르게 하시오');
    const r = sphinxAttempt(state, who.teamId, { correct: !!correct, target: pick?.target, info: pick?.info });
    addLog(state, `staff@${who.teamId}`, 'sphinx', { correct: !!correct, target: pick?.target, info: pick?.info });
    return { correct: r.correct }; // 알아낸 값은 팀 화면에만
  });

  // ── 수도 전담 운영진 (자기 폰·패드, /staff) ──
  //  수도 약탈(raid)은 수비 팀 자리에서 판정 (빈 땅 단독 진입은 이제 그냥 점령)
  on('staff:battleResult', ['staff'], ({ battleId, result }) => {
    if (state.phase !== 'battle') throw new Error('전투 때만 결과를 넣을 수 있소');
    const b = (state.battles ?? []).find(x => x.id === battleId);
    const mine = b && ((b.kind === 'quiz' && b.teams[0] === who.teamId) || (b.kind === 'raid' && b.defender === who.teamId));
    if (!mine) throw new Error('이 자리에서 판정할 전투가 아니오');
    recordResult(state, battleId, result ?? {});
    addLog(state, `staff@${who.teamId}`, 'result', { battleId, winner: b.winner ?? null, success: b.success ?? null });
  });

  // 문제 풀이 (비상용): 팀 화면이 안 될 때 팀 전담 운영진이 직접 채점
  on('staff:study', ['staff'], ({ level, correct, card }) => {
    if (!['plan', 'battle'].includes(state.phase)) throw new Error('문제 풀이는 작전·외교와 전투 때만 하오');
    // 카드 번호를 넣으면 같은 팀이 같은 카드를 두 번 못 풀게 막는다
    const key = card ? `${level}-${String(card).trim()}` : null;
    const used = (state.cardsUsed ??= {})[who.teamId] ??= [];
    if (key && used.includes(key)) throw new Error(`이 나라는 ${card}번 카드를 이미 풀었소`);
    const r = studyAnswer(state, who.teamId, level, !!correct);
    if (key) used.push(key);
    addLog(state, `staff@${who.teamId}`, 'study', { level, correct: !!correct, card: card ?? null, paid: r.paid });
    return { study: r };
  });

  // 문제 풀이: 팀 화면에서 난이도를 골라 한 문제 받기 → 답 넣으면 서버가 채점
  const studyOpen = () => { if (!['plan', 'battle'].includes(state.phase)) throw new Error('문제 풀이는 작전·외교와 전투 때만 하오'); };
  const studyCapped = t => t.study?.round === state.round && t.study.earned >= studyCap(state, t.id);
  on('team:quizDraw', ['team'], ({ level }) => {
    studyOpen();
    if (!RULES.study[level]) throw new Error('난이도를 고르시오');
    const t = state.teams[who.teamId];
    if (studyCapped(t)) throw new Error(`이번 라운드 문제 풀이로 벌 수 있는 ${studyCap(state, t.id)} 드라크마를 다 벌었소`);
    const wait = Math.ceil(((t.quizWaitUntil ?? 0) - Date.now()) / 1000);
    if (wait > 0) throw new Error(`${wait}초 뒤에 새 문제를 받을 수 있소 (틀리거나 버리면 잠깐 기다려야 하오)`);
    if (t.quiz?.round === state.round) { // 받은 문제를 버리고 넘어가면 틀린 것처럼 잠깐 기다림
      addLog(state, who.teamId, 'quizSkip', { id: t.quiz.id });
      t.quiz = null; t.quizLast = null; t.quizWaitUntil = Date.now() + RULES.study.wrongWait * 1000;
      return { skipped: true };
    }
    t.quiz = { ...drawQuestion(t, level), round: state.round };
  });
  on('team:quizAnswer', ['team'], ({ answer }) => {
    studyOpen();
    const t = state.teams[who.teamId], q = t.quiz;
    if (!q || q.round !== state.round) throw new Error('먼저 문제를 받으시오');
    if (!String(answer ?? '').trim()) throw new Error('답을 넣으시오');
    const correct = checkAnswer(q, answer);
    if (correct && studyCapped(t)) throw new Error(`이번 라운드 상한(${studyCap(state, t.id)})에 도달했소`);
    const r = studyAnswer(state, who.teamId, q.level, correct);
    t.quiz = null;
    t.quizWaitUntil = correct ? 0 : Date.now() + RULES.study.wrongWait * 1000; // 찍기 방지
    t.quizLast = { round: state.round, level: q.level, kind: q.kind, text: q.text, choices: q.choices, answer: q.answer, given: String(answer).slice(0, 60), correct, paid: r.paid };
    addLog(state, who.teamId, 'quiz', { id: q.id, level: q.level, correct, paid: r.paid });
    return { correct, paid: r.paid };
  });
  on('admin:setQuestions', ['admin'], ({ csv }) => {
    const { questions, errors } = questionsFromCsv(csv);
    if (!questions.length) throw new Error(errors[0] ?? '문제가 하나도 없소');
    setBank(questions);
    for (const t of Object.values(state.teams)) { t.quizSeen = []; t.quiz = null; }
    addLog(state, 'admin', 'setQuestions', { n: questions.length, errors: errors.length });
    return { stats: bankStats(), errors: errors.slice(0, 10), skipped: errors.length };
  });

  // ── 전장 (운영진도 가능) ──
  on('battle:result', ['arena', 'admin'], ({ battleId, result }) => {
    if (state.phase !== 'battle') throw new Error('전투 때만 결과를 넣을 수 있소');
    const b = recordResult(state, battleId, result);
    addLog(state, who.role, 'result', { battleId, winner: b.winner ?? null, success: b.success ?? null });
  });

});

// 실행 스크립트가 코드 수정으로 서버를 다시 켤 때: 기다리던 저장을 마치고 끈다 (윈도우는 신호 대신 메시지)
const shutdown = () => { flushState(); process.exit(0); };
process.on('message', m => { if (m === 'shutdown') shutdown(); });
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);

server.listen(
PORT, () => console.log(`오디세이아 서버: http://localhost:${PORT}`));
