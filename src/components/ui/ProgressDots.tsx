import { motion } from 'framer-motion';
import type { MoveResult } from '../../types';
import { CheckIcon, EyeIcon } from './icons';
import { movesFromAttempts, type MoveDotState } from './progress';

export type ProgressDotsProps = {
  /** The attempt log (GameState.attempts). */
  attempts: readonly MoveResult[];
  /** Number of player moves in the puzzle. */
  total: number;
  /** Puzzle over (solved/failed): no "current" dot. */
  finished?: boolean;
  className?: string;
};

const fill: Record<MoveDotState, string> = {
  correct: 'bg-correct border-correct text-on-vivid',
  revealed: 'bg-revealed border-revealed text-on-vivid',
  current: 'bg-surface border-primary ui-pulse',
  upcoming: 'bg-surface-2 border-border',
};

/** One dot per player move: ✓ solved, 👁 revealed, pulsing ring = your move now. */
export function ProgressDots({ attempts, total, finished, className = '' }: ProgressDotsProps) {
  const dots = movesFromAttempts(attempts, total, finished);
  const done = dots.filter((d) => d.state === 'correct' || d.state === 'revealed').length;
  return (
    <ol
      className={`flex items-center gap-1.5 ${className}`}
      aria-label={`Move ${Math.min(done + 1, total)} of ${total}`}
    >
      {dots.map((d, i) => (
        <li key={i} className="list-none">
          <motion.span
            className={`grid size-6 place-items-center rounded-full border-[3px] ${fill[d.state]}`}
            initial={false}
            animate={
              d.state === 'correct' || d.state === 'revealed' ? { scale: [1.35, 1] } : { scale: 1 }
            }
            transition={{ type: 'spring', stiffness: 500, damping: 15 }}
            aria-label={`Move ${i + 1}: ${d.state}${d.mistakes ? `, ${d.mistakes} mistake${d.mistakes > 1 ? 's' : ''}` : ''}`}
            role="img"
          >
            {d.state === 'correct' && <CheckIcon size={14} strokeWidth={3.5} />}
            {d.state === 'revealed' && <EyeIcon size={14} strokeWidth={2.6} />}
          </motion.span>
        </li>
      ))}
    </ol>
  );
}
