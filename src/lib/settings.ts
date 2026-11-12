/**
 * Settings defaults, validation, and applying them to the page.
 *
 * Appearance follows the device by default: theme "system" + board "auto" means an iPhone in
 * dark mode gets the dark UI with the berry board, and light mode gets the light UI with the
 * sunny board. `watchSystemAppearance` re-applies when the OS switches (e.g. iOS at sunset).
 * Explicit choices always win: theme light/dark overrides the OS, and an explicit board palette
 * overrides 'auto'.
 *
 * `applyAppearance` mirrors Settings onto <html> attributes so CSS (src/styles/tokens.css) can
 * react without React re-rendering everything:
 *   data-theme="light|dark"      (removed for "system", so CSS follows the OS)
 *   data-board="sunny|berry|mint" (always a concrete palette; 'auto' is resolved here)
 *   data-colorblind="true"       (removed when off)
 *   data-reduce-motion="true"    (removed when off; also set when the OS asks for reduced motion)
 *
 * index.html has a tiny inline copy of the theme/board resolution that runs before the first
 * paint (no flash of the wrong colors); src/lib/settings.boot.test.ts keeps the two in sync.
 */
import type { Settings } from '../types';
import { setMuted } from './sound';

export type ColorScheme = 'light' | 'dark';
export type BoardPalette = Exclude<Settings['boardTheme'], 'auto'>;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  boardTheme: 'auto',
  sound: true,
  showCoordinates: true,
  reduceMotion: false,
  colorblind: false,
};

/** Board palette used by 'auto' for each scheme. */
export const AUTO_BOARD: Record<ColorScheme, BoardPalette> = { light: 'sunny', dark: 'berry' };

const THEMES: readonly Settings['theme'][] = ['system', 'light', 'dark'];
const BOARD_THEMES: readonly Settings['boardTheme'][] = ['auto', 'sunny', 'berry', 'mint'];

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Coerces anything (old save, partial object, garbage) into valid Settings, field by field. */
export function normalizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    theme: oneOf(r.theme, THEMES, d.theme),
    boardTheme: oneOf(r.boardTheme, BOARD_THEMES, d.boardTheme),
    sound: bool(r.sound, d.sound),
    showCoordinates: bool(r.showCoordinates, d.showCoordinates),
    reduceMotion: bool(r.reduceMotion, d.reduceMotion),
    colorblind: bool(r.colorblind, d.colorblind),
  };
}

function mediaMatches(query: string): boolean {
  try {
    return window.matchMedia?.(query).matches ?? false;
  } catch {
    return false;
  }
}

/** True if the OS is in dark mode (false where matchMedia is unavailable). */
export function osPrefersDark(): boolean {
  return mediaMatches('(prefers-color-scheme: dark)');
}

/** True if the OS asks for reduced motion (false where matchMedia is unavailable). */
export function osPrefersReducedMotion(): boolean {
  return mediaMatches('(prefers-reduced-motion: reduce)');
}

/** The scheme actually shown: the explicit setting, else the OS. */
export function resolveColorScheme(
  settings: Pick<Settings, 'theme'>,
  osDark: boolean = osPrefersDark(),
): ColorScheme {
  if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
  return osDark ? 'dark' : 'light';
}

/** The board palette actually shown: an explicit choice, else berry in dark / sunny in light. */
export function resolveBoardTheme(
  settings: Pick<Settings, 'theme' | 'boardTheme'>,
  osDark: boolean = osPrefersDark(),
): BoardPalette {
  if (settings.boardTheme !== 'auto') return settings.boardTheme;
  return AUTO_BOARD[resolveColorScheme(settings, osDark)];
}

/** Whether animations should be toned down: the in-app setting or the OS preference. */
export function shouldReduceMotion(settings: Pick<Settings, 'reduceMotion'>): boolean {
  return settings.reduceMotion || osPrefersReducedMotion();
}

function setFlag(root: HTMLElement, name: string, on: boolean) {
  if (on) root.setAttribute(name, 'true');
  else root.removeAttribute(name);
}

function defaultRoot(): HTMLElement | undefined {
  return typeof document !== 'undefined' ? document.documentElement : undefined;
}

/**
 * Mirrors the visual settings onto <html> data attributes and keeps the browser chrome
 * (iOS status bar area, Android address bar) in step with the page background.
 */
export function applyAppearance(
  settings: Pick<Settings, 'theme' | 'boardTheme' | 'colorblind' | 'reduceMotion'>,
  root: HTMLElement | undefined = defaultRoot(),
  osDark: boolean = osPrefersDark(),
): void {
  if (!root) return;
  if (settings.theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', settings.theme);
  root.setAttribute('data-board', resolveBoardTheme(settings, osDark));
  setFlag(root, 'data-colorblind', settings.colorblind);
  setFlag(root, 'data-reduce-motion', shouldReduceMotion(settings));

  try {
    const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim();
    if (bg) {
      for (const meta of root.ownerDocument.querySelectorAll<HTMLMetaElement>(
        'meta[name="theme-color"]',
      )) {
        meta.content = bg;
        meta.removeAttribute('media');
      }
    }
  } catch {
    // Cosmetic only.
  }
}

/**
 * Applies settings to <html> data attributes and the sound mute flag.
 * Call once at startup (after loadSettings) and again whenever settings change.
 */
export function applySettings(settings: Settings, root: HTMLElement | undefined = defaultRoot()) {
  setMuted(!settings.sound);
  applyAppearance(settings, root);
}

/**
 * Calls `onChange` whenever the OS switches light/dark or reduced motion, so 'system'/'auto'
 * settings follow it live. Returns an unsubscribe function. No-op where matchMedia is missing.
 *
 *   useEffect(() => watchSystemAppearance(() => applySettings(settingsRef.current)), []);
 */
export function watchSystemAppearance(onChange: () => void): () => void {
  const lists: MediaQueryList[] = [];
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
    for (const q of ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']) {
      const mql = window.matchMedia(q);
      if (typeof mql.addEventListener === 'function') mql.addEventListener('change', onChange);
      // Safari < 14 only has the deprecated addListener.
      else mql.addListener?.(onChange);
      lists.push(mql);
    }
  } catch {
    // Ignore: the page just won't follow live OS changes.
  }
  return () => {
    for (const mql of lists) {
      try {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', onChange);
        } else mql.removeListener?.(onChange);
      } catch {
        // ignore
      }
    }
  };
}
