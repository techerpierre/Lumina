import type { WallpaperId } from '../content/wallpapers';
import type { Beatmap, Difficulty, Rank } from '../engine/types';
import { ANALYSIS_VERSION, DIFFICULTIES } from '../engine/types';

export interface BestScore {
  score: number;
  accuracy: number;
  maxCombo: number;
  rank: Rank;
  playedAt: number;
}

export interface TrackRecord {
  id: string;
  title: string;
  subtitle: string;
  origin: 'builtin' | 'imported';
  assetId?: 'aurore' | 'tokyo' | 'maree';
  audioUri?: string;
  durationMs: number;
  bpm: number;
  brightness: number;
  peaks: number[];
  wallpaperId: WallpaperId;
  selectedDifficulty: Difficulty;
  prepared: boolean;
  analysisVersion: number;
  failure: string | null;
  beatmaps: Record<Difficulty, Beatmap>;
  best: Record<Difficulty, BestScore | null>;
  createdAt: number;
}

export function emptyBeatmaps(): Record<Difficulty, Beatmap> {
  return {
    facile: { notes: [] },
    normal: { notes: [] },
    difficile: { notes: [] },
  };
}

export function emptyBest(): Record<Difficulty, BestScore | null> {
  return { facile: null, normal: null, difficile: null };
}

export function noteCount(track: TrackRecord, difficulty: Difficulty = track.selectedDifficulty): number {
  return track.beatmaps[difficulty]?.notes.length ?? 0;
}

export function isCurrentAnalysis(track: TrackRecord): boolean {
  return track.prepared && track.failure === null && track.analysisVersion === ANALYSIS_VERSION;
}

export function bestOf(track: TrackRecord): BestScore | null {
  return track.best[track.selectedDifficulty];
}

export { ANALYSIS_VERSION, DIFFICULTIES };
