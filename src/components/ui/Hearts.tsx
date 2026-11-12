import { AnimatePresence, motion } from 'framer-motion';
import { MAX_LIVES } from '../../config';
import { HEART_FULL, HEART_LEFT, HEART_RIGHT } from './icons';

export type HeartsProps = {
  /** Hearts still available (0..max). */
  lives: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

const px = { sm: 20, md: 28, lg: 36 };

/**
 * Row of hearts. When `lives` drops, the lost heart cracks in two halves that fall away,
 * leaving an empty outline behind. Never colour-only: the label reads "2 of 3 lives left".
 */
export function Hearts({ lives, max = MAX_LIVES, size = 'md', className = '' }: HeartsProps) {
  const s = px[size];
  return (
    <div
      className={`flex items-center gap-1 ${className}`}
      role="img"
      aria-label={`${lives} of ${max} ${max === 1 ? 'life' : 'lives'} left`}
    >
      {Array.from({ length: max }, (_, i) => (
        <Heart key={i} full={i < lives} size={s} />
      ))}
    </div>
  );
}

function Heart({ full, size }: { full: boolean; size: number }) {
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      {/* Empty outline always underneath. */}
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className="absolute inset-0"
        aria-hidden="true"
      >
        <path
          d={HEART_FULL}
          fill="var(--color-heart-empty)"
          stroke="var(--color-heart-empty)"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </svg>
      <AnimatePresence initial={false}>
        {full && (
          <motion.svg
            key="full"
            viewBox="0 0 24 24"
            width={size}
            height={size}
            className="absolute inset-0 overflow-visible"
            aria-hidden="true"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 18 }}
          >
            <HeartHalf d={HEART_LEFT} dir={-1} />
            <HeartHalf d={HEART_RIGHT} dir={1} />
          </motion.svg>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Each half shakes, then tilts and drops away on exit (the "crack"). */
function HeartHalf({ d, dir }: { d: string; dir: -1 | 1 }) {
  return (
    <motion.path
      d={d}
      fill="var(--color-heart)"
      stroke="var(--color-heart)"
      strokeWidth={1}
      strokeLinejoin="round"
      style={{ transformBox: 'fill-box', transformOrigin: dir < 0 ? '100% 100%' : '0% 100%' }}
      exit={{
        x: [0, -1.5, 1.5, -1, dir * 3, dir * 6],
        y: [0, 0, 0, 0, 2, 14],
        rotate: [0, 0, 0, 0, dir * 18, dir * 40],
        opacity: [1, 1, 1, 1, 1, 0],
        transition: { duration: 0.75, times: [0, 0.1, 0.2, 0.3, 0.5, 1], ease: 'easeIn' },
      }}
    />
  );
}
