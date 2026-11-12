/**
 * Stats and streak math. Pure functions: no storage, no clock (callers pass dates in).
 *
 * Dates are the player's LOCAL calendar dates as "YYYY-MM-DD" strings (Wordle-style: everyone
 * rolls over at their own midnight). Use `localDateKey()` to turn a Date into one.
 *
 * Streak rules:
 * - Solving on the day right after the last solve continues the streak; otherwise it restarts at 1.
 * - Failing a puzzle resets the current streak to 0.
 * - A missed day breaks the streak. The stored number only changes when the next result is
 *   recorded, so screens should show `displayStreak(stats, today)`, which already reads 0
 *   when the last solve was before yesterday.
 * - Recording the same day twice (replay, refresh, two tabs) never double-counts, and a date
 *   earlier than the last recorded one (clock moved back) is ignored too.
 */
import type { Stats } from '../types';

export const DEFAULT_STATS: Stats = {
  played: 0,
  solved: 0,
  currentStreak: 0,
  maxStreak: 0,
  histogram: { 0: 0, 1: 0, 2: 0, failed: 0 },
};

export function createEmptyStats(): Stats {
  return { ...DEFAULT_STATS, histogram: { ...DEFAULT_STATS.histogram } };
}

export type PuzzleResult = {
  /** Local date of the puzzle, YYYY-MM-DD. */
  date: string;
  solved: boolean;
  /** Wrong moves made (0-2 when solved; anything when failed, it's ignored). */
  mistakes: number;
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar date of `date` as YYYY-MM-DD (not UTC, so 23:59 local stays "today"). */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Day number for a YYYY-MM-DD string, computed in UTC so DST changes can't skew it. */
function dayIndex(dateKey: string): number {
  const match = DATE_RE.exec(dateKey);
  if (!match) return NaN;
  const [, y, m, d] = match;
  return Math.round(Date.UTC(Number(y), Number(m) - 1, Number(d)) / 86_400_000);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). NaN if either is malformed. */
export function daysBetween(from: string, to: string): number {
  return dayIndex(to) - dayIndex(from);
}

/** Last date a result was recorded for, solved or failed. */
function lastPlayed(stats: Stats): string | undefined {
  return stats.lastPlayedDate ?? stats.lastSolvedDate;
}

/**
 * Returns new stats with one day's result added. Never mutates `stats`.
 * Returns the same object unchanged if that date (or a later one) was already recorded.
 */
export function recordResult(stats: Stats, result: PuzzleResult): Stats {
  const { date, solved } = result;
  if (Number.isNaN(dayIndex(date))) return stats;

  const previous = lastPlayed(stats);
  if (previous !== undefined && !(daysBetween(previous, date) > 0)) return stats;

  const histogram = { ...stats.histogram };
  let { currentStreak, solved: solvedCount, lastSolvedDate } = stats;

  if (solved) {
    const mistakes = Math.min(2, Math.max(0, Math.floor(result.mistakes))) as 0 | 1 | 2;
    histogram[mistakes] += 1;
    solvedCount += 1;
    const continues = lastSolvedDate !== undefined && daysBetween(lastSolvedDate, date) === 1;
    currentStreak = continues ? currentStreak + 1 : 1;
    lastSolvedDate = date;
  } else {
    histogram.failed += 1;
    currentStreak = 0;
  }

  return {
    ...stats,
    played: stats.played + 1,
    solved: solvedCount,
    currentStreak,
    maxStreak: Math.max(stats.maxStreak, currentStreak),
    lastSolvedDate,
    lastPlayedDate: date,
    histogram,
  };
}

/**
 * The streak to show today. The stored `currentStreak` is only updated when a result is
 * recorded, so if the player skipped yesterday it would still show the old number; this
 * returns 0 in that case. A streak is still "alive" today if the last solve was yesterday.
 */
export function displayStreak(stats: Stats, today: string): number {
  if (!stats.lastSolvedDate || stats.currentStreak <= 0) return 0;
  const gap = daysBetween(stats.lastSolvedDate, today);
  return gap === 0 || gap === 1 ? stats.currentStreak : 0;
}

/** Whole-number percentage of played puzzles that were solved (0 when nothing played). */
export function solvePercent(stats: Stats): number {
  return stats.played > 0 ? Math.round((stats.solved / stats.played) * 100) : 0;
}

/**
 * Coerces anything (e.g. parsed JSON from an older or corrupted save) into valid Stats.
 * Unknown/invalid fields fall back to defaults.
 */
export function normalizeStats(raw: unknown): Stats {
  const base = createEmptyStats();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const count = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
  const date = (v: unknown) =>
    typeof v === 'string' && !Number.isNaN(dayIndex(v)) ? v : undefined;
  const h = (r.histogram && typeof r.histogram === 'object' ? r.histogram : {}) as Record<
    string,
    unknown
  >;

  const stats: Stats = {
    played: count(r.played),
    solved: count(r.solved),
    currentStreak: count(r.currentStreak),
    maxStreak: count(r.maxStreak),
    histogram: { 0: count(h[0]), 1: count(h[1]), 2: count(h[2]), failed: count(h.failed) },
  };
  const lastSolvedDate = date(r.lastSolvedDate);
  const lastPlayedDate = date(r.lastPlayedDate);
  if (lastSolvedDate) stats.lastSolvedDate = lastSolvedDate;
  if (lastPlayedDate) stats.lastPlayedDate = lastPlayedDate;
  return stats;
}
