/**
 * Date → puzzle number → fetch + decode today's puzzle (PLAN.md §4).
 * Everything uses the player's LOCAL calendar date (Wordle-style: each player rolls over at
 * their own midnight). Day arithmetic is done on Y-M-D values in UTC so DST never shifts it.
 */
import { LAUNCH_DATE, PUZZLES_BASE_URL } from '../config';
import type { Puzzle } from '../types';
import { decodePuzzleFile, PuzzleFormatError } from './puzzleCodec';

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

/** Thrown when there is no puzzle file for a date (before launch, or past the schedule). */
export class PuzzleNotFoundError extends Error {
  readonly date: string;
  constructor(date: string, detail: string) {
    super(`No puzzle for ${date}: ${detail}`);
    this.name = 'PuzzleNotFoundError';
    this.date = date;
  }
}

/** Fetches and decodes the puzzle for a given local date (YYYY-MM-DD). */
export async function getPuzzleForDate(date: string): Promise<Puzzle> {
  const number = getPuzzleNumber(date);
  if (number < 1) {
    throw new PuzzleNotFoundError(date, `puzzle #1 is on ${LAUNCH_DATE}`);
  }

  const url = `${PUZZLES_BASE_URL}${date}.json`;
  let response: Response;
  try {
    response = await fetch(url);
  } catch (err) {
    throw new Error(`Could not load the puzzle for ${date} (network error)`, { cause: err });
  }
  if (response.status === 404) {
    throw new PuzzleNotFoundError(date, 'the puzzle file does not exist yet');
  }
  if (!response.ok) {
    throw new Error(`Could not load the puzzle for ${date} (HTTP ${response.status})`);
  }

  // A dev server/SPA host may answer a missing file with index.html and status 200.
  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new PuzzleNotFoundError(date, 'the puzzle file is missing or not valid JSON');
  }

  const data = decodePuzzleFile(json);
  if (data.date !== date) {
    throw new PuzzleFormatError(`Puzzle file for ${date} contains the puzzle for ${data.date}`);
  }
  return { ...data, number };
}

/** Today's puzzle for the player's local date. */
export function getTodaysPuzzle(now: Date = new Date()): Promise<Puzzle> {
  return getPuzzleForDate(getLocalDateString(now));
}

export { PuzzleFormatError };
