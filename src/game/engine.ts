/**
 * The game engine: a pure reducer implementing the state machine in PLAN.md §3.
 *
 *   intro ──playSetupMove──▶ awaitingMove ──playerMove (correct)──▶ opponentReply ──playOpponentReply──▶ awaitingMove …
 *                                         │                         └─ last move / any mate ─▶ solved
 *                                         └─playerMove (wrong)──▶ awaitingMove (life lost)
 *                                                                 └─ 0 lives ─▶ revealing ──revealStep × n──▶ failed
 *
 * No timers, no DOM, no React: the UI dispatches the next action after the delays in TIMINGS.
 * Actions that don't fit the current status, and illegal moves, return the same state object
 * (so React skips the re-render).
 */
import { MAX_LIVES } from '../config';
import type { GameAction, GameState, GameStatus, Puzzle, SavedProgress } from '../types';
import { isValidFen, tryMove, tryUci } from './chess';

/** Position after playing the first `ply` moves of the puzzle line from `puzzle.fen`. */
export function fenAtPly(puzzle: Puzzle, ply: number): string {
  let fen = puzzle.fen;
  for (const uci of puzzle.moves.slice(0, ply)) {
    const played = tryUci(fen, uci);
    if (!played) throw new Error(`Puzzle ${puzzle.id}: illegal move ${uci} in its solution`);
    fen = played.fen;
  }
  return fen;
}

function freshState(puzzle: Puzzle): GameState {
  return {
    puzzle,
    status: 'intro',
    fen: puzzle.fen,
    ply: 0,
    livesLeft: MAX_LIVES,
    attempts: [],
  };
}

const RESUMABLE: readonly GameStatus[] = [
  'intro',
  'awaitingMove',
  'opponentReply',
  'revealing',
  'solved',
  'failed',
];

/**
 * Start state for a puzzle: status `intro`, the starting FEN, ply 0 and full lives.
 *
 * With `saved` progress for the same puzzle (matching id and date) the game resumes where it
 * left off, e.g. `awaitingMove` on the 2nd move with 2 lives, or a locked `solved`/`failed` day.
 * Saved progress that doesn't belong to this puzzle or doesn't make sense is ignored.
 */
export function createInitialState(puzzle: Puzzle, saved?: SavedProgress): GameState {
  const fresh = freshState(puzzle);
  if (!saved || saved.puzzleId !== puzzle.id || saved.date !== puzzle.date) return fresh;
  if (!RESUMABLE.includes(saved.status) || saved.status === 'intro') return fresh;

  const { ply, livesLeft } = saved;
  if (!Number.isInteger(ply) || ply < 1 || ply > puzzle.moves.length) return fresh;
  if (!Number.isInteger(livesLeft) || livesLeft < 0 || livesLeft > MAX_LIVES) return fresh;
  // The player is to move on odd plies, the opponent on even ones.
  const midLine = ply < puzzle.moves.length;
  if (saved.status === 'awaitingMove' && !(midLine && ply % 2 === 1)) return fresh;
  if (saved.status === 'opponentReply' && !(midLine && ply % 2 === 0)) return fresh;
  if (saved.status === 'revealing' && !midLine) return fresh;

  let fen: string;
  try {
    // A saved FEN is trusted only if it is valid; otherwise rebuild it from the solution line.
    fen = isValidFen(saved.fen) ? saved.fen : fenAtPly(puzzle, ply);
  } catch {
    return fresh;
  }

  const lineMove = puzzle.moves[ply - 1];
  const lastMove =
    saved.lastMove ??
    (lineMove ? { from: lineMove.slice(0, 2), to: lineMove.slice(2, 4) } : undefined);

  return {
    puzzle,
    status: saved.status,
    fen,
    ply,
    livesLeft,
    attempts: [...saved.attempts],
    ...(lastMove ? { lastMove } : {}),
  };
}

/** Plays `puzzle.moves[state.ply]` (setup move, opponent reply or a revealed move). */
function playLineMove(state: GameState): GameState | undefined {
  const uci = state.puzzle.moves[state.ply];
  if (!uci) return undefined;
  const played = tryUci(state.fen, uci);
  if (!played) return undefined;
  const next: GameState = {
    ...state,
    fen: played.fen,
    ply: state.ply + 1,
    lastMove: { from: played.from, to: played.to },
  };
  // Feedback belongs to the player's latest attempt; clear it once the board moves on.
  delete next.lastFeedback;
  return next;
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'playSetupMove': {
      if (state.status !== 'intro' || state.ply !== 0) return state;
      const next = playLineMove(state);
      return next ? { ...next, status: 'awaitingMove' } : state;
    }

    case 'playerMove': {
      if (state.status !== 'awaitingMove') return state;
      const expected = state.puzzle.moves[state.ply];
      if (!expected) return state;

      const played = tryMove(state.fen, {
        from: action.from,
        to: action.to,
        ...(action.promotion ? { promotion: action.promotion } : {}),
      });
      if (!played) return state; // illegal: ignored, no life lost

      const isCorrect = played.uci === expected.toLowerCase() || played.isCheckmate;
      if (isCorrect) {
        // Any checkmate ends the puzzle, even if the listed line was longer.
        const ply = played.isCheckmate ? state.puzzle.moves.length : state.ply + 1;
        return {
          ...state,
          status: ply >= state.puzzle.moves.length ? 'solved' : 'opponentReply',
          fen: played.fen,
          ply,
          attempts: [...state.attempts, 'correct'],
          lastMove: { from: played.from, to: played.to },
          lastFeedback: { kind: 'correct', square: played.to, at: action.at },
        };
      }

      const livesLeft = state.livesLeft - 1;
      return {
        ...state,
        status: livesLeft <= 0 ? 'revealing' : 'awaitingMove',
        livesLeft: Math.max(0, livesLeft),
        attempts: [...state.attempts, 'wrong'],
        lastFeedback: { kind: 'wrong', square: played.to, at: action.at },
      };
    }

    case 'playOpponentReply': {
      if (state.status !== 'opponentReply') return state;
      const next = playLineMove(state);
      if (!next) return state;
      return { ...next, status: next.ply >= state.puzzle.moves.length ? 'solved' : 'awaitingMove' };
    }

    case 'revealStep': {
      if (state.status !== 'revealing') return state;
      const next = playLineMove(state);
      if (!next) return { ...state, status: 'failed' };
      // Odd plies are the player's moves: they show as ⬛ in the share grid.
      const attempts =
        state.ply % 2 === 1 ? [...state.attempts, 'revealed' as const] : state.attempts;
      return {
        ...next,
        attempts,
        status: next.ply >= state.puzzle.moves.length ? 'failed' : 'revealing',
      };
    }

    default:
      return state;
  }
}
