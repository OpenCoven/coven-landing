import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';

test('local coordination, install, and nine documented integrations', async ({ page }) => {
  const stats: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/api/site-stats')) stats.push(request.url());
  });
  await page.goto('/');
  await expect(page).toHaveTitle(/OpenCoven/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Many agents.\s*One codebase./);
  await expect(page.locator('#install')).toHaveText('npm i -g @opencoven/cli');
  const items = page.locator('.runtimes a:not([aria-hidden])');
  await expect(items.locator('span')).toHaveText(['Claude Code', 'Codex', 'GitHub Copilot', 'Gemini', 'Hermes', 'OpenClaw', 'OpenCode', 'Ollama', 'LM Studio']);
  await expect(items.locator('small')).toContainText(['Built in', 'Built in', 'Built in', 'Experimental', 'Adapter', 'Opt-in plugin', 'Adapter', 'Local', 'Local']);
  await expect(page.locator('.quick, .tour')).toHaveCount(0);
  await expect(page.locator('.flight')).toHaveAttribute('href', 'https://testflight.apple.com/join/61Dqw8y4');
  await expect(page.locator('.flight span')).toBeHidden();
  await page.locator('.flight').hover();
  await expect(page.locator('.flight span')).toBeVisible();
  expect(stats).toEqual([]);
});

test('CLI copy uses the visible command without the shell prompt', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await page.getByRole('button', { name: 'Copy CLI install command' }).click();
  await expect(page.locator('.copy-status')).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual('npm i -g @opencoven/cli');
});

test('desktop and mobile navigation use the same destinations', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const links = nav.locator('a:visible:not(.brand)');
  await expect(links).toHaveText(['Docs', 'Discord', 'GitHub']);
  const routes = await links.evaluateAll(items => items.map(item => item.getAttribute('href')));
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = nav.locator('summary');
  await menu.press('Enter');
  await expect(links).toHaveCount(3);
  expect(await links.evaluateAll(items => items.map(item => item.getAttribute('href')))).toEqual(routes);
  await page.keyboard.press('Escape');
  await expect(links).toHaveCount(0);
  await expect(menu).toBeFocused();
  await page.locator('.scroll-cue').click();
  await expect(page.locator('.journey')).toBeInViewport();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('static claim, diff, command and downloads stay readable', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#install')).toBeVisible();
    await expect(page.locator('.copy')).toBeHidden();
    await page.locator('[data-get]').click();
    await expect(page.locator('[data-art="mac-x64"]')).toBeVisible();
    await page.goto('/how-it-works/');
    await expect(page.getByText('Claim refused')).toBeVisible();
    await page.locator('[data-review]').click();
    await expect(page.locator('.diff')).toBeVisible();
    await expect(page.locator('.buttons')).toBeHidden();
  });
});

test('appearance follows system changes until explicitly overridden on either route', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  const theme = page.getByRole('combobox', { name: 'Appearance' });
  await expect(theme).toHaveValue('system');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await theme.selectOption('light');
  await expect(page.locator('[data-day]')).toHaveAttribute('media', 'all');
  await page.goto('/how-it-works/');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await theme.selectOption('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await theme.selectOption('system');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(theme).toHaveValue('system');
});

test('the raven tint is confined to the artwork', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const picture = page.locator('.art picture');
  const opacity = () => picture.evaluate(el => getComputedStyle(el, '::after').opacity);
  await page.mouse.move(960, 285);
  await expect.poll(opacity).toBe('0.58');
  await page.locator('.flight').hover();
  await expect.poll(opacity).toBe('0');
});

test('homepage omits the footer and keeps legal routes available', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer')).toHaveCount(0);
  for (const path of ['/privacy/', '/terms/']) expect((await page.request.get(path)).ok()).toBe(true);
});

test('how-it-works renders with its own head and no template bindings', async ({ page }) => {
  await page.goto('/how-it-works/');
  await expect(page).toHaveTitle(/How it works/);
  await expect(page.locator('main')).toBeAttached();
  await expect(page.locator('.scene', { hasText: 'Two worktrees' })).toBeAttached();
});

test('privacy table remains keyboard accessible on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/privacy/');

  const table = page.getByRole('region', { name: 'Data collection details' });
  await expect(table).toHaveAttribute('tabindex', '0');
  await expect.poll(() => table.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);

  await table.focus();
  await expect(table).toBeFocused();
});

test('no unexpected console errors or uncaught exceptions', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.locator('.copy')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [width, height] of [[320,568],[375,667],[390,844],[500,900],[568,320],[720,600],[768,1024],[844,390],[1024,600],[1040,900],[1366,768],[1440,900]]) {
  test(`current homepage reflows at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.scroll-cue')).toBeInViewport();
    await expect(page.locator('[data-get]')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1)).toBe(true);
  });
}

test('current homepage has no serious or critical accessibility violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter(v => ['serious', 'critical'].includes(v.impact || ''))).toEqual([]);
});

test('carousel supports automatic movement, pause and drag without following links', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const rail = page.locator('#runtime-list');
  const offset = () => rail.evaluate(el => el.scrollLeft);
  await expect.poll(offset).toBeGreaterThan(5);
  await page.getByRole('button', {name:'Pause carousel'}).click();
  await expect(page.getByRole('button', {name:'Play carousel'})).toBeVisible();
  const before = await offset();
  const box = (await rail.boundingBox())!;
  await page.mouse.move(box.x + 200, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await offset()).not.toBe(before);
  await expect(page).toHaveURL(/\/$/);
  await expect(rail).toBeVisible();
});

test('reduced motion starts paused and keyboard navigation reaches the final integration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Play carousel' })).toBeVisible();
  await page.locator('.claude').first().press('End');
  await expect(page.locator('.lmstudio').first()).toBeFocused();
  await expect(page.locator('.lmstudio').first()).toBeInViewport();
});

test('scroll from the opening through the same issue and back', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1366,height:900});
  await page.goto('/');
  const board = page.locator('#outcomes');
  await page.locator('.scroll-cue').click();
  await expect(board).toBeInViewport();
  await expect(board).toHaveAttribute('data-stage','0');
  const settled = async (index: number) => {
    await expect.poll(() => page.locator('.stops i').nth(index).evaluate(stop =>
      Math.abs(stop.getBoundingClientRect().top - stop.closest('main')!.getBoundingClientRect().top)
    )).toBeLessThan(2);
  };
  await settled(0);
  await page.mouse.move(850,450);
  await page.mouse.wheel(0,800);
  await expect(board).toHaveAttribute('data-stage','1');
  await settled(1);
  await expect(board.locator('.owner')).toHaveText('Claimed by Hexi');
  await page.mouse.wheel(0,800);
  await expect(board).toHaveAttribute('data-stage','2');
  await settled(2);
  await page.locator('[data-review]').click();
  await expect(page.getByRole('dialog')).toContainText('Pending review');
  await page.keyboard.press('Escape');
  await page.locator('.back-top').click();
  await expect(page.locator('[data-get]')).toBeInViewport();
});

test.describe('mobile walkthrough', () => {
  test.use({ hasTouch:true, isMobile:true, reducedMotion:'reduce' });
  for (const [width,height] of [[320,568],[375,667],[390,844],[430,932]]) {
    test(`touch navigation and progress at ${width}px`, async ({ page }) => {
      await page.setViewportSize({width,height});
      await page.goto('/');
      const meter = page.getByRole('progressbar', {name:'Page progress'});
      await expect(meter).toHaveAttribute('aria-valuenow','1');
      await page.evaluate(() => document.addEventListener('click', event => {
        const main = document.querySelector('main')!;
        console.debug('Touch', (event.target as Element).outerHTML.slice(0,70), main.scrollTop);
      }, true));
      page.on('console', msg => { if(msg.text().startsWith('Touch')) console.log(msg.text()); });
      // Tap actual screen coordinates so automation cannot reposition the
      // sticky panel via scrollIntoView before dispatching a touch.
      const tap = async (selector: string) => {
        const target = page.locator(selector);
        await expect(target).toBeInViewport({ratio:1});
        await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

        const box = (await target.boundingBox())!;
        await page.touchscreen.tap(box.x + box.width/2, box.y + box.height/2);
      };
      await tap('.scroll-cue');
      for (const stage of [2,3,4]) {
        await expect(meter).toHaveAttribute('aria-valuenow',String(stage));

        await expect.poll(() => page.locator('.stops i').nth(stage-2).evaluate(stop =>
          Math.abs(stop.getBoundingClientRect().top - stop.closest('main')!.getBoundingClientRect().top)
        )).toBeLessThan(2);
        expect(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
        await tap(stage === 4 ? '[data-review]' : '#advance');
      }
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('link',{name:'Close review'}).tap();
      await tap('.back-top');
      await expect(meter).toHaveAttribute('aria-valuenow','1');
      await expect(page.locator('[data-get]')).toBeInViewport();
    });
  }
});
