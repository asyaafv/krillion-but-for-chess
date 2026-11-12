import { DEFAULT_SETTINGS, applySettings, normalizeSettings } from './settings';
import { __resetSoundForTests, isMuted, playSound, unlockAudio, vibrate } from './sound';
import { addDays } from './pwa';

describe('applySettings', () => {
  let root: HTMLElement;
  beforeEach(() => {
    root = document.createElement('html');
    __resetSoundForTests();
  });

  it('sets data attributes for CSS', () => {
    applySettings(
      {
        ...DEFAULT_SETTINGS,
        theme: 'dark',
        boardTheme: 'berry',
        colorblind: true,
        reduceMotion: true,
      },
      root,
    );
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.board).toBe('berry');
    expect(root.dataset.colorblind).toBe('true');
    expect(root.dataset.reduceMotion).toBe('true');
  });

  it('removes attributes for system theme and disabled flags', () => {
    applySettings({ ...DEFAULT_SETTINGS, theme: 'light', colorblind: true }, root);
    applySettings(DEFAULT_SETTINGS, root);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.hasAttribute('data-colorblind')).toBe(false);
    expect(root.hasAttribute('data-reduce-motion')).toBe(false);
    expect(root.dataset.board).toBe('sunny');
  });

  it('mirrors the sound setting into the mute flag', () => {
    applySettings({ ...DEFAULT_SETTINGS, sound: false }, root);
    expect(isMuted()).toBe(true);
    applySettings(DEFAULT_SETTINGS, root);
    expect(isMuted()).toBe(false);
  });

  it('normalizes partial settings', () => {
    expect(normalizeSettings({ boardTheme: 'mint', showCoordinates: 'yes' })).toEqual({
      ...DEFAULT_SETTINGS,
      boardTheme: 'mint',
    });
  });
});

describe('sound without Web Audio (jsdom)', () => {
  it('never throws', () => {
    __resetSoundForTests();
    expect(unlockAudio()).toBe(false);
    expect(() => playSound('win')).not.toThrow();
  });

  it('vibrate is a no-op where unsupported', () => {
    expect(vibrate([30, 50, 30])).toBe(false);
  });
});

describe('pwa addDays', () => {
  it('rolls over months and years', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 2)).toBe('2027-01-02');
  });
});
