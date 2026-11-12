/**
 * Offline helpers. The service worker (vite-plugin-pwa, see vite.config.ts) precaches the app
 * shell and caches daily puzzle files as they are fetched. Calling `warmUpcomingPuzzles` once
 * the day's puzzle has loaded also caches the next few days, so the game still opens offline
 * tomorrow (e.g. on a plane).
 */
import { PUZZLES_BASE_URL } from '../config';
import { localDateKey } from './stats';

/** YYYY-MM-DD of `today` plus `n` days (local calendar). */
export function addDays(today: string, n: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return localDateKey(new Date(y!, m! - 1, d! + n));
}

/**
 * Fetches the puzzle files for the next `days` days in the background so the service worker
 * caches them. Never throws; missing files (end of schedule) are ignored.
 */
export function warmUpcomingPuzzles(today: string = localDateKey(), days = 2): void {
  if (typeof fetch !== 'function') return;
  if (typeof navigator !== 'undefined' && !navigator.serviceWorker?.controller) return;
  for (let i = 1; i <= days; i++) {
    const url = `${PUZZLES_BASE_URL}${addDays(today, i)}.json`;
    fetch(url, { priority: 'low' } as RequestInit).catch(() => {});
  }
}
