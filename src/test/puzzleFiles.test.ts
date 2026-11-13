/**
 * Guards every shipped puzzle file: it must decode (v1 or v2), match its file name, replay
 * legally with chess.js, respect the move limit, and a "Mate in N" puzzle must actually end
 * in checkmate after N player moves. Also checks the schedule as a whole: no gaps from
 * LAUNCH_DATE, no repeated puzzle, no same main theme two days in a row, and at least
 * MIN_RUNWAY_DAYS (180) days of puzzles left after today, so CI fails long before we run out.
 * The same checks run from the command line with `npm run puzzles:validate`.
 */
import { join } from 'node:path';
import { LAUNCH_DATE, MAX_PLAYER_MOVES } from '../config';
import { readPuzzleFiles } from '../../scripts/lib/puzzleFiles.ts';
import { getLocalDateString } from '../lib/puzzles';
import { checkRunway, checkSchedule, MIN_RUNWAY_DAYS } from '../../scripts/lib/scheduleChecks.ts';
import { validatePuzzle } from '../../scripts/lib/validate.ts';

const files = readPuzzleFiles(join(__dirname, '..', '..', 'public', 'puzzles'));

describe('puzzle files', () => {
  it('has at least one puzzle', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('every file decodes to the puzzle for its own date and replays correctly', () => {
    const problems = files.flatMap(({ file, date, puzzle }) => [
      ...(puzzle.date === date ? [] : [`${file}: contains the puzzle for ${puzzle.date}`]),
      ...validatePuzzle(puzzle, MAX_PLAYER_MOVES).map((p) => `${file}: ${p}`),
    ]);
    expect(problems).toEqual([]);
  });

  it('forms a gap-free schedule without repeats or back-to-back themes', () => {
    expect(checkSchedule(files, LAUNCH_DATE)).toEqual([]);
  });

  it(`has at least ${MIN_RUNWAY_DAYS} days of puzzles left after today`, () => {
    // If this fails: npm run puzzles:build -- --days <more> (see scripts/README.md).
    expect(checkRunway(files, getLocalDateString())).toEqual([]);
  });
});
