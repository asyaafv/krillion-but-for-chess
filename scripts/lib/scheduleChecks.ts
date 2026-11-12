/** Whole-schedule checks across all puzzle files (shared by the CLI validator and tests). */
import type { PuzzleData } from '../../src/lib/puzzleCodec.ts';
import { addDays } from './dates.ts';
import { mainTheme } from './themes.ts';

export function checkSchedule(
  files: readonly { date: string; puzzle: PuzzleData }[],
  launchDate: string,
): string[] {
  const problems: string[] = [];
  const byDate = new Map(files.map((f) => [f.date, f.puzzle]));
  const seen = new Map<string, string>();

  for (const { date, puzzle } of files) {
    const other = seen.get(puzzle.id);
    if (other) problems.push(`${date}: puzzle ${puzzle.id} is also used on ${other}`);
    seen.set(puzzle.id, date);

    const prev = byDate.get(addDays(date, -1));
    // The hand-made samples predate the theme rule; only real puzzles are held to it.
    if (prev && !puzzle.id.startsWith('sample-') && !prev.id.startsWith('sample-')) {
      const theme = mainTheme(puzzle.themes);
      if (theme === mainTheme(prev.themes)) {
        problems.push(`${date}: same main theme "${theme}" as the day before`);
      }
    }
  }

  const last = files.at(-1)?.date;
  if (!byDate.has(launchDate)) problems.push(`no puzzle for LAUNCH_DATE ${launchDate}`);
  if (last) {
    for (let d = launchDate; d <= last; d = addDays(d, 1)) {
      if (!byDate.has(d)) problems.push(`${d}: missing puzzle (gap in the schedule)`);
    }
  }
  return problems;
}
