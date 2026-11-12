/**
 * Encoding/decoding of the daily puzzle files (public/puzzles/<YYYY-MM-DD>.json).
 * Shared by the app (src/lib/puzzles.ts) and the Node pipeline (scripts/), so it must not
 * import anything with browser- or Vite-only side effects (e.g. src/config.ts).
 *
 * v2 format: `{ "v": 2, "data": "<base64>" }` where data = base64(xor(json, KEY)).
 * The JSON is ASCII-only (non-ASCII is \u-escaped), so every char fits in one byte and the
 * XOR'd string can go straight through btoa/atob in both browsers and Node.
 * This is obfuscation, not security: anyone reading this file can decode a puzzle.
 */
import type { Puzzle, PuzzleFile } from '../types';

/** A puzzle as stored on disk: everything except `number`, which depends on LAUNCH_DATE. */
export type PuzzleData = Omit<Puzzle, 'number'>;

const KEY = 'knight-moves-in-L-shapes';

function xor(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    out += String.fromCharCode(text.charCodeAt(i) ^ KEY.charCodeAt(i % KEY.length));
  }
  return out;
}

function toAsciiJson(value: unknown): string {
  return JSON.stringify(value).replace(
    /[\u007f-￿]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

export function encodePuzzleFile(puzzle: PuzzleData): PuzzleFile {
  const data: PuzzleData = {
    id: puzzle.id,
    date: puzzle.date,
    fen: puzzle.fen,
    moves: puzzle.moves,
    rating: puzzle.rating,
    themes: puzzle.themes,
    gameUrl: puzzle.gameUrl,
    title: puzzle.title,
  };
  return { v: 2, data: btoa(xor(toAsciiJson(data))) };
}

export class PuzzleFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PuzzleFormatError';
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

function checkPuzzleData(value: unknown): PuzzleData {
  const p = value as Record<string, unknown> | null;
  if (
    !p ||
    typeof p !== 'object' ||
    typeof p.id !== 'string' ||
    typeof p.date !== 'string' ||
    typeof p.fen !== 'string' ||
    !isStringArray(p.moves) ||
    typeof p.rating !== 'number' ||
    !isStringArray(p.themes) ||
    typeof p.gameUrl !== 'string' ||
    typeof p.title !== 'string'
  ) {
    throw new PuzzleFormatError('Puzzle file has missing or invalid fields');
  }
  return {
    id: p.id,
    date: p.date,
    fen: p.fen,
    moves: p.moves,
    rating: p.rating,
    themes: p.themes,
    gameUrl: p.gameUrl,
    title: p.title,
  };
}

/** Decodes a parsed puzzle file of any supported version. Throws PuzzleFormatError. */
export function decodePuzzleFile(file: unknown): PuzzleData {
  const f = file as { v?: unknown; puzzle?: unknown; data?: unknown } | null;
  if (!f || typeof f !== 'object') throw new PuzzleFormatError('Puzzle file is not an object');
  if (f.v === 1) return checkPuzzleData(f.puzzle);
  if (f.v === 2) {
    if (typeof f.data !== 'string') throw new PuzzleFormatError('v2 puzzle file has no data');
    let parsed: unknown;
    try {
      parsed = JSON.parse(xor(atob(f.data)));
    } catch {
      throw new PuzzleFormatError('v2 puzzle file data could not be decoded');
    }
    return checkPuzzleData(parsed);
  }
  throw new PuzzleFormatError(`Unsupported puzzle file version: ${String(f.v)}`);
}
