/**
 * Thin wrappers around chess.js so the rest of the engine never deals with its exceptions.
 * Everything here is pure: positions go in as FEN strings and come out as FEN strings.
 */
import { Chess, type Square as ChessSquare } from 'chess.js';
import type { Color, PromotionPiece, Square, UciMove } from '../types';

/** A move split into its parts. `promotion` is set only for pawn promotions. */
export type ParsedMove = { from: Square; to: Square; promotion?: PromotionPiece };

/** A move that was actually played on a board. */
export type PlayedMove = {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
  /** UCI of the move as played, e.g. "e7e8q". */
  uci: UciMove;
  /** Position after the move. */
  fen: string;
  isCheckmate: boolean;
};

const SQUARE_RE = /^[a-h][1-8]$/;
const UCI_RE = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;

/** Splits a UCI move ("e7e8q") into from/to/promotion. Returns undefined if it isn't UCI. */
export function parseUci(uci: UciMove): ParsedMove | undefined {
  const m = UCI_RE.exec(uci.trim().toLowerCase());
  if (!m) return undefined;
  const [, from, to, promotion] = m;
  if (!from || !to) return undefined;
  return promotion ? { from, to, promotion: promotion as PromotionPiece } : { from, to };
}

/** Joins from/to/promotion into UCI. */
export function toUci(move: ParsedMove): UciMove {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

/** Side to move in a FEN ('white' | 'black'), read from its second field. */
export function sideToMove(fen: string): Color {
  return fen.split(/\s+/)[1] === 'b' ? 'black' : 'white';
}

/** Loads a FEN, or returns undefined if chess.js rejects it. */
function load(fen: string): Chess | undefined {
  try {
    return new Chess(fen);
  } catch {
    return undefined;
  }
}

/** True if chess.js accepts the FEN. */
export function isValidFen(fen: string): boolean {
  return load(fen) !== undefined;
}

/**
 * Plays a move on `fen` if it is legal. Returns undefined for anything illegal or malformed.
 *
 * Promotion handling: a pawn move to the last rank without a `promotion` piece promotes to a
 * queen; a `promotion` on a move that isn't a promotion is ignored.
 */
export function tryMove(fen: string, move: ParsedMove): PlayedMove | undefined {
  if (!SQUARE_RE.test(move.from) || !SQUARE_RE.test(move.to)) return undefined;
  const chess = load(fen);
  if (!chess) return undefined;

  const candidates = chess
    .moves({ square: move.from as ChessSquare, verbose: true })
    .filter((m) => m.to === move.to);
  if (candidates.length === 0) return undefined;

  const isPromotion = candidates.some((m) => m.promotion);
  const pick = isPromotion
    ? candidates.find((m) => m.promotion === (move.promotion ?? 'q'))
    : candidates[0];
  if (!pick) return undefined;

  const played = chess.move({ from: pick.from, to: pick.to, promotion: pick.promotion });
  const promotion = played.promotion as PromotionPiece | undefined;
  return {
    from: played.from,
    to: played.to,
    ...(promotion ? { promotion } : {}),
    uci: toUci({ from: played.from, to: played.to, promotion }),
    fen: chess.fen(),
    isCheckmate: chess.isCheckmate(),
  };
}

/** Plays a UCI move on `fen`. Returns undefined if it is malformed or illegal. */
export function tryUci(fen: string, uci: UciMove): PlayedMove | undefined {
  const parsed = parseUci(uci);
  return parsed ? tryMove(fen, parsed) : undefined;
}
