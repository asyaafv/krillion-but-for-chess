import type { Settings } from '../types';

/**
 * Mirror the visual settings onto <html> data attributes, which tokens.css / effects.css read.
 * Call it whenever Settings change (integration does this in App.tsx). No storage here.
 */
export function applyDocumentSettings(
  settings: Pick<Settings, 'theme' | 'boardTheme' | 'colorblind' | 'reduceMotion'>,
  root: HTMLElement = document.documentElement,
): void {
  if (settings.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = settings.theme;
  root.dataset.board = settings.boardTheme;
  if (settings.colorblind) root.dataset.colorblind = 'true';
  else delete root.dataset.colorblind;
  if (settings.reduceMotion) root.dataset.reduceMotion = 'true';
  else delete root.dataset.reduceMotion;

  // Keep the browser chrome (iOS status bar area, Android address bar) in step with the page.
  const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim();
  if (bg) {
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = bg;
      meta.removeAttribute('media');
    }
  }
}

/** The three board palettes, in display order, for pickers and previews. */
export const BOARD_THEMES: { id: Settings['boardTheme']; label: string }[] = [
  { id: 'sunny', label: 'Sunny' },
  { id: 'berry', label: 'Berry' },
  { id: 'mint', label: 'Mint' },
];
