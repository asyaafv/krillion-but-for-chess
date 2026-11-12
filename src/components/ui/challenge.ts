import type { Color, Puzzle } from '../../types';

/**
 * The player's colour. `puzzle.fen` is the position BEFORE the opponent's setup move, so the
 * side to move in the FEN is the opponent; the player is the other side.
 */
export function playerColor(puzzle: Pick<Puzzle, 'fen'>): Color {
  const side = puzzle.fen.split(' ')[1];
  return side === 'b' ? 'white' : 'black';
}

/** Lichess rating → 1–5 stars, roughly following the weekday table in PLAN.md §4. */
export function ratingToStars(rating: number): 1 | 2 | 3 | 4 | 5 {
  if (rating < 1200) return 1;
  if (rating < 1500) return 2;
  if (rating < 1800) return 3;
  if (rating < 2100) return 4;
  return 5;
}

/** Sunday puzzles are the weekly "boss". `date` is the local YYYY-MM-DD. */
export function isBossDay(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return false;
  return new Date(y, m - 1, d).getDay() === 0;
}

export function challengeLine(puzzle: Pick<Puzzle, 'fen' | 'title' | 'rating'>): string {
  const color = playerColor(puzzle);
  const stars = ratingToStars(puzzle.rating);
  return `${color === 'white' ? 'White' : 'Black'} to move · ${puzzle.title} · ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}`;
}
