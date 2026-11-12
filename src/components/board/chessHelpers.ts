/**
 * Pure chess helpers for the board's move input (no React). The board only uses chess.js to know
 * which moves are *legal*; whether a move is *right* is the engine's call (src/game/).
 */
import { Chess, type Square as ChessSquare } from 'chess.js';
import type { Color, PromotionPiece, Square } from '../../types';

export type BoardMove = { from: Square; to: Square; promotion?: PromotionPiece };

/** A square a selected piece may move to. */
export type Target = { to: Square; capture: boolean; promotion: boolean };

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

const PIECE_NAMES: Record<string, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export function pieceName(type: string): string {
  return PIECE_NAMES[type.toLowerCase()] ?? 'piece';
}

/** chess.js for a FEN, or null if the FEN is invalid (never throws). */
export function loadChess(fen: string): Chess | null {
  try {
    return new Chess(fen);
  } catch {
    return null;
  }
}

export function isSquare(value: string): value is ChessSquare {
  return /^[a-h][1-8]$/.test(value);
}

export function turnColor(chess: Chess): Color {
  return chess.turn() === 'w' ? 'white' : 'black';
}

/** True if `square` holds a piece belonging to the side to move. */
export function isOwnPiece(chess: Chess, square: Square): boolean {
  if (!isSquare(square)) return false;
  const piece = chess.get(square);
  return !!piece && piece.color === chess.turn();
}

/** Legal destinations for the piece on `from` (one entry per square, even for promotions). */
export function legalTargets(chess: Chess, from: Square): Target[] {
  if (!isSquare(from)) return [];
  const byTarget = new Map<string, Target>();
  for (const m of chess.moves({ square: from, verbose: true })) {
    const prev = byTarget.get(m.to);
    byTarget.set(m.to, {
      to: m.to,
      capture: (prev?.capture ?? false) || m.isCapture(),
      promotion: (prev?.promotion ?? false) || m.isPromotion(),
    });
  }
  return [...byTarget.values()];
}

/** Plays `move` on a copy of `fen`. Returns the resulting FEN and SAN, or null if illegal. */
export function applyMove(fen: string, move: BoardMove): { after: string; san: string } | null {
  const chess = loadChess(fen);
  if (!chess) return null;
  try {
    const m = chess.move({ from: move.from, to: move.to, promotion: move.promotion });
    return { after: m.after, san: m.san };
  } catch {
    return null;
  }
}

/**
 * Piece placement (first FEN field) with the piece on `from` moved to `to`, ignoring the rules.
 * Used to show a pawn sitting on the last rank while the promotion picker is open.
 */
export function previewPlacement(fen: string, from: Square, to: Square): string {
  const chess = loadChess(fen);
  if (!chess || !isSquare(from) || !isSquare(to)) return fen;
  const grid = chess.board().map((rank) => rank.map((p) => (p ? fenChar(p.type, p.color) : '')));
  const [fc, fr] = coords(from);
  const [tc, tr] = coords(to);
  const piece = grid[fr]![fc]!;
  grid[fr]![fc] = '';
  grid[tr]![tc] = piece;
  return grid
    .map((rank) => {
      let out = '';
      let empty = 0;
      for (const c of rank) {
        if (c === '') {
          empty++;
        } else {
          if (empty) out += String(empty);
          empty = 0;
          out += c;
        }
      }
      return empty ? out + String(empty) : out;
    })
    .join('/');
}

function fenChar(type: string, color: 'w' | 'b'): string {
  return color === 'w' ? type.toUpperCase() : type.toLowerCase();
}

/** [column 0..7 from a, row 0..7 from rank 8] as in chess.board(). */
function coords(square: Square): [number, number] {
  return [square.charCodeAt(0) - 97, 8 - Number(square[1])];
}

export type ParsedMove =
  | { kind: 'move'; move: BoardMove; san: string }
  | { kind: 'needsPromotion'; from: Square; to: Square }
  | { kind: 'invalid' };

/**
 * Understands what a player typed: SAN ("Nf3", "exd5", "O-O", "e8=Q", "nf3"), or coordinates
 * ("g1f3", "g1-f3", "e7e8q"). A promotion without a piece ("e8", "e7e8") asks for the picker.
 */
export function parseTypedMove(fen: string, text: string): ParsedMove {
  const raw = text.trim().replace(/[+#!?]+$/, '');
  if (!raw) return { kind: 'invalid' };

  const tryIt = (candidate: string | { from: string; to: string; promotion?: string }) => {
    const chess = loadChess(fen);
    if (!chess) return null;
    try {
      return chess.move(candidate);
    } catch {
      return null;
    }
  };

  // Coordinates first: "e2e4" is also loosely parseable as SAN, but it's unambiguous here.
  const coord = /^([a-h][1-8])\s*[-x ]?\s*([a-h][1-8])\s*=?\s*([qrbnQRBN])?$/.exec(raw);
  if (coord) {
    const [, from, to, promo] = coord as unknown as [string, string, string, string | undefined];
    const promotion = promo?.toLowerCase() as PromotionPiece | undefined;
    const m = tryIt({ from, to, promotion });
    if (m) return { kind: 'move', move: toBoardMove(m), san: m.san };
    if (!promotion && tryIt({ from, to, promotion: 'q' })) {
      return { kind: 'needsPromotion', from, to };
    }
    return { kind: 'invalid' };
  }

  const candidates = [raw.replace(/0/g, 'O')];
  // Lowercase piece letters ("nf3"). "b..." stays a pawn move unless that fails.
  if (/^[nrqkb]/.test(raw)) candidates.push(raw[0]!.toUpperCase() + raw.slice(1));
  for (const c of candidates) {
    const m = tryIt(c);
    if (m) return { kind: 'move', move: toBoardMove(m), san: m.san };
  }
  // A promotion typed without the piece: "e8" / "exd8".
  for (const c of candidates) {
    const m = tryIt(`${c}=Q`);
    if (m) return { kind: 'needsPromotion', from: m.from, to: m.to };
  }
  return { kind: 'invalid' };
}

function toBoardMove(m: { from: string; to: string; promotion?: string }): BoardMove {
  return m.promotion
    ? { from: m.from, to: m.to, promotion: m.promotion as PromotionPiece }
    : { from: m.from, to: m.to };
}

/** Moves the keyboard cursor one square in screen direction, clamped to the board. */
export function moveCursor(square: Square, key: string, orientation: Color): Square {
  let file = square.charCodeAt(0) - 97;
  let rank = Number(square[1]) - 1;
  const flip = orientation === 'black' ? -1 : 1;
  if (key === 'ArrowUp') rank += flip;
  else if (key === 'ArrowDown') rank -= flip;
  else if (key === 'ArrowRight') file += flip;
  else if (key === 'ArrowLeft') file -= flip;
  file = Math.min(7, Math.max(0, file));
  rank = Math.min(7, Math.max(0, rank));
  return `${FILES[file]}${rank + 1}`;
}

/** Where the keyboard cursor starts: the side to move's king, else the middle of its back rank. */
export function initialCursor(chess: Chess | null, orientation: Color): Square {
  if (chess) {
    for (const rank of chess.board()) {
      for (const p of rank) {
        if (p && p.type === 'k' && p.color === chess.turn()) return p.square;
      }
    }
  }
  return orientation === 'white' ? 'e1' : 'e8';
}
