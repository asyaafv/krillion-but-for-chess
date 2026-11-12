/**
 * Settings defaults, validation, and applying them to the page.
 *
 * `applySettings` mirrors Settings onto <html> attributes so CSS (src/styles/tokens.css) can
 * react without React re-rendering everything:
 *   data-theme="light|dark"      (removed for "system", so CSS follows the OS)
 *   data-board="sunny|berry|mint"
 *   data-colorblind="true"       (removed when off)
 *   data-reduce-motion="true"    (removed when off; also set when the OS asks for reduced motion)
 */
import type { Settings } from '../types';
import { setMuted } from './sound';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  boardTheme: 'sunny',
  sound: true,
  showCoordinates: true,
  reduceMotion: false,
  colorblind: false,
};

const THEMES: readonly Settings['theme'][] = ['system', 'light', 'dark'];
const BOARD_THEMES: readonly Settings['boardTheme'][] = ['sunny', 'berry', 'mint'];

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

/** True if the OS asks for reduced motion (false where matchMedia is unavailable). */
export function osPrefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/** Whether animations should be toned down: the in-app setting or the OS preference. */
export function shouldReduceMotion(settings: Settings): boolean {
  return settings.reduceMotion || osPrefersReducedMotion();
}

function setFlag(root: HTMLElement, name: string, on: boolean) {
  if (on) root.setAttribute(name, 'true');
  else root.removeAttribute(name);
}

/**
 * Applies settings to <html> data attributes and the sound mute flag.
 * Call once at startup (after loadSettings) and again whenever settings change.
 */
export function applySettings(
  settings: Settings,
  root: HTMLElement | undefined = typeof document !== 'undefined'
    ? document.documentElement
    : undefined,
): void {
  setMuted(!settings.sound);
  if (!root) return;
  if (settings.theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', settings.theme);
  root.setAttribute('data-board', settings.boardTheme);
  setFlag(root, 'data-colorblind', settings.colorblind);
  setFlag(root, 'data-reduce-motion', shouldReduceMotion(settings));
}
