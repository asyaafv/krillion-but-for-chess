import { test as base, expect, type Page } from '@playwright/test';

/**
 * Mate in 2 for White (hand-made sample): after Black's setup move a7-a6,
 * 1. Re8+ Rxe8 2. Rxe8#.
 */
export const MATE_IN_2 = {
  id: 'e2e-mate-in-2',
  fen: '2r3k1/p4ppp/8/8/8/8/4RPPP/4R1K1 b - - 0 1',
  moves: ['a7a6', 'e2e8', 'c8e8', 'e1e8'],
  rating: 1400,
  themes: ['mateIn2', 'backRankMate'],
  gameUrl: '',
  title: 'Mate in 2',
};

/** Serves MATE_IN_2 for whatever date is requested (plain v1 file format), or an error. */
export async function mockPuzzles(page: Page, status = 200) {
  await page.route('**/puzzles/*.json', async (route) => {
    if (status !== 200) return route.fulfill({ status, body: 'not found' });
    const date = /(\d{4}-\d{2}-\d{2})\.json/.exec(route.request().url())![1]!;
    await route.fulfill({ json: { v: 1, puzzle: { ...MATE_IN_2, date } } });
  });
}

/**
 * Marks How to play as seen (unless `fresh`). The clock is deliberately NOT frozen: the board
 * re-triggers its "wrong" animation per move timestamp, and a frozen Date.now() would give two
 * wrong moves the same timestamp, which can't happen for a real player. The mock serves the
 * same puzzle for any date, so the real date is fine.
 */
export async function prepare(page: Page, { fresh = false } = {}) {
  if (!fresh) {
    await page.addInitScript(() => localStorage.setItem('krillion-chess:seenHowToPlay', '1'));
  }
}

/** Opens the app on the mocked puzzle. */
export async function openGame(page: Page, opts: { fresh?: boolean } = {}) {
  await prepare(page, opts);
  await mockPuzzles(page);
  await page.goto('/');
}

/** Tap-to-move: tap the piece, then the target square. */
export async function tapMove(page: Page, from: string, to: string) {
  await page.locator(`[data-square="${from}"]`).click();
  await page.locator(`[data-square="${to}"]`).click();
}

export const hearts = (page: Page) => page.getByRole('img', { name: /lives? left/ });

/** The line under the board ("Your move: …", "Solved! 🎉", …). */
export const statusLine = (page: Page) => page.locator('p[role="status"]');

export const test = base;
export { expect };
