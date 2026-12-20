import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyPlay, pressLane, releaseLane, resolveExpired } from '../play';
import type { Note } from '../types';

const notes: Note[] = [
  { id: 'a', timeMs: 1000, lane: 0, durationMs: 0 },
  { id: 'b', timeMs: 1500, lane: 1, durationMs: 0 },
  { id: 'c', timeMs: 2100, lane: 2, durationMs: 600 },
];

test('une touche dans la fenêtre marque la note et ne la rejoue pas', () => {
  const hit = pressLane(emptyPlay(), notes, 0, 1012);
  assert.equal(hit.effects[0]?.type, 'hit');
  if (hit.effects[0]?.type === 'hit') assert.equal(hit.effects[0].judgment, 'parfait');
  assert.equal(hit.state.score.parfait, 1);
  const again = pressLane(hit.state, notes, 0, 1020);
  assert.equal(again.effects.at(-1)?.type, 'miss');
  assert.equal(again.state.score.parfait, 1);
  assert.equal(again.state.score.rate, 1);
});

test('un écart moyen donne BIEN et une note échue est ratée', () => {
  const hit = pressLane(emptyPlay(), notes, 1, 1595);
  assert.equal(hit.state.score.bien, 1);
  const expired = resolveExpired(hit.state, notes, 2300);
  assert.equal(expired.state.judged.a, 'rate');
  assert.equal(expired.state.judged.c, 'rate');
  assert.equal(expired.state.score.combo, 0);
});

test('une tenue complétée marque la note, une tenue relâchée trop tôt est ratée', () => {
  const started = pressLane(emptyPlay(), notes, 2, 2110);
  assert.equal(started.state.hold?.noteId, 'c');
  assert.equal(started.state.score.parfait, 0);
  const done = resolveExpired(started.state, notes, 2700);
  assert.equal(done.state.judged.c, 'parfait');
  assert.equal(done.state.hold, null);

  const early = pressLane(emptyPlay(), notes, 2, 2100);
  const dropped = releaseLane(early.state, notes, 2, 2300);
  assert.equal(dropped.state.judged.c, 'rate');
});

test('rien ne change tant que les notes sont encore jouables', () => {
  const state = emptyPlay();
  const same = resolveExpired(state, notes, 900);
  assert.equal(same.state, state);
  assert.equal(same.effects.length, 0);
});
