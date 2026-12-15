// 문제 풀이 문제 은행. 팀 화면에서 난이도를 골라 한 문제씩 받고, 답을 넣으면 서버가 채점한다.
// 저장소가 공개라 문제·정답은 git에 올리지 않는다: server/data/questions.json (운영 본부에서 CSV 올리기)
// 또는 server/questions.csv (gitignore). 정답은 서버 밖으로 내보내지 않는다.
import fs from 'node:fs';

const LEVELS = { '쉬움': 'easy', '보통': 'normal', '어려움': 'hard', easy: 'easy', normal: 'normal', hard: 'hard' };
const SAVED = new URL('../data/questions.json', import.meta.url);
const CSV = new URL('../questions.csv', import.meta.url);

// CSV 한 줄씩: 난이도, 종류, 문제, 보기1~보기5(비우면 주관식), 정답(여러 개면 | 로)
// 따옴표 안의 쉼표·줄바꿈 허용. 첫 줄이 '난이도'로 시작하면 머리글로 보고 건너뛴다.
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const s = String(text ?? '').replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export function questionsFromCsv(text) {
  const out = [], errors = [];
  parseCsv(text).forEach((r, i) => {
    const cells = r.map(x => x.trim());
    if (!cells.some(Boolean)) return;
    if (i === 0 && cells[0] === '난이도') return;
    const [lv, kind, body, c1, c2, c3, c4, c5, answer] = cells;
    const level = LEVELS[lv];
    const choices = [c1, c2, c3, c4, c5].filter(Boolean);
    if (!level) return errors.push(`${i + 1}번째 줄: 난이도는 쉬움·보통·어려움`);
    if (!body) return errors.push(`${i + 1}번째 줄: 문제가 비었소`);
    if (!answer) return errors.push(`${i + 1}번째 줄: 정답이 비었소`);
    if (choices.length && choices.length < 2) return errors.push(`${i + 1}번째 줄: 보기는 2개 이상`);
    if (choices.length && !/^[1-5]$/.test(answer)) return errors.push(`${i + 1}번째 줄: 객관식 정답은 보기 번호(1~5)`);
    out.push({ id: `q${out.length + 1}`, level, kind: kind || '문제', text: body, choices, answer });
  });
  return { questions: out, errors };
}

let bank = [];
export function loadBank() {
  try { bank = JSON.parse(fs.readFileSync(SAVED)); return bank; } catch {}
  try { bank = questionsFromCsv(fs.readFileSync(CSV, 'utf8')).questions; } catch { bank = []; }
  return bank;
}
export function setBank(questions, { save = true } = {}) {
  bank = questions;
  if (!save) return;
  fs.mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
  fs.writeFileSync(SAVED, JSON.stringify(bank));
}
export function bankStats() {
  const c = { easy: 0, normal: 0, hard: 0 };
  for (const q of bank) c[q.level]++;
  return { total: bank.length, ...c };
}

// 그 난이도 문제가 은행에 없으면 암산 문제를 자동으로 만든다 (난이도별 크기)
function generated(level) {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  if (level === 'easy') { const a = r(12, 49), b = r(12, 49); return { text: `${a} + ${b} × 2`, answer: String(a + b * 2) }; }
  if (level === 'normal') { const a = r(13, 29), b = r(13, 29); return { text: `${a} × ${b}`, answer: String(a * b) }; }
  const a = r(31, 69), b = r(31, 69), c = r(2, 9); return { text: `${a} × ${b} − ${c} × ${a}`, answer: String(a * b - c * a) };
}

// 팀이 이미 받은 문제는 다시 안 나온다. 같은 문제를 여러 나라가 받을 수는 있다.
// 그 난이도 문제를 다 받았으면 받은 기록을 비우고 다시 섞는다 (방금 받은 문제는 바로 안 나오게).
// 암산 자동 생성은 그 난이도 문제가 은행에 하나도 없을 때만.
export function drawQuestion(team, level) {
  let seen = (team.quizSeen ??= []);
  const all = bank.filter(q => q.level === level);
  if (!all.length) {
    const g = generated(level);
    return { id: `gen-${Date.now()}`, level, kind: '암산', text: g.text, choices: [], answer: g.answer };
  }
  let pool = all.filter(q => !seen.includes(q.id));
  if (!pool.length) {
    const ids = new Set(all.map(q => q.id));
    const last = [...seen].reverse().find(id => ids.has(id));
    seen = team.quizSeen = seen.filter(id => !ids.has(id));
    pool = all.length > 1 ? all.filter(q => q.id !== last) : all;
  }
  const q = pool[Math.floor(Math.random() * pool.length)];
  seen.push(q.id);
  return { ...q };
}

// 채점: 공백·대소문자·문장부호 무시, 전각 숫자와 ①~⑤도 받는다. 정답 후보는 | 로 여러 개
const CIRCLED = { '①': '1', '②': '2', '③': '3', '④': '4', '⑤': '5' };
export function norm(x) {
  return String(x ?? '').normalize('NFKC').replace(/[①②③④⑤]/g, m => CIRCLED[m])
    .toLowerCase().replace(/[\s,·'"!?~()]/g, '').replace(/\.$/, '');
}
export function checkAnswer(q, given) {
  const g = norm(given);
  if (!g) return false;
  return String(q.answer).split('|').some(a => norm(a) === g);
}

// 팀 화면으로 보내는 모양: 정답은 뺀다
export const publicQuiz = q => q && ({ id: q.id, level: q.level, kind: q.kind, text: q.text, choices: q.choices ?? [], round: q.round });
