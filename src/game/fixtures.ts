/**
 * Test-only puzzles for the engine tests. Kept here (not read from public/puzzles/) so the
 * engine tests don't depend on what the puzzle pipeline ships for a given date.
 * The seven SAMPLES are the hand-made Phase 0 samples (one per weekday difficulty).
 */
import type { Puzzle } from '../types';

export function testPuzzle(
  id: string,
  fen: string,
  moves: string[],
  extra: Partial<Puzzle> = {},
): Puzzle {
  return {
    id,
    number: 0,
    date: '2026-01-01',
    fen,
    moves,
    rating: 1500,
    themes: [],
    gameUrl: '',
    title: 'Test',
    ...extra,
  };
}

/** a1a8# (back-rank mate). */
export const mateIn1 = testPuzzle(
  'sample-1',
  '6k1/5ppp/8/2p5/8/8/5PPP/R5K1 b - - 0 1',
  ['c5c4', 'a1a8'],
  { title: 'Mate in 1' },
);

/** Knight fork: 2 player moves, not mate. */
export const winRook = testPuzzle(
  'sample-2',
  'r3k3/5ppp/8/3N4/8/8/5PPP/6K1 b - - 0 1',
  ['g7g6', 'd5c7', 'e8d7', 'c7a8'],
  { title: 'Win the rook' },
);

/** Skewer: 2 player moves, not mate. */
export const winQueen = testPuzzle(
  'sample-3',
  '7q/1p4p1/p7/4k3/8/8/1PP5/RK6 b - - 0 1',
  ['h8h5', 'a1a5', 'e5f4', 'a5h5'],
  { title: 'Win the queen' },
);

/** e2e8 d8e8 e1e8#. */
export const mateIn2 = testPuzzle(
  'sample-4',
  '3qr1k1/5ppp/p7/8/8/8/4QPPP/4R1K1 b - - 0 1',
  ['a6a5', 'e2e8', 'd8e8', 'e1e8'],
  { title: 'Mate in 2' },
);

/** Smothered mate in 3. */
export const mateIn3 = testPuzzle(
  'sample-5',
  '5r1k/pp3Npp/8/3Q4/8/8/5PPP/6K1 b - - 0 1',
  ['h8g8', 'f7h6', 'g8h8', 'd5g8', 'f8g8', 'h6f7'],
  { title: 'Mate in 3' },
);

/** Smothered mate in 4. */
export const mateIn4 = testPuzzle(
  'sample-6',
  '5r1k/pp4pp/8/3Q2N1/8/8/5PPP/6K1 b - - 0 1',
  ['b7b6', 'g5f7', 'h8g8', 'f7h6', 'g8h8', 'd5g8', 'f8g8', 'h6f7'],
  { title: 'Mate in 4' },
);

/** Smothered mate in 5: the longest line we ship (MAX_PLAYER_MOVES). */
export const mateIn5 = testPuzzle(
  'sample-7',
  '5rk1/pp4pp/8/6N1/8/8/5PPP/3Q2K1 b - - 0 1',
  ['b7b6', 'd1d5', 'g8h8', 'g5f7', 'h8g8', 'f7h6', 'g8h8', 'd5g8', 'f8g8', 'h6f7'],
  { title: 'Mate in 5' },
);

export const SAMPLES: Puzzle[] = [mateIn1, winRook, winQueen, mateIn2, mateIn3, mateIn4, mateIn5];

/** Two mates in one (Ra8# and Rb8#); the listed line is a longer, slower route. */
export const twoRooks = testPuzzle('two-rooks', '7k/6pp/8/2p5/8/8/1R6/R5K1 b - - 0 1', [
  'c5c4',
  'b2b7',
  'c4c3',
  'a1a8',
]);

/** e7e8q# is listed; e7e8r# also mates; e8=N and e8=B don't. */
export const promoteMate = testPuzzle('promote-mate', 'k7/4P3/1K6/8/8/8/8/8 b - - 0 1', [
  'a8b8',
  'e7e8q',
]);

/** Knight underpromotion with check; a queen on e8 is neither the listed move nor mate. */
export const promoteKnight = testPuzzle('promote-knight', '8/4P3/8/3k4/8/8/8/K7 b - - 0 1', [
  'd5d6',
  'e7e8n',
]);
