// Site pages: trust strip, source-code link, About page, workflow examples. Chromium only.
import { test, expect } from '@playwright/test';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'chromium', 'one browser is enough'));

test('home puts privacy and open source up front; every page links the source code', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.trust')).toContainText('never leave your device');
  await expect(page.locator('.trust a')).toHaveAttribute('href', 'https://github.com/Prasadchowdar/pdfturtle');
  for (const path of ['/', '/merge-pdf', '/page/about']) {
    await page.goto(path);
    await expect(page.locator('header .gh')).toHaveAttribute('href', 'https://github.com/Prasadchowdar/pdfturtle');
    await expect(page.locator('footer')).not.toContainText('Source code');
  }
});

test('about page says who makes it', async ({ page }) => {
  await page.goto('/page/about');
  await expect(page.locator('main')).toContainText('Prasad Nadella');
  await expect(page.locator('main')).toContainText('open source on GitHub');
});

test('workflows page offers two examples; "Use this" saves one ready to run', async ({ page }) => {
  await page.goto('/workflows');
  const examples = page.locator('.wf-examples .wf-item');
  await expect(examples).toHaveCount(2);
  await expect(examples.first()).toContainText('Merge PDF');
  await examples.first().locator('.wf-use').click();
  await expect(page).toHaveURL(/\/workflow\/0$/);
  await page.goto('/workflows');
  await expect(page.locator('.wf-list').first().locator('.wf-run')).toHaveCount(1);
  await expect(page.locator('.wf-examples .wf-item')).toHaveCount(1); // the used example isn't offered again
});

test('a long account name never makes the phone page wider than the screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const r = await page.request.post('/api/auth/signup', { data: { name: 'NADELLA N V S DURGA VARAPRASAD LONGNAME', email: `long${Date.now()}@example.com`, password: 'long-name-pass-1' } });
  expect(r.status()).toBe(201);
  await page.goto('/');
  await expect(page.locator('.acct-name .avatar')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
