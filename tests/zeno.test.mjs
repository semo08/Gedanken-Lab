import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_STOP, MAX_STEPS, stepState, positionsAt, stepsPassed, stopKey, formatGap, formatLeft, compareGap,
} from '../experiments/zeno/race.js';
import { stance, STANCES } from '../experiments/zeno/stance.js';
import { ninesAnswer } from '../experiments/zeno/nines.js';

test('stepState: 설계 문서의 표와 같다', () => {
  assert.deepEqual(stepState(0), { achilles: 0, tortoise: 100, gap: 100, time: 0, left: 20 });
  assert.deepEqual(stepState(1), { achilles: 100, tortoise: 150, gap: 50, time: 10, left: 10 });
  assert.deepEqual(stepState(2), { achilles: 150, tortoise: 175, gap: 25, time: 15, left: 5 });
  assert.deepEqual(stepState(3), { achilles: 175, tortoise: 187.5, gap: 12.5, time: 17.5, left: 2.5 });
});

test('stepState: 40번까지 거북이는 늘 앞에 있고 20초는 오지 않는다', () => {
  for (let n = 0; n <= MAX_STEPS; n++) {
    const s = stepState(n);
    assert.ok(s.gap > 0 && s.left > 0, `${n}번`);
    if (n > 0) assert.equal(s.gap, stepState(n - 1).gap / 2);
  }
});

test('positionsAt: 20초에 200m에서 만나고, 25초에는 아킬레우스가 앞선다', () => {
  assert.deepEqual(positionsAt(20), { achilles: 200, tortoise: 200 });
  assert.deepEqual(positionsAt(25), { achilles: 250, tortoise: 225 });
});

test('stepsPassed: 단계가 끝나는 순간에 정확히 1씩 늘고, 20초에 무한이 된다', () => {
  assert.equal(stepsPassed(0), 0);
  assert.equal(stepsPassed(9.99), 0);
  for (let n = 1; n <= 20; n++) assert.equal(stepsPassed(stepState(n).time), n);
  assert.equal(stepsPassed(20), Infinity);
  assert.equal(stepsPassed(25), Infinity);
});

test('stopKey: 구간 경계', () => {
  assert.deepEqual([5, 9, 10, 19, 20, 39, 40].map(stopKey), ['A', 'A', 'B', 'B', 'C', 'C', 'D']);
});

test('formatGap: 크기에 맞는 단위', () => {
  const at = (n) => formatGap(stepState(n).gap);
  assert.deepEqual([0, 1, 2, 3].map(at), ['100m', '50m', '25m', '12.5m']);
  assert.equal(at(5), '3.1m');
  assert.equal(at(7), '78cm');
  assert.equal(at(13), '1.2cm');
  assert.equal(at(14), '6.1mm');
  assert.equal(at(18), '0.38mm');
  assert.equal(at(26), '1000분의 1.5mm');
  assert.equal(at(27), '1000분의 0.75mm');
  assert.equal(at(40), '100만분의 0.091mm');
});

test('formatLeft: 크기에 맞는 단위', () => {
  const at = (n) => formatLeft(stepState(n).left);
  assert.equal(at(5), '약 0.63초');
  assert.equal(at(10), '약 0.02초');
  assert.equal(at(11), '약 1000분의 10초');
  assert.equal(at(15), '약 100만분의 610초');
  assert.equal(at(40), '약 1조분의 18초');
  for (let n = MIN_STOP; n <= MAX_STEPS; n++) assert.doesNotMatch(at(n), / 0초/);
});

test('compareGap: 그만둘 수 있는 모든 횟수에 문구가 있고 경계가 맞다', () => {
  for (let n = MIN_STOP; n <= MAX_STEPS; n++) assert.ok(compareGap(n), `${n}번`);
  const starts = [5, 8, 10, 14, 19, 27, 40];
  assert.equal(new Set(starts.map(compareGap)).size, starts.length);
  for (const n of starts.slice(1)) assert.notEqual(compareGap(n), compareGap(n - 1));
});

test('입장: 순서와 답 연결, 모든 항목에 글이 있다', () => {
  assert.deepEqual(STANCES.map((s) => s.key), ['sum', 'smallest', 'unfinished']);
  assert.deepEqual(['A', 'B', 'C'].map((a) => stance(a)), STANCES);
  for (const s of STANCES) assert.ok(s.name && s.line && s.why && s.against, s.key);
});

test('0.999…: 답마다 다른 문장이 있고, 틀렸다고 말하지 않는다', () => {
  const all = ['A', 'B', 'C'].map(ninesAnswer);
  assert.equal(new Set(all.map((p) => p[1])).size, 3);
  for (const p of all) {
    assert.ok(p.length === 3 && p.every(Boolean));
    assert.doesNotMatch(p.join(' '), /틀렸|틀린|오답/);
  }
});
