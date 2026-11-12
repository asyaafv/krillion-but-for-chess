/**
 * Lichess theme helpers: the "main theme" used to spread motifs across days (PLAN.md §4),
 * and the challenge title shown above the board.
 */
import { Chess, type Color as ChessColor } from 'chess.js';

/**
 * Motifs in priority order: the first one a puzzle has is its main theme. Specific tactics
 * come before broad tags (sacrifice, attack, game phase) so they spread out properly.
 */
export const MOTIF_PRIORITY = [
  'mate',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'doubleCheck',
  'deflection',
  'attraction',
  'interference',
  'clearance',
  'xRayAttack',
  'intermezzo',
  'capturingDefender',
  'trappedPiece',
  'hangingPiece',
  'promotion',
  'underPromotion',
  'zugzwang',
  'quietMove',
  'defensiveMove',
  'sacrifice',
  'advancedPawn',
  'exposedKing',
  'kingsideAttack',
  'queensideAttack',
  'endgame',
  'middlegame',
  'opening',
] as const;

export function isMate(themes: readonly string[]): boolean {
  return themes.some((t) => t === 'mate' || /^mateIn\d$/.test(t));
}

/** The motif used for "no same theme two days in a row". */
export function mainTheme(themes: readonly string[]): string {
  if (isMate(themes)) return 'mate';
  return MOTIF_PRIORITY.find((t) => themes.includes(t)) ?? 'other';
}

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

type Material = { balance: number; ownQueens: number; oppQueens: number };

function material(chess: Chess, player: ChessColor): Material {
  let balance = 0;
  let ownQueens = 0;
  let oppQueens = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const own = sq.color === player;
      balance += (own ? 1 : -1) * (VALUES[sq.type] ?? 0);
      if (sq.type === 'q') {
        if (own) ownQueens++;
        else oppQueens++;
      }
    }
  }
  return { balance, ownQueens, oppQueens };
}

function playUci(chess: Chess, uci: string): void {
  chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
}

/**
 * Challenge title: "Mate in N" for mates; otherwise based on the material the player wins by
 * the end of the line, judged pessimistically (we let the opponent make its best immediate
 * capture after the last move, since lines often end on a capture that can be recaptured).
 */
export function titleFor(fen: string, moves: readonly string[], themes: readonly string[]): string {
  const playerMoves = moves.length / 2;
  if (isMate(themes)) {
    const tag = themes.find((t) => /^mateIn\d$/.test(t));
    return `Mate in ${tag ? tag.slice(6) : playerMoves}`;
  }

  const chess = new Chess(fen);
  playUci(chess, moves[0]!);
  const player = chess.turn();
  const start = material(chess, player);
  for (const uci of moves.slice(1)) playUci(chess, uci);

  let end = material(chess, player);
  for (const reply of chess.moves({ verbose: true })) {
    if (!reply.captured) continue;
    chess.move(reply);
    const after = material(chess, player);
    chess.undo();
    if (after.balance < end.balance) end = after;
  }

  const gain = end.balance - start.balance;
  // Promoting to a queen is not "winning the queen": only count queens the opponent lost.
  const queensWon = start.oppQueens - end.oppQueens - Math.max(0, start.ownQueens - end.ownQueens);
  if (queensWon > 0 && gain >= 4) return 'Win the queen';
  if (gain >= 2) return 'Win material';
  if (themes.includes('equality')) return 'Save the game';
  return 'Find the best move';
}
