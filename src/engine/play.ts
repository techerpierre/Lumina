import { applyJudgment, emptyScore, judgeDelta, judgeHold, type ScoreState } from './scoring';
import type { Judgment, Note } from './types';
import { BIEN_MS } from './types';

export interface HoldProgress {
  noteId: string;
  lane: number;
  deltaMs: number;
}

export interface PlaySnapshot {
  score: ScoreState;
  judged: Record<string, Judgment>;
  hold: HoldProgress | null;
}

export type HitEffect =
  | { type: 'hit'; lane: number; judgment: Judgment; noteId: string }
  | { type: 'miss'; lane: number | null; noteId: string | null };

export function emptyPlay(): PlaySnapshot {
  return { score: emptyScore(), judged: {}, hold: null };
}

export function pressLane(
  state: PlaySnapshot,
  notes: Note[],
  lane: number,
  nowMs: number,
): { state: PlaySnapshot; effects: HitEffect[] } {
  let current = state;
  const effects: HitEffect[] = [];
  if (current.hold && current.hold.lane !== lane) {
    const released = releaseLane(current, notes, current.hold.lane, nowMs);
    current = released.state;
    effects.push(...released.effects);
  }
  if (current.hold?.lane === lane) return { state: current, effects };

  const note = closestNote(notes, current.judged, lane, nowMs);
  if (!note) {
    return {
      state: { ...current, score: applyJudgment(current.score, 'rate') },
      effects: [...effects, { type: 'miss', lane, noteId: null }],
    };
  }

  const deltaMs = nowMs - note.timeMs;
  if (note.durationMs >= 80) {
    return {
      state: { ...current, hold: { noteId: note.id, lane, deltaMs } },
      effects,
    };
  }

  const judgment = judgeDelta(deltaMs);
  return {
    state: commit(current, note.id, judgment),
    effects: [...effects, effectFor(note, judgment)],
  };
}

export function releaseLane(
  state: PlaySnapshot,
  notes: Note[],
  lane: number,
  nowMs: number,
): { state: PlaySnapshot; effects: HitEffect[] } {
  if (!state.hold || state.hold.lane !== lane) return { state, effects: [] };
  const note = notes.find((item) => item.id === state.hold?.noteId);
  if (!note) return { state: { ...state, hold: null }, effects: [] };
  const held = Math.max(0, nowMs - note.timeMs);
  const ratio = note.durationMs <= 0 ? 1 : held / note.durationMs;
  const judgment = judgeHold(state.hold.deltaMs, ratio);
  return {
    state: commit({ ...state, hold: null }, note.id, judgment),
    effects: [effectFor(note, judgment)],
  };
}

export function resolveExpired(
  state: PlaySnapshot,
  notes: Note[],
  nowMs: number,
): { state: PlaySnapshot; effects: HitEffect[] } {
  let current = state;
  const effects: HitEffect[] = [];

  if (current.hold) {
    const note = notes.find((item) => item.id === current.hold?.noteId);
    if (note && nowMs >= note.timeMs + note.durationMs) {
      const judgment = judgeHold(current.hold.deltaMs, 1);
      current = commit({ ...current, hold: null }, note.id, judgment);
      effects.push(effectFor(note, judgment));
    }
  }

  for (const note of notes) {
    if (current.judged[note.id] || current.hold?.noteId === note.id) continue;
    const deadline = note.timeMs + BIEN_MS;
    if (nowMs <= deadline) continue;
    current = commit(current, note.id, 'rate');
    effects.push({ type: 'miss', lane: note.lane, noteId: note.id });
  }

  if (effects.length === 0) return { state, effects };
  return { state: current, effects };
}

function closestNote(
  notes: Note[],
  judged: Record<string, Judgment>,
  lane: number,
  nowMs: number,
): Note | null {
  let best: Note | null = null;
  let bestDistance = Infinity;
  for (const note of notes) {
    if (note.lane !== lane || judged[note.id]) continue;
    const delta = note.timeMs - nowMs;
    if (delta < -BIEN_MS || delta > BIEN_MS) continue;
    const distance = Math.abs(delta);
    if (distance < bestDistance || (Math.abs(distance - bestDistance) < 1 && best && note.timeMs < best.timeMs)) {
      best = note;
      bestDistance = distance;
    }
  }
  return best;
}

function commit(state: PlaySnapshot, noteId: string, judgment: Judgment): PlaySnapshot {
  return {
    score: applyJudgment(state.score, judgment),
    judged: { ...state.judged, [noteId]: judgment },
    hold: state.hold?.noteId === noteId ? null : state.hold,
  };
}

function effectFor(note: Note, judgment: Judgment): HitEffect {
  if (judgment === 'rate') return { type: 'miss', lane: note.lane, noteId: note.id };
  return { type: 'hit', lane: note.lane, judgment, noteId: note.id };
}
