import { test, expect } from '@playwright/test';

for (const [platform, first] of [['Win32', 'windows'], ['Linux x86_64', 'linux'], ['MacIntel', 'mac']]) {
  test(`picker prioritizes ${platform} and retains all installers`, async ({ page }) => {
    await page.addInitScript(value => Object.defineProperty(navigator, 'platform', { get: () => value }), platform);
    await page.goto('/');
    const primary = page.locator('[data-get]');
    await expect(primary).toHaveAttribute('href', first === 'mac' ? '#get' : '/download/' + first);
    const trigger = first === 'mac' ? primary : page.locator('.picker');
    await trigger.press('Enter');
    const picker = page.getByRole('dialog', { name: 'Download Cave' });
    const choices = picker.locator('[data-art]');
    await expect(choices.first()).toHaveAttribute('href', '/download/' + first);
    expect((await choices.evaluateAll(items => items.map(item => item.getAttribute('href')))).sort()).toEqual(
      ['/download/linux', '/download/mac', '/download/mac-intel', '/download/windows']
    );
    await expect(picker.getByRole('link', { name: /checksums/ })).toHaveAttribute('href', 'https://github.com/OpenCoven/coven-cave/releases/latest');
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(trigger).toBeFocused();
  });
}

test('the native download preserves the received installer bytes', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'platform', { get: () => 'Linux x86_64' }));
  const payload = Buffer.alloc(4096, 7);
  await page.route('**/download/linux', route => route.fulfill({
    contentType: 'application/octet-stream',
    headers: { 'Content-Disposition': 'attachment; filename="CovenCave.AppImage"' },
    body: payload,
  }));
  await page.goto('/');
  await expect(page.locator('[data-get]')).toHaveAttribute('href', '/download/linux');
  const pending = page.waitForEvent('download');
  await page.locator('[data-get]').click();
  const download = await pending;
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream!) chunks.push(chunk);
  expect(Buffer.concat(chunks)).toEqual(payload);
  expect(download.suggestedFilename()).toBe('CovenCave.AppImage');
});

test('a resolver handoff navigates to release information', async ({ page }) => {
  await page.route('**/download/linux', route => route.fulfill({
    status: 302, headers: { Location: '/release-info' },
  }));
  await page.route('**/release-info', route => route.fulfill({ contentType: 'text/html', body: '<p>Available releases</p>' }));
  await page.goto('/#get');
  await page.locator('[data-art="linux-amd64"]').click();
  await expect(page).toHaveURL(/\/release-info$/);
});

for (const platform of ['Linux aarch64', 'iPhone', 'Unknown']) {
  test(`no architecture guess on ${platform}`, async ({ page }) => {
    await page.addInitScript(value => Object.defineProperty(navigator, 'platform', { get: () => value }), platform);
    await page.goto('/');
    await expect(page.locator('[data-get]')).toHaveAttribute('href', '#get');
    await page.locator('[data-get]').click();
    await expect(page.locator('.platforms a')).toHaveCount(4);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-get]')).toBeFocused();
  });
}
