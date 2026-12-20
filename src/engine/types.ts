export type Difficulty = 'facile' | 'normal' | 'difficile';

export const DIFFICULTIES: Difficulty[] = ['facile', 'normal', 'difficile'];

export type Judgment = 'parfait' | 'super' | 'good' | 'rate';

export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';

export interface Note {
  id: string;
  timeMs: number;
  lane: number;
  durationMs: number;
}

export interface Beatmap {
  notes: Note[];
}

/** Attaque détectée dans le signal, avant placement sur les colonnes. */
export interface Onset {
  timeMs: number;
  strength: number;
  low: number;
  mid: number;
  high: number;
  /** Centre de gravité spectral, 0 (grave) → 1 (aigu). */
  centroid: number;
  /** Durée tenue estimée. 0 si l'attaque est un simple tap. */
  holdMs: number;
}

export interface OnsetDetection {
  onsets: Onset[];
  bpm: number;
  /** Part d'énergie aiguë des attaques, 0 → 1. */
  brightness: number;
  durationMs: number;
}

export interface AnalysisResult extends OnsetDetection {
  peaks: number[];
  beatmaps: Record<Difficulty, Beatmap>;
}

export const ANALYSIS_VERSION = 2;
export const MAX_TRACK_SECONDS = 7 * 60;
export const MIN_TRACK_SECONDS = 2;

export const PARFAIT_MS = 70;
export const SUPER_MS = 160;
export const FEVER_COMBO = 20;
