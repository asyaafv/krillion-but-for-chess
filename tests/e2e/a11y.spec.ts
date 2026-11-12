import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openGame, statusLine, test } from './fixtures';

/** WCAG 2.1 AA checks (contrast, labels, roles, focus) on whatever is on screen. */
async function audit(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // TODO(board a11y PR from workstream C): react-chessboard renders every piece as an unnamed,
    // focusable role="button". Delete this exclusion once that fix is merged.
    .exclude('.pb-piece-slot')
    .analyze();
  const summary = violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
  expect(summary, `${label}: accessibility violations`).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} mode`, () => {
    test.use({ colorScheme: scheme });

    test('game screen and every dialog are accessible', async ({ page }) => {
      await openGame(page);
      await expect(statusLine(page)).toContainText('Your move');
      await page.waitForTimeout(500); // let entrance animations settle
      await audit(page, 'game screen');

      for (const [button, dialog] of [
        ['How to play', 'How to play'],
        ['Statistics', 'Statistics'],
        ['Settings', 'Settings'],
      ] as const) {
        await page.getByRole('button', { name: button }).first().click();
        await expect(page.getByRole('dialog', { name: dialog })).toBeVisible();
        await page.waitForTimeout(500);
        await audit(page, `${dialog} dialog`);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toHaveCount(0);
      }
    });
  });
}
