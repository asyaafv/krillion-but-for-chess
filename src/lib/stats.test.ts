import type { Stats } from '../types';
import {
  createEmptyStats,
  daysBetween,
  displayStreak,
  localDateKey,
  normalizeStats,
  recordResult,
  solvePercent,
} from './stats';

const win = (stats: Stats, date: string, mistakes = 0) =>
  recordResult(stats, { date, solved: true, mistakes });
const lose = (stats: Stats, date: string) =>
  recordResult(stats, { date, solved: false, mistakes: 3 });

describe('localDateKey', () => {
  it('uses the local calendar date around midnight', () => {
    expect(localDateKey(new Date(2026, 10, 11, 23, 59, 59, 999))).toBe('2026-11-11');
    expect(localDateKey(new Date(2026, 10, 12, 0, 0, 0, 1))).toBe('2026-11-12');
  });

  it('pads months and days', () => {
    expect(localDateKey(new Date(2027, 0, 5, 12))).toBe('2027-01-05');
  });
});

describe('daysBetween', () => {
  it('counts calendar days across month/year ends and DST changes', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2); // leap year
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2); // US DST start weekend
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2); // EU DST end weekend
    expect(daysBetween('2026-11-12', '2026-11-11')).toBe(-1);
  });
});

describe('recordResult', () => {
  it('records a first solve', () => {
    const s = win(createEmptyStats(), '2026-11-11', 1);
    expect(s).toMatchObject({
      played: 1,
      solved: 1,
      currentStreak: 1,
      maxStreak: 1,
      lastSolvedDate: '2026-11-11',
      lastPlayedDate: '2026-11-11',
      histogram: { 0: 0, 1: 1, 2: 0, failed: 0 },
    });
  });

  it('does not mutate the input', () => {
    const before = createEmptyStats();
    const snapshot = structuredClone(before);
    win(before, '2026-11-11');
    expect(before).toEqual(snapshot);
  });

  it('continues the streak on consecutive days, including across midnight', () => {
    // Solved at 23:59 on the 11th, then at 00:01 on the 12th.
    const d1 = localDateKey(new Date(2026, 10, 11, 23, 59));
    const d2 = localDateKey(new Date(2026, 10, 12, 0, 1));
    let s = win(createEmptyStats(), d1);
    s = win(s, d2);
    s = win(s, '2026-11-13', 2);
    expect(s.currentStreak).toBe(3);
    expect(s.maxStreak).toBe(3);
    expect(s.histogram).toEqual({ 0: 2, 1: 0, 2: 1, failed: 0 });
  });

  it('continues across month and year boundaries', () => {
    let s = win(createEmptyStats(), '2026-12-31');
    s = win(s, '2027-01-01');
    expect(s.currentStreak).toBe(2);
  });

  it('restarts the streak at 1 after a missed day, keeping the best streak', () => {
    let s = win(createEmptyStats(), '2026-11-09');
    s = win(s, '2026-11-10');
    s = win(s, '2026-11-12'); // skipped the 11th
    expect(s.currentStreak).toBe(1);
    expect(s.maxStreak).toBe(2);
  });

  it('resets the streak to 0 on a failed puzzle', () => {
    let s = win(createEmptyStats(), '2026-11-09');
    s = win(s, '2026-11-10');
    s = lose(s, '2026-11-11');
    expect(s).toMatchObject({ played: 3, solved: 2, currentStreak: 0, maxStreak: 2 });
    expect(s.histogram.failed).toBe(1);
    expect(s.lastSolvedDate).toBe('2026-11-10');
    expect(s.lastPlayedDate).toBe('2026-11-11');
  });

  it('starts a new streak the day after a failure', () => {
    let s = win(createEmptyStats(), '2026-11-09');
    s = lose(s, '2026-11-10');
    s = win(s, '2026-11-11');
    expect(s.currentStreak).toBe(1);
  });

  it('never double-counts a replay of the same day', () => {
    const once = win(createEmptyStats(), '2026-11-11');
    expect(win(once, '2026-11-11')).toBe(once);
    expect(lose(once, '2026-11-11')).toBe(once);

    const failed = lose(createEmptyStats(), '2026-11-11');
    expect(win(failed, '2026-11-11')).toBe(failed);
    expect(lose(failed, '2026-11-11')).toBe(failed);
  });

  it('ignores results dated before the last recorded one (clock moved back)', () => {
    const s = win(createEmptyStats(), '2026-11-11');
    expect(win(s, '2026-11-10')).toBe(s);
  });

  it('handles old saves that only have lastSolvedDate', () => {
    const old: Stats = { ...win(createEmptyStats(), '2026-11-11'), lastPlayedDate: undefined };
    expect(win(old, '2026-11-11')).toBe(old);
    expect(win(old, '2026-11-12').currentStreak).toBe(2);
  });

  it('clamps mistakes into the 0/1/2 buckets and ignores malformed dates', () => {
    const s = win(createEmptyStats(), '2026-11-11', 7);
    expect(s.histogram[2]).toBe(1);
    expect(recordResult(s, { date: 'tomorrow', solved: true, mistakes: 0 })).toBe(s);
  });
});

describe('displayStreak', () => {
  const s = win(win(createEmptyStats(), '2026-11-10'), '2026-11-11');

  it('shows the streak on the day of the last solve and the day after', () => {
    expect(displayStreak(s, '2026-11-11')).toBe(2);
    expect(displayStreak(s, '2026-11-12')).toBe(2);
  });

  it('shows 0 once a whole day was missed', () => {
    expect(displayStreak(s, '2026-11-13')).toBe(0);
  });

  it('is 0 for fresh stats', () => {
    expect(displayStreak(createEmptyStats(), '2026-11-11')).toBe(0);
  });
});

describe('solvePercent', () => {
  it('rounds and handles zero played', () => {
    expect(solvePercent(createEmptyStats())).toBe(0);
    let s = win(createEmptyStats(), '2026-11-09');
    s = lose(s, '2026-11-10');
    s = win(s, '2026-11-11');
    expect(solvePercent(s)).toBe(67);
  });
});

describe('normalizeStats', () => {
  it('returns defaults for garbage', () => {
    expect(normalizeStats(null)).toEqual(createEmptyStats());
    expect(normalizeStats('nope')).toEqual(createEmptyStats());
  });

  it('repairs invalid fields and keeps valid ones', () => {
    const s = normalizeStats({
      played: 5,
      solved: -2,
      currentStreak: 'x',
      maxStreak: 3.7,
      lastSolvedDate: 'bad',
      lastPlayedDate: '2026-11-11',
      histogram: { 0: 2, failed: 1 },
    });
    expect(s).toEqual({
      played: 5,
      solved: 0,
      currentStreak: 0,
      maxStreak: 3,
      lastPlayedDate: '2026-11-11',
      histogram: { 0: 2, 1: 0, 2: 0, failed: 1 },
    });
  });
});
