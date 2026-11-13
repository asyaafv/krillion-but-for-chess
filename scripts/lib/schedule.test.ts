import { describe, expect, it } from 'vitest';
import { dateRange, weekday } from './dates.ts';
import { mainTheme } from './themes.ts';
import {
  CandidatePools,
  fitsSpec,
  passesQuality,
  schedule,
  WEEKDAY_SPECS,
  type Candidate,
} from './schedule.ts';

const THEMES = ['mateIn2', 'fork', 'pin', 'skewer', 'endgame'];

/** Synthetic candidates covering every weekday spec and several themes. */
function makeCandidates(): Candidate[] {
  const out: Candidate[] = [];
  let n = 0;
  for (let rating = 800; rating <= 2400; rating += 25) {
    for (let playerMoves = 1; playerMoves <= 5; playerMoves++) {
      for (const theme of THEMES) {
        out.push({
          id: `p${n++}`,
          fen: '8/8/8/8/8/8/8/8 w - - 0 1',
          moves: Array.from({ length: playerMoves * 2 }, () => 'a1a2'),
          rating,
          ratingDeviation: 75,
          popularity: 90,
          nbPlays: 5000,
          themes: [theme, 'short'],
          gameUrl: '',
        });
      }
    }
  }
  return out;
}

function poolsFrom(candidates: Candidate[], seed = 's'): CandidatePools {
  const pools = new CandidatePools(seed, 50, 5);
  for (const c of candidates) pools.add(c);
  return pools;
}

const DATES = dateRange('2026-11-09', 120);

describe('filters', () => {
  const base = makeCandidates()[0]!;
  it('applies the quality thresholds', () => {
    expect(passesQuality(base, 5)).toBe(true);
    expect(passesQuality({ ...base, popularity: 79 }, 5)).toBe(false);
    expect(passesQuality({ ...base, nbPlays: 999 }, 5)).toBe(false);
    expect(passesQuality({ ...base, ratingDeviation: 81 }, 5)).toBe(false);
    expect(passesQuality({ ...base, moves: Array(12).fill('a1a2') }, 5)).toBe(false);
    expect(passesQuality({ ...base, moves: ['a1a2'] }, 5)).toBe(false);
  });

  it('matches the weekday table', () => {
    const monday = WEEKDAY_SPECS[1]!;
    expect(fitsSpec({ ...base, rating: 1000, moves: Array(4).fill('a1a2') }, monday)).toBe(true);
    expect(fitsSpec({ ...base, rating: 1000, moves: Array(6).fill('a1a2') }, monday)).toBe(false);
    expect(fitsSpec({ ...base, rating: 1201 }, monday)).toBe(false);
    expect(
      fitsSpec({ ...base, rating: 3000, moves: Array(8).fill('a1a2') }, WEEKDAY_SPECS[0]!),
    ).toBe(true);
  });
});

describe('schedule', () => {
  const candidates = makeCandidates();

  it('respects the weekday difficulty table', () => {
    const picks = schedule(DATES, poolsFrom(candidates), { seed: 's', used: new Set() });
    expect(picks.map((p) => p.date)).toEqual(DATES);
    for (const { date, candidate } of picks) {
      expect(fitsSpec(candidate, WEEKDAY_SPECS[weekday(date)]!)).toBe(true);
    }
  });

  it('never repeats a puzzle or a main theme on consecutive days', () => {
    const picks = schedule(DATES, poolsFrom(candidates), { seed: 's', used: new Set() });
    expect(new Set(picks.map((p) => p.candidate.id)).size).toBe(picks.length);
    for (let i = 1; i < picks.length; i++) {
      expect(picks[i]!.theme).not.toBe(picks[i - 1]!.theme);
      expect(picks[i]!.theme).toBe(mainTheme(picks[i]!.candidate.themes));
    }
  });

  it('is deterministic for a seed, independent of input order', () => {
    const a = schedule(DATES, poolsFrom(candidates), { seed: 's', used: new Set() });
    const b = schedule(DATES, poolsFrom([...candidates].reverse()), { seed: 's', used: new Set() });
    expect(b).toEqual(a);
    const c = schedule(DATES, poolsFrom(candidates, 'other'), { seed: 'other', used: new Set() });
    expect(c.map((p) => p.candidate.id)).not.toEqual(a.map((p) => p.candidate.id));
  });

  it('skips used ids, fixed dates, rejected candidates and yesterday’s theme', () => {
    const first = schedule(DATES.slice(0, 1), poolsFrom(candidates), {
      seed: 's',
      used: new Set(),
    })[0]!;
    const fixed = new Map([[DATES[1]!, 'fork']]);
    const picks = schedule(DATES.slice(0, 3), poolsFrom(candidates), {
      seed: 's',
      used: new Set([first.candidate.id]),
      previousTheme: 'mate',
      fixed,
      accept: (c) => !c.themes.includes('pin'),
    });
    expect(picks.map((p) => p.date)).toEqual([DATES[0], DATES[2]]);
    expect(picks[0]!.candidate.id).not.toBe(first.candidate.id);
    expect(picks[0]!.theme).not.toBe('mate');
    expect(picks[1]!.theme).not.toBe('fork');
    expect(picks.every((p) => p.theme !== 'pin')).toBe(true);
  });

  it('avoids the theme of a fixed puzzle on the next day (filling days before launch moves)', () => {
    // Every candidate theme except one is blocked: yesterday's and tomorrow's.
    for (const blocked of ['fork', 'pin', 'skewer', 'endgame']) {
      const fixed = new Map([[DATES[1]!, blocked]]);
      const [pick] = schedule([DATES[0]!], poolsFrom(candidates), {
        seed: 's',
        used: new Set(),
        previousTheme: 'mate',
        fixed,
      });
      expect(pick!.theme).not.toBe(blocked);
      expect(pick!.theme).not.toBe('mate');
    }
  });

  it('fails clearly when a weekday runs out of puzzles', () => {
    const few = candidates.filter((c) => c.rating === 1000 && c.moves.length === 2);
    expect(() => schedule(DATES, poolsFrom(few), { seed: 's', used: new Set() })).toThrow(
      /Ran out of/,
    );
  });
});
