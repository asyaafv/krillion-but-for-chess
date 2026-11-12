import { useEffect, useRef } from 'react';
import { useNow } from './hooks';
import { formatHMS, formatSpoken, msUntilNextLocalMidnight } from './time';

export type CountdownProps = {
  /** Called once when local midnight passes (e.g. to load the new puzzle). */
  onElapsed?: () => void;
  /** Override the clock (tests, gallery). */
  now?: Date;
  label?: string;
  className?: string;
};

/** "Next puzzle in 04:12:09", ticking every second until local midnight. */
export function Countdown({
  onElapsed,
  now,
  label = 'Next puzzle in',
  className = '',
}: CountdownProps) {
  const ticking = useNow(1000);
  const ms = msUntilNextLocalMidnight(now ?? ticking);

  // Fire onElapsed when the day rolls over (ms jumps back up to ~24h).
  const prev = useRef(ms);
  useEffect(() => {
    if (ms > prev.current + 1000) onElapsed?.();
    prev.current = ms;
  }, [ms, onElapsed]);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <span className="text-sm font-bold tracking-wide text-muted uppercase">{label}</span>
      <span
        className="font-display text-3xl font-bold tabular-nums"
        role="timer"
        aria-label={`${label} ${formatSpoken(ms)}`}
      >
        {formatHMS(ms)}
      </span>
    </div>
  );
}
