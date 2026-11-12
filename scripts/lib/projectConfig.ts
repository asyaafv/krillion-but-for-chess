/**
 * Reads LAUNCH_DATE and MAX_PLAYER_MOVES from src/config.ts. That module can't be imported
 * in Node (it reads import.meta.env, which only exists under Vite), so we parse the literals.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const PUZZLES_DIR = fileURLToPath(new URL('../../public/puzzles/', import.meta.url));
export const CACHE_DIR = fileURLToPath(new URL('../.cache/', import.meta.url));

export function readProjectConfig(): { launchDate: string; maxPlayerMoves: number } {
  const path = fileURLToPath(new URL('../../src/config.ts', import.meta.url));
  const src = readFileSync(path, 'utf8');
  const launch = /export const LAUNCH_DATE\s*=\s*'(\d{4}-\d{2}-\d{2})'/.exec(src);
  const max = /export const MAX_PLAYER_MOVES\s*=\s*(\d+)/.exec(src);
  if (!launch || !max) {
    throw new Error(`Could not read LAUNCH_DATE / MAX_PLAYER_MOVES from ${path}`);
  }
  return { launchDate: launch[1]!, maxPlayerMoves: Number(max[1]) };
}
