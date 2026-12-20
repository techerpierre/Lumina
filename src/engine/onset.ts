import { magnitudeSpectrum } from './fft';
import { clamp, highpass, medianSorted, percentile, sortWindow } from './signal';
import type { Onset, OnsetDetection } from './types';

export const ANALYSIS_RATE = 11025;
export const FFT_SIZE = 1024;
export const HOP = 256;

interface Frame {
  flux: number;
  low: number;
  mid: number;
  high: number;
  rms: number;
  centroid: number;
}

/**
 * Détecte les attaques par flux spectral (différence d'amplitude redressée)
 * et un seuil adaptatif médiane + MAD. Le temps est ensuite recalé sur la
 * dérivée d'énergie du signal, pour ne pas hériter du décalage de la fenêtre FFT.
 */
export function detectOnsets(samples: Float32Array, sampleRate: number): OnsetDetection {
  const durationMs = (samples.length / sampleRate) * 1000;
  const prepared = prepare(samples, sampleRate);
  return detectionFromFrames(computeFrames(prepared, ANALYSIS_RATE), prepared, durationMs);
}

/** Même détection, en rendant la main à l’interface pendant le spectre. */
export async function detectOnsetsPaced(
  samples: Float32Array,
  sampleRate: number,
  onRatio?: (ratio: number) => void,
): Promise<OnsetDetection> {
  const durationMs = (samples.length / sampleRate) * 1000;
  const prepared = prepare(samples, sampleRate);
  const frames = await computeFramesPaced(prepared, ANALYSIS_RATE, onRatio);
  return detectionFromFrames(frames, prepared, durationMs);
}

function detectionFromFrames(frames: Frame[], prepared: Float32Array, durationMs: number): OnsetDetection {
  if (frames.length < 8) {
    return { onsets: [], bpm: 100, brightness: 0.4, durationMs };
  }

  const flux = frames.map((frame) => frame.flux);
  const sortedFlux = [...flux].sort((a, b) => a - b);
  const p95 = percentile(sortedFlux, 0.95);
  if (p95 < 1e-8) {
    return { onsets: [], bpm: 100, brightness: 0.4, durationMs };
  }

  const norm = flux.map((value) => value / p95);
  const candidates = pickPeaks(norm);
  const onsets = candidates.map((index) => {
    const frame = frames[index];
    const sampleIndex = refineAttackSample(prepared, index);
    const total = frame.low + frame.mid + frame.high + 1e-9;
    return {
      timeMs: (sampleIndex / ANALYSIS_RATE) * 1000,
      strength: norm[index],
      low: frame.low,
      mid: frame.mid,
      high: frame.high,
      centroid: frame.centroid,
      holdMs: holdDurationMs(frames, index, ANALYSIS_RATE),
      brightness: frame.high / total,
    };
  });

  const merged = mergeClose(onsets, 55);
  const brightness = merged.length
    ? merged.reduce((sum, onset) => sum + onset.brightness, 0) / merged.length
    : 0.4;
  const bpm = estimateBpm(merged, norm, HOP, ANALYSIS_RATE);

  return {
    onsets: merged.map(({ brightness: _brightness, ...onset }) => onset),
    bpm,
    brightness: clamp(brightness, 0, 1),
    durationMs,
  };
}

function prepare(samples: Float32Array, sampleRate: number): Float32Array {
  const ratio = sampleRate / ANALYSIS_RATE;
  let mono = samples;
  if (ratio > 1.01) {
    const outLen = Math.max(1, Math.floor(samples.length / ratio));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(samples.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = start; j < end; j++) sum += samples[j];
      out[i] = sum / (end - start);
    }
    mono = out;
  }
  return highpass(mono, ANALYSIS_RATE, 40);
}

function computeFrames(samples: Float32Array, sampleRate: number): Frame[] {
  const frames: Frame[] = [];
  let previous: Float32Array | null = null;
  const buffer = new Float32Array(FFT_SIZE);
  for (let start = 0; start + FFT_SIZE < samples.length; start += HOP) {
    previous = pushFrame(frames, samples, start, sampleRate, previous, buffer);
  }
  return smoothFlux(frames);
}

async function computeFramesPaced(
  samples: Float32Array,
  sampleRate: number,
  onRatio?: (ratio: number) => void,
): Promise<Frame[]> {
  const frames: Frame[] = [];
  let previous: Float32Array | null = null;
  const buffer = new Float32Array(FFT_SIZE);
  const total = Math.max(1, Math.floor((samples.length - FFT_SIZE) / HOP));
  let index = 0;
  for (let start = 0; start + FFT_SIZE < samples.length; start += HOP) {
    previous = pushFrame(frames, samples, start, sampleRate, previous, buffer);
    index += 1;
    if (index % 160 === 0) {
      onRatio?.(index / total);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }
  onRatio?.(1);
  return smoothFlux(frames);
}

function pushFrame(
  frames: Frame[],
  samples: Float32Array,
  start: number,
  sampleRate: number,
  previous: Float32Array | null,
  frame: Float32Array,
): Float32Array {
  let energy = 0;
  for (let i = 0; i < FFT_SIZE; i++) {
    const sample = samples[start + i];
    frame[i] = sample;
    energy += sample * sample;
  }
  const mag = magnitudeSpectrum(frame);
  let flux = 0;
  let low = 0;
  let mid = 0;
  let high = 0;
  let centroidNum = 0;
  let centroidDen = 0;
  if (previous) {
    for (let k = 1; k < mag.length; k++) {
      const diff = Math.max(0, mag[k] - previous[k]);
      const freq = (k * sampleRate) / FFT_SIZE;
      flux += diff;
      if (freq < 180) low += diff;
      else if (freq < 1600) mid += diff;
      else high += diff;
      centroidNum += k * mag[k];
      centroidDen += mag[k];
    }
  }
  frames.push({
    flux,
    low,
    mid,
    high,
    rms: Math.sqrt(energy / FFT_SIZE),
    centroid: centroidDen > 0 ? centroidNum / centroidDen / (mag.length - 1) : 0.4,
  });
  return mag;
}

function smoothFlux(frames: Frame[]): Frame[] {
  return frames.map((frame, index) => {
    const a = frames[Math.max(0, index - 1)].flux;
    const c = frames[Math.min(frames.length - 1, index + 1)].flux;
    return { ...frame, flux: (a + frame.flux * 2 + c) / 4 };
  });
}

function pickPeaks(flux: number[]): number[] {
  const radius = 12;
  const peaks: number[] = [];
  for (let i = 2; i < flux.length - 2; i++) {
    if (flux[i] < flux[i - 1] || flux[i] < flux[i + 1]) continue;
    const start = Math.max(0, i - radius);
    const end = Math.min(flux.length, i + radius + 1);
    const sorted = sortWindow(flux, start, end);
    const med = medianSorted(sorted);
    const deviations = sorted.map((value) => Math.abs(value - med)).sort((a, b) => a - b);
    const mad = medianSorted(deviations);
    const threshold = Math.max(med + 1.9 * 1.4826 * mad, med * 1.45, 0.08);
    if (flux[i] >= threshold && flux[i] > med * 1.2) peaks.push(i);
  }
  return peaks;
}

function refineAttackSample(samples: Float32Array, frameIndex: number): number {
  const regionStart = Math.max(0, frameIndex * HOP - HOP);
  const regionEnd = Math.min(samples.length - 1, frameIndex * HOP + FFT_SIZE);
  const win = Math.max(8, Math.round(ANALYSIS_RATE * 0.004));
  let acc = 0;
  const firstEnd = Math.min(samples.length, regionStart + win);
  for (let i = regionStart; i < firstEnd; i++) acc += samples[i] * samples[i];
  let previous = acc / win;
  let bestIndex = regionStart;
  let bestDelta = -Infinity;
  for (let i = regionStart; i < regionEnd; i++) {
    const energy = acc / win;
    const delta = energy - previous;
    if (delta > bestDelta) {
      bestDelta = delta;
      bestIndex = i;
    }
    previous = energy;
    acc -= samples[i] * samples[i];
    const incoming = i + win < samples.length ? samples[i + win] : 0;
    acc += incoming * incoming;
  }
  return bestIndex;
}

function holdDurationMs(frames: Frame[], index: number, sampleRate: number): number {
  const onsetRms = frames[index]?.rms ?? 0;
  if (onsetRms < 1e-5) return 0;
  const sorted = frames.map((frame) => frame.rms).sort((a, b) => a - b);
  const floor = Math.max(onsetRms * 0.4, percentile(sorted, 0.55) * 1.15);
  let last = index;
  const limit = Math.min(frames.length - 1, index + Math.round((1.6 * sampleRate) / HOP));
  for (let i = index + 1; i <= limit; i++) {
    if (frames[i].rms < floor) break;
    if (frames[i].flux > frames[index].flux * 0.72 && i > index + 2) break;
    last = i;
  }
  const ms = ((last - index) * HOP * 1000) / sampleRate;
  if (ms < 420) return 0;
  return Math.min(1400, Math.round(ms - 50));
}

interface RichOnset extends Onset {
  brightness: number;
}

function mergeClose(onsets: RichOnset[], gapMs: number): RichOnset[] {
  const sorted = [...onsets].sort((a, b) => a.timeMs - b.timeMs);
  const merged: RichOnset[] = [];
  for (const onset of sorted) {
    const previous = merged[merged.length - 1];
    if (previous && onset.timeMs - previous.timeMs < gapMs) {
      if (onset.strength > previous.strength) merged[merged.length - 1] = onset;
      continue;
    }
    merged.push(onset);
  }
  return merged;
}

export function estimateBpm(
  onsets: { timeMs: number; strength: number }[],
  flux: number[],
  hop: number,
  sampleRate: number,
): number {
  const ranked = [...onsets].sort((a, b) => b.strength - a.strength);
  const strong = ranked.slice(0, Math.max(4, Math.ceil(ranked.length * 0.4)));
  strong.sort((a, b) => a.timeMs - b.timeMs);
  const times = strong.map((onset) => onset.timeMs);
  const fromIntervals = bpmFromIntervals(times);
  const fromFlux = bpmFromFlux(flux, hop, sampleRate);
  const intervalBpm = fromIntervals === null ? null : foldBpm(fromIntervals);
  const seeds = [fromIntervals, fromFlux, fromIntervals === null ? null : fromIntervals * 2, fromIntervals === null ? null : fromIntervals / 2, fromFlux * 2, fromFlux / 2];
  const candidates = [...new Set(seeds.filter((value): value is number => value !== null && Number.isFinite(value)).map(foldBpm))];
  let best = intervalBpm ?? foldBpm(fromFlux);
  let bestError = gridError(times, best);
  for (const bpm of candidates) {
    if (intervalBpm !== null && octaveRelated(bpm, intervalBpm)) continue;
    const error = gridError(times, bpm);
    if (error + 8 < bestError) {
      best = bpm;
      bestError = error;
    }
  }
  return best;
}

function octaveRelated(a: number, b: number): boolean {
  const ratio = a / b;
  return (ratio > 1.8 && ratio < 2.2) || (ratio > 0.45 && ratio < 0.56);
}

function gridError(times: number[], bpm: number): number {
  const eighth = 60000 / bpm / 2;
  if (!Number.isFinite(eighth) || eighth <= 0) return Infinity;
  let error = 0;
  for (const time of times) {
    const nearest = Math.round(time / eighth) * eighth;
    error += Math.abs(time - nearest);
  }
  return error / Math.max(1, times.length);
}

function bpmFromIntervals(timesMs: number[]): number | null {
  if (timesMs.length < 5) return null;
  const intervals: number[] = [];
  for (let i = 1; i < timesMs.length; i++) {
    const delta = timesMs[i] - timesMs[i - 1];
    if (delta >= 260 && delta <= 980) intervals.push(delta);
  }
  if (intervals.length < 4) return null;
  intervals.sort((a, b) => a - b);
  const median = intervals[Math.floor(intervals.length / 2)];
  return 60000 / median;
}

function bpmFromFlux(flux: number[], hop: number, sampleRate: number): number {
  const frameSec = hop / sampleRate;
  const minLag = Math.max(1, Math.round(60 / 180 / frameSec));
  const maxLag = Math.max(minLag + 1, Math.round(60 / 70 / frameSec));
  let bestLag = minLag;
  let best = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < flux.length; i++) sum += flux[i] * flux[i + lag];
    if (sum > best) {
      best = sum;
      bestLag = lag;
    }
  }
  return 60 / (bestLag * frameSec);
}

function foldBpm(bpm: number): number {
  if (!Number.isFinite(bpm) || bpm <= 0) return 100;
  let value = bpm;
  while (value < 70) value *= 2;
  while (value > 170) value /= 2;
  return Math.round(clamp(value, 70, 170));
}
