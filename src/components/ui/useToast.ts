import { useCallback, useEffect, useRef, useState } from 'react';

export type ToastKind = 'correct' | 'brilliant' | 'wrong' | 'info';
export type ToastData = { id: number; kind: ToastKind; text: string };

/** Default copy for each kind; pass your own text to `show` to override. */
export const TOAST_TEXT: Record<ToastKind, string[]> = {
  correct: ['Nice!', 'Great move!', 'Yes!', 'Spot on!'],
  brilliant: ['Brilliant!', 'Checkmate!', 'Superb!'],
  wrong: ['Not quite', 'Try again', 'Hmm, not that one'],
  info: [''],
};

/**
 * Tiny UI-state helper: `show('correct')` pops a toast and hides it after `duration` ms.
 * Holds no game state; the caller decides when to show what.
 */
export function useToast(duration = 1400) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const counter = useRef(0);
  const show = useCallback(
    (kind: ToastKind, text?: string) => {
      const pool = TOAST_TEXT[kind];
      const pick = text ?? pool[Math.floor(Math.random() * pool.length)] ?? '';
      counter.current += 1;
      setToast({ id: counter.current, kind, text: pick });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setToast(null), duration);
    },
    [duration],
  );
  const hide = useCallback(() => setToast(null), []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { toast, show, hide };
}
