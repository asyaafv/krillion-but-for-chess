/**
 * Checks one decoded puzzle: legal replay with chess.js, move-count limits, and that a
 * "Mate in N" title really mates in N player moves. Used by the build script before writing,
 * by `npm run puzzles:validate`, and by src/test/puzzleFiles.test.ts.
 */
import { Chess } from 'chess.js';
import type { PuzzleData } from '../../src/lib/puzzleCodec.ts';

const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Returns a list of problems (empty when the puzzle is fine). */
export function validatePuzzle(puzzle: PuzzleData, maxPlayerMoves: number): string[] {
  const errors: string[] = [];
  if (!DATE_RE.test(puzzle.date)) errors.push(`bad date "${puzzle.date}"`);
  if (!puzzle.id) errors.push('empty id');
  if (!puzzle.title) errors.push('empty title');
  if (puzzle.moves.length === 0 || puzzle.moves.length % 2 !== 0) {
    errors.push(`moves.length must be even and > 0 (got ${puzzle.moves.length})`);
  }
  const playerMoves = puzzle.moves.length / 2;
  if (playerMoves > maxPlayerMoves) {
    errors.push(`${playerMoves} player moves exceeds the limit of ${maxPlayerMoves}`);
  }
  const bad = puzzle.moves.find((m) => !UCI_RE.test(m));
  if (bad !== undefined) errors.push(`malformed UCI move "${bad}"`);
  if (errors.length) return errors;

  let chess: Chess;
  try {
    chess = new Chess(puzzle.fen);
  } catch (err) {
    return [`invalid FEN: ${(err as Error).message}`];
  }
  for (const [i, uci] of puzzle.moves.entries()) {
    if (chess.isGameOver()) return [`game is already over before move ${i} (${uci})`];
    try {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      return [`illegal move ${i} (${uci}) in ${chess.fen()}`];
    }
  }

  const mate = /^Mate in (\d+)$/.exec(puzzle.title);
  if (mate) {
    if (Number(mate[1]) !== playerMoves) {
      errors.push(`title "${puzzle.title}" but the line has ${playerMoves} player moves`);
    }
    if (!chess.isCheckmate()) errors.push(`title "${puzzle.title}" but the line does not mate`);
  } else if (chess.isCheckmate()) {
    errors.push(`line ends in mate but the title is "${puzzle.title}"`);
  }
  return errors;
}
