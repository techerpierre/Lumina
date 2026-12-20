import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Audio, encode } from 'audiobox';
import { DecodeFailure, decodeAudioBytes } from '../decodeAudio';

function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }
  return bytes;
}

test('un WAV PCM est décodé en mono', async () => {
  const sampleRate = 22050;
  const samples = new Float32Array(sampleRate);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.4;
  const decoded = await decodeAudioBytes(encodeWav(samples, sampleRate));
  assert.equal(decoded.sampleRate, sampleRate);
  assert.ok(Math.abs(decoded.samples.length - samples.length) < 8);
  let energy = 0;
  for (let i = 0; i < decoded.samples.length; i += 20) energy += decoded.samples[i] ** 2;
  assert.ok(energy > 1);
});

test('un MP3 local est décodé sans réseau', async () => {
  const sampleRate = 44100;
  const samples = new Float32Array(sampleRate);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin((2 * Math.PI * 330 * i) / sampleRate) * 0.5;
  const mp3 = await encode(new Audio([samples], sampleRate), 'mp3', { bitrate: 96 });
  const decoded = await decodeAudioBytes(mp3);
  assert.ok(decoded.sampleRate >= 8000);
  assert.ok(decoded.samples.length > sampleRate * 0.5);
});

test('un conteneur M4A sans Web Audio est refusé clairement', async () => {
  const bytes = new Uint8Array(32);
  bytes.set([0, 0, 0, 32, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20], 0);
  await assert.rejects(() => decodeAudioBytes(bytes), (error: unknown) => {
    if (!(error instanceof DecodeFailure)) return false;
    assert.equal(error.code, 'format');
    return true;
  });
});
