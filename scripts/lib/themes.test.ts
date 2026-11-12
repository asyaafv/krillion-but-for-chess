import { describe, expect, it } from 'vitest';
import { mainTheme, titleFor } from './themes.ts';

describe('mainTheme', () => {
  it('groups every mate under "mate"', () => {
    expect(mainTheme(['fork', 'mateIn2', 'short'])).toBe('mate');
    expect(mainTheme(['mate', 'smotheredMate'])).toBe('mate');
  });

  it('prefers specific tactics over broad tags', () => {
    expect(mainTheme(['crushing', 'middlegame', 'sacrifice', 'fork'])).toBe('fork');
    expect(mainTheme(['advantage', 'endgame'])).toBe('endgame');
    expect(mainTheme(['crushing', 'short'])).toBe('other');
  });
});

describe('titleFor', () => {
  it('uses the mateInN tag', () => {
    const fen = '6k1/5ppp/8/2p5/8/8/5PPP/R5K1 b - - 0 1';
    expect(titleFor(fen, ['c5c4', 'a1a8'], ['mateIn1'])).toBe('Mate in 1');
  });

  it('says "Win the queen" when the opponent loses its queen', () => {
    // Black's setup move ...Qd4?? hangs the queen to the knight on f3.
    const fen = '3qk3/8/8/8/8/5N2/8/4K3 b - - 0 1';
    expect(titleFor(fen, ['d8d4', 'f3d4'], ['crushing', 'hangingPiece'])).toBe('Win the queen');
  });

  it('does not call promoting a pawn "Win the queen"', () => {
    const fen = '4k3/P7/8/8/8/8/8/4K3 b - - 0 1';
    expect(titleFor(fen, ['e8f7', 'a7a8q'], ['promotion', 'crushing'])).toBe('Win material');
  });

  it('judges material pessimistically when the last capture can be recaptured', () => {
    // White's rook takes a defended knight: net gain is 3 - 5 < 0.
    const fen = '4k3/8/2p5/3n4/8/8/8/3RK3 b - - 0 1';
    expect(titleFor(fen, ['e8e7', 'd1d5'], ['crushing'])).toBe('Find the best move');
  });

  it('says "Win material" for a clean piece win and falls back otherwise', () => {
    const fen = '4k3/8/8/3n4/8/8/8/3RK3 b - - 0 1';
    expect(titleFor(fen, ['e8e7', 'd1d5'], ['advantage'])).toBe('Win material');
    expect(titleFor(fen, ['e8e7', 'd1d2'], ['equality'])).toBe('Save the game');
    expect(titleFor(fen, ['e8e7', 'd1d2'], ['advantage'])).toBe('Find the best move');
  });
});
