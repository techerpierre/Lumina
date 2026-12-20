import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WALLPAPER_LIST, wallpaperForTrack } from '../wallpapers';

test('chaque fond a un nom français et des couleurs jouables', () => {
  assert.equal(WALLPAPER_LIST.length, 6);
  for (const wallpaper of WALLPAPER_LIST) {
    assert.ok(wallpaper.nom.length > 3);
    assert.equal(wallpaper.gradient.length, 4);
    assert.equal(wallpaper.tile.length, 2);
    assert.ok(wallpaper.orbs.length >= 3);
  }
});

test('le fond suit le tempo et la brillance', () => {
  assert.equal(wallpaperForTrack(132, 0.3), 'tokyo');
  assert.equal(wallpaperForTrack(140, 0.1), 'carmin');
  assert.equal(wallpaperForTrack(76, 0.1), 'crepuscule');
  assert.equal(wallpaperForTrack(96, 0.2), 'aurore');
  assert.equal(wallpaperForTrack(100, 0.08), 'velours');
  assert.equal(wallpaperForTrack(108, 0.2), 'ocean');
});
