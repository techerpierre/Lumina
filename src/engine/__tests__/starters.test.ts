import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { analyzeSamples } from '../analyze';
import { decodeAudioBytes } from '../decodeAudio';

interface ManifestSong {
  bpm: number;
  onsets: number[];
}

test('les morceaux intégrés produisent un tempo et des tuiles jouables', async () => {
  const manifest = JSON.parse(readFileSync('assets/tracks/manifest.json', 'utf8')) as Record<string, ManifestSong>;
  for (const id of ['aurore', 'tokyo', 'maree']) {
    const bytes = new Uint8Array(readFileSync(`assets/tracks/${id}.wav`));
    const pcm = await decodeAudioBytes(bytes);
    const result = await analyzeSamples(pcm.samples, pcm.sampleRate);
    assert.ok(Math.abs(result.bpm - manifest[id].bpm) <= 4, `${id} bpm ${result.bpm}`);
    let matched = 0;
    for (const time of manifest[id].onsets) {
      if (result.onsets.some((onset) => Math.abs(onset.timeMs - time * 1000) <= 70)) matched += 1;
    }
    assert.ok(matched / manifest[id].onsets.length >= 0.9, `${id} rappel ${matched}`);
    const easy = result.beatmaps.facile.notes;
    const normal = result.beatmaps.normal.notes;
    const hard = result.beatmaps.difficile.notes;
    assert.ok(easy.length <= normal.length && normal.length <= hard.length, id);
    assert.ok(new Set(normal.map((note) => note.lane)).size >= 3, id);
    for (let index = 1; index < hard.length; index++) {
      assert.ok(hard[index].timeMs >= hard[index - 1].timeMs);
      assert.ok(hard[index].lane >= 0 && hard[index].lane <= 3);
    }
  }
  const maree = new Uint8Array(readFileSync('assets/tracks/maree.wav'));
  const pcm = await decodeAudioBytes(maree);
  const result = await analyzeSamples(pcm.samples, pcm.sampleRate);
  assert.ok(result.beatmaps.normal.notes.some((note) => note.durationMs >= 400));
  assert.ok(result.beatmaps.facile.notes.every((note) => note.durationMs === 0));
});
