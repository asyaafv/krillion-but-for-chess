import type { SavedProgress, Settings } from '../types';
import { DEFAULT_SETTINGS } from './settings';
import { createEmptyStats, recordResult } from './stats';
import {
  KEYS,
  MIGRATIONS,
  SCHEMA_VERSION,
  __setStorageForTests,
  clearAll,
  clearProgress,
  hasSeenHowToPlay,
  isPersistent,
  loadProgress,
  loadSettings,
  loadStats,
  markHowToPlaySeen,
  runMigrations,
  saveProgress,
  saveSettings,
  saveStats,
  type StorageLike,
} from './storage';

const progress: SavedProgress = {
  date: '2026-11-11',
  puzzleId: 'sample-3',
  status: 'awaitingMove',
  fen: '7q/1p4p1/p7/4k3/8/8/1PP5/RK6 b - - 0 1',
  ply: 1,
  livesLeft: 2,
  attempts: ['wrong'],
};

beforeEach(() => {
  localStorage.clear();
  __setStorageForTests(null);
  vi.restoreAllMocks();
});

describe('storage (working localStorage)', () => {
  it('round-trips progress for the same day only', () => {
    expect(loadProgress('2026-11-11')).toBeNull();
    expect(saveProgress(progress)).toBe(true);
    expect(loadProgress('2026-11-11')).toEqual(progress);
    expect(loadProgress('2026-11-12')).toBeNull();
    expect(loadProgress('2026-11-11', 'other-puzzle')).toBeNull();
    expect(loadProgress('2026-11-11', 'sample-3')).toEqual(progress);
    clearProgress();
    expect(loadProgress('2026-11-11')).toBeNull();
  });

  it('rejects malformed saved progress', () => {
    localStorage.setItem(KEYS.progress, JSON.stringify({ ...progress, attempts: ['oops'] }));
    expect(loadProgress('2026-11-11')).toBeNull();
    localStorage.setItem(KEYS.progress, '{not json');
    expect(loadProgress('2026-11-11')).toBeNull();
  });

  it('round-trips stats and defaults when empty', () => {
    expect(loadStats()).toEqual(createEmptyStats());
    const stats = recordResult(createEmptyStats(), {
      date: '2026-11-11',
      solved: true,
      mistakes: 1,
    });
    saveStats(stats);
    expect(loadStats()).toEqual(stats);
  });

  it('round-trips settings, filling in defaults for missing/invalid fields', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    const custom: Settings = { ...DEFAULT_SETTINGS, theme: 'dark', colorblind: true };
    saveSettings(custom);
    expect(loadSettings()).toEqual(custom);

    localStorage.setItem(KEYS.settings, JSON.stringify({ theme: 'neon', sound: false }));
    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, sound: false });
  });

  it('remembers the how-to-play flag', () => {
    expect(hasSeenHowToPlay()).toBe(false);
    markHowToPlaySeen();
    expect(hasSeenHowToPlay()).toBe(true);
  });

  it('namespaces every key and writes the schema version', () => {
    saveStats(createEmptyStats());
    const keys = Object.keys(localStorage);
    expect(keys.every((k) => k.startsWith('krillion-chess:'))).toBe(true);
    expect(localStorage.getItem(KEYS.schema)).toBe(String(SCHEMA_VERSION));
  });

  it('clearAll removes everything', () => {
    saveStats(createEmptyStats());
    markHowToPlaySeen();
    clearAll();
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it('is persistent when localStorage works', () => {
    expect(isPersistent()).toBe(true);
  });
});

describe('storage when localStorage throws', () => {
  it('falls back to memory when every call throws (private mode / blocked)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(() => loadStats()).not.toThrow();
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(isPersistent()).toBe(false);

    // Still works for the rest of the visit.
    expect(saveProgress(progress)).toBe(true);
    expect(loadProgress('2026-11-11')).toEqual(progress);
    markHowToPlaySeen();
    expect(hasSeenHowToPlay()).toBe(true);
  });

  it('survives accessing window.localStorage itself throwing', () => {
    const spy = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(() => saveStats(createEmptyStats())).not.toThrow();
    expect(loadStats()).toEqual(createEmptyStats());
    spy.mockRestore();
  });

  it('reports a failed save (quota exceeded) without throwing', () => {
    const quota: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
      removeItem: () => {},
    };
    __setStorageForTests(quota);
    expect(saveProgress(progress)).toBe(false);
    expect(saveSettings(DEFAULT_SETTINGS)).toBe(false);
    expect(loadProgress('2026-11-11')).toBeNull();
  });

  it('treats a throwing getItem as empty data', () => {
    __setStorageForTests({
      getItem: () => {
        throw new Error('boom');
      },
      setItem: () => {},
      removeItem: () => {},
    });
    expect(loadStats()).toEqual(createEmptyStats());
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(hasSeenHowToPlay()).toBe(false);
  });
});

describe('migrations', () => {
  it('runs each migration from the stored version once, then records the version', () => {
    const calls: number[] = [];
    const original = { ...MIGRATIONS };
    // Pretend the current version's data came from version 0.
    for (let v = 0; v < SCHEMA_VERSION; v++) MIGRATIONS[v] = () => calls.push(v);
    try {
      localStorage.setItem(KEYS.schema, '0');
      runMigrations();
      runMigrations();
      expect(calls).toEqual([...Array(SCHEMA_VERSION).keys()]);
      expect(localStorage.getItem(KEYS.schema)).toBe(String(SCHEMA_VERSION));
    } finally {
      Object.assign(MIGRATIONS, original);
    }
  });

  it('keeps going if a migration throws', () => {
    const original = { ...MIGRATIONS };
    MIGRATIONS[0] = () => {
      throw new Error('bad migration');
    };
    try {
      expect(() => loadStats()).not.toThrow();
      expect(localStorage.getItem(KEYS.schema)).toBe(String(SCHEMA_VERSION));
    } finally {
      Object.assign(MIGRATIONS, original);
    }
  });

  it('leaves data from a newer schema untouched', () => {
    localStorage.setItem(KEYS.schema, String(SCHEMA_VERSION + 1));
    runMigrations();
    expect(localStorage.getItem(KEYS.schema)).toBe(String(SCHEMA_VERSION + 1));
  });
});
