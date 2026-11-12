import type { Stats } from '../types';

/** Whole-number solve rate; 0 when nothing has been played yet. */
export function solvePercent(stats: Pick<Stats, 'played' | 'solved'>): number {
  return stats.played ? Math.round((stats.solved / stats.played) * 100) : 0;
}
