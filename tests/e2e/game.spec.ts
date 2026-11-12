import {
  expect,
  hearts,
  mockPuzzles,
  openGame,
  prepare,
  statusLine,
  tapMove,
  test,
} from './fixtures';

test('new players must read How to play before the puzzle starts', async ({ page }) => {
  await openGame(page, { fresh: true });
  const dialog = page.getByRole('dialog', { name: 'How to play' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCount(0);

  // Esc doesn't dismiss it, and the opponent's setup move waits for the player.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(statusLine(page)).toContainText('Watch');

  await dialog.getByRole('button', { name: /let.s play/i }).click();
  await expect(dialog).toBeHidden();
  await expect(statusLine(page)).toContainText('Your move');

  // Returning players go straight to the puzzle.
  await page.reload();
  await expect(statusLine(page)).toContainText('Your move');
  await expect(page.getByRole('dialog', { name: 'How to play' })).toHaveCount(0);
});

test('solve with one mistake; results persist across a reload', async ({ page }) => {
  await openGame(page);
  await expect(statusLine(page)).toContainText('Your move');
  await expect(hearts(page)).toHaveAttribute('aria-label', '3 of 3 lives left');

  await tapMove(page, 'h2', 'h3'); // legal but wrong
  await expect(hearts(page)).toHaveAttribute('aria-label', '2 of 3 lives left');
  await page.waitForTimeout(700); // the board ignores input while the wrong piece snaps back

  await tapMove(page, 'e2', 'e8'); // Re8+, Black recaptures automatically
  await expect(statusLine(page)).toContainText('Your move');
  await expect(page.locator('[data-square="e8"] [data-piece]')).toHaveCount(1);
  await tapMove(page, 'e1', 'e8'); // Rxe8#

  const results = page.getByRole('dialog', { name: 'Results' });
  await expect(results).toBeVisible();
  await expect(results).toContainText('Solved!');
  await expect(results.getByRole('list', { name: 'Your moves' }).getByRole('listitem')).toHaveCount(
    3,
  );

  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Results' })).toContainText('Solved!');
  const stats = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('krillion-chess:stats') ?? '{}'),
  );
  expect(stats).toMatchObject({ played: 1, solved: 1, currentStreak: 1 });
});

test('three mistakes reveal the solution', async ({ page }) => {
  await openGame(page);
  await expect(statusLine(page)).toContainText('Your move');
  const wrong: [string, string][] = [
    ['h2', 'h3'],
    ['g2', 'g3'],
    ['f2', 'f3'],
  ];
  for (const [i, [from, to]] of wrong.entries()) {
    await tapMove(page, from, to);
    await expect(hearts(page)).toHaveAttribute('aria-label', `${2 - i} of 3 lives left`);
    await page.waitForTimeout(700); // let the wrong piece snap back
  }
  const results = page.getByRole('dialog', { name: 'Results' });
  await expect(results).toBeVisible({ timeout: 10_000 });
  await expect(results).toContainText('So close');
});

test('a refresh mid-puzzle resumes where the player left off', async ({ page }) => {
  await openGame(page);
  await expect(statusLine(page)).toContainText('Your move');
  await tapMove(page, 'h2', 'h3');
  await expect(hearts(page)).toHaveAttribute('aria-label', '2 of 3 lives left');
  await page.waitForTimeout(700);
  await tapMove(page, 'e2', 'e8');
  await expect(page.locator('[data-square="e8"] [data-piece]')).toHaveCount(1);
  await expect(statusLine(page)).toContainText('Your move');

  await page.reload();
  await expect(hearts(page)).toHaveAttribute('aria-label', '2 of 3 lives left');
  await expect(statusLine(page)).toContainText('Your move');
  await tapMove(page, 'e1', 'e8');
  await expect(page.getByRole('dialog', { name: 'Results' })).toContainText('Solved!');
});

test('a missing puzzle shows a friendly message with retry', async ({ page }) => {
  await prepare(page);
  await mockPuzzles(page, 404);
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('No puzzle today');

  await page.unroute('**/puzzles/*.json');
  await mockPuzzles(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(statusLine(page)).toContainText('Your move');
});

test('share copies a Pawnder result', async ({ page, browserName, context }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium-only in Playwright');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openGame(page);
  await expect(statusLine(page)).toContainText('Your move');
  await tapMove(page, 'e2', 'e8');
  await expect(statusLine(page)).toContainText('Your move');
  await expect(page.locator('[data-square="e8"] [data-piece]')).toHaveCount(1);
  await tapMove(page, 'e1', 'e8');

  const results = page.getByRole('dialog', { name: 'Results' });
  await expect(results).toBeVisible();
  await results.getByRole('button', { name: /share/i }).click();
  await expect(results.getByRole('button', { name: /copied/i })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^Pawnder #\d+/);
  expect(text).toContain('🟩🟩');
});
