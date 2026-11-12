import { useEffect, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { MAX_LIVES, MAX_PLAYER_MOVES } from '../config';
import { Button } from '../components/ui/Button';
import { Hearts } from '../components/ui/Hearts';
import { usePrefersReducedMotion } from '../components/ui/hooks';
import { ProgressDots } from '../components/ui/ProgressDots';

export type HowToPlayProps = {
  /** "Let's play!" button. Omit to hide it (e.g. when the modal's close button is enough). */
  onPlay?: () => void;
};

// Tiny example: a back-rank mate. Loops "before" → "after".
const BEFORE = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
const AFTER = 'R5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1';

function MiniExample() {
  const reduce = usePrefersReducedMotion();
  const [solved, setSolved] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setSolved((s) => !s), 1800);
    return () => window.clearInterval(id);
  }, [reduce]);
  const showSolved = reduce || solved;

  return (
    <figure className="flex flex-col items-center gap-2">
      <div
        className="relative w-44 overflow-hidden rounded-ui-sm border-4 border-[var(--board-frame)] shadow-pop"
        aria-hidden="true"
      >
        <Chessboard
          options={{
            id: 'how-to-play',
            position: showSolved ? AFTER : BEFORE,
            allowDragging: false,
            showNotation: false,
            animationDurationInMs: 450,
            lightSquareStyle: { backgroundColor: 'var(--sq-light)' },
            darkSquareStyle: { backgroundColor: 'var(--sq-dark)' },
            squareStyles: showSolved
              ? {
                  a1: { backgroundColor: 'var(--sq-last-move)' },
                  a8: {
                    boxShadow: 'inset 0 0 0 4px var(--color-correct)',
                    backgroundColor: 'var(--sq-last-move)',
                  },
                }
              : {},
          }}
        />
      </div>
      <figcaption className="text-sm font-bold text-muted">
        White to move · Mate in 1 → <span className="text-correct-ink">Ra8#</span>
      </figcaption>
    </figure>
  );
}

function Rule({ art, children }: { art: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-ui bg-surface-2 p-3">
      <span className="grid w-20 shrink-0 place-items-center">{art}</span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** Rules in four friendly cards plus an animated mini board. Content only; wrap it in a Modal. */
export function HowToPlay({ onPlay }: HowToPlayProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">
        Find the <strong>best move</strong> in today's position. Same puzzle for everyone, a new one
        every day.
      </p>
      <MiniExample />
      <ul className="flex flex-col gap-2">
        <Rule
          art={
            <span className="font-display text-3xl" aria-hidden="true">
              👆
            </span>
          }
        >
          <strong>Tap a piece, then a square</strong> (or drag it). The board shows where it can go.
        </Rule>
        <Rule art={<Hearts lives={MAX_LIVES - 1} size="sm" />}>
          You have <strong>{MAX_LIVES} hearts</strong>. A wrong move costs one. Lose them all and
          we'll show you the answer.
        </Rule>
        <Rule art={<ProgressDots attempts={['correct']} total={3} />}>
          Some puzzles take <strong>up to {MAX_PLAYER_MOVES} moves</strong>. Your opponent replies
          automatically; each dot is one of your moves.
        </Rule>
        <Rule
          art={
            <span className="font-display text-3xl" aria-hidden="true">
              🔥
            </span>
          }
        >
          Easy on Monday, a <strong>boss puzzle</strong> on Sunday. Solve daily to grow your streak,
          then share your result!
        </Rule>
      </ul>
      {onPlay && (
        <Button size="lg" fullWidth onClick={onPlay}>
          Let's play!
        </Button>
      )}
    </div>
  );
}
