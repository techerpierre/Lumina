import type { DocumentPickerAsset } from 'expo-document-picker';
import type { TierCount } from '../engine/progress';
import type { ScoreState } from '../engine/scoring';
import type { Difficulty, Rank } from '../engine/types';

export interface PendingImport {
  asset: DocumentPickerAsset;
  title: string;
}

export interface RunResult {
  trackId: string;
  title: string;
  difficulty: Difficulty;
  wallpaperId: string;
  score: ScoreState;
  accuracy: number;
  rank: Rank;
  stars: TierCount;
  crowns: TierCount;
  speed: number;
  bestScore: number;
  isRecord: boolean;
}

let pending: PendingImport | null = null;
let result: RunResult | null = null;

export const session = {
  setPending(value: PendingImport | null) {
    pending = value;
  },
  peekPending() {
    return pending;
  },
  clearPending() {
    pending = null;
  },
  setResult(value: RunResult) {
    result = value;
  },
  getResult() {
    return result;
  },
};
