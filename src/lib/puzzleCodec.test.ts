import { describe, expect, it } from 'vitest';
import {
  decodePuzzleFile,
  encodePuzzleFile,
  PuzzleFormatError,
  type PuzzleData,
} from './puzzleCodec';

const puzzle: PuzzleData = {
  id: '0000D',
  date: '2026-11-10',
  fen: '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27',
  moves: ['d3d6', 'f8d8', 'd6d8', 'f6d8'],
  rating: 1433,
  themes: ['advantage', 'endgame', 'short'],
  gameUrl: 'https://lichess.org/game/F8M8OS71#53',
  title: 'Win material',
};

describe('puzzle file codec', () => {
  it('round-trips a puzzle through v2', () => {
    const file = encodePuzzleFile(puzzle);
    expect(file.v).toBe(2);
    expect(decodePuzzleFile(JSON.parse(JSON.stringify(file)))).toEqual(puzzle);
  });

  it('does not leave the solution readable in the file', () => {
    const text = JSON.stringify(encodePuzzleFile(puzzle));
    for (const secret of [...puzzle.moves, puzzle.fen.split(' ')[0]!, puzzle.id, 'moves']) {
      expect(text).not.toContain(secret);
    }
  });

  it('drops a stray `number` field when encoding', () => {
    const file = encodePuzzleFile({ ...puzzle, number: 7 } as PuzzleData);
    expect(decodePuzzleFile(file)).not.toHaveProperty('number');
  });

  it('round-trips non-ASCII text', () => {
    const fancy = { ...puzzle, title: 'Échec et mat ♞ — in 2' };
    expect(decodePuzzleFile(encodePuzzleFile(fancy))).toEqual(fancy);
  });

  it('decodes v1 files', () => {
    expect(decodePuzzleFile({ v: 1, puzzle: { ...puzzle, number: 3 } })).toEqual(puzzle);
  });

  it.each([
    ['null', null],
    ['unknown version', { v: 3, data: 'x' }],
    ['v2 without data', { v: 2 }],
    ['v2 garbage', { v: 2, data: '!!!not base64' }],
    ['v2 wrong payload', { v: 2, data: btoa('hello') }],
    ['v1 missing fields', { v: 1, puzzle: { id: 'x' } }],
  ])('rejects %s', (_, file) => {
    expect(() => decodePuzzleFile(file)).toThrow(PuzzleFormatError);
  });
});
