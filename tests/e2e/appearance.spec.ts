import { expect, openGame, statusLine, test } from './fixtures';

const board = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.getAttribute('data-board'));

test.describe('default appearance follows the device', () => {
  test.describe('dark device', () => {
    test.use({ colorScheme: 'dark' });
    test('new players get the berry board', async ({ page }) => {
      await openGame(page);
      await expect(statusLine(page)).toBeVisible();
      expect(await board(page)).toBe('berry');
    });
  });

  test.describe('light device', () => {
    test.use({ colorScheme: 'light' });
    test('new players get the sunny board', async ({ page }) => {
      await openGame(page);
      await expect(statusLine(page)).toBeVisible();
      expect(await board(page)).toBe('sunny');
    });
  });

  test('switching the device to dark mode while playing switches to berry', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openGame(page);
    await expect(statusLine(page)).toBeVisible();
    expect(await board(page)).toBe('sunny');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => board(page)).toBe('berry');
  });

  test('a board the player picks in Settings wins over the device', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openGame(page);
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page
      .getByRole('dialog', { name: 'Settings' })
      .getByRole('radio', { name: /mint/i })
      .click();
    await expect.poll(() => board(page)).toBe('mint');
    await page.reload();
    await expect(statusLine(page)).toBeVisible();
    expect(await board(page)).toBe('mint');
  });
});
