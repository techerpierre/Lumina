import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  accuracyOf,
  applyJudgment,
  emptyScore,
  isFever,
  judgeDelta,
  judgeHold,
  rankFor,
} from '../scoring';

test('les fenêtres de jugement sont stables', () => {
  assert.equal(judgeDelta(0), 'parfait');
  assert.equal(judgeDelta(50), 'parfait');
  assert.equal(judgeDelta(-50), 'parfait');
  assert.equal(judgeDelta(51), 'bien');
  assert.equal(judgeDelta(110), 'bien');
  assert.equal(judgeDelta(111), 'rate');
  assert.equal(judgeDelta(-140), 'rate');
});

test('une tenue courte ou trop tardive est ratée, une tenue complète garde le jugement de départ', () => {
  assert.equal(judgeHold(10, 0.4), 'rate');
  assert.equal(judgeHold(140, 1), 'rate');
  assert.equal(judgeHold(10, 0.7), 'bien');
  assert.equal(judgeHold(12, 1), 'parfait');
  assert.equal(judgeHold(80, 0.95), 'bien');
});

test('le score, le combo et la fièvre suivent les jugements', () => {
  let state = emptyScore();
  state = applyJudgment(state, 'parfait');
  assert.equal(state.combo, 1);
  assert.equal(state.parfait, 1);
  assert.equal(state.score, 303);
  state = applyJudgment(state, 'bien');
  assert.equal(state.combo, 2);
  assert.equal(state.bien, 1);
  assert.equal(state.score, 303 + 102);
  const kept = state.score;
  state = applyJudgment(state, 'rate');
  assert.equal(state.combo, 0);
  assert.equal(state.rate, 1);
  assert.equal(state.score, kept);
  assert.equal(state.maxCombo, 2);
  assert.equal(isFever(19), false);
  assert.equal(isFever(20), true);
});

test('précision et rang', () => {
  assert.equal(accuracyOf(emptyScore()), 0);
  assert.equal(accuracyOf({ parfait: 1, bien: 1, rate: 0 }), 0.75);
  assert.equal(rankFor(0.95), 'S');
  assert.equal(rankFor(0.949), 'A');
  assert.equal(rankFor(0.88), 'A');
  assert.equal(rankFor(0.879), 'B');
  assert.equal(rankFor(0.75), 'B');
  assert.equal(rankFor(0.6), 'C');
  assert.equal(rankFor(0.59), 'D');
});
