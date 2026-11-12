import { describe, expect, it } from 'vitest';
import type { PuzzleData } from '../../src/lib/puzzleCodec.ts';
import { validatePuzzle } from './validate.ts';

const backRank: PuzzleData = {
  id: 't1',
  date: '2026-11-09',
  fen: '6k1/5ppp/8/2p5/8/8/5PPP/R5K1 b - - 0 1',
  moves: ['c5c4', 'a1a8'],
  rating: 650,
  themes: ['mateIn1'],
  gameUrl: '',
  title: 'Mate in 1',
};

describe('validatePuzzle', () => {
  it('accepts a correct mate in 1', () => {
    expect(validatePuzzle(backRank, 5)).toEqual([]);
  });

  it('flags a mate title that does not mate', () => {
    const p = { ...backRank, moves: ['c5c4', 'a1a7'] };
    expect(validatePuzzle(p, 5).join()).toMatch(/does not mate/);
  });

  it('flags a wrong N in "Mate in N"', () => {
    expect(validatePuzzle({ ...backRank, title: 'Mate in 2' }, 5).join()).toMatch(/1 player/);
  });

  it('flags a mate that is not titled as one', () => {
    expect(validatePuzzle({ ...backRank, title: 'Win material' }, 5).join()).toMatch(
      /ends in mate/,
    );
  });

  it('flags illegal moves, odd lengths, and too-long lines', () => {
    expect(validatePuzzle({ ...backRank, moves: ['c5c4', 'a1a9'] }, 5).join()).toMatch(/malformed/);
    expect(validatePuzzle({ ...backRank, moves: ['c5c4', 'a1h8'] }, 5).join()).toMatch(/illegal/);
    expect(validatePuzzle({ ...backRank, moves: ['c5c4'] }, 5).join()).toMatch(/even/);
    expect(validatePuzzle(backRank, 0).join()).toMatch(/exceeds/);
  });

  it('flags an invalid FEN', () => {
    expect(validatePuzzle({ ...backRank, fen: 'nonsense' }, 5).join()).toMatch(/invalid FEN/);
  });
});
