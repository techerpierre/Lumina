import type { Judgment, Rank } from './types';
import { BIEN_MS, FEVER_COMBO, PARFAIT_MS } from './types';

export interface ScoreState {
  score: number;
  combo: number;
  maxCombo: number;
  parfait: number;
  bien: number;
  rate: number;
}

export function emptyScore(): ScoreState {
  return { score: 0, combo: 0, maxCombo: 0, parfait: 0, bien: 0, rate: 0 };
}

export function judgeDelta(deltaMs: number): Judgment {
  const distance = Math.abs(deltaMs);
  if (distance <= PARFAIT_MS) return 'parfait';
  if (distance <= BIEN_MS) return 'bien';
  return 'rate';
}

export function judgeHold(startDeltaMs: number, heldRatio: number): Judgment {
  if (heldRatio < 0.55) return 'rate';
  const start = judgeDelta(startDeltaMs);
  if (start === 'rate') return 'rate';
  if (heldRatio < 0.85) return 'bien';
  return start;
}

export function applyJudgment(state: ScoreState, judgment: Judgment): ScoreState {
  if (judgment === 'rate') {
    return { ...state, combo: 0, rate: state.rate + 1 };
  }
  const combo = state.combo + 1;
  const base = judgment === 'parfait' ? 300 : 100;
  const bonus = Math.min(combo, 40) * (judgment === 'parfait' ? 3 : 1);
  return {
    score: state.score + base + bonus,
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
    parfait: state.parfait + (judgment === 'parfait' ? 1 : 0),
    bien: state.bien + (judgment === 'bien' ? 1 : 0),
    rate: state.rate,
  };
}

export function accuracyOf(state: Pick<ScoreState, 'parfait' | 'bien' | 'rate'>): number {
  const total = state.parfait + state.bien + state.rate;
  if (total === 0) return 0;
  return (state.parfait + state.bien * 0.5) / total;
}

export function rankFor(accuracy: number): Rank {
  if (accuracy >= 0.95) return 'S';
  if (accuracy >= 0.88) return 'A';
  if (accuracy >= 0.75) return 'B';
  if (accuracy >= 0.6) return 'C';
  return 'D';
}

export function isFever(combo: number): boolean {
  return combo >= FEVER_COMBO;
}

export { BIEN_MS, FEVER_COMBO, PARFAIT_MS };
