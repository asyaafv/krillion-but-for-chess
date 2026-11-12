import { describe, expect, it } from 'vitest';
import { moveCursor, parseTypedMove, previewPlacement } from './chessHelpers';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PROMO = '8/1P4k1/8/8/8/8/6K1/3r4 w - - 0 1';
const CASTLE = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';

describe('parseTypedMove', () => {
  it.each([
    ['Nf3', { from: 'g1', to: 'f3' }],
    ['nf3', { from: 'g1', to: 'f3' }],
    ['e4', { from: 'e2', to: 'e4' }],
    ['e2e4', { from: 'e2', to: 'e4' }],
    ['g1-f3', { from: 'g1', to: 'f3' }],
    ['Nf3+', { from: 'g1', to: 'f3' }],
  ])('understands %s', (text, move) => {
    expect(parseTypedMove(START, text)).toMatchObject({ kind: 'move', move });
  });

  it('understands castling, also with zeros', () => {
    expect(parseTypedMove(CASTLE, 'O-O')).toMatchObject({ move: { from: 'e1', to: 'g1' } });
    expect(parseTypedMove(CASTLE, '0-0-0')).toMatchObject({ move: { from: 'e1', to: 'c1' } });
  });

  it('handles promotions with and without the piece', () => {
    expect(parseTypedMove(PROMO, 'b8=N')).toMatchObject({
      kind: 'move',
      move: { from: 'b7', to: 'b8', promotion: 'n' },
    });
    expect(parseTypedMove(PROMO, 'b7b8r')).toMatchObject({
      kind: 'move',
      move: { from: 'b7', to: 'b8', promotion: 'r' },
    });
    expect(parseTypedMove(PROMO, 'b8')).toEqual({ kind: 'needsPromotion', from: 'b7', to: 'b8' });
    expect(parseTypedMove(PROMO, 'b7b8')).toEqual({
      kind: 'needsPromotion',
      from: 'b7',
      to: 'b8',
    });
  });

  it.each(['', 'Nf6', 'e5', 'hello', 'e2e5', 'Ke2'])('rejects %j', (text) => {
    expect(parseTypedMove(START, text)).toEqual({ kind: 'invalid' });
  });
});

describe('moveCursor', () => {
  it('moves in screen directions for white and clamps at the edge', () => {
    expect(moveCursor('e1', 'ArrowUp', 'white')).toBe('e2');
    expect(moveCursor('e1', 'ArrowDown', 'white')).toBe('e1');
    expect(moveCursor('h4', 'ArrowRight', 'white')).toBe('h4');
    expect(moveCursor('e4', 'ArrowLeft', 'white')).toBe('d4');
  });

  it('flips for black', () => {
    expect(moveCursor('e8', 'ArrowUp', 'black')).toBe('e7');
    expect(moveCursor('e8', 'ArrowRight', 'black')).toBe('d8');
  });
});

describe('previewPlacement', () => {
  it('moves a pawn onto the last rank without promoting it', () => {
    expect(previewPlacement(PROMO, 'b7', 'b8')).toBe('1P6/6k1/8/8/8/8/6K1/3r4');
  });
});
