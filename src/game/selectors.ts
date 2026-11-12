/** Read-only helpers the UI needs on top of GameState. All pure. */
import type { Color, GameState, MoveResult, Puzzle, SavedProgress, UciMove } from '../types';
import { parseUci, sideToMove, type ParsedMove } from './chess';

/**
 * The side the player plays. `puzzle.fen` is before the opponent's setup move, so the player is
 * the side NOT to move in it. Orient the board with this color at the bottom.
 */
export function playerColor(puzzle: Puzzle): Color {
  return sideToMove(puzzle.fen) === 'white' ? 'black' : 'white';
}

/** How many moves the player has to find (opponent replies excluded). */
export function playerMoveCount(puzzle: Puzzle): number {
  return Math.floor(puzzle.moves.length / 2);
}

/**
 * 0-based index of the player move currently being worked on (for the progress dots).
 * Equals the number of player moves already completed, so it is `playerMoveCount` once the
 * line is fully played (solved, or failed after the reveal).
 */
export function currentPlayerMoveIndex(state: GameState): number {
  return Math.min(Math.floor(state.ply / 2), playerMoveCount(state.puzzle));
}

/**
 * The next move of the solution line, for hint/reveal arrows: the player's expected move while
 * `awaitingMove`, the next move to play while `intro`, `opponentReply` or `revealing`.
 * Undefined once the game is over.
 */
export function expectedMove(state: GameState): (ParsedMove & { uci: UciMove }) | undefined {
  if (state.status === 'solved' || state.status === 'failed' || state.status === 'loading') {
    return undefined;
  }
  const uci = state.puzzle.moves[state.ply];
  const parsed = uci ? parseUci(uci) : undefined;
  return parsed && uci ? { ...parsed, uci } : undefined;
}

/** True when the board should accept the player's moves. */
export function isPlayerTurn(state: GameState): boolean {
  return state.status === 'awaitingMove';
}

/** True once the day is locked (results screen). */
export function isGameOver(state: GameState): boolean {
  return state.status === 'solved' || state.status === 'failed';
}

/** Wrong attempts so far (0-3). */
export function mistakeCount(state: GameState): number {
  return state.attempts.filter((a: MoveResult) => a === 'wrong').length;
}

/** Snapshot to store after every action, so a refresh resumes mid-puzzle. */
export function toSavedProgress(state: GameState): SavedProgress {
  return {
    date: state.puzzle.date,
    puzzleId: state.puzzle.id,
    status: state.status,
    fen: state.fen,
    ply: state.ply,
    livesLeft: state.livesLeft,
    attempts: [...state.attempts],
    ...(state.lastMove ? { lastMove: { ...state.lastMove } } : {}),
  };
}
