import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'assets', 'tracks');
const sampleRate = 22050;

function midiHz(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

function render(events, duration, rootFreq) {
  const length = Math.floor(duration * sampleRate);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const time = i / sampleRate;
    const fade = Math.min(1, time / 0.35) * Math.min(1, (duration - time) / 0.25);
    samples[i] += Math.sin(2 * Math.PI * rootFreq * time) * 0.035 * fade;
  }
  for (const event of events) {
    const start = Math.floor(event.time * sampleRate);
    const count = Math.floor(event.dur * sampleRate);
    for (let i = 0; i < count && start + i < length; i++) {
      const time = i / sampleRate;
      const attack = event.attack ?? 0.006;
      const envelope = time < attack ? time / attack : Math.exp(-(time - attack) / event.decay);
      const freq = event.freq;
      let sample = 0;
      if (event.timbre === 'bell') {
        sample =
          Math.sin(2 * Math.PI * freq * time) * 0.72 +
          Math.sin(2 * Math.PI * freq * 2.01 * time) * 0.2 +
          Math.sin(2 * Math.PI * freq * 3.0 * time) * 0.08;
      } else if (event.timbre === 'stab') {
        sample =
          Math.sin(2 * Math.PI * freq * time) +
          Math.sin(2 * Math.PI * freq * 2 * time) * 0.48 +
          Math.sin(2 * Math.PI * freq * 3 * time) * 0.22 +
          Math.sin(2 * Math.PI * freq * 4.02 * time) * 0.08;
      } else {
        sample = Math.sin(2 * Math.PI * freq * time) + Math.sin(2 * Math.PI * freq * 2 * time) * 0.28;
      }
      samples[start + i] += sample * envelope * event.gain;
    }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const gain = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < length; i++) samples[i] *= gain;
  return samples;
}

function writeWav(filePath, samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  writeFileSync(filePath, buffer);
}

function aurore() {
  const bpm = 96;
  const beat = 60 / bpm;
  const lead = 0.7;
  const bars = 12;
  const motif = [
    { beat: 0, midi: 72 },
    { beat: 1, midi: 76 },
    { beat: 2, midi: 79 },
    { beat: 2.5, midi: 81 },
    { beat: 3, midi: 84 },
  ];
  const contour = [0, 2, 4, 5, 3, 1, 0, -2, -3, -1, 2, 4];
  const events = [];
  for (let bar = 0; bar < bars; bar++) {
    for (const note of motif) {
      events.push({
        time: lead + (bar * 4 + note.beat) * beat,
        freq: midiHz(note.midi + contour[bar]),
        dur: 0.42,
        decay: 0.15,
        gain: 0.66,
        timbre: 'bell',
      });
    }
    events.push({
      time: lead + bar * 4 * beat,
      freq: midiHz(48 + (contour[bar] > 2 ? 5 : 0)),
      dur: 0.5,
      decay: 0.2,
      gain: 0.28,
      timbre: 'sustain',
    });
  }
  const duration = lead + bars * 4 * beat + 0.8;
  return { bpm, duration, events, samples: render(events, duration, midiHz(48)) };
}

function tokyo() {
  const bpm = 128;
  const beat = 60 / bpm;
  const lead = 0.55;
  const bars = 16;
  const pitches = [76, 81, 74, 84, 79, 86, 72, 88];
  const events = [];
  for (let bar = 0; bar < bars; bar++) {
    for (let step = 0; step < 8; step++) {
      const weak = step % 2 === 1;
      const midi = pitches[(bar + step) % pitches.length] + (bar > 8 ? 2 : 0);
      events.push({
        time: lead + (bar * 4 + step * 0.5) * beat,
        freq: midiHz(midi),
        dur: weak ? 0.12 : 0.18,
        decay: weak ? 0.045 : 0.07,
        gain: weak ? 0.2 : 0.72,
        timbre: 'stab',
      });
    }
  }
  const duration = lead + bars * 4 * beat + 0.6;
  return { bpm, duration, events, samples: render(events, duration, midiHz(40)) };
}

function maree() {
  const bpm = 76;
  const beat = 60 / bpm;
  const lead = 0.65;
  const bars = 10;
  const lows = [60, 62, 64, 65, 64, 62, 60, 57, 59, 60];
  const highs = [72, 74, 76, 77, 76, 74, 72, 69, 71, 72];
  const events = [];
  for (let bar = 0; bar < bars; bar++) {
    events.push({
      time: lead + bar * 4 * beat,
      freq: midiHz(lows[bar]),
      dur: 1.15,
      decay: 0.85,
      gain: 0.58,
      timbre: 'sustain',
      attack: 0.02,
    });
    for (const step of [1, 2, 3]) {
      events.push({
        time: lead + (bar * 4 + step) * beat,
        freq: midiHz(highs[bar] + (step === 2 ? 3 : 0)),
        dur: 0.36,
        decay: 0.16,
        gain: 0.5,
        timbre: 'bell',
      });
    }
  }
  const duration = lead + bars * 4 * beat + 1;
  return { bpm, duration, events, samples: render(events, duration, midiHz(36)) };
}

function strongOnsets(events) {
  const times = events.filter((event) => event.gain >= 0.45).map((event) => Math.round(event.time * 1000) / 1000);
  return [...new Set(times)].sort((a, b) => a - b);
}

mkdirSync(outDir, { recursive: true });
const songs = {
  aurore: aurore(),
  tokyo: tokyo(),
  maree: maree(),
};
const manifest = {};
for (const [id, song] of Object.entries(songs)) {
  writeWav(join(outDir, `${id}.wav`), song.samples);
  manifest[id] = {
    bpm: song.bpm,
    duration: Math.round(song.duration * 1000) / 1000,
    onsets: strongOnsets(song.events),
  };
  console.log(`${id}: ${song.duration.toFixed(1)}s, ${manifest[id].onsets.length} attaques fortes`);
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
