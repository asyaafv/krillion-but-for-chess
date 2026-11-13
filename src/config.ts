/** App-wide constants. Change the name here only; everything else reads it. */

/** Placeholder until the game's name is decided. Used in the title, header and share text. */
export const APP_NAME = 'Daily Chess Puzzle';

/**
 * The local date that is puzzle #1 (YYYY-MM-DD). Placeholder for development:
 * the sample puzzles in public/puzzles/ start on this Monday. Set the real date at launch.
 */
export const LAUNCH_DATE = '2026-11-01';

/** Lives per puzzle. */
export const MAX_LIVES = 3;

/** Longest puzzle we ship, counted in the player's own moves. */
export const MAX_PLAYER_MOVES = 5;

/** Where the daily puzzle files live (respects the GitHub Pages base path). */
export const PUZZLES_BASE_URL = `${import.meta.env.BASE_URL}puzzles/`;

/** Animation/feedback timings in milliseconds. Keep them here so tuning is one-stop. */
export const TIMINGS = {
  /** Pause before the opponent's setup move plays at the start. */
  introDelay: 700,
  /** Pause before the opponent replies to a correct move. */
  opponentReplyDelay: 450,
  /** How long the red "wrong" flash/shake lasts before the piece snaps back. */
  wrongFeedback: 600,
  /** Delay between moves when the solution plays out after losing all lives. */
  revealStep: 900,
} as const;
