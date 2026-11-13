import type { Settings } from '../types';

/**
 * Mirror the settings onto <html> data attributes, which tokens.css / effects.css read.
 *
 * Thin re-export: this IS `applySettings` from src/lib/settings.ts, the single entry point
 * (auto board resolution, theme-color meta, mute flag when `sound` is given, and live
 * following of the OS light/dark switch). Kept under this name for the Gallery and D's tests.
 */
export { applySettings as applyDocumentSettings } from '../lib/settings';

/** Board choices, in display order, for pickers and previews. 'auto' comes first. */
export const BOARD_THEMES: { id: Settings['boardTheme']; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'sunny', label: 'Sunny' },
  { id: 'berry', label: 'Berry' },
  { id: 'mint', label: 'Mint' },
];
