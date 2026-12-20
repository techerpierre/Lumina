import type { WallpaperId } from '../content/wallpapers';
import type { Beatmap, Difficulty, Rank } from '../engine/types';
import { ANALYSIS_VERSION, DIFFICULTIES } from '../engine/types';

export interface BestScore {
  score: number;
  accuracy: number;
  maxCombo: number;
  rank: Rank;
  playedAt: number;
  stars: number;
  crowns: number;
  speed: number;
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

export function normalizeBest(best: BestScore | null | undefined): BestScore | null {
  if (!best || typeof best.score !== 'number') return null;
  return {
    score: best.score,
    accuracy: typeof best.accuracy === 'number' ? best.accuracy : 0,
    maxCombo: typeof best.maxCombo === 'number' ? best.maxCombo : 0,
    rank: best.rank ?? 'D',
    playedAt: typeof best.playedAt === 'number' ? best.playedAt : 0,
    stars: typeof best.stars === 'number' ? best.stars : 0,
    crowns: typeof best.crowns === 'number' ? best.crowns : 0,
    speed: typeof best.speed === 'number' ? best.speed : 1,
  };
}

export function bestOf(track: TrackRecord): BestScore | null {
  return normalizeBest(track.best[track.selectedDifficulty]);
}

export { ANALYSIS_VERSION, DIFFICULTIES };
