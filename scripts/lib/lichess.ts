/** Downloading and streaming the Lichess puzzle database (CC0). Node only. */
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync } from 'node:fs';
import { once } from 'node:events';
import { dirname } from 'node:path';
import { Decompress } from 'fzstd';
import type { Candidate } from './schedule.ts';

export const LICHESS_PUZZLES_URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';

function mb(bytes: number): string {
  return `${(bytes / 1e6).toFixed(0)} MB`;
}

/** Downloads the database to `path` unless it is already there (or `refresh` is set). */
export async function ensureDownloaded(path: string, refresh = false): Promise<void> {
  if (existsSync(path) && !refresh) {
    console.log(`Using cached ${path} (pass --refresh to download again)`);
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  console.log(`Downloading ${LICHESS_PUZZLES_URL} ...`);
  const res = await fetch(LICHESS_PUZZLES_URL);
  if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length') ?? 0);

  const tmp = `${path}.part`;
  const out = createWriteStream(tmp);
  const reader = res.body.getReader();
  let received = 0;
  let nextLog = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    if (!out.write(value)) await once(out, 'drain');
    if (received >= nextLog) {
      console.log(`  ${mb(received)}${total ? ` / ${mb(total)}` : ''}`);
      nextLog += 50e6;
    }
  }
  out.end();
  await once(out, 'finish');
  renameSync(tmp, path);
  console.log(`Downloaded ${mb(received)}`);
}

function toCandidate(fields: string[], col: Record<string, number>): Candidate {
  const get = (name: string) => fields[col[name]!] ?? '';
  return {
    id: get('PuzzleId'),
    fen: get('FEN'),
    moves: get('Moves').split(' ').filter(Boolean),
    rating: Number(get('Rating')),
    ratingDeviation: Number(get('RatingDeviation')),
    popularity: Number(get('Popularity')),
    nbPlays: Number(get('NbPlays')),
    themes: get('Themes').split(' ').filter(Boolean),
    gameUrl: get('GameUrl'),
  };
}

const REQUIRED = ['PuzzleId', 'FEN', 'Moves', 'Rating', 'RatingDeviation', 'Popularity'] as const;

/**
 * Streams the .csv.zst file, calling `onRow` for every puzzle. Columns are located by the
 * header row, so extra/reordered columns in future dumps are fine. No field contains commas.
 */
export async function forEachPuzzle(path: string, onRow: (c: Candidate) => void): Promise<number> {
  const decoder = new TextDecoder();
  let leftover = '';
  let col: Record<string, number> | undefined;
  let rows = 0;

  const handleLine = (line: string) => {
    if (!line) return;
    const fields = line.split(',');
    if (!col) {
      col = Object.fromEntries(fields.map((name, i) => [name.trim(), i]));
      for (const name of [...REQUIRED, 'NbPlays', 'Themes', 'GameUrl']) {
        if (!(name in col)) throw new Error(`CSV header is missing column ${name}`);
      }
      return;
    }
    rows++;
    onRow(toCandidate(fields, col));
  };

  const stream = new Decompress((chunk) => {
    const text = leftover + decoder.decode(chunk, { stream: true });
    const lines = text.split('\n');
    leftover = lines.pop() ?? '';
    for (const line of lines) handleLine(line.replace(/\r$/, ''));
  });

  for await (const buf of createReadStream(path)) {
    stream.push(buf as Uint8Array);
  }
  stream.push(new Uint8Array(0), true);
  handleLine((leftover + decoder.decode()).replace(/\r$/, ''));
  return rows;
}
