import { challengeLine, isBossDay, playerColor, ratingToStars } from '../challenge';
import { movesFromAttempts, playerMoveCount } from '../progress';
import { formatHMS, formatSpoken, msUntilNextLocalMidnight } from '../time';

describe('movesFromAttempts', () => {
  it('marks the first move current when nothing has been played', () => {
    expect(movesFromAttempts([], 3).map((d) => d.state)).toEqual([
      'current',
      'upcoming',
      'upcoming',
    ]);
  });

  it('wrong attempts do not advance, and are counted on the move', () => {
    const dots = movesFromAttempts(['correct', 'wrong', 'wrong', 'correct'], 3);
    expect(dots.map((d) => d.state)).toEqual(['correct', 'correct', 'current']);
    expect(dots.map((d) => d.mistakes)).toEqual([0, 2, 0]);
  });

  it('shows revealed moves and no current dot once finished', () => {
    const dots = movesFromAttempts(['wrong', 'wrong', 'wrong', 'revealed', 'revealed'], 2, true);
    expect(dots.map((d) => d.state)).toEqual(['revealed', 'revealed']);
  });

  it('never returns more dots than moves', () => {
    expect(movesFromAttempts(['correct', 'correct', 'correct'], 2)).toHaveLength(2);
  });

  it('counts player moves from the move list', () => {
    expect(playerMoveCount({ moves: ['a', 'b', 'c', 'd'] })).toBe(2);
  });
});

describe('challenge helpers', () => {
  it('the player is the side NOT to move in the setup FEN', () => {
    expect(playerColor({ fen: '6k1/8/8/8/8/8/8/R5K1 b - - 0 1' })).toBe('white');
    expect(playerColor({ fen: '6k1/8/8/8/8/8/8/R5K1 w - - 0 1' })).toBe('black');
  });

  it('maps ratings to 1-5 stars', () => {
    expect([650, 1200, 1500, 1800, 2100, 2600].map(ratingToStars)).toEqual([1, 2, 3, 4, 5, 5]);
  });

  it('flags Sundays as boss days', () => {
    expect(isBossDay('2026-11-15')).toBe(true);
    expect(isBossDay('2026-11-13')).toBe(false);
  });

  it('builds the one-line challenge', () => {
    expect(
      challengeLine({ fen: '8/8/8/8/8/8/8/8 b - - 0 1', title: 'Mate in 2', rating: 1650 }),
    ).toBe('White to move · Mate in 2 · ★★★☆☆');
  });
});

describe('countdown helpers', () => {
  it('counts down to the next local midnight', () => {
    expect(msUntilNextLocalMidnight(new Date(2026, 10, 11, 23, 59, 30))).toBe(30_000);
    expect(msUntilNextLocalMidnight(new Date(2026, 10, 11, 0, 0, 0))).toBe(24 * 3600_000);
  });

  it('formats hours, minutes and seconds', () => {
    expect(formatHMS(3_723_000)).toBe('01:02:03');
    expect(formatHMS(-5)).toBe('00:00:00');
    expect(formatSpoken(3_723_000)).toBe('1 hour, 2 minutes');
    expect(formatSpoken(60_000)).toBe('1 minute');
  });
});
