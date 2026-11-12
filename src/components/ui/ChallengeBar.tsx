import type { Puzzle } from '../../types';
import { isBossDay, playerColor, ratingToStars } from './challenge';
import { StarIcon } from './icons';

export type ChallengeBarProps = {
  puzzle: Pick<Puzzle, 'fen' | 'title' | 'rating' | 'date'>;
  className?: string;
};

/**
 * "White to move · Mate in 2 · ★★★☆☆" laid out as two rows so it never wraps awkwardly:
 * the challenge title big on top, side to move + difficulty stars underneath.
 */
export function ChallengeBar({ puzzle, className = '' }: ChallengeBarProps) {
  const color = playerColor(puzzle);
  const stars = ratingToStars(puzzle.rating);
  const boss = isBossDay(puzzle.date);
  const side = color === 'white' ? 'White' : 'Black';
  return (
    <div
      className={`flex flex-col items-center gap-1 text-center ${className}`}
      aria-label={`${side} to move. ${puzzle.title}. Difficulty ${stars} of 5${boss ? '. Boss puzzle' : ''}.`}
      role="group"
    >
      <div className="flex items-center gap-2" aria-hidden="true">
        <span className="font-display text-2xl leading-tight font-bold sm:text-3xl">
          {puzzle.title}
        </span>
        {boss && (
          <span className="-rotate-3 rounded-full bg-pink px-2 py-0.5 text-xs font-extrabold tracking-wider text-on-vivid uppercase">
            Boss
          </span>
        )}
      </div>
      <div
        className="flex items-center gap-2 text-sm font-bold text-muted sm:text-base"
        aria-hidden="true"
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            className={
              'inline-block size-3.5 rounded-full border-2 border-text ' +
              (color === 'white' ? 'bg-surface' : 'bg-text')
            }
          />
          {side} to move
        </span>
        <span className="text-border">●</span>
        <span className="inline-flex items-center gap-0.5">
          {Array.from({ length: 5 }, (_, i) => (
            <StarIcon
              key={i}
              size={16}
              filled
              className={i < stars ? 'text-star' : 'text-star-empty'}
            />
          ))}
        </span>
      </div>
    </div>
  );
}
