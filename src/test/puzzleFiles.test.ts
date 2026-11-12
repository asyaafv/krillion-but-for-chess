/**
 * Guards every shipped puzzle file: it must parse, replay legally with chess.js, respect the
 * move limit, and a "Mate in N" puzzle must actually end in checkmate after N player moves.
 * Workstream A: extend this (or replace it with your validator) once files are encoded.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from 'chess.js';
import { MAX_PLAYER_MOVES } from '../config';
import type { PuzzleFile } from '../types';

const dir = join(__dirname, '..', '..', 'public', 'puzzles');
const files = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f));

describe('puzzle files', () => {
  it('has at least one puzzle', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s is valid', (file) => {
    const { v, puzzle } = JSON.parse(readFileSync(join(dir, file), 'utf8')) as PuzzleFile;
    expect(v).toBe(1);
    expect(`${puzzle.date}.json`).toBe(file);
    expect(puzzle.moves.length % 2).toBe(0);
    const playerMoves = puzzle.moves.length / 2;
    expect(playerMoves).toBeGreaterThanOrEqual(1);
    expect(playerMoves).toBeLessThanOrEqual(MAX_PLAYER_MOVES);

    const chess = new Chess(puzzle.fen);
    for (const uci of puzzle.moves) {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    }
    const mate = /^Mate in (\d)$/.exec(puzzle.title);
    if (mate) {
      expect(Number(mate[1])).toBe(playerMoves);
      expect(chess.isCheckmate()).toBe(true);
    }
  });
});
