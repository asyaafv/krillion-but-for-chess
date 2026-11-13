/**
 * Builds the daily puzzle schedule: public/puzzles/<YYYY-MM-DD>.json (encoded, v2).
 *
 *   npm run puzzles:build                      fill missing days from LAUNCH_DATE (~2 years)
 *   npm run puzzles:build -- --force           regenerate every day in the range
 *   npm run puzzles:build -- --from 2027-01-01 --days 365 --seed my-seed
 *
 * Append-only by default: existing real puzzle files are kept (they may already have been
 * played), so re-running after a new Lichess dump only fills days that have no file yet.
 * Hand-made samples (id "sample-*") are always replaced. See scripts/README.md.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { PuzzleData } from '../src/lib/puzzleCodec.ts';
import { addDays, dateRange, parseDate, weekday } from './lib/dates.ts';
import { ensureDownloaded, forEachPuzzle } from './lib/lichess.ts';
import { CACHE_DIR, PUZZLES_DIR, readProjectConfig } from './lib/projectConfig.ts';
import { readPuzzleFiles, writePuzzleFile } from './lib/puzzleFiles.ts';
import { CandidatePools, schedule, WEEKDAY_SPECS, type Candidate } from './lib/schedule.ts';
import { mainTheme, titleFor } from './lib/themes.ts';
import { validatePuzzle } from './lib/validate.ts';

const DEFAULT_SEED = 'daily-chess-2026';
const DEFAULT_DAYS = 731; // two years

const config = readProjectConfig();
const { values: args } = parseArgs({
  options: {
    seed: { type: 'string', default: DEFAULT_SEED },
    from: { type: 'string', default: config.launchDate },
    days: { type: 'string', default: String(DEFAULT_DAYS) },
    force: { type: 'boolean', default: false },
    refresh: { type: 'boolean', default: false },
    'per-bucket': { type: 'string', default: '200' },
    out: { type: 'string', default: PUZZLES_DIR },
    db: { type: 'string', default: join(CACHE_DIR, 'lichess_db_puzzle.csv.zst') },
  },
});

const days = Number(args.days);
const perBucket = Number(args['per-bucket']);
parseDate(args.from);
if (!Number.isInteger(days) || days < 1) throw new Error('--days must be a positive integer');
if (!Number.isInteger(perBucket) || perBucket < 1) throw new Error('--per-bucket must be > 0');

const dates = dateRange(args.from, days);
const inRange = new Set(dates);
mkdirSync(args.out, { recursive: true });

// Existing files: keep real puzzles in range (unless --force), never reuse any shipped id.
const existing = readPuzzleFiles(args.out);
const used = new Set<string>();
const fixed = new Map<string, string>();
let previousTheme: string | undefined;
for (const { date, puzzle } of existing) {
  const replaceable = puzzle.id.startsWith('sample-') || (args.force && inRange.has(date));
  if (replaceable) continue;
  used.add(puzzle.id);
  fixed.set(date, mainTheme(puzzle.themes));
  if (date === addDays(args.from, -1)) previousTheme = mainTheme(puzzle.themes);
}
const todo = dates.filter((d) => !fixed.has(d));
const keeping = dates.length - todo.length;
console.log(
  `${dates.length} days ${dates[0]} → ${dates.at(-1)}: keeping ${keeping}, picking ${todo.length}`,
);

const toPuzzle = (c: Candidate, date: string): PuzzleData => ({
  id: c.id,
  date,
  fen: c.fen,
  moves: c.moves,
  rating: c.rating,
  themes: c.themes,
  gameUrl: c.gameUrl,
  title: titleFor(c.fen, c.moves, c.themes),
});

if (todo.length > 0) {
  await ensureDownloaded(args.db, args.refresh);
  const pools = new CandidatePools(args.seed, perBucket, config.maxPlayerMoves);
  const t0 = Date.now();
  console.log('Reading puzzles ...');
  const rows = await forEachPuzzle(args.db, (c) => pools.add(c));
  console.log(
    `Read ${rows.toLocaleString('en')} puzzles in ${((Date.now() - t0) / 1000).toFixed(0)}s; ` +
      `${pools.accepted.toLocaleString('en')} pass the filters`,
  );

  const picks = schedule(dates, pools, {
    seed: args.seed,
    used,
    previousTheme,
    fixed,
    accept: (c) => {
      const problems = validatePuzzle(toPuzzle(c, dates[0]!), config.maxPlayerMoves);
      if (problems.length) console.warn(`  skipping ${c.id}: ${problems.join('; ')}`);
      return problems.length === 0;
    },
  });

  let written = 0;
  for (const { date, candidate } of picks) {
    if (writePuzzleFile(args.out, toPuzzle(candidate, date))) written++;
  }
  console.log(`Wrote ${written} file(s) to ${args.out}`);

  const themeCounts = new Map<string, number>();
  const titleCounts = new Map<string, number>();
  for (const { date, candidate, theme } of picks) {
    themeCounts.set(theme, (themeCounts.get(theme) ?? 0) + 1);
    const key = `${WEEKDAY_SPECS[weekday(date)]!.label} ${titleFor(candidate.fen, candidate.moves, candidate.themes)}`;
    titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1);
  }
  const fmt = (m: Map<string, number>) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k}: ${n}`)
      .join(', ');
  console.log(`Main themes: ${fmt(themeCounts)}`);
  console.log(`Titles: ${fmt(titleCounts)}`);
}
