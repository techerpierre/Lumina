import assert from 'node:assert/strict';
import test from 'node:test';
import {
  crownsForLoop,
  emptyTier,
  enterNextLoop,
  revealStars,
  speedForLoop,
  starsForProgress,
} from '../progress';
import { TAP_RATIO, pointerOnTile, tileHeightPx } from '../stage';

test('trois étoiles jalonnent le premier passage', () => {
  assert.equal(starsForProgress(0.32), 0);
  assert.equal(starsForProgress(1 / 3), 1);
  assert.equal(starsForProgress(2 / 3), 2);
  assert.equal(starsForProgress(0.99), 2);
  assert.equal(starsForProgress(1), 3);
  const first = revealStars(emptyTier(), 4000, 12000);
  assert.equal(first.tier.stars, 1);
  assert.equal(first.banner, 'Étoile 1');
  const second = revealStars(first.tier, 8000, 12000);
  assert.equal(second.tier.stars, 2);
  const held = revealStars(second.tier, 8000, 12000);
  assert.equal(held.banner, null);
  assert.equal(revealStars(second.tier, 12000, 12000).banner, null);
});

test('les couronnes accélèrent la boucle puis plafonnent', () => {
  assert.equal(speedForLoop(0), 1);
  assert.equal(speedForLoop(1), 1.2);
  assert.equal(speedForLoop(2), 1.4);
  assert.equal(speedForLoop(3), 1.6);
  assert.equal(speedForLoop(4), 1.65);
  assert.equal(speedForLoop(20), 2);
  assert.equal(crownsForLoop(0), 0);
  assert.equal(crownsForLoop(2), 2);
  assert.equal(crownsForLoop(8), 3);

  const first = enterNextLoop(emptyTier());
  assert.equal(first.tier.stars, 3);
  assert.equal(first.tier.crowns, 1);
  assert.equal(first.tier.speed, 1.2);
  assert.equal(first.banner, 'Couronne 1 · Vitesse x1,2 !');
  const second = enterNextLoop(first.tier);
  assert.equal(second.tier.crowns, 2);
  assert.equal(second.tier.speed, 1.4);
  assert.match(second.banner, /Couronne 2/);
  const third = enterNextLoop(second.tier);
  assert.equal(third.tier.crowns, 3);
  assert.equal(third.tier.speed, 1.6);
  const beyond = enterNextLoop(third.tier);
  assert.equal(beyond.tier.crowns, 3);
  assert.equal(beyond.tier.speed, 1.65);
});

test('une tuile courte occupe environ un quart du plateau, une tenue est plus haute', () => {
  const board = 800;
  const tap = tileHeightPx(0, board);
  assert.ok(Math.abs(tap / board - TAP_RATIO) < 0.001);
  assert.ok(tap / board >= 0.22 && tap / board <= 0.26);
  const held = tileHeightPx(700, board);
  assert.ok(held > tap);
  const note = { id: 'n', timeMs: 2000, lane: 1, durationMs: 0 };
  const top = board - (0 * board) / 1280 - tap;
  assert.equal(pointerOnTile(note, 2000, 1, top + tap / 2, board), true);
  assert.equal(pointerOnTile(note, 2000, 0, top + tap / 2, board), false);
  assert.equal(pointerOnTile(note, 2000, 1, 4, board), false);
});
