import { APP_NAME } from '../config';
import { buildShareText, shareResult, siteUrl } from './share';

const puzzle = { number: 142, title: 'Mate in 3' };
const url = 'https://example.github.io/krillion-but-for-chess/';

describe('buildShareText', () => {
  it('matches the PLAN.md format', () => {
    const text = buildShareText({
      puzzle,
      attempts: ['correct', 'wrong', 'correct', 'correct'],
      livesLeft: 2,
      streak: 12,
      url,
    });
    expect(text).toBe(
      [`${APP_NAME} #142 ♞ Mate in 3`, '🟩🟥🟩🟩  ❤️❤️🖤', '🔥 Streak: 12', url].join('\n'),
    );
  });

  it('shows revealed moves as black squares and no hearts after failing', () => {
    const text = buildShareText({
      puzzle,
      attempts: ['wrong', 'correct', 'wrong', 'wrong', 'revealed', 'revealed'],
      livesLeft: 0,
      streak: 0,
      url,
    });
    expect(text.split('\n')[1]).toBe('🟥🟩🟥🟥⬛⬛  🖤🖤🖤');
  });

  it('uses blue/orange in colorblind mode', () => {
    const text = buildShareText({
      puzzle,
      attempts: ['wrong', 'correct', 'revealed'],
      livesLeft: 1,
      streak: 3,
      url,
      colorblind: true,
    });
    expect(text.split('\n')[1]).toBe('🟧🟦⬛  ❤️🖤🖤');
    expect(text).not.toMatch(/🟩|🟥/u);
  });

  it('leaves out the streak line at 0 and the url when empty', () => {
    const text = buildShareText({
      puzzle,
      attempts: ['correct'],
      livesLeft: 3,
      streak: 0,
      url: '',
    });
    expect(text).toBe(`${APP_NAME} #142 ♞ Mate in 3\n🟩  ❤️❤️❤️`);
  });

  it('clamps lives into 0..MAX_LIVES', () => {
    const many = buildShareText({ puzzle, attempts: [], livesLeft: 9, streak: 0, url: '' });
    const negative = buildShareText({ puzzle, attempts: [], livesLeft: -1, streak: 0, url: '' });
    expect(many.split('\n')[1]).toBe('  ❤️❤️❤️');
    expect(negative.split('\n')[1]).toBe('  🖤🖤🖤');
  });

  it('defaults the url to the site root with the base path', () => {
    expect(siteUrl()).toBe(new URL(import.meta.env.BASE_URL, window.location.origin).href);
    const text = buildShareText({ puzzle, attempts: [], livesLeft: 3, streak: 0 });
    expect(text.endsWith(siteUrl())).toBe(true);
  });
});

describe('shareResult', () => {
  const nav = navigator as unknown as Record<string, unknown>;
  const original = {
    share: nav.share,
    canShare: nav.canShare,
    clipboard: navigator.clipboard,
    matchMedia: window.matchMedia,
  };

  function setPhone(isPhone: boolean) {
    window.matchMedia = ((query: string) => ({
      matches: isPhone && query.includes('coarse'),
      media: query,
    })) as unknown as typeof window.matchMedia;
  }

  function setClipboard(writeText: (t: string) => Promise<void>) {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  }

  afterEach(() => {
    nav.share = original.share;
    nav.canShare = original.canShare;
    Object.defineProperty(navigator, 'clipboard', {
      value: original.clipboard,
      configurable: true,
    });
    window.matchMedia = original.matchMedia;
  });

  it('uses the native share sheet on phones', async () => {
    setPhone(true);
    const share = vi.fn().mockResolvedValue(undefined);
    nav.share = share;
    await expect(shareResult('hi')).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: 'hi' });
  });

  it('reports a cancelled share sheet without copying', async () => {
    setPhone(true);
    nav.share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    await expect(shareResult('hi')).resolves.toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('falls back to the clipboard when native share fails', async () => {
    setPhone(true);
    nav.share = vi.fn().mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    await expect(shareResult('hi')).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith('hi');
  });

  it('copies on desktop even when navigator.share exists', async () => {
    setPhone(false);
    const share = vi.fn();
    nav.share = share;
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    await expect(shareResult('hi')).resolves.toBe('copied');
    expect(share).not.toHaveBeenCalled();
  });

  it('returns failed when nothing can copy', async () => {
    setPhone(false);
    setClipboard(() => Promise.reject(new Error('denied')));
    // jsdom has no execCommand('copy'): the legacy fallback can't succeed either.
    await expect(shareResult('hi')).resolves.toBe('failed');
  });
});
