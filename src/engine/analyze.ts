import { buildBeatmaps } from './beatmap';
import { detectOnsetsPaced } from './onset';
import { downsample, waveformPeaks } from './signal';
import type { AnalysisResult } from './types';
import { MAX_TRACK_SECONDS, MIN_TRACK_SECONDS } from './types';
import { DecodeFailure } from './decodeAudio';

export async function analyzeSamples(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (ratio: number) => void,
): Promise<AnalysisResult> {
  const seconds = samples.length / sampleRate;
  if (seconds < MIN_TRACK_SECONDS) throw new DecodeFailure('too-short');
  if (seconds > MAX_TRACK_SECONDS) throw new DecodeFailure('too-long');

  let peak = 0;
  const step = Math.max(1, Math.floor(samples.length / 20000));
  for (let i = 0; i < samples.length; i += step) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak < 0.004) throw new DecodeFailure('silent');

  onProgress?.(0.08);
  await yieldToUi();
  const working = sampleRate > 22050 ? downsample(samples, sampleRate, 22050) : samples;
  const workingRate = sampleRate > 22050 ? 22050 : sampleRate;
  onProgress?.(0.2);
  await yieldToUi();

  const detection = await detectOnsetsPaced(working, workingRate, (ratio) => onProgress?.(0.2 + ratio * 0.55));
  onProgress?.(0.78);
  await yieldToUi();
  if (detection.onsets.length < 4) throw new DecodeFailure('silent');

  const beatmaps = buildBeatmaps(detection.onsets, detection.bpm);
  onProgress?.(0.94);
  return {
    ...detection,
    durationMs: (samples.length / sampleRate) * 1000,
    peaks: waveformPeaks(working, 48),
    beatmaps,
  };
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
