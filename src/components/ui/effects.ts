import confetti from 'canvas-confetti';
import { prefersReducedMotionNow } from './hooks';

/** Read a theme token so confetti matches the palette (no hard-coded colors). */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Win celebration: two bursts of confetti from the bottom corners plus a pop in the middle.
 * With reduced motion we skip the confetti entirely (the results sheet still says "Solved!").
 */
export function celebrate(): void {
  if (typeof window === 'undefined' || prefersReducedMotionNow()) return;
  const colors = [
    '--color-primary',
    '--color-accent',
    '--color-pink',
    '--color-correct',
    '--sq-dark',
  ]
    .map(token)
    .filter(Boolean);
  const base = { colors, disableForReducedMotion: true, zIndex: 70, ticks: 220 } as const;
  const shoot = (x: number, angle: number) =>
    confetti({
      ...base,
      particleCount: 70,
      spread: 70,
      startVelocity: 55,
      angle,
      origin: { x, y: 1 },
    });
  shoot(0.1, 60);
  shoot(0.9, 120);
  window.setTimeout(() => {
    confetti({
      ...base,
      particleCount: 90,
      spread: 120,
      startVelocity: 35,
      scalar: 1.1,
      shapes: ['circle', 'square', 'star'],
      origin: { x: 0.5, y: 0.45 },
    });
  }, 250);
}

let flashTimer: number | undefined;

/**
 * Brief warm tint over the whole page after a wrong move (see styles/effects.css).
 * Safe to call repeatedly; each call restarts the flash.
 */
export function flashWrong(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  delete root.dataset.flash;
  // Force a style flush so the animation restarts on rapid repeat calls.
  void root.offsetWidth;
  root.dataset.flash = 'wrong';
  window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    delete root.dataset.flash;
  }, 750);
}

/** Short buzz on supporting phones (Android; iOS Safari ignores it). Skipped with reduced motion. */
export function vibrateWrong(): void {
  if (prefersReducedMotionNow()) return;
  navigator.vibrate?.([40, 30, 60]);
}
