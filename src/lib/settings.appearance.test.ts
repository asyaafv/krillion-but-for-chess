import type { Settings } from '../types';
import { applyDocumentSettings } from '../styles/applySettings';
import { isMuted } from './sound';
import {
  DEFAULT_SETTINGS,
  __resetAppearanceForTests,
  applySettings,
  normalizeSettings,
  resolveBoardTheme,
  resolveColorScheme,
  watchSystemAppearance,
} from './settings';

type Listener = () => void;

/** Fake matchMedia whose "dark" answer can be flipped, notifying change listeners. */
function fakeMatchMedia(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Map<string, Set<Listener>>();
  const matchMedia = (query: string) => {
    const set = listeners.get(query) ?? new Set<Listener>();
    listeners.set(query, set);
    return {
      media: query,
      get matches() {
        return query.includes('prefers-color-scheme: dark') ? dark : false;
      },
      addEventListener: (_: string, fn: Listener) => set.add(fn),
      removeEventListener: (_: string, fn: Listener) => set.delete(fn),
    } as unknown as MediaQueryList;
  };
  return {
    matchMedia,
    setDark(value: boolean) {
      dark = value;
      for (const fn of listeners.get('(prefers-color-scheme: dark)') ?? []) fn();
    },
    listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
  };
}

const original = window.matchMedia;
beforeEach(() => __resetAppearanceForTests());
afterEach(() => {
  __resetAppearanceForTests();
  window.matchMedia = original;
});

describe('defaults', () => {
  it('follow the device: system theme + auto board', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('system');
    expect(DEFAULT_SETTINGS.boardTheme).toBe('auto');
  });

  it('keep an explicit saved board and accept auto', () => {
    expect(normalizeSettings({ boardTheme: 'mint' }).boardTheme).toBe('mint');
    expect(normalizeSettings({ boardTheme: 'auto' }).boardTheme).toBe('auto');
    expect(normalizeSettings({ boardTheme: 'neon' }).boardTheme).toBe('auto');
    expect(normalizeSettings({}).boardTheme).toBe('auto');
  });
});

describe('resolveColorScheme / resolveBoardTheme', () => {
  const s = (theme: Settings['theme'], boardTheme: Settings['boardTheme']) => ({
    theme,
    boardTheme,
  });

  it.each([
    // theme, board, osDark → scheme, board
    ['system', 'auto', false, 'light', 'sunny'],
    ['system', 'auto', true, 'dark', 'berry'],
    ['light', 'auto', true, 'light', 'sunny'],
    ['dark', 'auto', false, 'dark', 'berry'],
    ['system', 'mint', true, 'dark', 'mint'],
    ['system', 'sunny', true, 'dark', 'sunny'],
    ['dark', 'sunny', false, 'dark', 'sunny'],
    ['light', 'berry', false, 'light', 'berry'],
  ] as const)('%s + %s, OS dark=%s → %s UI, %s board', (theme, board, osDark, scheme, palette) => {
    expect(resolveColorScheme(s(theme, board), osDark)).toBe(scheme);
    expect(resolveBoardTheme(s(theme, board), osDark)).toBe(palette);
  });

  it('reads the OS from matchMedia when osDark is not passed', () => {
    window.matchMedia = fakeMatchMedia(true).matchMedia;
    expect(resolveBoardTheme(DEFAULT_SETTINGS)).toBe('berry');
    window.matchMedia = fakeMatchMedia(false).matchMedia;
    expect(resolveBoardTheme(DEFAULT_SETTINGS)).toBe('sunny');
  });
});

describe('applySettings (single entry point)', () => {
  it('writes a concrete palette to data-board, never "auto"', () => {
    const root = document.createElement('html');
    window.matchMedia = fakeMatchMedia(true).matchMedia;
    applySettings(DEFAULT_SETTINGS, root);
    expect(root.dataset.board).toBe('berry');
    expect(root.hasAttribute('data-theme')).toBe(false);
    applySettings({ ...DEFAULT_SETTINGS, boardTheme: 'mint' }, root);
    expect(root.dataset.board).toBe('mint');
    applySettings({ ...DEFAULT_SETTINGS, theme: 'light' }, root);
    expect(root.dataset.board).toBe('sunny');
    expect(root.dataset.theme).toBe('light');
  });

  it('follows the OS live on its own, re-applying the latest settings', () => {
    const media = fakeMatchMedia(false);
    window.matchMedia = media.matchMedia;
    const root = document.createElement('html');

    applySettings(DEFAULT_SETTINGS, root);
    applySettings(DEFAULT_SETTINGS, root); // repeated calls don't add listeners
    expect(media.listenerCount()).toBe(2); // color scheme + reduced motion
    expect(root.dataset.board).toBe('sunny');

    media.setDark(true); // e.g. iOS switching at sunset
    expect(root.dataset.board).toBe('berry');
    media.setDark(false);
    expect(root.dataset.board).toBe('sunny');

    // The listener uses the most recent settings: an explicit board keeps winning.
    applySettings({ ...DEFAULT_SETTINGS, boardTheme: 'mint' }, root);
    media.setDark(true);
    expect(root.dataset.board).toBe('mint');
    expect(media.listenerCount()).toBe(2);
  });

  it('only touches the mute flag when sound is given', () => {
    const root = document.createElement('html');
    applySettings({ ...DEFAULT_SETTINGS, sound: false }, root);
    expect(isMuted()).toBe(true);
    const { sound: _sound, ...appearanceOnly } = DEFAULT_SETTINGS;
    void _sound;
    applySettings(appearanceOnly, root);
    expect(isMuted()).toBe(true);
    applySettings(DEFAULT_SETTINGS, root);
    expect(isMuted()).toBe(false);
  });

  it('applyDocumentSettings is the same function', () => {
    expect(applyDocumentSettings).toBe(applySettings);
  });
});

describe('watchSystemAppearance (low level)', () => {
  it('notifies on OS changes and unsubscribes', () => {
    const media = fakeMatchMedia(false);
    window.matchMedia = media.matchMedia;
    const onChange = vi.fn();
    const stop = watchSystemAppearance(onChange);
    media.setDark(true);
    expect(onChange).toHaveBeenCalledOnce();
    stop();
    expect(media.listenerCount()).toBe(0);
    media.setDark(false);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('is a no-op without matchMedia', () => {
    // jsdom has no matchMedia by default.
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    const stop = watchSystemAppearance(() => {});
    expect(() => stop()).not.toThrow();
    expect(() => applySettings(DEFAULT_SETTINGS, document.createElement('html'))).not.toThrow();
  });
});
