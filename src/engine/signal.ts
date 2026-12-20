export function downsample(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate <= toRate + 1) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = sum / (end - start);
  }
  return out;
}

/** Passe-haut à un pôle, pour retirer la composante continue. */
export function highpass(input: Float32Array, sampleRate: number, cutoffHz = 35): Float32Array {
  const dt = 1 / sampleRate;
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const alpha = rc / (rc + dt);
  const out = new Float32Array(input.length);
  let prevY = 0;
  let prevX = input[0] ?? 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = alpha * (prevY + x - prevX);
    out[i] = y;
    prevY = y;
    prevX = x;
  }
  return out;
}

export function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const index = Math.min(sortedAsc.length - 1, Math.max(0, Math.round((sortedAsc.length - 1) * p)));
  return sortedAsc[index];
}

export function medianSorted(sortedAsc: number[]): number {
  if (sortedAsc.length === 0) return 0;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2) return sortedAsc[mid];
  return (sortedAsc[mid - 1] + sortedAsc[mid]) / 2;
}

export function sortWindow(values: ArrayLike<number>, start: number, end: number): number[] {
  const slice: number[] = [];
  for (let i = start; i < end; i++) slice.push(values[i]);
  slice.sort((a, b) => a - b);
  return slice;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function waveformPeaks(samples: Float32Array, buckets = 48): number[] {
  if (samples.length === 0) return Array.from({ length: buckets }, () => 0);
  const peaks = new Array<number>(buckets).fill(0);
  const size = samples.length / buckets;
  let max = 0;
  for (let i = 0; i < buckets; i++) {
    const start = Math.floor(i * size);
    const end = Math.min(samples.length, Math.floor((i + 1) * size));
    let peak = 0;
    for (let j = start; j < end; j++) {
      const a = Math.abs(samples[j]);
      if (a > peak) peak = a;
    }
    peaks[i] = peak;
    if (peak > max) max = peak;
  }
  if (max <= 1e-8) return peaks;
  return peaks.map((peak) => peak / max);
}
