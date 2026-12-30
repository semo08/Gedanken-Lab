import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTS } from '../js/experiments.js';
import { FIELD_COLOR } from '../js/other-experiments.js';

test('모든 실험에 분야가 1개 이상 있고, 색이 정해진 분야만 쓴다', () => {
  for (const exp of EXPERIMENTS) {
    assert.ok(Array.isArray(exp.fields) && exp.fields.length > 0, exp.slug);
    for (const field of exp.fields) assert.ok(FIELD_COLOR[field], `${exp.slug}: ${field}`);
  }
});
