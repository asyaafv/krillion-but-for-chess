/**
 * Versioned, namespaced localStorage wrapper. Everything the game remembers lives here.
 *
 * - Every access is wrapped in try/catch: private browsing, blocked cookies, quota errors or a
 *   SecurityError on merely touching `window.localStorage` must never crash the game. When the
 *   real storage is unusable we fall back to an in-memory store, so the current visit still
 *   works (it just won't survive a reload).
 * - Keys are namespaced (`krillion-chess:…`) because every GitHub Pages project of the same
 *   user shares one origin (`<user>.github.io`) and therefore one localStorage.
 * - `SCHEMA_VERSION` + `MIGRATIONS`: when a saved shape changes, bump the version and add a
 *   migration from the previous version. Migrations run once, lazily, on first access.
 * - Everything read back is validated/normalized, so old or hand-edited data can't break the UI.
 */
import type { MoveResult, SavedProgress, Settings, Stats } from '../types';
import { createEmptyStats, normalizeStats } from './stats';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings';

export const STORAGE_NAMESPACE = 'krillion-chess';
export const SCHEMA_VERSION = 1;

export const KEYS = {
  schema: `${STORAGE_NAMESPACE}:schema`,
  progress: `${STORAGE_NAMESPACE}:progress`,
  stats: `${STORAGE_NAMESPACE}:stats`,
  settings: `${STORAGE_NAMESPACE}:settings`,
  seenHowToPlay: `${STORAGE_NAMESPACE}:seenHowToPlay`,
  analyticsSent: `${STORAGE_NAMESPACE}:analyticsSent`,
} as const;

/** The subset of the Web Storage API we use (lets tests and fallbacks plug in). */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Migration from version `n` to `n + 1`, keyed by `n`. Receives the raw store.
 * Example for a future v2: `1: (s) => { const p = s.getItem(KEYS.stats); ... }`.
 */
export type Migration = (store: StorageLike) => void;
export const MIGRATIONS: Record<number, Migration> = {
  // 0 = data saved before versioning existed (none shipped), nothing to convert.
  0: () => {},
};

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

let override: StorageLike | null = null;
let fallback: MemoryStorage | null = null;
let migrated = false;

/** Tests only: use a custom store (or `null` to go back to window.localStorage). */
export function __setStorageForTests(store: StorageLike | null): void {
  override = store;
  fallback = null;
  migrated = false;
}

function probe(store: StorageLike): boolean {
  const key = `${STORAGE_NAMESPACE}:probe`;
  store.setItem(key, '1');
  store.removeItem(key);
  return true;
}

function backend(): StorageLike {
  if (override) return override;
  if (fallback) return fallback;
  try {
    const ls = window.localStorage;
    if (ls && probe(ls)) return ls;
  } catch {
    // Storage blocked (private mode, disabled cookies, sandboxed iframe, ...).
  }
  fallback = new MemoryStorage();
  return fallback;
}

/** Whether data will survive a reload (false when we fell back to memory). */
export function isPersistent(): boolean {
  return backend() !== fallback;
}

function rawGet(key: string): string | null {
  try {
    return backend().getItem(key);
  } catch {
    return null;
  }
}

function rawSet(key: string, value: string): boolean {
  try {
    backend().setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function rawRemove(key: string): void {
  try {
    backend().removeItem(key);
  } catch {
    // ignore
  }
}

/** Brings stored data up to SCHEMA_VERSION. Safe to call repeatedly; runs at most once. */
export function runMigrations(): void {
  if (migrated) return;
  migrated = true;
  const stored = Number(rawGet(KEYS.schema) ?? 0);
  let version = Number.isInteger(stored) && stored >= 0 ? stored : 0;
  if (version > SCHEMA_VERSION) return; // Saved by a newer build; leave it alone.
  while (version < SCHEMA_VERSION) {
    try {
      MIGRATIONS[version]?.(backend());
    } catch {
      // A failed migration must not brick the game; readers normalize whatever is left.
    }
    version += 1;
  }
  rawSet(KEYS.schema, String(SCHEMA_VERSION));
}

function readJson(key: string): unknown {
  runMigrations();
  const text = rawGet(key);
  if (text === null) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function writeJson(key: string, value: unknown): boolean {
  runMigrations();
  try {
    return rawSet(key, JSON.stringify(value));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// Today's progress

const STATUSES: readonly SavedProgress['status'][] = [
  'loading',
  'intro',
  'awaitingMove',
  'opponentReply',
  'revealing',
  'solved',
  'failed',
];
const RESULTS: readonly MoveResult[] = ['correct', 'wrong', 'revealed'];

function isSavedProgress(v: unknown): v is SavedProgress {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.date === 'string' &&
    typeof p.puzzleId === 'string' &&
    typeof p.fen === 'string' &&
    typeof p.ply === 'number' &&
    Number.isInteger(p.ply) &&
    p.ply >= 0 &&
    typeof p.livesLeft === 'number' &&
    Number.isInteger(p.livesLeft) &&
    p.livesLeft >= 0 &&
    STATUSES.includes(p.status as SavedProgress['status']) &&
    Array.isArray(p.attempts) &&
    p.attempts.every((a) => RESULTS.includes(a as MoveResult))
  );
}

/**
 * Saved progress for `date` (YYYY-MM-DD), or null if there is none, it's from another day,
 * or it doesn't match `puzzleId` (when given, e.g. the schedule was regenerated).
 */
export function loadProgress(date: string, puzzleId?: string): SavedProgress | null {
  const value = readJson(KEYS.progress);
  if (!isSavedProgress(value)) return null;
  if (value.date !== date) return null;
  if (puzzleId !== undefined && value.puzzleId !== puzzleId) return null;
  return value;
}

/** Saves the current day's progress (overwrites any older day). Returns false if not saved. */
export function saveProgress(progress: SavedProgress): boolean {
  return writeJson(KEYS.progress, progress);
}

export function clearProgress(): void {
  rawRemove(KEYS.progress);
}

// ---------------------------------------------------------------------------------------------
// Stats

export function loadStats(): Stats {
  const value = readJson(KEYS.stats);
  return value === undefined ? createEmptyStats() : normalizeStats(value);
}

export function saveStats(stats: Stats): boolean {
  return writeJson(KEYS.stats, stats);
}

// ---------------------------------------------------------------------------------------------
// Settings

export function loadSettings(): Settings {
  const value = readJson(KEYS.settings);
  return value === undefined ? { ...DEFAULT_SETTINGS } : normalizeSettings(value);
}

export function saveSettings(settings: Settings): boolean {
  return writeJson(KEYS.settings, settings);
}

// ---------------------------------------------------------------------------------------------
// First-visit flag

export function hasSeenHowToPlay(): boolean {
  runMigrations();
  return rawGet(KEYS.seenHowToPlay) === '1';
}

export function markHowToPlaySeen(): void {
  runMigrations();
  rawSet(KEYS.seenHowToPlay, '1');
}

// ---------------------------------------------------------------------------------------------
// Analytics dedupe (src/lib/analytics.ts): keys of once-per-puzzle events already sent

/** Oldest keys are dropped beyond this many (2 per day: started + solved/failed, ~2 months). */
export const MAX_ANALYTICS_SENT = 120;

export function loadAnalyticsSent(): string[] {
  const value = readJson(KEYS.analyticsSent);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function saveAnalyticsSent(keys: readonly string[]): boolean {
  return writeJson(KEYS.analyticsSent, keys.slice(-MAX_ANALYTICS_SENT));
}

/** Removes everything this app stored (e.g. a "reset stats" button or tests). */
export function clearAll(): void {
  for (const key of Object.values(KEYS)) rawRemove(key);
  migrated = false;
}
