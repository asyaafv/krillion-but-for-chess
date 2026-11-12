import { AnimatePresence, motion } from 'framer-motion';
import { CheckIcon, CrossIcon, StarIcon } from './icons';

import type { ToastData, ToastKind } from './useToast';

const styles: Record<ToastKind, { ring: string; badge: string; icon: React.ReactNode }> = {
  correct: {
    ring: 'border-correct',
    badge: 'bg-correct text-on-vivid',
    icon: <CheckIcon size={18} strokeWidth={3} />,
  },
  brilliant: {
    ring: 'border-accent',
    badge: 'bg-accent text-on-accent',
    icon: <StarIcon size={18} filled />,
  },
  wrong: {
    ring: 'border-wrong',
    badge: 'bg-wrong text-on-vivid',
    icon: <CrossIcon size={18} strokeWidth={3} />,
  },
  info: { ring: 'border-primary', badge: 'bg-primary text-on-primary', icon: null },
};

/**
 * Renders the current toast (at most one) as a bouncy pill near the top of its container.
 * Place it inside a `relative` box (e.g. over the board). Announced politely to screen readers.
 */
export function ToastViewport({ toast }: { toast: ToastData | null }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-3 z-40 flex justify-center"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: -12, scale: 0.6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 520, damping: 22 }}
            className={`flex items-center gap-2 rounded-full border-[3px] bg-surface py-1.5 pr-4 pl-1.5 font-display text-lg font-bold text-text shadow-card ${styles[toast.kind].ring}`}
          >
            {styles[toast.kind].icon && (
              <span
                className={`grid size-7 place-items-center rounded-full ${styles[toast.kind].badge}`}
                aria-hidden="true"
              >
                {styles[toast.kind].icon}
              </span>
            )}
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
