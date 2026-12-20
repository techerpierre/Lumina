import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accuracyOf,
  applyJudgment,
  emptyScore,
  judgeHold,
  judgeTiming,
} from '../scoring';

test('le jugement suit le battement : Parfait, Super, puis Good', () => {
  assert.equal(judgeTiming(0), 'parfait');
  assert.equal(judgeTiming(70), 'parfait');
  assert.equal(judgeTiming(-70), 'parfait');
  assert.equal(judgeTiming(71), 'super');
  assert.equal(judgeTiming(160), 'super');
  assert.equal(judgeTiming(161), 'good');
  assert.equal(judgeTiming(-400), 'good');
});

test('une tenue presque complète garde le jugement, un relâchement infime est raté', () => {
  assert.equal(judgeHold(0, 1), 'parfait');
  assert.equal(judgeHold(0, 0.7), 'super');
  assert.equal(judgeHold(0, 0.4), 'good');
  assert.equal(judgeHold(90, 0.95), 'super');
  assert.equal(judgeHold(20, 0.1), 'rate');
});

test('les points et la précision distinguent Parfait, Super et Good', () => {
  let state = emptyScore();
  state = applyJudgment(state, 'parfait');
  assert.equal(state.score, 300);
  assert.equal(state.combo, 1);
  state = applyJudgment(state, 'super');
  assert.equal(state.score, 300 + 170 + 2);
  assert.equal(state.super, 1);
  state = applyJudgment(state, 'good');
  assert.equal(state.good, 1);
  assert.equal(state.maxCombo, 3);
  state = applyJudgment(state, 'rate');
  assert.equal(state.combo, 0);
  assert.equal(state.rate, 1);
  const accuracy = accuracyOf({ parfait: 1, super: 1, good: 1, rate: 0 });
  assert.ok(Math.abs(accuracy - (1 + 0.75 + 0.45) / 3) < 0.0001);
});
