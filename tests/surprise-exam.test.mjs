import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DAYS, pickExamDay, createGame, answer, isSurprise, isCertain, knewButSpent, voteKey,
} from '../experiments/surprise-exam/exam.js';
import { stance, STANCES } from '../experiments/surprise-exam/stance.js';

/** 밤마다의 답(true = 외치기)을 차례로 넣는다 */
const play = (examDay, shouts) => shouts.reduce(answer, createGame(examDay));

test('pickExamDay: 월~금이 똑같은 확률로 나온다', () => {
  const N = 1000;
  const tally = Array(DAYS.length).fill(0);
  for (let i = 0; i < N; i++) tally[pickExamDay(() => i / N)] += 1;
  assert.deepEqual(tally, [200, 200, 200, 200, 200]);
  assert.equal(pickExamDay(() => 0.999999), 4);
});

test('answer: 시험 날이 아니면 다음 밤으로, 시험 날이면 끝난다', () => {
  const one = play(1, [false]);
  assert.deepEqual(one, { examDay: 1, night: 1, guessDay: null, done: false });
  assert.equal(answer(one, false).done, true);
});

test('answer: 원래 상태를 바꾸지 않고, 끝난 게임은 그대로다', () => {
  const start = createGame(0);
  const end = answer(start, true);
  assert.equal(start.done, false);
  assert.equal(answer(end, false), end);
});

test('전날 밤 외쳤으면 예측 성공, 안 외쳤으면 깜짝', () => {
  assert.equal(voteKey(play(2, [false, false, true])), 'B');
  assert.equal(voteKey(play(2, [false, false, false])), 'A');
  assert.equal(isSurprise(createGame(0)), false);
});

test('외치기는 한 번뿐: 먼저 써 버리면 다시 외쳐도 무시된다', () => {
  const game = play(2, [true, false, true]);
  assert.equal(game.guessDay, 0);
  assert.equal(isSurprise(game), true);
});

test('isCertain: 목요일 밤에 외치기가 남아 있을 때만', () => {
  assert.equal(isCertain(play(4, [false, false, false])), false);
  assert.equal(isCertain(play(4, [false, false, false, false])), true);
  assert.equal(isCertain(play(4, [true, false, false, false])), false);
});

test('금요일까지 가서 외치면 언제나 예측 성공', () => {
  const game = play(4, [false, false, false, false, true]);
  assert.equal(voteKey(game), 'B');
  assert.equal(isCertain(game), false);
});

test('knewButSpent: 금요일까지 왔는데 외치기를 이미 쓴 경우만', () => {
  assert.equal(knewButSpent(play(4, [true, false, false, false, false])), true);
  assert.equal(knewButSpent(play(4, [false, false, false, false, false])), false);
  assert.equal(knewButSpent(play(2, [true, false, false])), false);
});

test('입장: 순서와 답 연결, 모든 항목에 글이 있다', () => {
  assert.deepEqual(STANCES.map((s) => s.key), ['first-step', 'self-defeat', 'bad-announcement']);
  assert.deepEqual(['A', 'B', 'C'].map((a) => stance(a)), STANCES);
  for (const s of STANCES) assert.ok(s.name && s.line && s.why && s.against, s.key);
});
