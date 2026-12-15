import test from 'node:test';
import assert from 'node:assert/strict';
import { questionsFromCsv, checkAnswer, drawQuestion, setBank, norm } from '../src/quiz.js';

test('문제 CSV: 머리글·따옴표·쉼표·줄바꿈, 잘못된 줄은 건너뜀', () => {
  const csv = '난이도,종류,문제,보기1,보기2,보기3,보기4,보기5,정답\n'
    + '쉬움,초성,"ㅇㄷㅅㅇㅇ, 이 게임 이름",,,,,,오디세이아\n'
    + '보통,신화,"보기 테스트\n둘째 줄",가,나,다,,,2\n'
    + '어려움,수학,빈 정답,,,,,,\n'
    + '중간,수학,1+1,,,,,,2\n';
  const { questions, errors } = questionsFromCsv(csv);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].text, 'ㅇㄷㅅㅇㅇ, 이 게임 이름');
  assert.deepEqual(questions[1].choices, ['가', '나', '다']);
  assert.equal(errors.length, 2);
});

test('채점: 공백·전각·원문자 무시, 음수·소수 구분, 정답 여러 개', () => {
  assert.ok(checkAnswer({ answer: '오디세이아' }, ' 오디 세이아 '));
  assert.ok(checkAnswer({ answer: '3' }, '③'));
  assert.ok(checkAnswer({ answer: '12' }, '１２'));
  assert.ok(!checkAnswer({ answer: '-3' }, '3'));
  assert.ok(!checkAnswer({ answer: '1.5' }, '15'));
  assert.ok(checkAnswer({ answer: '제우스|zeus' }, 'Zeus'));
  assert.ok(!checkAnswer({ answer: '1' }, ''));
  assert.equal(norm('1,000'), '1000');
});

test('출제: 같은 나라엔 같은 문제가 다시 안 나오고, 다 받으면 다시 섞고, 그 난이도가 비면 암산', () => {
  setBank([
    { id: 'q1', level: 'easy', kind: '상식', text: 'a', choices: [], answer: '1' },
    { id: 'q2', level: 'easy', kind: '상식', text: 'b', choices: [], answer: '2' },
  ], { save: false });
  const t = {};
  const first = drawQuestion(t, 'easy').id, second = drawQuestion(t, 'easy').id;
  assert.deepEqual([first, second].sort(), ['q1', 'q2']);
  const again = drawQuestion(t, 'easy');
  assert.equal(again.kind, '상식');
  assert.notEqual(again.id, second); // 방금 받은 문제는 바로 다시 안 나옴
  const g = drawQuestion(t, 'hard');
  assert.equal(g.kind, '암산');
  assert.ok(checkAnswer(g, String(eval(g.text.replaceAll('×', '*').replaceAll('−', '-')))));
});
