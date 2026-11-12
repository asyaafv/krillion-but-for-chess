import type { MoveResult, Puzzle } from '../../types';

export type MoveDotState = 'correct' | 'revealed' | 'current' | 'upcoming';
export type MoveDot = {
  state: MoveDotState;
  /** wrong tries spent on this move */ mistakes: number;
};

/**
 * Turn the attempt log (`GameState.attempts`, wrong tries included) into one dot per player
 * move. A wrong attempt doesn't advance; 'correct' and 'revealed' do.
 */
export function movesFromAttempts(
  attempts: readonly MoveResult[],
  total: number,
  finished = false,
): MoveDot[] {
  const dots: MoveDot[] = [];
  let mistakes = 0;
  for (const a of attempts) {
    if (a === 'wrong') {
      mistakes += 1;
      continue;
    }
    if (dots.length >= total) break;
    dots.push({ state: a, mistakes });
    mistakes = 0;
  }
  if (dots.length < total) {
    dots.push({ state: finished ? 'upcoming' : 'current', mistakes });
    while (dots.length < total) dots.push({ state: 'upcoming', mistakes: 0 });
  }
  return dots;
}

/** Player moves in a puzzle (moves[0] is the opponent's setup move). */
export function playerMoveCount(puzzle: Pick<Puzzle, 'moves'>): number {
  return Math.max(1, Math.floor(puzzle.moves.length / 2));
}
