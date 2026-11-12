import { MotionConfig } from 'framer-motion';
import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from './hooks';

/**
 * Wrap the app in this so every Framer Motion animation respects both the in-app
 * "Reduce motion" setting and the OS preference.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const reduce = usePrefersReducedMotion();
  return <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>{children}</MotionConfig>;
}
