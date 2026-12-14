/**
 * The desktop app's echo of a board scroll. Each move of the board's window makes the engine ask for the board again,
 * and the desktop then reports a move of its own: the person's by name, a row or two back up, with nobody touching the
 * wheel (the trace of 2026-12-14: 59 moves of -1 after seven of the wheel's, a quarter second apart). Passed on, each
 * is a move like any other, so the board is asked again and the window walks back to the top.
 *
 * The one such move that follows a passed one, in the time a drawing takes, is taken for the echo and not passed on:
 * the window stays where the wheel left it. A wheel's own ticks come faster than a drawing (30 to 50 ms apart), so
 * they are before the echo's time; at worst a slow tick up is lost, a row or two.
 */

/** The soonest after a passed move the desktop's echo of it comes: the wheel's own next tick is sooner. */
export const ECHO_FROM_MS = 100;
/** The latest: a drawing of the board and the surface's turn, with room. */
export const ECHO_UNTIL_MS = 900;
/** The most rows an echo moves the window back. */
export const ECHO_ROWS = 2;

/** A move of the board's window, as `ui.scroll` gives it, and what is known when it comes. */
export interface Move {
  /** The surface the board was last drawn on. */
  surface: string;
  /** Who moves it. */
  kind: string;
  /** The rows asked for, negative toward the top. */
  by: number;
  /** When it comes, and when the last move was passed on; none since the last echo was taken. */
  at: number;
  passed: number | undefined;
}

/** Whether a move is the desktop's echo of the move passed before it. */
export function isEcho(m: Move): boolean {
  if (m.surface !== "desktop" || m.kind !== "person" || m.passed === undefined) return false;
  if (!Number.isFinite(m.by) || m.by >= 0 || m.by < -ECHO_ROWS) return false;
  const since = m.at - m.passed;
  return since >= ECHO_FROM_MS && since <= ECHO_UNTIL_MS;
}
