import { useCallback, useEffect, useState } from 'react';
import { getLocalDateString, getPuzzleForDate } from '../lib/puzzles';
import type { Puzzle } from '../types';

export type DailyPuzzle =
  | { status: 'loading'; date: string }
  | { status: 'ready'; date: string; puzzle: Puzzle }
  | { status: 'error'; date: string; error: unknown };

/**
 * Loads the puzzle for a local date (today by default). `setDate` switches days (midnight
 * rollover); `retry` re-fetches after an error. Stale responses are ignored.
 */
export function useDailyPuzzle(initialDate: string = getLocalDateString()) {
  const [date, setDate] = useState(initialDate);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<DailyPuzzle>({ status: 'loading', date: initialDate });

  useEffect(() => {
    let cancelled = false;
    getPuzzleForDate(date).then(
      (puzzle) => {
        if (!cancelled) setResult({ status: 'ready', date, puzzle });
      },
      (error: unknown) => {
        if (!cancelled) setResult({ status: 'error', date, error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [date, attempt]);

  const retry = useCallback(() => {
    setResult({ status: 'loading', date });
    setAttempt((a) => a + 1);
  }, [date]);

  const changeDate = useCallback((next: string) => {
    setDate((prev) => {
      if (prev === next) return prev;
      setResult({ status: 'loading', date: next });
      return next;
    });
  }, []);

  // A result for a date we've since moved away from is still "loading" for the new date.
  const current: DailyPuzzle = result.date === date ? result : { status: 'loading', date };
  return { ...current, retry, setDate: changeDate };
}
