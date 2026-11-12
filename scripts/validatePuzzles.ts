/**
 * Validates every shipped puzzle file (npm run puzzles:validate): decodes it, replays the line
 * with chess.js, checks move limits and "Mate in N" titles, file name vs date, duplicate
 * puzzles, the same main theme on consecutive days, and gaps in the schedule.
 * Exits with code 1 on any problem. The same checks run in src/test/puzzleFiles.test.ts.
 */
import { PUZZLES_DIR, readProjectConfig } from './lib/projectConfig.ts';
import { readPuzzleFiles } from './lib/puzzleFiles.ts';
import { checkSchedule } from './lib/scheduleChecks.ts';
import { validatePuzzle } from './lib/validate.ts';

const { launchDate, maxPlayerMoves } = readProjectConfig();
const files = readPuzzleFiles(PUZZLES_DIR);
const problems: string[] = [];

for (const { file, date, puzzle } of files) {
  if (puzzle.date !== date) problems.push(`${file}: contains the puzzle for ${puzzle.date}`);
  for (const p of validatePuzzle(puzzle, maxPlayerMoves)) problems.push(`${file}: ${p}`);
}
problems.push(...checkSchedule(files, launchDate));

if (problems.length) {
  console.error(`${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(
  `OK: ${files.length} puzzle files, ${files[0]?.date ?? '-'} → ${files.at(-1)?.date ?? '-'}`,
);
