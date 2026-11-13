/**
 * Puzzle selection (PLAN.md §4): quality filters, the weekday difficulty table, and a
 * deterministic day-by-day schedule that never repeats a puzzle and never uses the same main
 * theme two days in a row.
 *
 * Determinism: candidates are ranked by hash(seed:id), not by their position in the CSV, and
 * each day's theme draw uses a PRNG seeded with seed:date. Same seed + same database + same
 * existing files → same output.
 */
import { addDays, weekday } from './dates.ts';
import { hash32, rngFor } from './rng.ts';
import { mainTheme } from './themes.ts';

export type Candidate = {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  ratingDeviation: number;
  popularity: number;
  nbPlays: number;
  themes: string[];
  gameUrl: string;
};

export type DaySpec = {
  label: string;
  minRating: number;
  maxRating: number;
  minMoves: number;
  maxMoves: number;
};

/** Indexed by Date#getUTCDay(): 0 = Sunday. Ratings inclusive. */
export const WEEKDAY_SPECS: readonly DaySpec[] = [
  { label: 'Sun', minRating: 2100, maxRating: Infinity, minMoves: 3, maxMoves: 5 },
  { label: 'Mon', minRating: 800, maxRating: 1200, minMoves: 1, maxMoves: 2 },
  { label: 'Tue', minRating: 1100, maxRating: 1400, minMoves: 1, maxMoves: 2 },
  { label: 'Wed', minRating: 1300, maxRating: 1600, minMoves: 2, maxMoves: 3 },
  { label: 'Thu', minRating: 1500, maxRating: 1800, minMoves: 2, maxMoves: 3 },
  { label: 'Fri', minRating: 1700, maxRating: 2000, minMoves: 2, maxMoves: 4 },
  { label: 'Sat', minRating: 1900, maxRating: 2200, minMoves: 3, maxMoves: 5 },
];

export const QUALITY = { minPopularity: 80, minPlays: 1000, maxRatingDeviation: 80 } as const;

/** Relative weight of each main theme in the daily draw. Mates are the most satisfying. */
export function themeWeight(theme: string): number {
  return theme === 'mate' ? 6 : 1;
}

export function passesQuality(c: Candidate, maxPlayerMoves: number): boolean {
  return (
    c.popularity >= QUALITY.minPopularity &&
    c.nbPlays >= QUALITY.minPlays &&
    c.ratingDeviation <= QUALITY.maxRatingDeviation &&
    c.moves.length >= 2 &&
    c.moves.length % 2 === 0 &&
    c.moves.length / 2 <= maxPlayerMoves
  );
}

export function fitsSpec(c: Candidate, spec: DaySpec): boolean {
  const playerMoves = c.moves.length / 2;
  return (
    c.rating >= spec.minRating &&
    c.rating <= spec.maxRating &&
    playerMoves >= spec.minMoves &&
    playerMoves <= spec.maxMoves
  );
}

type Ranked = { rank: number; candidate: Candidate };

/**
 * Collects candidates into per-weekday, per-main-theme buckets, keeping only the `perBucket`
 * lowest-ranked ones (rank = hash(seed:id)), so memory stays small and the result does not
 * depend on the order of rows in the CSV.
 */
export class CandidatePools {
  private readonly buckets: Map<string, Ranked[]>[] = WEEKDAY_SPECS.map(() => new Map());
  private readonly seed: string;
  private readonly perBucket: number;
  private readonly maxPlayerMoves: number;
  accepted = 0;

  constructor(seed: string, perBucket: number, maxPlayerMoves: number) {
    this.seed = seed;
    this.perBucket = perBucket;
    this.maxPlayerMoves = maxPlayerMoves;
  }

  add(c: Candidate): void {
    if (!passesQuality(c, this.maxPlayerMoves)) return;
    let ranked: Ranked | undefined;
    WEEKDAY_SPECS.forEach((spec, day) => {
      if (!fitsSpec(c, spec)) return;
      ranked ??= { rank: hash32(`${this.seed}:${c.id}`), candidate: c };
      const theme = mainTheme(c.themes);
      const byTheme = this.buckets[day]!;
      let bucket = byTheme.get(theme);
      if (!bucket) byTheme.set(theme, (bucket = []));
      bucket.push(ranked);
      if (bucket.length >= this.perBucket * 2) this.trim(bucket);
    });
    if (ranked) this.accepted++;
  }

  private trim(bucket: Ranked[]): void {
    bucket.sort((a, b) => a.rank - b.rank || (a.candidate.id < b.candidate.id ? -1 : 1));
    bucket.length = Math.min(bucket.length, this.perBucket);
  }

  /** Buckets for a weekday (0 = Sunday): theme → candidates, best rank first. */
  forWeekday(day: number): Map<string, Candidate[]> {
    const out = new Map<string, Candidate[]>();
    for (const [theme, bucket] of [...this.buckets[day]!].sort(([a], [b]) => (a < b ? -1 : 1))) {
      this.trim(bucket);
      out.set(
        theme,
        bucket.map((r) => r.candidate),
      );
    }
    return out;
  }
}

export type Scheduled = { date: string; candidate: Candidate; theme: string };

export type ScheduleOptions = {
  seed: string;
  /** Puzzle ids that must not be reused (e.g. already-published files). */
  used: Set<string>;
  /** Main theme of the puzzle on the day before `dates[0]`, if any. */
  previousTheme?: string;
  /** Extra check per pick (e.g. chess.js replay); return false to skip a candidate. */
  accept?: (c: Candidate) => boolean;
  /**
   * Dates that already have a puzzle to keep: date → its main theme. Not re-picked, and a new
   * pick never shares a main theme with a fixed puzzle on the day before or after it.
   */
  fixed?: Map<string, string>;
};

/**
 * Picks one puzzle per date. Each day: draw a main theme (weighted, never yesterday's) among
 * the weekday's buckets that still have unused candidates, then take that bucket's
 * best-ranked unused candidate.
 */
export function schedule(
  dates: readonly string[],
  pools: CandidatePools,
  options: ScheduleOptions,
): Scheduled[] {
  const { seed, used, accept = () => true, fixed = new Map<string, string>() } = options;
  const rejected = new Set<string>();
  const byDay = new Map<number, Map<string, Candidate[]>>();
  const out: Scheduled[] = [];
  let previousTheme = options.previousTheme;

  for (const date of dates) {
    const fixedTheme = fixed.get(date);
    if (fixedTheme !== undefined) {
      previousTheme = fixedTheme;
      continue;
    }
    const day = weekday(date);
    let buckets = byDay.get(day);
    if (!buckets) byDay.set(day, (buckets = pools.forWeekday(day)));

    const rng = rngFor(`${seed}:${date}`);
    let picked: Scheduled | undefined;
    const nextTheme = fixed.get(addDays(date, 1));
    const excluded = new Set<string>(
      [previousTheme, nextTheme].filter((t): t is string => t !== undefined),
    );
    while (!picked) {
      const choices: { theme: string; next: Candidate }[] = [];
      for (const [theme, bucket] of buckets) {
        if (excluded.has(theme)) continue;
        const next = bucket.find((c) => !used.has(c.id) && !rejected.has(c.id));
        if (next) choices.push({ theme, next });
      }
      if (choices.length === 0) {
        throw new Error(
          `Ran out of ${WEEKDAY_SPECS[day]!.label} puzzles on ${date}; ` +
            'raise --per-bucket or relax the filters',
        );
      }
      const total = choices.reduce((sum, o) => sum + themeWeight(o.theme), 0);
      let roll = rng() * total;
      const choice =
        choices.find((o) => (roll -= themeWeight(o.theme)) < 0) ?? choices[choices.length - 1]!;
      if (accept(choice.next)) {
        picked = { date, candidate: choice.next, theme: choice.theme };
      } else {
        rejected.add(choice.next.id);
      }
    }
    used.add(picked.candidate.id);
    previousTheme = picked.theme;
    out.push(picked);
  }
  return out;
}
