import { expect, prepare, statusLine, test } from './fixtures';

// Uses the real service worker and today's real puzzle file (no mocks), Chromium only:
// Playwright can't drive WebKit's service workers.
test.use({ serviceWorkers: 'allow' });

test('after one visit, the game opens and plays offline', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'service worker testing needs Chromium');
  await prepare(page);
  await page.goto('/');
  await expect(statusLine(page)).toBeVisible();

  // Wait until the service worker controls the page (it installs on the first load).
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15_000 })
    .toBe(true);
  await expect(statusLine(page)).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(statusLine(page)).toBeVisible();
  await expect(page.locator('[data-square="e4"]')).toBeVisible();
  // Bundled fonts came from the cache too (no Google Fonts).
  const fontsOk = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.family.includes('Fredoka') && f.status === 'loaded');
  });
  expect(fontsOk).toBe(true);
});
