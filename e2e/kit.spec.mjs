// "Type in, get the result" tools (kit/*): the shared page on every browser, every tool once on Chromium.
// The maths itself is checked against reference values in check.mjs.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { KIT, SECTIONS } from '../src/kit/registry.js';

const errorsOf = (page) => { const errors = []; page.on('pageerror', (e) => errors.push(e.message)); return errors; };
const set = async (page, name, value) => { await page.locator(`[name="${name}"]`).fill(String(value)); };
const answer = (page) => page.locator('.kit-main output');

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
    try { await answer(page).waitFor({ timeout: 10_000 }); } catch { ok = false; }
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
  for (const p of ['/calculators', '/finance-calculators', '/loan-calculator', '/unit-converter']) expect(xml).toContain(`${p}</loc>`);
});

test('a calculator page never downloads the 550 KB PDF engine', async ({ page }) => {
  test.skip(info().project.name !== 'chromium', 'one browser is enough');
  const loaded = [];
  page.on('request', (r) => { if (/\/assets\/(ops|render)-/.test(r.url())) loaded.push(r.url()); });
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
