import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNotes, maxLaneJump } from '../beatmap';
import { detectOnsets } from '../onset';
import { analyzeSamples } from '../analyze';
import type { Difficulty } from '../types';

const sampleRate = 22050;

function synth(
  events: { t: number; freq: number; decay: number; gain: number; dur: number }[],
  duration: number,
): Float32Array {
  const length = Math.floor(duration * sampleRate);
  const out = new Float32Array(length);
  for (const event of events) {
    const start = Math.floor(event.t * sampleRate);
    const count = Math.floor(event.dur * sampleRate);
    for (let i = 0; i < count && start + i < length; i++) {
      const time = i / sampleRate;
      const envelope = Math.exp(-time / event.decay);
      out[start + i] += Math.sin((2 * Math.PI * event.freq * time)) * envelope * event.gain;
    }
  }
  return out;
}

test('un train d’impulsions régulier donne le tempo et les instants', () => {
  const times: number[] = [];
  for (let time = 0.5; time <= 4.5; time += 0.5) times.push(time);
  const samples = synth(
    times.map((time) => ({ t: time, freq: 880, decay: 0.025, gain: 0.85, dur: 0.1 })),
    5.2,
  );
  const detection = detectOnsets(samples, sampleRate);
  assert.ok(Math.abs(detection.bpm - 120) <= 8, `bpm ${detection.bpm}`);
  let matched = 0;
  for (const time of times) {
    if (detection.onsets.some((onset) => Math.abs(onset.timeMs - time * 1000) <= 45)) matched += 1;
  }
  assert.ok(matched >= times.length - 1, `${matched}/${times.length}`);
});

test('la difficulté facile garde moins de notes que la difficile', () => {
  const events = [];
  for (let index = 0; index < 16; index++) {
    const time = 0.4 + index * 0.25;
    const strong = index % 2 === 0;
    events.push({
      t: time,
      freq: 520 + (index % 5) * 90,
      decay: 0.03,
      gain: strong ? 0.9 : 0.22,
      dur: 0.09,
    });
  }
  const detection = detectOnsets(synth(events, 5), sampleRate);
  const easy = buildNotes(detection.onsets, detection.bpm, 'facile');
  const hard = buildNotes(detection.onsets, detection.bpm, 'difficile');
  assert.ok(hard.length > easy.length, `facile ${easy.length}, difficile ${hard.length}`);
  assert.ok(easy.length >= 4);
});

test('les aigus montent de colonne et les sauts restent jouables', () => {
  const events = [];
  for (let index = 0; index < 6; index++) {
    events.push({ t: 0.4 + index * 0.45, freq: 196, decay: 0.04, gain: 0.8, dur: 0.12 });
  }
  for (let index = 0; index < 6; index++) {
    events.push({ t: 3.3 + index * 0.45, freq: 2340, decay: 0.03, gain: 0.8, dur: 0.1 });
  }
  const detection = detectOnsets(synth(events, 6.4), sampleRate);
  const notes = buildNotes(detection.onsets, detection.bpm, 'normal');
  const low = notes.filter((note) => note.timeMs < 3000);
  const high = notes.filter((note) => note.timeMs >= 3300);
  assert.ok(low.length >= 3 && high.length >= 3);
  const mean = (group: typeof notes) => group.reduce((sum, note) => sum + note.lane, 0) / group.length;
  assert.ok(mean(high) > mean(low), `graves ${mean(low)}, aigus ${mean(high)}`);

  const fast = [];
  for (let index = 0; index < 12; index++) {
    fast.push({
      t: 0.4 + index * 0.1,
      freq: index % 2 === 0 ? 180 : 2400,
      decay: 0.02,
      gain: 0.85,
      dur: 0.07,
    });
  }
  const dense = detectOnsets(synth(fast, 2.2), sampleRate);
  for (const difficulty of ['facile', 'normal', 'difficile'] as Difficulty[]) {
    const mapped = buildNotes(dense.onsets, dense.bpm, difficulty);
    for (let i = 1; i < mapped.length; i++) {
      const dt = mapped[i].timeMs - mapped[i - 1].timeMs;
      const jump = Math.abs(mapped[i].lane - mapped[i - 1].lane);
      assert.ok(jump <= maxLaneJump(dt, difficulty));
      assert.ok(mapped[i].lane >= 0 && mapped[i].lane <= 3);
      assert.ok(mapped[i].timeMs >= mapped[i - 1].timeMs);
    }
  }
});

test('une note tenue devient une tuile longue', async () => {
  const samples = synth(
    [
      { t: 0.8, freq: 440, decay: 0.9, gain: 0.8, dur: 1.3 },
      { t: 2.6, freq: 660, decay: 0.03, gain: 0.7, dur: 0.1 },
      { t: 3.3, freq: 550, decay: 0.03, gain: 0.7, dur: 0.1 },
      { t: 4.0, freq: 494, decay: 0.03, gain: 0.7, dur: 0.1 },
    ],
    5,
  );
  const result = await analyzeSamples(samples, sampleRate);
  const held = result.beatmaps.normal.notes.filter((note) => note.durationMs >= 400);
  assert.ok(held.length >= 1, JSON.stringify(result.beatmaps.normal.notes));
  assert.equal(
    result.beatmaps.facile.notes.some((note) => note.durationMs > 0),
    false,
  );
});
