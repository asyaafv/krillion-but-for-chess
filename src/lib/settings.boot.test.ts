/**
 * index.html has an inline script that sets the theme/board attributes before the first paint.
 * It duplicates resolveBoardTheme in plain ES5, so run the real script from index.html against
 * every combination and check it agrees with src/lib/settings.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Settings } from '../types';
import { resolveBoardTheme } from './settings';
import { KEYS } from './storage';

const html = readFileSync(join(__dirname, '..', '..', 'index.html'), 'utf8');
const script = /<script id="appearance-boot">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

function runBoot(saved: string | null, osDark: boolean) {
  const root = document.documentElement;
  for (const a of ['data-theme', 'data-board', 'data-colorblind', 'data-reduce-motion']) {
    root.removeAttribute(a);
  }
  localStorage.clear();
  if (saved !== null) localStorage.setItem(KEYS.settings, saved);
  window.matchMedia = ((q: string) => ({
    matches: osDark && q.includes('dark'),
    media: q,
  })) as unknown as typeof window.matchMedia;
  new Function(script)();
  return root;
}

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
  localStorage.clear();
});

describe('index.html appearance boot script', () => {
  it('is present in index.html, before the stylesheets', () => {
    expect(script).toContain(KEYS.settings);
    // Before any stylesheet (fonts and CSS are bundled, so there may be none in the HTML source)
    // and before the app script, so the first paint already has the right theme.
    const boot = html.indexOf('appearance-boot');
    expect(boot).toBeGreaterThan(-1);
    const sheet = html.indexOf('rel="stylesheet"');
    if (sheet !== -1) expect(boot).toBeLessThan(sheet);
    expect(boot).toBeLessThan(html.indexOf('type="module"'));
  });

  const themes: Settings['theme'][] = ['system', 'light', 'dark'];
  const boards: Settings['boardTheme'][] = ['auto', 'sunny', 'berry', 'mint'];
  const cases = themes.flatMap((theme) =>
    boards.flatMap((boardTheme) => [false, true].map((osDark) => ({ theme, boardTheme, osDark }))),
  );

  it.each(cases)('matches resolveBoardTheme for %o', ({ theme, boardTheme, osDark }) => {
    const root = runBoot(JSON.stringify({ theme, boardTheme }), osDark);
    expect(root.dataset.board).toBe(resolveBoardTheme({ theme, boardTheme }, osDark));
    expect(root.dataset.theme).toBe(theme === 'system' ? undefined : theme);
  });

  it('follows the OS for new users (nothing saved)', () => {
    expect(runBoot(null, true).dataset.board).toBe('berry');
    expect(runBoot(null, false).dataset.board).toBe('sunny');
  });

  it('copes with corrupt saved settings', () => {
    expect(runBoot('{not json', true).dataset.board).toBe('berry');
    expect(runBoot('null', false).dataset.board).toBe('sunny');
  });

  it('still follows the OS when storage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    expect(runBoot(null, true).dataset.board).toBe('berry');
    spy.mockRestore();
  });

  it('sets colorblind and reduce-motion flags', () => {
    const root = runBoot(JSON.stringify({ colorblind: true, reduceMotion: true }), false);
    expect(root.dataset.colorblind).toBe('true');
    expect(root.dataset.reduceMotion).toBe('true');
  });
});
