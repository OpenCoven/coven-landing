import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`issue scope and evidence remain readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/how-it-works/');
    const example = page.getByRole('article', { name: 'Illustrative session' });
    const issue = example.locator('.record-label');
    await expect(issue).toContainText('issue-42');
    await expect(issue).toContainText('Unclaimed');
    await expect(example.locator('.event:visible')).toContainText('same issue');
    await expect(example.locator('.result')).toHaveText(['hexi/ui', 'sage/docs']);
    await page.locator('#advance').press('Enter');
    await expect(example.locator('.result')).toHaveText(['Claim active', 'Claim refused']);
    await expect(issue).toContainText('Claimed by Hexi');
    await expect(example.locator('.event:visible')).toContainText('duplicate claim');
    await expect(page.locator('.proof a:visible')).toHaveText('Claim rules');
    await page.locator('#advance').press('Enter');
    await expect(issue).toContainText('Claimed by Hexi');
    await expect(example.locator('.event:visible kbd')).toHaveText(['Enter', /(Ctrl|⌘) . Enter/]);
    await expect(example.locator('.decision')).toHaveText('Pending review');
    await expect(page.locator('.journey [aria-current]')).toContainText('Review');
    await expect(page.locator('.proof a:visible')).toHaveText('Review guide');
    await example.getByRole('link', { name: 'Review change' }).press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Composer shortcuts' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('ui/composer/shortcuts.ts');
    await expect(dialog).toContainText('Mod+Enter');
    for (const surface of [example, dialog]) {
      expect(await surface.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(example.getByRole('link')).toBeFocused();
  });
}

for (const [action, state] of [['Accept change', 'Accepted'], ['Request changes', 'Changes requested']]) {
  test(`${state} is reversible, independent of ownership, and local`, async ({ page }) => {
    await page.goto('/how-it-works/#outcomes');
    const writes: string[] = [];
    page.on('request', request => {
      if (request.method() !== 'GET') writes.push(request.url());
    });
    await page.getByRole('link', { name: 'Review change' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Demo only');
    await dialog.getByRole('button', { name: action }).click();
    await expect(page.locator('.review-row .decision')).toHaveText(state);
    await dialog.getByRole('link', { name: 'Close review' }).click();
    await expect(page.locator('.result')).toHaveText(['Proposed', 'No edits']);
    await page.getByRole('link', { name: 'View decision' }).click();
    await dialog.getByRole('button', { name: 'Reset example' }).click();
    await expect(page.locator('.review-row .decision')).toHaveText('Pending review');
    expect(writes).toEqual([]);
  });
}

test('rapid step changes leave one visible outcome and preserve the decision', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/how-it-works/');
  const steps = page.locator('.journey button');
  await steps.nth(1).click();
  await steps.nth(2).click();
  await steps.first().click();
  await expect(page.locator('.owner')).toHaveText('Unclaimed');
  await expect(page.locator('.event:visible')).toHaveCount(1);
  await steps.nth(2).click();
  await page.locator('[data-review]').click();
  await page.getByRole('button', { name: 'Accept change' }).click();
  await page.keyboard.press('Escape');
  await steps.nth(1).click();
  await expect(page.locator('.event:visible')).toContainText('duplicate claim');
  await steps.nth(2).click();
  await expect(page.locator('.review-row .decision')).toHaveText('Accepted');
  await expect(page.locator('.change')).toBeVisible();
});
