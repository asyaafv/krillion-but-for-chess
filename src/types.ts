/**
 * Shared types: the contract between workstreams (see PLAN.md §6).
 * Changing a shape here affects several folders. Prefer adding optional fields over renaming;
 * if you must break something, say so clearly in your PR description.
 */

/** A square in algebraic notation, e.g. "e4". */
export type Square = string;

/** A move in UCI notation, e.g. "e2e4" or "e7e8q" (promotion piece appended). */
export type UciMove = string;

export type Color = 'white' | 'black';

export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

/**
 * One daily puzzle, already decoded. Mirrors a Lichess puzzle record:
 * `fen` is the position BEFORE the opponent's setup move, and `moves[0]` is that setup move.
 * After it, moves alternate player, opponent, player, ... and the list always ends on a
 * player move, so moves.length is even. Player move count = moves.length / 2, at most
 * MAX_PLAYER_MOVES.
 */
export type Puzzle = {
  /** Lichess puzzle id (or "sample-N" for the hand-made development samples). */
  id: string;
  /** Puzzle number shown to players: days since LAUNCH_DATE, starting at 1. */
  number: number;
  /** Local date this puzzle is for, YYYY-MM-DD. */
  date: string;
  fen: string;
  moves: UciMove[];
  /** Lichess puzzle rating, used to show 1-5 stars. */
  rating: number;
  /** Lichess theme tags, e.g. ["mateIn2", "backRankMate", "short"]. */
  themes: string[];
  /** Link to the original game on Lichess. Empty for samples. */
  gameUrl: string;
  /** Short challenge shown above the board: "Mate in 2", "Win the queen", ... */
  title: string;
};

/**
 * On-disk format of public/puzzles/<YYYY-MM-DD>.json. Only src/lib/puzzles.ts (via
 * src/lib/puzzleCodec.ts) should ever read these files.
 * - v1: plain JSON (the original hand-made samples).
 * - v2: `data` is the Puzzle (without `number`, which depends on LAUNCH_DATE) as JSON,
 *   lightly obfuscated so the answer isn't readable at a glance. Not real security.
 */
export type PuzzleFile = { v: 1; puzzle: Puzzle } | { v: 2; data: string };

/** Outcome of one player move attempt; drives the share grid. */
export type MoveResult = 'correct' | 'wrong' | 'revealed';

export type GameStatus =
  | 'loading'
  | 'intro' // opponent's setup move is about to play / playing
  | 'awaitingMove' // player's turn
  | 'opponentReply' // correct move made; opponent's reply is about to play
  | 'revealing' // out of lives; solution is playing out
  | 'solved'
  | 'failed';

export type Feedback = {
  kind: 'correct' | 'wrong';
  /** Square to highlight (target square of the attempted move). */
  square: Square;
  /** Timestamp, so the UI can re-trigger the same animation on repeated feedback. */
  at: number;
};

export type GameState = {
  puzzle: Puzzle;
  status: GameStatus;
  /** Current board position. */
  fen: string;
  /** Index of the next move to play in puzzle.moves. */
  ply: number;
  livesLeft: number;
  attempts: MoveResult[];
  lastMove?: { from: Square; to: Square };
  lastFeedback?: Feedback;
};

/**
 * Everything that can happen to a game. The engine (src/game/) is a pure reducer:
 * `(state, action) => state`. Timers live in the UI layer, which dispatches the
 * *Done/Step actions after the delays in TIMINGS.
 */
export type GameAction =
  | { type: 'playSetupMove' }
  | { type: 'playerMove'; from: Square; to: Square; promotion?: PromotionPiece; at: number }
  | { type: 'playOpponentReply' }
  | { type: 'revealStep' };

/** What we save per day so a refresh resumes mid-puzzle and finished days stay locked. */
export type SavedProgress = {
  date: string;
  puzzleId: string;
  status: GameStatus;
  fen: string;
  ply: number;
  livesLeft: number;
  attempts: MoveResult[];
  /** Last move played on the board, so the highlight survives a refresh (optional, added by B). */
  lastMove?: { from: Square; to: Square };
};

export type Stats = {
  played: number;
  solved: number;
  currentStreak: number;
  maxStreak: number;
  /** Date of the last solved puzzle, to know when a streak breaks. */
  lastSolvedDate?: string;
  /**
   * Date of the last recorded result, solved or failed, so replaying or re-finishing the same
   * day never double-counts. Optional: older saves without it fall back to lastSolvedDate.
   */
  lastPlayedDate?: string;
  /** Solved with 0, 1 or 2 mistakes, plus failed. */
  histogram: { 0: number; 1: number; 2: number; failed: number };
};

export type Settings = {
  theme: 'system' | 'light' | 'dark';
  /**
   * Board palette. 'auto' (the default) follows the resolved light/dark scheme: sunny in light,
   * berry in dark. An explicit palette always wins.
   */
  boardTheme: 'auto' | 'sunny' | 'berry' | 'mint';
  sound: boolean;
  showCoordinates: boolean;
  reduceMotion: boolean;
  colorblind: boolean;
};

/** Props of the board component (workstream C), consumed by App.tsx (integration). */
export type PuzzleBoardProps = {
  fen: string;
  orientation: Color;
  /** Whether the player may move pieces right now. */
  interactive: boolean;
  lastMove?: { from: Square; to: Square };
  feedback?: Feedback;
  showCoordinates?: boolean;
  /** Called for every attempted move (legal moves only). Board does not judge right/wrong. */
  onMove: (move: { from: Square; to: Square; promotion?: PromotionPiece }) => void;
};
