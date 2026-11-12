/** Reading/writing public/puzzles/<YYYY-MM-DD>.json from Node. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePuzzleFile, encodePuzzleFile, type PuzzleData } from '../../src/lib/puzzleCodec.ts';

export const FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;

/** All puzzle files in `dir`, decoded, sorted by date. Throws on unreadable files. */
export function readPuzzleFiles(dir: string): { file: string; date: string; puzzle: PuzzleData }[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((file) => ({ file, match: FILE_RE.exec(file) }))
    .filter((f) => f.match)
    .sort((a, b) => (a.file < b.file ? -1 : 1))
    .map(({ file, match }) => {
      try {
        const puzzle = decodePuzzleFile(JSON.parse(readFileSync(join(dir, file), 'utf8')));
        return { file, date: match![1]!, puzzle };
      } catch (err) {
        throw new Error(`${file}: ${(err as Error).message}`, { cause: err });
      }
    });
}

/** Writes one encoded puzzle file. Returns true if the file content changed. */
export function writePuzzleFile(dir: string, puzzle: PuzzleData): boolean {
  const path = join(dir, `${puzzle.date}.json`);
  const content = `${JSON.stringify(encodePuzzleFile(puzzle))}\n`;
  if (existsSync(path) && readFileSync(path, 'utf8') === content) return false;
  writeFileSync(path, content);
  return true;
}
