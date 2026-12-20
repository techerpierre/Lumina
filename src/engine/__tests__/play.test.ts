import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyPlay, failTap, pressLane, releaseLane, step } from '../play';
import { noteExitMs } from '../stage';
import type { Note } from '../types';

const notes: Note[] = [
  { id: 'a', timeMs: 2000, lane: 0, durationMs: 0 },
  { id: 'b', timeMs: 2800, lane: 1, durationMs: 0 },
  { id: 'c', timeMs: 3600, lane: 2, durationMs: 600 },
];

test('un tap sur la tuile encore à l’écran donne Parfait, Super ou Good', () => {
  const parfait = pressLane(emptyPlay(), notes, 0, 2030);
  assert.equal(parfait.effects[0]?.type, 'hit');
  if (parfait.effects[0]?.type === 'hit') assert.equal(parfait.effects[0].judgment, 'parfait');
  assert.equal(parfait.state.over, false);
  assert.equal(parfait.state.score.parfait, 1);

  const after = pressLane(parfait.state, notes, 1, 2930);
  if (after.effects[0]?.type === 'hit') assert.equal(after.effects[0].judgment, 'super');

  const early = pressLane(emptyPlay(), notes, 0, 2200);
  if (early.effects[0]?.type === 'hit') assert.equal(early.effects[0].judgment, 'good');
  assert.equal(early.state.over, false);
});

test('une mauvaise colonne ou un tap dans le vide arrête la partie', () => {
  const wrong = pressLane(emptyPlay(), notes, 1, 2050);
  assert.equal(wrong.state.over, true);
  assert.equal(wrong.state.score.rate, 1);
  assert.equal(wrong.state.judged.b, undefined);
  assert.equal(wrong.effects[0]?.type, 'miss');

  const empty = failTap(emptyPlay(), notes, 3);
  assert.equal(empty.state.over, true);
  assert.equal(empty.state.judged.a, 'rate');
  const again = pressLane(empty.state, notes, 0, 2000);
  assert.equal(again.state, empty.state);
});

test('une tuile qui passe le bord bas met fin à la partie, sans juger la suite', () => {
  const fresh = emptyPlay();
  assert.equal(step(fresh, notes, 900).state, fresh);
  assert.equal(step(fresh, notes, 900).state.over, false);

  const expired = step(fresh, notes, noteExitMs(notes[0]) + 1);
  assert.equal(expired.state.over, true);
  assert.equal(expired.state.judged.a, 'rate');
  assert.equal(expired.state.judged.b, undefined);
  assert.equal(step(expired.state, notes, 9000).state, expired.state);
});

test('une note tenue marque en continu et pardonne un relâchement tardif', () => {
  const started = pressLane(emptyPlay(), [notes[2]], 2, 3610);
  assert.equal(started.state.hold?.noteId, 'c');
  assert.equal(started.state.over, false);
  const ticking = step(started.state, [notes[2]], 3900);
  assert.ok(ticking.state.score.score > started.state.score.score);
  assert.equal(ticking.state.over, false);

  const partial = releaseLane(ticking.state, [notes[2]], 2, 3920);
  assert.equal(partial.state.over, false);
  assert.equal(partial.state.judged.c, 'good');
  assert.ok(partial.state.score.score > ticking.state.score.score);

  const tooSoon = releaseLane(started.state, [notes[2]], 2, 3660);
  assert.equal(tooSoon.state.over, true);

  const otherLane = releaseLane(started.state, [notes[2]], 0, 4000);
  assert.equal(otherLane.state.hold?.noteId, 'c');
  assert.equal(otherLane.state.over, false);
});

test('tenir la note jusqu’au bout vaut un jugement complet', () => {
  const started = pressLane(emptyPlay(), [notes[2]], 2, 3605);
  const done = step(started.state, [notes[2]], 3600 + 600);
  assert.equal(done.state.over, false);
  assert.equal(done.state.judged.c, 'parfait');
  assert.equal(done.state.hold, null);
  assert.ok(done.state.score.score >= 800);
});
