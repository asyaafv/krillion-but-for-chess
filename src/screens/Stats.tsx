import { motion } from 'framer-motion';
import type { Stats as StatsData } from '../types';
import { FlameIcon } from '../components/ui/icons';
import { solvePercent } from './statsMath';

export type Bucket = 0 | 1 | 2 | 'failed';

export type StatsProps = {
  stats: StatsData;
  /** Today's bar, drawn in the brand colour. */
  highlight?: Bucket;
  /** Smaller heading (used inside Results). */
  compact?: boolean;
};

const BUCKETS: { key: Bucket; label: string }[] = [
  { key: 0, label: 'Flawless' },
  { key: 1, label: '1 mistake' },
  { key: 2, label: '2 mistakes' },
  { key: 'failed', label: 'Failed' },
];

function Tile({
  value,
  label,
  icon,
}: {
  value: string | number;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-ui bg-surface-2 px-1 py-3">
      <span className="inline-flex items-center gap-0.5 font-display text-3xl leading-none font-bold tabular-nums">
        {icon}
        {value}
      </span>
      <span className="mt-1 text-xs leading-tight font-bold text-muted sm:text-sm">{label}</span>
    </div>
  );
}

/** Played / solve % / streaks + a histogram of mistakes. Content only; wrap in Modal. */
export function Stats({ stats, highlight, compact }: StatsProps) {
  const counts = BUCKETS.map((b) => stats.histogram[b.key]);
  const max = Math.max(1, ...counts);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-4 gap-2">
        <Tile value={stats.played} label="Played" />
        <Tile value={solvePercent(stats)} label="Solve %" />
        <Tile
          value={stats.currentStreak}
          label="Streak"
          icon={
            stats.currentStreak > 0 ? <FlameIcon size={22} className="text-accent" /> : undefined
          }
        />
        <Tile value={stats.maxStreak} label="Best streak" />
      </div>

      <div>
        <h3 className={`mb-2 font-bold ${compact ? 'text-base' : 'text-lg'}`}>Mistakes</h3>
        {stats.played === 0 ? (
          <p className="text-muted">Solve your first puzzle to see your chart here.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {BUCKETS.map((b, i) => {
              const n = counts[i] ?? 0;
              const on = highlight === b.key;
              return (
                <li key={String(b.key)} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 text-sm font-bold text-muted">{b.label}</span>
                  <span className="flex min-w-0 flex-1">
                    <motion.span
                      className={
                        'flex h-7 min-w-8 items-center justify-end rounded-[8px] px-2 text-sm font-extrabold tabular-nums ' +
                        (on ? 'bg-primary text-on-primary' : 'bg-surface-2 text-text')
                      }
                      initial={{ width: 0 }}
                      animate={{ width: `${(n / max) * 100}%` }}
                      transition={{ duration: 0.6, delay: 0.1 + i * 0.06, ease: 'easeOut' }}
                      aria-label={`${b.label}: ${n}${on ? ' (today)' : ''}`}
                    >
                      {n}
                    </motion.span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
