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
  await page.locator('.acct-name').click();
  const box = await page.locator('.acct-menu .drop').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('every page fits a phone screen (no sideways scrolling)', async ({ page, request }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 360, height: 800 });
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>[^<]*?(\/[^<]*)<\/loc>/g)].map((m) => new URL(m[1], 'http://x').pathname);
  expect(paths.length).toBeGreaterThan(40);
  const wide = [];
  for (const p of [...paths, '/login', '/signup', '/workflows']) {
    await page.goto(p);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 360) wide.push(`${p} (${w}px)`);
  }
  expect(wide).toEqual([]);
});

test('Contact page shows the support address, in the server HTML too', async ({ page, request }) => {
  expect(await (await request.get('/page/contact')).text()).toContain('href="mailto:support@example.test"');
  await page.goto('/page/contact');
  await expect(page.locator('.page-body a[href="mailto:support@example.test"]')).toHaveText('support@example.test');
});
