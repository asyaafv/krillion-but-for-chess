/**
 * Validates every shipped puzzle file (npm run puzzles:validate): decodes it, replays the line
 * with chess.js, checks move limits and "Mate in N" titles, file name vs date, duplicate
 * puzzles, the same main theme on consecutive days, gaps in the schedule, and that at least
 * MIN_RUNWAY_DAYS days of puzzles remain after today.
 * Exits with code 1 on any problem. The same checks run in src/test/puzzleFiles.test.ts.
 */
import { PUZZLES_DIR, readProjectConfig } from './lib/projectConfig.ts';
import { readPuzzleFiles } from './lib/puzzleFiles.ts';
import { checkRunway, checkSchedule, runwayDays } from './lib/scheduleChecks.ts';
import { validatePuzzle } from './lib/validate.ts';

const { launchDate, maxPlayerMoves } = readProjectConfig();
const files = readPuzzleFiles(PUZZLES_DIR);
const problems: string[] = [];

for (const { file, date, puzzle } of files) {
  if (puzzle.date !== date) problems.push(`${file}: contains the puzzle for ${puzzle.date}`);
  for (const p of validatePuzzle(puzzle, maxPlayerMoves)) problems.push(`${file}: ${p}`);
}
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((n, i) => String(n).padStart(i ? 2 : 4, '0'))
  .join('-');
problems.push(...checkSchedule(files, launchDate));
problems.push(...checkRunway(files, today));

if (problems.length) {
  console.error(`${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(
  `OK: ${files.length} puzzle files, ${files[0]?.date ?? '-'} → ${files.at(-1)?.date ?? '-'}; ` +
    `${runwayDays(files, today)} days left after today (${today})`,
);
