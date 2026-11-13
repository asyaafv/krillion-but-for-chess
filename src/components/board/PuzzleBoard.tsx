import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Chessboard, type ChessboardOptions } from 'react-chessboard';
import { TIMINGS } from '../../config';
import type { PromotionPiece, PuzzleBoardProps, Square } from '../../types';
import {
  applyMove,
  initialCursor,
  isOwnPiece,
  legalTargets,
  loadChess,
  moveCursor,
  parseTypedMove,
  pieceName,
  previewPlacement,
  turnColor,
  type BoardMove,
} from './chessHelpers';
import { PromotionPicker } from './PromotionPicker';
import { useReducedMotion } from './useReducedMotion';
import './board.css';

/** The wrapper react-chessboard (dnd-kit) puts around every piece. */
const DRAGGABLE = '[aria-roledescription="draggable"]';
/** Piece slide duration. */
const ANIM_MS = 220;
/** If the engine neither moves on nor says "wrong" after a reported move, undo it after this. */
const PENDING_FALLBACK_MS = TIMINGS.wrongFeedback + 1200;

const SHAKE: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-10px) rotate(-0.6deg)' },
  { transform: 'translateX(9px) rotate(0.5deg)' },
  { transform: 'translateX(-7px)' },
  { transform: 'translateX(5px)' },
  { transform: 'translateX(-2px)' },
  { transform: 'translateX(0)' },
];
const POP: Keyframe[] = [
  { transform: 'scale(1)' },
  { transform: 'scale(1.28)', offset: 0.4 },
  { transform: 'scale(0.94)', offset: 0.7 },
  { transform: 'scale(1)' },
];

/** The move the board just reported, shown until the engine answers (new fen or "wrong"). */
type Pending = {
  baseFen: string;
  displayFen: string;
  move: BoardMove;
  feedbackAtBefore: number | undefined;
};
type PromotionRequest = { baseFen: string; from: Square; to: Square };

export type PuzzleBoardComponentProps = PuzzleBoardProps & {
  /** Extra classes for the outer wrapper (layout only). */
  className?: string;
};

/**
 * The puzzle board. Shows `fen`, lets the player try a move (drag, tap-tap, keyboard or typed),
 * and reports legal attempts through `onMove`. It never judges a move: the engine answers by
 * changing `fen` (correct) or sending `feedback.kind === 'wrong'` (the piece then snaps back
 * after TIMINGS.wrongFeedback).
 *
 * Sizing: fills its container's width, capped by `--pb-max-size` (640px) and by the viewport
 * height minus `--pb-reserved-height` (the space the rest of the screen needs).
 */
export function PuzzleBoard({
  fen,
  orientation,
  interactive,
  lastMove,
  feedback,
  showCoordinates = true,
  onMove,
  className,
}: PuzzleBoardComponentProps) {
  const boardId = `pb${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const reduced = useReducedMotion();
  const chess = useMemo(() => loadChess(fen), [fen]);

  const [selection, setSelection] = useState<{ fen: string; square: Square } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [promo, setPromo] = useState<PromotionRequest | null>(null);
  const [cursor, setCursor] = useState<Square | null>(null);
  const [keyboardMode, setKeyboardMode] = useState(false);
  const [focused, setFocused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [typingOpen, setTypingOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState('');
  // Feedback that was already there when the board mounted isn't replayed.
  const [mountFeedbackAt] = useState(feedback?.at);

  // A new position wipes local move state, so it can't come back if the same FEN shows up again.
  const [seenFen, setSeenFen] = useState(fen);
  if (seenFen !== fen) {
    setSeenFen(fen);
    setPending(null);
    setPromo(null);
    setSelection(null);
  }

  const boardRef = useRef<HTMLDivElement>(null);
  const typeInputRef = useRef<HTMLInputElement>(null);
  const lastDropRef = useRef<{ square: string | null; time: number } | null>(null);

  const activePending = pending && pending.baseFen === fen ? pending : null;
  const activePromo = promo && promo.baseFen === fen && interactive ? promo : null;
  const locked = !interactive || !chess || !!activePending || !!activePromo;
  const selected = !locked && selection?.fen === fen ? selection.square : null;
  const targets = useMemo(
    () => (selected && chess ? legalTargets(chess, selected) : []),
    [selected, chess],
  );

  const freshFeedback = feedback && feedback.at !== mountFeedbackAt ? feedback : undefined;
  const feedbackAt = freshFeedback?.at;
  const feedbackKind = freshFeedback?.kind;
  const feedbackSquare = freshFeedback?.square;

  const displayPosition = activePromo
    ? previewPlacement(fen, activePromo.from, activePromo.to)
    : activePending
      ? activePending.displayFen
      : fen;
  const shownLastMove = activePromo ?? activePending?.move ?? lastMove;

  // Undo the shown move: shortly after a "wrong" answer, or as a fallback if no answer comes.
  useEffect(() => {
    if (!activePending) return;
    const wrong = feedbackKind === 'wrong' && feedbackAt !== activePending.feedbackAtBefore;
    const id = setTimeout(
      () => setPending((p) => (p === activePending ? null : p)),
      wrong ? TIMINGS.wrongFeedback : PENDING_FALLBACK_MS,
    );
    return () => clearTimeout(id);
  }, [activePending, feedbackAt, feedbackKind]);

  // react-chessboard puts dnd-kit's attributes on every piece: role="button", tabindex="0" and no
  // name, so screen readers hear ~30 unnamed buttons and Tab stops on each piece. The board itself
  // (role="application" + arrow-key cursor + live announcements) is the keyboard and screen-reader
  // surface, so take the pieces out of the tab order and the accessibility tree. Pointer drag and
  // tap don't depend on either. Pieces remount as they move, so keep re-applying it.
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const hidePieces = () => {
      for (const el of board.querySelectorAll(DRAGGABLE)) {
        if (el.getAttribute('tabindex') !== '-1') el.setAttribute('tabindex', '-1');
        if (el.getAttribute('aria-hidden') !== 'true') el.setAttribute('aria-hidden', 'true');
      }
    };
    hidePieces();
    const observer = new MutationObserver(hidePieces);
    observer.observe(board, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['tabindex', 'aria-hidden'],
    });
    return () => observer.disconnect();
  }, []);

  // Board shake (wrong) and piece pop (correct). Re-runs for every new feedback timestamp.
  useEffect(() => {
    if (feedbackAt === undefined || reduced) return;
    const board = boardRef.current;
    if (!board) return;
    if (feedbackKind === 'wrong') {
      board.animate?.(SHAKE, { duration: 420, easing: 'ease-in-out' });
      return;
    }
    const id = setTimeout(() => {
      const piece = board.querySelector(`[data-square="${feedbackSquare}"] [data-piece]`);
      piece?.animate?.(POP, { duration: 420, easing: 'ease-out' });
    }, ANIM_MS);
    return () => clearTimeout(id);
  }, [feedbackAt, feedbackKind, feedbackSquare, reduced]);

  const announce = (text: string) => setAnnouncement(text);

  function commitMove(move: BoardMove): boolean {
    const result = applyMove(fen, move);
    if (!result) return false;
    setPending({ baseFen: fen, displayFen: result.after, move, feedbackAtBefore: feedback?.at });
    setSelection(null);
    setPromo(null);
    announce(`You played ${result.san}.`);
    onMove(move);
    return true;
  }

  /** Tries from→to. Returns true if the move was taken (reported, or waiting for a promotion). */
  function attemptMove(from: Square, to: Square): boolean {
    if (locked || !chess) return false;
    const target = legalTargets(chess, from).find((t) => t.to === to);
    if (!target) return false;
    if (target.promotion) {
      setPromo({ baseFen: fen, from, to });
      setSelection(null);
      announce('Choose a piece to promote to.');
      return true;
    }
    return commitMove({ from, to });
  }

  function pickPromotion(piece: PromotionPiece) {
    if (!activePromo) return;
    commitMove({ from: activePromo.from, to: activePromo.to, promotion: piece });
    boardRef.current?.focus({ preventScroll: true });
  }

  function cancelPromotion() {
    setPromo(null);
    announce('Promotion cancelled.');
    boardRef.current?.focus({ preventScroll: true });
  }

  function select(square: Square) {
    if (!chess) return;
    setSelection({ fen, square });
    const piece = chess.get(square as never);
    const count = legalTargets(chess, square).length;
    announce(
      `${pieceName(piece?.type ?? '')} on ${square} selected, ${count} legal move${count === 1 ? '' : 's'}.`,
    );
  }

  /** Tap / click / Enter on a square. */
  function activateSquare(square: Square) {
    if (locked || !chess) return;
    if (selected) {
      if (square === selected) {
        setSelection(null);
        return;
      }
      if (attemptMove(selected, square)) return;
      if (isOwnPiece(chess, square)) {
        select(square);
        return;
      }
      setSelection(null);
      return;
    }
    if (isOwnPiece(chess, square)) select(square);
  }

  function describeSquare(square: Square): string {
    const piece = chess?.get(square as never);
    const what = piece
      ? `${piece.color === 'w' ? 'white' : 'black'} ${pieceName(piece.type)}`
      : 'empty';
    const target = targets.find((t) => t.to === square);
    return `${square}, ${what}${target ? ', legal move' : ''}`;
  }

  function onBoardKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    const start = cursor ?? initialCursor(chess, orientation);
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      setKeyboardMode(true);
      const next = cursor ? moveCursor(start, e.key, orientation) : start;
      setCursor(next);
      announce(describeSquare(next));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setKeyboardMode(true);
      setCursor(start);
      activateSquare(start);
    } else if (e.key === 'Escape' && selected) {
      e.preventDefault();
      setSelection(null);
      announce('Selection cleared.');
    }
  }

  function onTypedSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (locked) return;
    const parsed = parseTypedMove(fen, typed);
    if (parsed.kind === 'invalid') {
      setTypedError(`“${typed.trim()}” isn't a legal move here.`);
      return;
    }
    setTyped('');
    setTypedError('');
    if (parsed.kind === 'needsPromotion') {
      setPromo({ baseFen: fen, from: parsed.from, to: parsed.to });
      announce('Choose a piece to promote to.');
    } else {
      commitMove(parsed.move);
    }
  }

  const feedbackFx = (square: Square): ReactNode =>
    feedbackSquare === square && feedbackKind ? (
      <span
        key={feedbackAt}
        className={`pb-fx pb-fx--${feedbackKind}`}
        data-feedback={feedbackKind}
      >
        <span className="pb-fx-badge" aria-hidden="true">
          {feedbackKind === 'correct' ? '✓' : '✕'}
        </span>
      </span>
    ) : null;

  const showCursor = keyboardMode && focused && cursor;

  const renderSquare: ChessboardOptions['squareRenderer'] = ({ square, children }) => {
    const target = targets.find((t) => t.to === square);
    const isLast = shownLastMove && (square === shownLastMove.from || square === shownLastMove.to);
    return (
      <div className="pb-sq">
        {isLast ? <span className="pb-hl pb-hl--last" data-highlight="last-move" /> : null}
        {square === selected ? (
          <span className="pb-hl pb-hl--selected" data-highlight="selected" />
        ) : null}
        {feedbackFx(square)}
        <div className="pb-piece-slot">{children}</div>
        {target ? (
          <span
            className={target.capture ? 'pb-ring' : 'pb-dot'}
            data-highlight={target.capture ? 'capture' : 'legal'}
          />
        ) : null}
        {showCursor && square === cursor ? (
          <span className="pb-cursor" data-highlight="cursor" />
        ) : null}
      </div>
    );
  };

  const notationStyle = {
    fontSize: 'clamp(9px, 2.2vw, 13px)',
    fontWeight: 800,
    fontFamily: 'var(--font-body)',
    zIndex: 3,
    pointerEvents: 'none' as const,
  };

  const options: ChessboardOptions = {
    id: boardId,
    position: displayPosition,
    boardOrientation: orientation,
    showNotation: showCoordinates,
    showAnimations: !reduced,
    animationDurationInMs: ANIM_MS,
    allowDragging: !locked,
    allowDragOffBoard: false,
    allowDrawingArrows: false,
    dragActivationDistance: 6,
    boardStyle: { borderRadius: 'var(--radius)', overflow: 'hidden' },
    lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
    darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
    dropSquareStyle: { boxShadow: 'inset 0 0 0 4px var(--sq-selected)' },
    // Ink tokens come from workstream D; fall back to the opposite square color until they land.
    lightSquareNotationStyle: { color: 'var(--sq-light-ink, var(--sq-dark))' },
    darkSquareNotationStyle: { color: 'var(--sq-dark-ink, var(--sq-light))' },
    alphaNotationStyle: { ...notationStyle, bottom: 1, right: 3 },
    numericNotationStyle: { ...notationStyle, top: 1, left: 3 },
    draggingPieceStyle: { transform: 'scale(1.18)' },
    draggingPieceGhostStyle: { opacity: 0.35 },
    canDragPiece: ({ square }) => !locked && !!chess && !!square && isOwnPiece(chess, square),
    onPieceDrag: ({ square }) => {
      if (square && chess && !locked) select(square);
    },
    onPieceDrop: ({ sourceSquare, targetSquare }) => {
      lastDropRef.current = { square: targetSquare, time: Date.now() };
      if (!targetSquare || targetSquare === sourceSquare) return false;
      const taken = attemptMove(sourceSquare, targetSquare);
      if (!taken) setSelection(null);
      return taken;
    },
    onSquareClick: ({ square }) => {
      // A drag released on its own square also fires a click: don't let it undo the selection.
      const drop = lastDropRef.current;
      if (drop && drop.square === square && Date.now() - drop.time < 300) return;
      setKeyboardMode(false);
      setCursor(square);
      activateSquare(square);
    },
    squareRenderer: renderSquare,
  };

  const side = chess ? turnColor(chess) : orientation;

  return (
    <div
      className={['pb-root', reduced ? 'pb-reduced' : '', className ?? ''].join(' ').trim()}
      data-interactive={interactive && !locked ? 'true' : 'false'}
    >
      <div
        ref={boardRef}
        className="pb-board"
        tabIndex={0}
        role="application"
        aria-roledescription="chess board"
        aria-label={`Chess board, ${side} to move. Arrow keys move the cursor, Enter picks up and places a piece.`}
        onKeyDown={onBoardKeyDown}
        onPointerDown={() => setKeyboardMode(false)}
        onFocus={(e) => {
          // Clicking a piece focuses it (tabindex -1); keep focus on the board instead.
          if (e.target !== e.currentTarget && e.target.matches(DRAGGABLE)) {
            e.currentTarget.focus({ preventScroll: true });
            return;
          }
          if (e.target === e.currentTarget) setFocused(true);
        }}
        onBlur={(e) => {
          if (e.target === e.currentTarget) setFocused(false);
        }}
      >
        <Chessboard options={options} />
        {activePromo ? (
          <PromotionPicker color={side} onPick={pickPromotion} onCancel={cancelPromotion} />
        ) : null}
      </div>

      <div className="pb-type">
        {typingOpen ? (
          <form className="pb-type-form" onSubmit={onTypedSubmit}>
            <label htmlFor={`${boardId}-type`} className="pb-sr-only">
              Type a move
            </label>
            <input
              ref={typeInputRef}
              id={`${boardId}-type`}
              className="pb-type-input"
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setTypedError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setTypingOpen(false);
              }}
              placeholder="Type a move, e.g. Nf3"
              disabled={!interactive}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              aria-invalid={typedError ? true : undefined}
              aria-describedby={typedError ? `${boardId}-type-error` : undefined}
            />
            <button type="submit" className="pb-type-submit" disabled={locked || !typed.trim()}>
              Play
            </button>
            <button
              type="button"
              className="pb-type-close"
              aria-label="Close move input"
              onClick={() => setTypingOpen(false)}
            >
              ✕
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="pb-type-toggle"
            onClick={() => {
              setTypingOpen(true);
              requestAnimationFrame(() => typeInputRef.current?.focus());
            }}
          >
            <span aria-hidden="true">⌨</span> Type a move
          </button>
        )}
        {typedError ? (
          <p id={`${boardId}-type-error`} className="pb-type-error" role="alert">
            {typedError}
          </p>
        ) : null}
      </div>

      <div className="pb-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
