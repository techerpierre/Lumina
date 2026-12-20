import { clamp } from './signal';
import type { Beatmap, Difficulty, Note, Onset } from './types';
import { DIFFICULTIES } from './types';

export interface DifficultyPreset {
  minGapMs: number;
  /** Fraction du percentile de force en dessous de laquelle une attaque est ignorée. */
  strengthRatio: number;
  strengthPercentile: number;
  holds: boolean;
  tightJumpMs: number;
  midJumpMs: number;
}

export const PRESETS: Record<Difficulty, DifficultyPreset> = {
  facile: {
    minGapMs: 320,
    strengthRatio: 0.62,
    strengthPercentile: 0.72,
    holds: false,
    tightJumpMs: 180,
    midJumpMs: 300,
  },
  normal: {
    minGapMs: 185,
    strengthRatio: 0.38,
    strengthPercentile: 0.55,
    holds: true,
    tightJumpMs: 125,
    midJumpMs: 210,
  },
  difficile: {
    minGapMs: 105,
    strengthRatio: 0.18,
    strengthPercentile: 0.35,
    holds: true,
    tightJumpMs: 100,
    midJumpMs: 160,
  },
};

export function maxLaneJump(dtMs: number, difficulty: Difficulty): number {
  const preset = PRESETS[difficulty];
  if (dtMs < preset.tightJumpMs) return 1;
  if (dtMs < preset.midJumpMs) return 2;
  return 3;
}

export function buildBeatmaps(onsets: Onset[], bpm: number): Record<Difficulty, Beatmap> {
  return {
    facile: { notes: buildNotes(onsets, bpm, 'facile') },
    normal: { notes: buildNotes(onsets, bpm, 'normal') },
    difficile: { notes: buildNotes(onsets, bpm, 'difficile') },
  };
}

export function buildNotes(onsets: Onset[], bpm: number, difficulty: Difficulty): Note[] {
  const preset = PRESETS[difficulty];
  const kept = filterOnsets(onsets, preset);
  const quantized = softQuantize(kept, bpm, preset.minGapMs * 0.55);
  return assignLanes(quantized, difficulty);
}

function filterOnsets(onsets: Onset[], preset: DifficultyPreset): Onset[] {
  if (onsets.length === 0) return [];
  const strengths = onsets.map((onset) => onset.strength).sort((a, b) => a - b);
  const index = Math.min(strengths.length - 1, Math.round((strengths.length - 1) * preset.strengthPercentile));
  const gate = strengths[index] * preset.strengthRatio;
  const selected: Onset[] = [];
  for (const onset of onsets) {
    if (onset.strength < gate) continue;
    const previous = selected[selected.length - 1];
    if (previous && onset.timeMs - previous.timeMs < preset.minGapMs) {
      if (onset.strength > previous.strength) selected[selected.length - 1] = onset;
      continue;
    }
    selected.push(onset);
  }
  if (selected.length >= 4 || onsets.length < 4) return selected;
  const strongest = [...onsets].sort((a, b) => b.strength - a.strength).slice(0, Math.min(8, onsets.length));
  strongest.sort((a, b) => a.timeMs - b.timeMs);
  return strongest;
}

function softQuantize(onsets: Onset[], bpm: number, minSeparation: number): Onset[] {
  if (bpm <= 0) return onsets;
  const grid = 60000 / bpm / 2;
  const snapped = onsets.map((onset) => {
    const step = Math.round(onset.timeMs / grid);
    const target = step * grid;
    if (Math.abs(target - onset.timeMs) <= 20) return { ...onset, timeMs: target };
    return onset;
  });
  const cleaned: Onset[] = [];
  for (const onset of snapped) {
    const previous = cleaned[cleaned.length - 1];
    if (previous && onset.timeMs - previous.timeMs < minSeparation) {
      if (onset.strength > previous.strength) cleaned[cleaned.length - 1] = onset;
      continue;
    }
    cleaned.push(onset);
  }
  return cleaned;
}

function assignLanes(onsets: Onset[], difficulty: Difficulty): Note[] {
  const preset = PRESETS[difficulty];
  const notes: Note[] = [];
  let previousLane = 1;
  let previousCentroid = 0.45;
  let repeats = 0;

  onsets.forEach((onset, index) => {
    const bandSum = onset.low + onset.mid + onset.high + 1e-9;
    const bandCentroid = (onset.low * 0.12 + onset.mid * 0.5 + onset.high * 0.92) / bandSum;
    const mixed = clamp(onset.centroid * 0.45 + bandCentroid * 0.55, 0, 1);
    let lane = Math.round(mixed * 3);
    const contour = mixed - previousCentroid;
    if (lane === previousLane && Math.abs(contour) > 0.06) {
      lane = clamp(previousLane + Math.sign(contour), 0, 3);
    }
    if (lane === previousLane) {
      repeats += 1;
      if (repeats >= 3) {
        const nudge = contour === 0 ? (index % 2 === 0 ? 1 : -1) : Math.sign(contour);
        lane = clamp(previousLane + nudge, 0, 3);
        repeats = 0;
      }
    } else {
      repeats = 0;
    }

    if (notes.length > 0) {
      const dt = onset.timeMs - notes[notes.length - 1].timeMs;
      const limit = maxLaneJump(dt, difficulty);
      const delta = lane - previousLane;
      if (Math.abs(delta) > limit) lane = previousLane + Math.sign(delta) * limit;
    }

    const durationMs = preset.holds ? onset.holdMs : 0;
    notes.push({
      id: `${Math.round(onset.timeMs)}-${lane}-${index}`,
      timeMs: Math.max(0, Math.round(onset.timeMs)),
      lane,
      durationMs,
    });
    previousLane = lane;
    previousCentroid = mixed;
  });

  return repairOverlaps(notes);
}

function repairOverlaps(notes: Note[]): Note[] {
  const repaired = notes.map((note) => ({ ...note }));
  for (let i = 0; i < repaired.length - 1; i++) {
    const current = repaired[i];
    const next = repaired[i + 1];
    if (current.lane !== next.lane || current.durationMs <= 0) continue;
    const maxEnd = next.timeMs - 40;
    if (current.timeMs + current.durationMs > maxEnd) {
      const shortened = maxEnd - current.timeMs;
      current.durationMs = shortened >= 280 ? Math.round(shortened) : 0;
    }
  }
  return repaired;
}

export function countByDifficulty(onsets: Onset[], bpm: number): Record<Difficulty, number> {
  const maps = buildBeatmaps(onsets, bpm);
  return {
    facile: maps.facile.notes.length,
    normal: maps.normal.notes.length,
    difficile: maps.difficile.notes.length,
  };
}

export { DIFFICULTIES };
