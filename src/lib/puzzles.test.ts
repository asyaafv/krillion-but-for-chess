import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LAUNCH_DATE, PUZZLES_BASE_URL } from '../config';
import { encodePuzzleFile, type PuzzleData } from './puzzleCodec';
import {
  getLocalDateString,
  getPuzzleForDate,
  getPuzzleNumber,
  getTodaysPuzzle,
  describePuzzleError,
  PuzzleLoadError,
  PuzzleNotFoundError,
} from './puzzles';

/** Runs `fn` with the process time zone set to `tz` (Node re-reads TZ on assignment). */
function inTimeZone<T>(tz: string, fn: () => T): T {
  const previous = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}

describe('getLocalDateString', () => {
  it('formats with zero padding', () => {
    expect(getLocalDateString(new Date(2027, 0, 5, 12))).toBe('2027-01-05');
  });

  it("uses the player's local date, not UTC", () => {
    const instant = new Date('2026-11-12T03:30:00Z');
    expect(inTimeZone('UTC', () => getLocalDateString(instant))).toBe('2026-11-12');
    expect(inTimeZone('America/Los_Angeles', () => getLocalDateString(instant))).toBe('2026-11-11');
    expect(inTimeZone('Asia/Kolkata', () => getLocalDateString(instant))).toBe('2026-11-12');
  });

  it('handles the extreme offsets (UTC+14 and UTC-11)', () => {
    const instant = new Date('2026-11-11T12:00:00Z');
    expect(inTimeZone('Pacific/Kiritimati', () => getLocalDateString(instant))).toBe('2026-11-12');
    expect(inTimeZone('Pacific/Pago_Pago', () => getLocalDateString(instant))).toBe('2026-11-11');
  });

  it('rolls over exactly at local midnight', () => {
    inTimeZone('Europe/Berlin', () => {
      expect(getLocalDateString(new Date(2026, 10, 11, 23, 59, 59, 999))).toBe('2026-11-11');
      expect(getLocalDateString(new Date(2026, 10, 12, 0, 0, 0, 0))).toBe('2026-11-12');
    });
  });

  it('rolls over at midnight on DST change days', () => {
    inTimeZone('America/New_York', () => {
      // Spring forward 2027-03-14 02:00 → 03:00 (a 23-hour day).
      expect(getLocalDateString(new Date('2027-03-14T04:59:59Z'))).toBe('2027-03-13');
      expect(getLocalDateString(new Date('2027-03-14T05:00:00Z'))).toBe('2027-03-14');
      expect(getLocalDateString(new Date('2027-03-15T03:59:59Z'))).toBe('2027-03-14');
      expect(getLocalDateString(new Date('2027-03-15T04:00:00Z'))).toBe('2027-03-15');
      // Fall back 2027-11-07 02:00 → 01:00 (a 25-hour day).
      expect(getLocalDateString(new Date('2027-11-07T03:59:59Z'))).toBe('2027-11-06');
      expect(getLocalDateString(new Date('2027-11-07T04:00:00Z'))).toBe('2027-11-07');
      expect(getLocalDateString(new Date('2027-11-08T04:59:59Z'))).toBe('2027-11-07');
      expect(getLocalDateString(new Date('2027-11-08T05:00:00Z'))).toBe('2027-11-08');
    });
  });
});

describe('getPuzzleNumber', () => {
  it('is 1 on the launch date and counts days after it', () => {
    expect(getPuzzleNumber(LAUNCH_DATE)).toBe(1);
    expect(getPuzzleNumber('2026-11-10', '2026-11-09')).toBe(2);
    expect(getPuzzleNumber('2026-12-31', '2026-11-09')).toBe(53);
    expect(getPuzzleNumber('2027-11-09', '2026-11-09')).toBe(366);
  });

  it('is 0 or negative before launch', () => {
    expect(getPuzzleNumber('2026-11-08', '2026-11-09')).toBe(0);
    expect(getPuzzleNumber('2026-11-01', '2026-11-09')).toBe(-7);
  });

  it('counts leap days', () => {
    expect(getPuzzleNumber('2028-03-01', '2028-02-28')).toBe(3);
    expect(getPuzzleNumber('2027-03-01', '2027-02-28')).toBe(2);
  });

  it('steps by exactly one across DST changes, whatever the process time zone', () => {
    for (const tz of ['America/New_York', 'Europe/London', 'Australia/Sydney', 'UTC']) {
      inTimeZone(tz, () => {
        for (const [a, b] of [
          ['2027-03-13', '2027-03-14'],
          ['2027-03-14', '2027-03-15'],
          ['2027-03-27', '2027-03-28'],
          ['2027-03-28', '2027-03-29'],
          ['2027-04-03', '2027-04-04'],
          ['2027-10-02', '2027-10-03'],
          ['2027-11-06', '2027-11-07'],
          ['2027-11-07', '2027-11-08'],
        ] as const) {
          expect(getPuzzleNumber(b) - getPuzzleNumber(a)).toBe(1);
        }
      });
    }
  });

  it('agrees with getLocalDateString at midnight on a DST day', () => {
    inTimeZone('America/New_York', () => {
      const before = getPuzzleNumber(getLocalDateString(new Date('2027-03-14T04:59:59Z')));
      const after = getPuzzleNumber(getLocalDateString(new Date('2027-03-14T05:00:00Z')));
      expect(after - before).toBe(1);
    });
  });

  it('rejects malformed or impossible dates', () => {
    expect(() => getPuzzleNumber('2026-11-9')).toThrow(RangeError);
    expect(() => getPuzzleNumber('2026-02-30')).toThrow(RangeError);
    expect(() => getPuzzleNumber('nope')).toThrow(RangeError);
  });
});

describe('getTodaysPuzzle / getPuzzleForDate', () => {
  const data = (date: string): PuzzleData => ({
    id: 'abc12',
    date,
    fen: '6k1/5ppp/8/2p5/8/8/5PPP/R5K1 b - - 0 1',
    moves: ['c5c4', 'a1a8'],
    rating: 900,
    themes: ['mateIn1', 'backRankMate'],
    gameUrl: 'https://lichess.org/game/xyz',
    title: 'Mate in 1',
  });

  const fetchMock = vi.fn<typeof fetch>();
  const respond = (body: string, status = 200) =>
    fetchMock.mockResolvedValueOnce(new Response(body, { status }));

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches the local date’s file, decodes v2 and fills the number', async () => {
    respond(JSON.stringify(encodePuzzleFile(data('2026-11-11'))));
    const now = new Date(2026, 10, 11, 8, 0);
    const puzzle = await getTodaysPuzzle(now);
    expect(fetchMock).toHaveBeenCalledWith(`${PUZZLES_BASE_URL}2026-11-11.json`);
    expect(puzzle).toEqual({ ...data('2026-11-11'), number: getPuzzleNumber('2026-11-11') });
  });

  it('uses the local date late in the evening west of UTC', async () => {
    respond(JSON.stringify(encodePuzzleFile(data('2026-11-11'))));
    await inTimeZone('America/Los_Angeles', () =>
      getTodaysPuzzle(new Date('2026-11-12T07:30:00Z')),
    );
    expect(fetchMock).toHaveBeenCalledWith(`${PUZZLES_BASE_URL}2026-11-11.json`);
  });

  it('decodes v1 files and ignores the stored number', async () => {
    respond(JSON.stringify({ v: 1, puzzle: { ...data('2026-11-12'), number: 99 } }));
    const puzzle = await getPuzzleForDate('2026-11-12');
    expect(puzzle.number).toBe(getPuzzleNumber('2026-11-12'));
    expect(puzzle.id).toBe('abc12');
  });

  /** Awaits a rejection and returns the error, failing if it isn't a PuzzleLoadError. */
  async function loadError(promise: Promise<unknown>): Promise<PuzzleLoadError> {
    const err = await promise.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(PuzzleLoadError);
    const e = err as PuzzleLoadError;
    expect(e.userMessage).toBeTruthy();
    expect(describePuzzleError(e)).toBe(e.userMessage);
    return e;
  }

  it('reports a 404 as missing', async () => {
    respond('Not found', 404);
    const err = await loadError(getPuzzleForDate('2030-01-01'));
    expect(err).toBeInstanceOf(PuzzleNotFoundError);
    expect(err).toMatchObject({ reason: 'missing', date: '2030-01-01', retryable: false });
  });

  it('reports an SPA fallback (HTML with status 200) as missing', async () => {
    respond('<!doctype html><html></html>');
    const err = await loadError(getPuzzleForDate('2030-01-01'));
    expect(err).toBeInstanceOf(PuzzleNotFoundError);
    expect(err.reason).toBe('missing');
  });

  it('reports a date before launch without fetching', async () => {
    const err = await loadError(getPuzzleForDate('2026-10-31'));
    expect(err).toBeInstanceOf(PuzzleNotFoundError);
    expect(err.reason).toBe('beforeLaunch');
    expect(err.userMessage).toContain(LAUNCH_DATE);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports the day before launch via getTodaysPuzzle', async () => {
    const err = await loadError(getTodaysPuzzle(new Date(2026, 9, 31, 23, 59)));
    expect(err.reason).toBe('beforeLaunch');
  });

  it('reports HTTP and network failures as retryable network errors', async () => {
    respond('oops', 500);
    const http = await loadError(getPuzzleForDate('2026-11-12'));
    expect(http).toMatchObject({ reason: 'network', retryable: true });
    expect(http.message).toMatch(/HTTP 500/);

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const offline = await loadError(getPuzzleForDate('2026-11-12'));
    expect(offline).toMatchObject({ reason: 'network', retryable: true });
    expect(offline.cause).toBeInstanceOf(TypeError);
  });

  it('reports undecodable files and wrong-date files as invalid', async () => {
    respond(JSON.stringify({ v: 2, data: '!!!' }));
    expect((await loadError(getPuzzleForDate('2026-11-12'))).reason).toBe('invalid');

    respond(JSON.stringify(encodePuzzleFile(data('2026-11-13'))));
    expect((await loadError(getPuzzleForDate('2026-11-12'))).reason).toBe('invalid');
  });

  it('reports a malformed date as invalid instead of throwing synchronously', async () => {
    const promise = getPuzzleForDate('2026-13-45');
    expect((await loadError(promise)).reason).toBe('invalid');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('has a generic message for unexpected errors', () => {
    expect(describePuzzleError(new Error('boom'))).toMatch(/went wrong/);
    expect(describePuzzleError('nope')).toMatch(/went wrong/);
  });
});
