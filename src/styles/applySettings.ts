import type { Settings } from '../types';
import { applyAppearance } from '../lib/settings';

/**
 * Mirror the visual settings onto <html> data attributes, which tokens.css / effects.css read.
 * Call it whenever Settings change (integration does this in App.tsx). No storage here.
 *
 * Delegates to `applyAppearance` in src/lib/settings.ts, which also resolves boardTheme 'auto'
 * (sunny in light, berry in dark) so data-board is always a concrete palette.
 */
export function applyDocumentSettings(
  settings: Pick<Settings, 'theme' | 'boardTheme' | 'colorblind' | 'reduceMotion'>,
  root: HTMLElement = document.documentElement,
): void {
  applyAppearance(settings, root);
}

/** Board choices, in display order, for pickers and previews. 'auto' comes first. */
export const BOARD_THEMES: { id: Settings['boardTheme']; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'sunny', label: 'Sunny' },
  { id: 'berry', label: 'Berry' },
  { id: 'mint', label: 'Mint' },
];
