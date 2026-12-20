import type { Note } from './types';

/** Temps de descente d'une tuile, du haut du plateau jusqu'au bord bas. */
export const APPROACH_MS = 1280;
/** Hauteur d'une tuile courte : ~24 % du plateau, lisible au pouce. */
export const TAP_RATIO = 0.24;
export const TAIL_MS = Math.round(APPROACH_MS * TAP_RATIO);
/** Une note tenue au-delà de ce seuil devient une tuile longue. */
export const HOLD_MIN_MS = 280;

export function isHoldNote(note: Pick<Note, 'durationMs'>): boolean {
  return note.durationMs >= HOLD_MIN_MS;
}

export function noteSpanMs(note: Pick<Note, 'durationMs'>): number {
  return isHoldNote(note) ? Math.max(TAIL_MS, note.durationMs) : TAIL_MS;
}

export function noteEnterMs(note: Pick<Note, 'timeMs'>): number {
  return note.timeMs - APPROACH_MS;
}

/** Instant où le haut de la tuile franchit le bord bas : elle n'est plus jouable. */
export function noteExitMs(note: Pick<Note, 'timeMs' | 'durationMs'>): number {
  return note.timeMs + noteSpanMs(note);
}

export function isNoteOnScreen(note: Pick<Note, 'timeMs' | 'durationMs'>, now: number): boolean {
  return now >= noteEnterMs(note) && now <= noteExitMs(note);
}

export function tileHeightPx(durationMs: number, boardHeight: number): number {
  const tap = boardHeight * TAP_RATIO;
  if (durationMs < HOLD_MIN_MS) return tap;
  return Math.max(tap, (durationMs * boardHeight) / APPROACH_MS);
}

const HIT_SLACK_PX = 22;

export function pointerOnTile(
  note: Pick<Note, 'timeMs' | 'durationMs' | 'lane'>,
  now: number,
  lane: number,
  y: number,
  boardHeight: number,
): boolean {
  if (note.lane !== lane || !isNoteOnScreen(note, now)) return false;
  const top = tileTopPx(now, note, boardHeight);
  const height = tileHeightPx(note.durationMs, boardHeight);
  return y >= top - HIT_SLACK_PX && y <= top + height + HIT_SLACK_PX;
}

export function tileTopPx(
  now: number,
  note: Pick<Note, 'timeMs' | 'durationMs'>,
  boardHeight: number,
): number {
  const height = tileHeightPx(note.durationMs, boardHeight);
  const bottom = boardHeight - ((note.timeMs - now) * boardHeight) / APPROACH_MS;
  return bottom - height;
}
