/**
 * Date → puzzle number → fetch + decode today's puzzle (PLAN.md §4).
 * Everything uses the player's LOCAL calendar date (Wordle-style: each player rolls over at
 * their own midnight). Day arithmetic is done on Y-M-D values in UTC so DST never shifts it.
 */
import { LAUNCH_DATE, PUZZLES_BASE_URL } from '../config';
import type { Puzzle } from '../types';
import { decodePuzzleFile, type PuzzleData } from './puzzleCodec';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The player's local calendar date as YYYY-MM-DD. */
export function getLocalDateString(now: Date = new Date()): string {
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Days since 1970-01-01 for a YYYY-MM-DD string. Throws on malformed/impossible dates. */
function dayIndex(date: string): number {
  const match = DATE_RE.exec(date);
  if (!match) throw new RangeError(`Invalid date "${date}", expected YYYY-MM-DD`);
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    throw new RangeError(`Invalid date "${date}"`);
  }
  return Math.round(ms / DAY_MS);
}

/**
 * Puzzle number for a local date: 1 on LAUNCH_DATE, 2 the day after, and so on.
 * Dates before launch give 0 or negative numbers.
 */
export function getPuzzleNumber(date: string, launchDate: string = LAUNCH_DATE): number {
  return dayIndex(date) - dayIndex(launchDate) + 1;
}

/**
 * Why a puzzle could not be loaded:
 * - `beforeLaunch`: the date is before LAUNCH_DATE (puzzle #1).
 * - `missing`: no file for the date (past the end of the schedule, or a 404/HTML fallback).
 * - `network`: offline, or the server failed (HTTP 5xx etc.). Worth a retry.
 * - `invalid`: bad date, or the file can't be decoded / holds another date's puzzle.
 */
export type PuzzleLoadErrorReason = 'beforeLaunch' | 'missing' | 'network' | 'invalid';

const USER_MESSAGES: Record<PuzzleLoadErrorReason, string> = {
  beforeLaunch: `The first puzzle arrives on ${LAUNCH_DATE}. See you then!`,
  missing: "There's no puzzle for today yet. Please check back later.",
  network: "Couldn't load today's puzzle. Check your connection and try again.",
  invalid: "Today's puzzle couldn't be read. Please try again later.",
};

/**
 * Every failure of getPuzzleForDate / getTodaysPuzzle rejects with this (never anything else),
 * so the UI can always show `userMessage` and offer a retry when `retryable` is true.
 * `message` is the technical detail, for logs.
 */
export class PuzzleLoadError extends Error {
  readonly reason: PuzzleLoadErrorReason;
  readonly date: string;
  /** Short sentence safe to show to players. */
  readonly userMessage: string;
  /** True when trying again might work without a new deploy (network problems). */
  readonly retryable: boolean;

  constructor(reason: PuzzleLoadErrorReason, date: string, detail: string, cause?: unknown) {
    super(`No puzzle for ${date}: ${detail}`, cause === undefined ? undefined : { cause });
    this.name = 'PuzzleLoadError';
    this.reason = reason;
    this.date = date;
    this.userMessage = USER_MESSAGES[reason];
    this.retryable = reason === 'network';
  }
}

/** The PuzzleLoadError for "there is no puzzle for this date" (before launch, or missing). */
export class PuzzleNotFoundError extends PuzzleLoadError {
  constructor(reason: 'beforeLaunch' | 'missing', date: string, detail: string) {
    super(reason, date, detail);
    this.name = 'PuzzleNotFoundError';
  }
}

/** A player-facing message for any error thrown while loading a puzzle. */
export function describePuzzleError(err: unknown): string {
  return err instanceof PuzzleLoadError
    ? err.userMessage
    : "Something went wrong loading today's puzzle. Please try again.";
}

/**
 * Fetches and decodes the puzzle for a given local date (YYYY-MM-DD).
 * Resolves to a Puzzle, or rejects with a PuzzleLoadError; never anything else.
 */
export async function getPuzzleForDate(date: string): Promise<Puzzle> {
  let number: number;
  try {
    number = getPuzzleNumber(date);
  } catch (err) {
    throw new PuzzleLoadError('invalid', date, (err as Error).message, err);
  }
  if (number < 1) {
    throw new PuzzleNotFoundError('beforeLaunch', date, `puzzle #1 is on ${LAUNCH_DATE}`);
  }

  const url = `${PUZZLES_BASE_URL}${date}.json`;
  let text: string;
  try {
    const response = await fetch(url);
    if (response.status === 404) {
      throw new PuzzleNotFoundError('missing', date, 'the puzzle file does not exist');
    }
    if (!response.ok) {
      throw new PuzzleLoadError('network', date, `HTTP ${response.status} for ${url}`);
    }
    text = await response.text();
  } catch (err) {
    if (err instanceof PuzzleLoadError) throw err;
    throw new PuzzleLoadError('network', date, `network error for ${url}`, err);
  }

  // A dev server/SPA host may answer a missing file with index.html and status 200.
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new PuzzleNotFoundError('missing', date, 'the puzzle file is missing or not JSON');
  }

  let data: PuzzleData;
  try {
    data = decodePuzzleFile(json);
  } catch (err) {
    throw new PuzzleLoadError('invalid', date, (err as Error).message, err);
  }
  if (data.date !== date) {
    throw new PuzzleLoadError('invalid', date, `the file contains the puzzle for ${data.date}`);
  }
  return { ...data, number };
}

/** Today's puzzle for the player's local date. Rejects only with PuzzleLoadError. */
export function getTodaysPuzzle(now: Date = new Date()): Promise<Puzzle> {
  return getPuzzleForDate(getLocalDateString(now));
}
