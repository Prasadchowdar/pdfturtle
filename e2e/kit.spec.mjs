// "Type in, get the result" tools (kit/*): the shared page on every browser, every tool once on Chromium.
// The maths itself is checked against reference values in check.mjs.
import { test, expect, chromium } from '@playwright/test';
import fs from 'node:fs';
import { KIT, SECTIONS } from '../src/kit/registry.js';

const errorsOf = (page) => { const errors = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };
const set = async (page, name, value) => { await page.locator(`[name="${name}"]`).fill(String(value)); };
const answer = (page) => page.locator('.kit-main output');
const ENGINE = /\/assets\/(ops|render|text)-/; // the PDF engine (pdf-lib, fonts, shaping)

// Shared page, every browser: typing updates the answer, bad input gives a message, the CSV downloads.
test('loan calculator: live answer, friendly error, schedule download', async ({ page }) => {
  const errors = errorsOf(page);
  await page.goto('/loan-calculator');
  await expect(answer(page)).toHaveText(/^1[,.\s ]?863[.,]93$/);
  await set(page, 'amount', '100000'); await set(page, 'rate', '0'); await set(page, 'years', '10');
  await expect(answer(page)).toHaveText(/^833[.,]33$/);
  await set(page, 'amount', '');
  await expect(page.locator('.kit-out .err')).toHaveText('Enter the loan amount.');
  await set(page, 'amount', '5000');
  await expect(page.locator('.kit-out .err')).toHaveCount(0);
  await expect(page.locator('.kit-table tbody tr')).toHaveCount(10);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download schedule (CSV)' }).click()]);
  expect(dl.suggestedFilename()).toBe('loan-schedule.csv');
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  expect(csv.split('\n')[0]).toBe('Year,Principal paid,Interest paid,Balance');
  expect(csv.trim().split('\n')).toHaveLength(11);
  await expect(page.locator('.tool-info h2').first()).toHaveText('How to use the loan calculator');
  if (info().project.name.startsWith('mobile')) expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
const info = () => test.info();

test('fields that do not apply are hidden, and come back with the right choice', async ({ page }) => {
  await page.goto('/bmi-calculator');
  await expect(page.locator('[data-key="cm"]')).toBeVisible();
  await expect(page.locator('[data-key="ft"]')).toBeHidden();
  await page.locator('[name="system"]').selectOption('imperial');
  await expect(page.locator('[data-key="cm"]')).toBeHidden();
  await set(page, 'weight', '154'); await set(page, 'ft', '5'); await set(page, 'inch', '9');
  await expect(answer(page)).toHaveText(/^22[.,]7$/);
});

test('scientific calculator reads maths, refuses code', async ({ page }) => {
  await page.goto('/scientific-calculator');
  await set(page, 'expr', '(3 + 4) * 2^3');
  await expect(answer(page)).toHaveText('56');
  await set(page, 'expr', 'alert(1)');
  await expect(page.locator('.kit-out .err')).toContainText('Unknown name');
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); void d.dismiss(); });
  await set(page, 'expr', '<img src=x onerror=alert(1)>');
  await expect(page.locator('.kit-out .err')).toBeVisible();
  expect(await page.locator('.kit-out img').count()).toBe(0);
  expect(dialogs).toEqual([]);
});

// Every kit tool, once: opens from its own address with its text, shows an answer, no page errors.
test('every kit tool opens and answers on its defaults', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'one browser is enough for the full list');
  test.setTimeout(240_000);
  const errors = errorsOf(page);
  const bad = [];
  for (const t of KIT) {
    await page.goto(`/${t.id}`);
    await expect(page.locator('h1')).toHaveText(t.name);
    let ok = true;
    try { await answer(page).or(page.locator('.kit-live')).first().waitFor({ timeout: 10_000 }); } catch { ok = false; }
    if (!ok) bad.push(`${t.id}: ${await page.locator('.kit-out').textContent().catch(() => 'no result box')}`);
    if (!(await page.locator('.tool-info').count())) bad.push(`${t.id}: no how-to text`);
  }
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});

test('section pages list their tools; home search finds kit and PDF tools', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'one browser is enough');
  for (const [k, s] of Object.entries(SECTIONS)) {
    await page.goto(`/${s.path}`);
    await expect(page.locator('h1')).toHaveText(s.label);
    await expect(page.locator('main .grid .card')).toHaveCount(KIT.filter((x) => x.sec === k).length);
  }
  await page.goto('/');
  const q = page.getByRole('searchbox', { name: 'Search all tools' });
  await q.fill('mortgage');
  await expect(page.locator('.search-results .card').first()).toContainText('Loan calculator');
  await expect(page.locator('.pills')).toBeHidden();
  await q.fill('merge pdf');
  await expect(page.locator('.search-results .card').first()).toContainText('Merge PDF');
  await q.fill('zzqx');
  await expect(page.locator('.search-results')).toContainText('No tool matches');
  await q.fill('');
  await expect(page.locator('.pills')).toBeVisible();
  await q.fill('percent');
  await q.press('Enter');
  await expect(page).toHaveURL(/\/percentage-calculator$/);
  await expect(answer(page)).toHaveText('12');
});

test('server HTML of a kit tool has its title and text; sitemap lists kit pages', async ({ request }) => {
  test.skip(info().project.name !== 'chromium', 'API test runs once');
  const html = await (await request.get('/compound-interest')).text();
  expect(html).toContain('<title>Compound interest calculator: free online, no sign-up · PDFturtle</title>');
  expect(html).toContain('How to use the compound interest calculator');
  expect(html).toContain('rule of 72');
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const p of ['/calculators', '/finance-calculators', '/utilities', '/loan-calculator', '/unit-converter', '/qr-generator', '/invoice-generator']) expect(xml).toContain(`${p}</loc>`);
});

test('a calculator page never downloads the 550 KB PDF engine', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'one browser is enough');
  const loaded = [];
  page.on('request', (r) => { if (ENGINE.test(r.url())) loaded.push(r.url()); });
  await page.goto('/tip-calculator');
  await expect(answer(page)).toBeVisible();
  await page.waitForTimeout(2500); // past the 1.5 s engine warm-up
  expect(loaded).toEqual([]);
});

// iPhones show a keypad with no minus key for inputmode="decimal", so fields that take negatives must not use it.
test('fields that accept negative numbers keep a keyboard with a minus key', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'markup check, one browser is enough');
  await page.goto('/quadratic-solver');
  await expect(answer(page)).toBeVisible();
  for (const k of ['a', 'b', 'c']) expect(await page.locator(`[name="${k}"]`).getAttribute('inputmode')).toBeNull();
  await page.goto('/loan-calculator');
  await expect(answer(page)).toBeVisible();
  expect(await page.locator('[name="amount"]').getAttribute('inputmode')).toBe('decimal');
  await page.goto('/vat-calculator');
  await expect(page.locator('.tool-info h2').first()).toHaveText('How to use the VAT & sales tax calculator');
});

// ---------- everyday utilities and business documents ----------
test('a QR code made here is read back by the scanner (any language, emoji)', async ({ page }, ti) => {
  const errors = errorsOf(page);
  const msg = 'Hello 世界 🙂 https://pdfturtle.com';
  await page.goto('/qr-generator');
  await page.locator('[name="content"]').fill(msg);
  await expect(page.locator('.kit-img img')).toHaveJSProperty('complete', true);
  await expect.poll(() => page.locator('.kit-img img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(100);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
  expect(dl.suggestedFilename()).toBe('qr-code.png');
  const png = ti.outputPath('qr.png');
  await dl.saveAs(png);
  expect(fs.readFileSync(png).subarray(1, 4).toString()).toBe('PNG');
  await page.goto('/qr-scanner');
  await page.locator('.scan input[type=file]').setInputFiles(png);
  await expect(page.locator('.scan-text')).toHaveText(msg, { timeout: 20_000 });
  await expect(page.locator('.scan .kit-main span')).toHaveText('Text');
  expect(errors).toEqual([]);
});

test('scanner shows links without opening them, and says so when there is no code', async ({ page }, ti) => {
  await page.goto('/qr-generator');
  await page.locator('[name="content"]').fill('https://example.com/a?b=1');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
  const png = ti.outputPath('link.png'); await dl.saveAs(png);
  await page.goto('/qr-scanner');
  await page.locator('.scan input[type=file]').setInputFiles(png);
  const open = page.getByRole('link', { name: 'Open example.com' });
  await expect(open).toHaveAttribute('href', 'https://example.com/a?b=1');
  await expect(open).toHaveAttribute('rel', 'noopener noreferrer nofollow');
  expect(page.url()).toMatch(/\/qr-scanner$/);
  // A picture with no QR code in it.
  await page.locator('.scan input[type=file]').setInputFiles({ name: 'blank.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.locator('.scan-msg')).toContainText('No QR code found');
});

test('barcode: check digit added, wrong one explained, picture drawn', async ({ page }) => {
  await page.goto('/barcode-generator');
  await page.locator('[name="format"]').selectOption('EAN13');
  await page.locator('[name="value"]').fill('400638133393');
  await expect(answer(page)).toHaveText('4006381333931');
  await expect.poll(() => page.locator('.kit-img img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(100);
  await page.locator('[name="value"]').fill('4006381333932');
  await expect(page.locator('.kit-out .err')).toContainText('should be 1');
});

test('invoice: the PDF engine loads only on click, and the PDF downloads', async ({ page }) => {
  const errors = errorsOf(page);
  const engine = [];
  page.on('request', (r) => { if (ENGINE.test(r.url())) engine.push(r.url()); });
  await page.goto('/invoice-generator');
  await page.locator('[name="items"]').fill('Design | 1 | 1200\nHosting | 12 | 15.50');
  await page.locator('[name="tax"]').fill('20');
  await expect(answer(page)).toHaveText(/1[,.\s ]?663[.,]20/);
  await page.waitForTimeout(2000);
  expect(engine).toEqual([]);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download invoice PDF' }).click()]);
  expect(dl.suggestedFilename()).toBe('invoice-INV-0001.pdf');
  const pdf = fs.readFileSync(await dl.path());
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(1500); // plain Latin text uses the built-in PDF font, so files are small
  expect(engine.length).toBeGreaterThan(0);
  await page.locator('[name="items"]').fill('just words');
  await expect(page.locator('.kit-out .err')).toContainText('Line 1');
  expect(errors).toEqual([]);
});

test('countdown timer rings, and leaving the page stops it', async ({ page }) => {
  await page.goto('/countdown-timer');
  await page.locator('[name="m"]').fill('0');
  await page.locator('[name="s"]').fill('2');
  await expect(page.locator('.timer-clock')).toHaveText('0:02');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => page.title()).toMatch(/^⏱/);
  await expect(page.locator('.timer-done')).toBeVisible({ timeout: 8000 });
  await expect.poll(() => page.title()).not.toMatch(/^⏱/);
  // Start a long one, then leave through the site menu: the timer and the title must not follow.
  await page.locator('[name="m"]').fill('5');
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => page.title()).toMatch(/^⏱/);
  await page.locator('.top a[href="/"]').first().click(); // the logo: visible on phones too
  await expect(page.locator('h1')).toHaveText(/Every tool you need/);
  await page.waitForTimeout(800);
  expect(await page.title()).not.toMatch(/⏱/);
});

test('pomodoro: start, pause, skip to a break, reset', async ({ page }) => {
  await page.goto('/pomodoro-timer');
  await expect(page.locator('.timer-clock')).toHaveText('25:00');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.timer-clock')).not.toHaveText('25:00', { timeout: 3000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.timer-phase')).toHaveText('Short break');
  await expect(page.locator('.timer-count')).toHaveText('Focus blocks done: 1');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('.timer-phase')).toHaveText('Focus');
  await expect(page.locator('.timer-clock')).toHaveText('25:00');
});

test('random tools: numbers stay in range without repeats; colours show swatches', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'one browser is enough');
  await page.goto('/random-number');
  await page.locator('[name="min"]').fill('1'); await page.locator('[name="max"]').fill('20'); await page.locator('[name="count"]').fill('20');
  await page.locator('[name="unique"]').check(); await page.locator('[name="sort"]').check();
  await expect(answer(page)).toHaveText(Array.from({ length: 20 }, (_, i) => i + 1).join(', '));
  await page.locator('[name="sort"]').uncheck();
  const seen = new Set();
  for (let i = 0; i < 5; i++) { seen.add(await answer(page).textContent()); await page.getByRole('button', { name: 'Generate again' }).click(); }
  expect(seen.size).toBeGreaterThan(1);
  await page.goto('/random-color');
  await expect(page.locator('.kit-swatch')).toHaveCount(6);
  await page.locator('[name="count"]').fill('12');
  await expect(page.locator('.kit-swatch')).toHaveCount(12);
});

test('time zone converter: a known conversion and the world table', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'one browser is enough');
  await page.goto('/timezone-converter');
  await page.locator('[name="date"]').fill('2026-07-01');
  await page.locator('[name="time"]').fill('09:00');
  await page.locator('[name="from"]').selectOption('America/New_York');
  await page.locator('[name="to"]').selectOption('Asia/Kolkata');
  await expect(answer(page)).toContainText(/18:30|06:30\s?PM/); // the reader's own clock style
  await expect(page.locator('.kit-list')).toContainText('+9 h 30 min');
  await expect(page.locator('.kit-table tbody tr')).toHaveCount(12);
  // Modern names are offered even where the browser's own list still has the old ones.
  for (const z of ['Asia/Kolkata', 'Europe/Kyiv', 'Asia/Ho_Chi_Minh']) await expect(page.locator(`[name="to"] option[value="${z}"]`)).toHaveCount(1);
  await expect(page.locator('[name="to"] option[value="Asia/Calcutta"]')).toHaveCount(0);
  await page.locator('[name="date"]').fill('2026-03-08');
  await page.locator('[name="time"]').fill('02:30');
  await expect(page.locator('.kit-note')).toContainText('does not exist');
});

// A browser of its own with a fake camera (a Chromium feature), so the other tests keep normal settings.
test('the camera turns off when you leave the scanner page', async ({ baseURL }) => {
  test.skip(info().project.name !== 'chromium', 'fake camera is a Chromium feature');
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  try {
    const ctx = await browser.newContext({ baseURL, permissions: ['camera'] });
    const page = await ctx.newPage();
    // Keep a handle on every stream the page opens, to see whether its tracks were stopped.
    await page.addInitScript(() => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.__streams = [];
      navigator.mediaDevices.getUserMedia = async (c) => { const s = await real(c); window.__streams.push(s); return s; };
    });
    const states = () => page.evaluate(() => window.__streams.flatMap((s) => s.getTracks()).map((tr) => tr.readyState));
    await page.goto('/qr-scanner');
    await page.getByRole('button', { name: 'Use camera' }).click();
    await expect(page.locator('.scan-video')).toBeVisible();
    await expect(page.locator('.scan-msg')).toContainText('Point the camera');
    expect(await states()).toEqual(['live']);
    await page.getByRole('button', { name: 'Stop camera' }).click();
    expect(await states()).toEqual(['ended']);
    await page.getByRole('button', { name: 'Use camera' }).click();
    await expect(page.locator('.scan-msg')).toContainText('Point the camera');
    await page.locator('.top a[href="/merge-pdf"]').first().click();
    await expect(page).toHaveURL(/\/merge-pdf$/);
    expect(await states()).toEqual(['ended', 'ended']);
  } finally { await browser.close(); }
});
