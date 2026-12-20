import {
  HOLD_FAIL_RATIO,
  addPoints,
  applyJudgment,
  emptyScore,
  judgeHold,
  judgeTiming,
  type ScoreState,
} from './scoring';
import { isHoldNote, isNoteOnScreen, noteExitMs } from './stage';
import type { Judgment, Note } from './types';

export interface HoldProgress {
  noteId: string;
  lane: number;
  startedAt: number;
  awarded: number;
}

export interface PlaySnapshot {
  score: ScoreState;
  judged: Record<string, Judgment>;
  hold: HoldProgress | null;
  over: boolean;
}

const HOLD_POINTS = 520;

export function emptyPlay(): PlaySnapshot {
  return { score: emptyScore(), judged: {}, hold: null, over: false };
}

export type HitEffect =
  | { type: 'hit'; lane: number; judgment: Exclude<Judgment, 'rate'>; combo: number }
  | { type: 'hold-tick'; lane: number; ratio: number }
  | { type: 'miss'; lane: number; noteId?: string };

export function nextPending(notes: readonly Note[], judged: Record<string, Judgment>): Note | undefined {
  for (const note of notes) {
    if (!judged[note.id]) return note;
  }
  return undefined;
}

function miss(state: PlaySnapshot, lane: number, noteId?: string): { state: PlaySnapshot; effects: HitEffect[] } {
  const judged = noteId ? { ...state.judged, [noteId]: 'rate' as const } : state.judged;
  return {
    state: {
      ...state,
      over: true,
      hold: null,
      judged,
      score: applyJudgment(state.score, 'rate'),
    },
    effects: [{ type: 'miss', lane, noteId }],
  };
}

function fingerRatio(note: Note, startedAt: number, now: number): number {
  const span = Math.max(1, note.durationMs);
  const from = Math.max(startedAt, note.timeMs);
  return Math.min(1, Math.max(0, (now - from) / span));
}

function settleHold(
  state: PlaySnapshot,
  note: Note,
  now: number,
): { state: PlaySnapshot; effects: HitEffect[] } {
  const hold = state.hold;
  if (!hold) return { state, effects: [] };
  const ratio = fingerRatio(note, hold.startedAt, now);
  const judgment = judgeHold(hold.startedAt - note.timeMs, ratio);
  if (judgment === 'rate') return miss(state, note.lane, note.id);
  const gained = Math.max(0, ratio - hold.awarded);
  const score = applyJudgment(addPoints(state.score, Math.round(gained * HOLD_POINTS)), judgment);
  return {
    state: {
      ...state,
      hold: null,
      score,
      judged: { ...state.judged, [note.id]: judgment },
    },
    effects: [{ type: 'hit', lane: note.lane, judgment, combo: score.combo }],
  };
}

function tickHold(state: PlaySnapshot, notes: readonly Note[], now: number): { state: PlaySnapshot; effects: HitEffect[] } {
  if (!state.hold || state.over) return { state, effects: [] };
  const note = notes.find((item) => item.id === state.hold?.noteId);
  if (!note) return { state: { ...state, hold: null }, effects: [] };
  if (now >= note.timeMs + note.durationMs) return settleHold(state, note, note.timeMs + note.durationMs);
  const ratio = fingerRatio(note, state.hold.startedAt, now);
  const gained = ratio - state.hold.awarded;
  if (gained < 0.012) return { state, effects: [] };
  return {
    state: {
      ...state,
      hold: { ...state.hold, awarded: ratio },
      score: addPoints(state.score, Math.round(gained * HOLD_POINTS)),
    },
    effects: [{ type: 'hold-tick', lane: note.lane, ratio }],
  };
}

export function step(state: PlaySnapshot, notes: readonly Note[], now: number): { state: PlaySnapshot; effects: HitEffect[] } {
  if (state.over) return { state, effects: [] };
  const ticked = tickHold(state, notes, now);
  if (ticked.state.over) return ticked;
  const upcoming = nextPending(notes, ticked.state.judged);
  if (upcoming && ticked.state.hold?.noteId !== upcoming.id && now > noteExitMs(upcoming)) {
    return miss(ticked.state, upcoming.lane, upcoming.id);
  }
  return ticked;
}

export function pressLane(
  state: PlaySnapshot,
  notes: readonly Note[],
  lane: number,
  now: number,
): { state: PlaySnapshot; effects: HitEffect[] } {
  if (state.over) return { state, effects: [] };
  if (state.hold) {
    if (state.hold.lane === lane) return { state, effects: [] };
    return miss(state, lane);
  }
  const note = nextPending(notes, state.judged);
  if (!note || note.lane !== lane || !isNoteOnScreen(note, now)) {
    return miss(state, lane, note?.lane === lane ? note.id : note?.id);
  }
  if (isHoldNote(note)) {
    return {
      state: {
        ...state,
        hold: { noteId: note.id, lane, startedAt: now, awarded: fingerRatio(note, now, now) },
      },
      effects: [],
    };
  }
  const judgment = judgeTiming(now - note.timeMs);
  const score = applyJudgment(state.score, judgment);
  return {
    state: {
      ...state,
      score,
      judged: { ...state.judged, [note.id]: judgment },
    },
    effects: [{ type: 'hit', lane, judgment, combo: score.combo }],
  };
}

export function releaseLane(
  state: PlaySnapshot,
  notes: readonly Note[],
  lane: number,
  now: number,
): { state: PlaySnapshot; effects: HitEffect[] } {
  if (state.over || !state.hold || state.hold.lane !== lane) return { state, effects: [] };
  const note = notes.find((item) => item.id === state.hold?.noteId);
  if (!note) return { state: { ...state, hold: null }, effects: [] };
  if (now >= note.timeMs + note.durationMs) return settleHold(state, note, note.timeMs + note.durationMs);
  const ratio = fingerRatio(note, state.hold.startedAt, now);
  if (ratio < HOLD_FAIL_RATIO) return miss(state, lane, note.id);
  return settleHold(state, note, now);
}

/** Tap à côté de la tuile : la partie s'arrête, la note en cours est la note manquée. */
export function failTap(state: PlaySnapshot, notes: readonly Note[], lane: number): { state: PlaySnapshot; effects: HitEffect[] } {
  if (state.over) return { state, effects: [] };
  const note = nextPending(notes, state.judged);
  return miss(state, lane, note?.id);
}
