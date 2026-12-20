import assert from 'node:assert/strict';
import { test } from 'node:test';
import { magnitudeSpectrum } from '../fft';

test('le spectre place une sinusoïde sur le bon bin', () => {
  const sampleRate = 11025;
  const size = 1024;
  const frequency = 440;
  const frame = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    frame[i] = Math.sin((2 * Math.PI * frequency * i) / sampleRate);
  }
  const mag = magnitudeSpectrum(frame);
  let peak = 1;
  for (let k = 2; k < mag.length; k++) {
    if (mag[k] > mag[peak]) peak = k;
  }
  const expected = Math.round((frequency * size) / sampleRate);
  assert.ok(Math.abs(peak - expected) <= 1, `bin ${peak}, attendu ${expected}`);
});
