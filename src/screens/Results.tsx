import { motion } from 'framer-motion';
import { MAX_LIVES } from '../config';
import type { MoveResult, Puzzle, Stats as StatsData } from '../types';
import { Button } from '../components/ui/Button';
import { Countdown } from '../components/ui/Countdown';
import { Hearts } from '../components/ui/Hearts';
import {
  CheckIcon,
  CrossIcon,
  ExternalIcon,
  EyeIcon,
  FlameIcon,
  ShareIcon,
} from '../components/ui/icons';
import { Stats } from './Stats';

export type ResultsProps = {
  outcome: 'solved' | 'failed';
  puzzle: Pick<Puzzle, 'number' | 'title' | 'gameUrl'>;
  /** GameState.attempts, in order (drives the grid, same as the share text). */
  attempts: readonly MoveResult[];
  livesLeft: number;
  maxLives?: number;
  /** Current streak after today's result. */
  streak?: number;
  /** Optional: show the full stats block below. */
  stats?: StatsData;
  onShare: () => void;
  /** Feedback after sharing: button reads "Copied!" / "Shared!". */
  shareStatus?: 'idle' | 'copied' | 'shared' | 'error';
  /** Fired at local midnight (load the new puzzle). */
  onNextPuzzle?: () => void;
};

const tile: Record<MoveResult, { cls: string; icon: React.ReactNode; label: string }> = {
  correct: { cls: 'bg-correct', icon: <CheckIcon size={20} strokeWidth={3.2} />, label: 'correct' },
  wrong: { cls: 'bg-wrong', icon: <CrossIcon size={20} strokeWidth={3.2} />, label: 'wrong' },
  revealed: {
    cls: 'bg-revealed',
    icon: <EyeIcon size={20} strokeWidth={2.6} />,
    label: 'revealed',
  },
};

/** The attempts grid: one tile per try, like the share text (🟩 🟥 ⬛), but with icons too. */
export function AttemptsGrid({ attempts }: { attempts: readonly MoveResult[] }) {
  return (
    <ol className="flex flex-wrap justify-center gap-1.5" aria-label="Your moves">
      {attempts.map((a, i) => (
        <motion.li
          key={i}
          className={`grid size-10 list-none place-items-center rounded-[10px] text-on-vivid shadow-pop ${tile[a].cls}`}
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15 + i * 0.08, type: 'spring', stiffness: 500, damping: 18 }}
          aria-label={`Move ${i + 1}: ${tile[a].label}`}
        >
          {tile[a].icon}
        </motion.li>
      ))}
    </ol>
  );
}

function headline(outcome: ResultsProps['outcome'], mistakes: number) {
  if (outcome === 'failed')
    return { title: 'So close!', sub: "Here's how it goes. Try again tomorrow!" };
  if (mistakes === 0) return { title: 'Flawless!', sub: 'Solved without a single mistake.' };
  if (mistakes === 1) return { title: 'Solved!', sub: 'Solved with 1 mistake.' };
  return { title: 'Phew, solved!', sub: `Solved with ${mistakes} mistakes.` };
}

const shareText = { idle: 'Share', copied: 'Copied!', shared: 'Shared!', error: 'Try again' };

/** Solved / failed summary with share, countdown and Lichess link. Content only; wrap in Modal. */
export function Results({
  outcome,
  puzzle,
  attempts,
  livesLeft,
  maxLives = MAX_LIVES,
  streak,
  stats,
  onShare,
  shareStatus = 'idle',
  onNextPuzzle,
}: ResultsProps) {
  const mistakes = attempts.filter((a) => a === 'wrong').length;
  const { title, sub } = headline(outcome, mistakes);
  const solved = outcome === 'solved';
  const bucket = solved ? (Math.min(mistakes, 2) as 0 | 1 | 2) : 'failed';

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <div className="flex flex-col items-center gap-1">
        <motion.div
          className={`grid size-16 place-items-center rounded-full text-on-vivid shadow-pop ${solved ? 'bg-correct' : 'bg-revealed'}`}
          initial={{ scale: 0.3, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 12 }}
          aria-hidden="true"
        >
          {solved ? (
            <CheckIcon size={36} strokeWidth={3.4} />
          ) : (
            <EyeIcon size={34} strokeWidth={2.6} />
          )}
        </motion.div>
        <p className="font-display text-3xl font-bold">{title}</p>
        <p className="text-muted">
          #{puzzle.number} · {puzzle.title} — {sub}
        </p>
      </div>

      <div className="flex flex-col items-center gap-3">
        <AttemptsGrid attempts={attempts} />
        <div className="flex items-center gap-4">
          <Hearts lives={livesLeft} max={maxLives} size="sm" />
          {streak !== undefined && streak > 0 && (
            <span className="inline-flex items-center gap-1 font-bold">
              <FlameIcon size={20} className="text-accent" />
              <span>
                {streak} day{streak === 1 ? '' : 's'} streak
              </span>
            </span>
          )}
        </div>
      </div>

      <Button
        size="lg"
        variant={shareStatus === 'copied' || shareStatus === 'shared' ? 'accent' : 'primary'}
        fullWidth
        className="max-w-xs"
        icon={shareStatus === 'copied' || shareStatus === 'shared' ? <CheckIcon /> : <ShareIcon />}
        onClick={onShare}
      >
        <span aria-live="polite">{shareText[shareStatus]}</span>
      </Button>

      <Countdown onElapsed={onNextPuzzle} />

      {puzzle.gameUrl && (
        <a
          href={puzzle.gameUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-bold text-primary underline decoration-2 underline-offset-4 hover:decoration-4"
        >
          See the original game on Lichess
          <ExternalIcon size={16} />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}

      {stats && (
        <div className="w-full border-t-2 border-border pt-4 text-left">
          <Stats stats={stats} highlight={bucket} compact />
        </div>
      )}
    </div>
  );
}
