/**
 * The one place the app reports gameplay events. Workstream E is building the real,
 * provider-agnostic module in src/lib/analytics.ts; once it lands, this file forwards to it.
 * Until then (and whenever no provider is configured) events are dropped, so nothing is
 * tracked in development, tests or CI.
 */
export type GameEventName =
  | 'app_open'
  | 'puzzle_started'
  | 'puzzle_solved'
  | 'puzzle_failed'
  | 'result_shared';

export function trackGameEvent(
  name: GameEventName,
  props?: Record<string, string | number | boolean>,
): void {
  if (import.meta.env.DEV) console.debug('[analytics]', name, props ?? {});
}
