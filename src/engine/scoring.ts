import type { Judgment } from './types';
import { FEVER_COMBO, PARFAIT_MS, SUPER_MS } from './types';

export interface ScoreState {
  score: number;
  combo: number;
  maxCombo: number;
  parfait: number;
  super: number;
  good: number;
  rate: number;
}

export function emptyScore(): ScoreState {
  return { score: 0, combo: 0, maxCombo: 0, parfait: 0, super: 0, good: 0, rate: 0 };
}

/** Un tap valide sur la tuile encore à l'écran. Trop tôt ou trop tard reste « Good ». */
export function judgeTiming(deltaMs: number): Exclude<Judgment, 'rate'> {
  const distance = Math.abs(deltaMs);
  if (distance <= PARFAIT_MS) return 'parfait';
  if (distance <= SUPER_MS) return 'super';
  return 'good';
}

export const HOLD_FAIL_RATIO = 0.18;

/**
 * Une note tenue relâchée très tôt est ratée. Sinon le jugement suit
 * le départ, adouci si la tenue est incomplète.
 */
export function judgeHold(startDeltaMs: number, heldRatio: number): Judgment {
  if (heldRatio < HOLD_FAIL_RATIO) return 'rate';
  const timing = judgeTiming(startDeltaMs);
  if (heldRatio >= 0.9) return timing;
  if (heldRatio >= 0.55) return timing === 'parfait' ? 'super' : 'good';
  return 'good';
}

export function applyJudgment(state: ScoreState, judgment: Judgment): ScoreState {
  const combo = judgment === 'rate' ? 0 : state.combo + 1;
  const base = judgment === 'parfait' ? 300 : judgment === 'super' ? 170 : judgment === 'good' ? 90 : 0;
  const bonus =
    judgment === 'rate' ? 0 : Math.min(state.combo, 40) * (judgment === 'parfait' ? 3 : judgment === 'super' ? 2 : 1);
  return {
    score: state.score + base + bonus,
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
    parfait: state.parfait + (judgment === 'parfait' ? 1 : 0),
    super: state.super + (judgment === 'super' ? 1 : 0),
    good: state.good + (judgment === 'good' ? 1 : 0),
    rate: state.rate + (judgment === 'rate' ? 1 : 0),
  };
}

export function addPoints(state: ScoreState, points: number): ScoreState {
  if (points <= 0) return state;
  return { ...state, score: state.score + points };
}

export function accuracyOf(state: Pick<ScoreState, 'parfait' | 'super' | 'good' | 'rate'>): number {
  const total = state.parfait + state.super + state.good + state.rate;
  if (total === 0) return 0;
  return (state.parfait + state.super * 0.75 + state.good * 0.45) / total;
}

export function rankFor(accuracy: number): 'S' | 'A' | 'B' | 'C' | 'D' {
  if (accuracy >= 0.95) return 'S';
  if (accuracy >= 0.88) return 'A';
  if (accuracy >= 0.75) return 'B';
  if (accuracy >= 0.6) return 'C';
  return 'D';
}

export function isFever(state: ScoreState): boolean {
  return state.combo >= FEVER_COMBO;
}

export { FEVER_COMBO, PARFAIT_MS, SUPER_MS };
