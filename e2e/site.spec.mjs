// Site pages: trust strip, source-code link, About page, workflow examples. Chromium only.
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { TOOLS } from '../src/tools.js';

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
    await page.locator('.kit-box[aria-busy]').waitFor({ state: 'detached', timeout: 10_000 }); // kit tools: wait for the answer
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

// Layout: no two visible controls, headings or cards sit on top of each other, at phone and desktop width.
// Covers every page in the sitemap (start screen) and, for the batch 1-2 tools, the screen with a file
// loaded and the result screen. Floating buttons (position: fixed) cover content while you scroll by design,
// so they are checked at the bottom of the page, where nothing may stay hidden under them.
// Answers inside a closed <details> still have a box in Chrome but are not shown, so they are skipped.
const OVERLAPS = (withFixed) => {
  const fixed = (e) => { for (let n = e; n; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') return true; return false; };
  const sel = 'a,button,input:not([type=hidden]),select,textarea,label,h1,h2,h3,h4,p,figure,figcaption,.card,.fcard,.ico,.mini,img,canvas';
  const vis = [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0 && !e.closest('[hidden]') && !e.closest('details:not([open]) > :not(summary)'); });
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '') + (e.textContent ? ` "${e.textContent.trim().slice(0, 25)}"` : '');
  const out = [];
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const a = vis[i], b = vis[j];
    if (a.contains(b) || b.contains(a) || (a.tagName === 'LABEL' && a.control === b) || (b.tagName === 'LABEL' && b.control === a)) continue;
    if (!withFixed && (fixed(a) || fixed(b))) continue;
    if (withFixed && !fixed(a) && !fixed(b)) continue;
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left), iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
    if (ix > 3 && iy > 3) out.push(`${name(a)} × ${name(b)}`);
  }
  return out;
};
async function overlapsHere(page) {
  const top = await page.evaluate(OVERLAPS, false);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(50);
  const bottom = await page.evaluate(OVERLAPS, true);
  await page.evaluate(() => window.scrollTo(0, 0));
  return [...top, ...bottom.map((o) => `at the bottom: ${o}`)];
}

const NEW_TOOLS = {
  'reverse-pdf': ['a.pdf'], 'duplicate-pages': ['a.pdf'], 'extract-odd-even-pages': ['a.pdf'], 'remove-blank-pages': ['a.pdf'],
  'merge-front-back-scans': ['a.pdf', 'b.pdf'], 'n-up-pdf': ['a.pdf'], 'pdf-booklet': ['a.pdf'], 'resize-pdf': ['a.pdf'], 'add-margins-pdf': ['a.pdf'],
  'header-footer-pdf': ['a.pdf'], 'bates-numbering': ['a.pdf'], 'flatten-pdf': ['a.pdf'], 'pdf-metadata': ['a.pdf'], 'remove-pdf-metadata': ['a.pdf'],
  'change-pdf-password': ['a.pdf'], 'pdf-to-text': ['a.pdf'], 'text-to-pdf': ['notes.txt'], 'pdf-word-counter': ['a.pdf'], 'pdf-info': ['a.pdf'],
  'pdf-to-png': ['a.pdf'], 'extract-images-from-pdf': ['scan.pdf'], 'compress-image': ['image.png'], 'compress-image-to-size': ['image.png'],
  'resize-image': ['image.png'], 'convert-image': ['image.png'], 'crop-image': ['image.png'], 'rotate-image': ['image.png'], 'grayscale-image': ['image.png'],
  'remove-white-background': ['signature.png'], 'signature-extractor': ['signature.png'], 'add-text-to-image': ['image.png'], 'add-border-image': ['image.png'],
  'circle-crop-image': ['image.png'], 'merge-images': ['image.png', 'photo.png'], 'remove-image-metadata': ['image.png'],
};

for (const [label, width] of [['phone', 360], ['desktop', 1280]]) {
  test(`nothing overlaps on any page start screen (${label})`, async ({ page, request }, info) => {
    test.skip(info.project.name !== 'chromium', 'layout check runs once per width');
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height: 900 });
    const xml = await (await request.get('/sitemap.xml')).text();
    const paths = [...xml.matchAll(/<loc>[^<]*?(\/[^<]*)<\/loc>/g)].map((m) => new URL(m[1], 'http://x').pathname);
    const bad = [];
    for (const p of paths) {
      await page.goto(p);
      await page.locator('.kit-box[aria-busy]').waitFor({ state: 'detached', timeout: 10_000 });
      for (const o of await overlapsHere(page)) bad.push(`${p}: ${o}`);
    }
    expect(bad).toEqual([]);
  });

  test(`nothing overlaps with a file loaded or on the result, new tools (${label})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'layout check runs once per width');
    test.setTimeout(400_000);
    await page.setViewportSize({ width, height: 900 });
    const bad = [];
    for (const [id, files] of Object.entries(NEW_TOOLS)) {
      await page.goto(`/${id}`);
      await page.locator('input[type=file]').first().setInputFiles(files.map((n) => path.join(import.meta.dirname, '.files', n)));
      await expect(page.locator('.go')).toBeVisible();
      for (const o of await overlapsHere(page)) bad.push(`${id} (file loaded): ${o}`);
      if (id === 'add-text-to-image') await page.locator('.side textarea').fill('Ravi Kumar');
      if (id === 'change-pdf-password') { const p = page.locator('.side input[type=password]'); await p.nth(1).fill('n3w-pass'); await p.nth(2).fill('n3w-pass'); }
      await page.locator('.go').click();
      await expect(page.locator('main.done, .side .err:not([hidden])').first()).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(300); // result preview image loads
      for (const o of await overlapsHere(page)) bad.push(`${id} (result): ${o}`);
    }
    expect(bad).toEqual([]);
  });
}

test('every tool button fits on one line on a phone, so the floating buttons never overlap', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'layout check runs once');
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/merge-pdf');
  const labels = TOOLS.map((x) => x.btn);
  expect(labels.length).toBeGreaterThan(60);
  const tall = await page.evaluate((ls) => {
    const b = Object.assign(document.createElement('button'), { className: 'go' });
    document.body.append(b);
    const out = [];
    for (const l of ls) { b.textContent = l + ' ➜'; if (b.getBoundingClientRect().height > 60) out.push(l); }
    b.remove();
    return out;
  }, labels);
  expect(tall).toEqual([]);
});
