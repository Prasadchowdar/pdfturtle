// Every tool, driven through the real UI: open the tool, add files, set options, run, download, check output.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';

const F = (n) => path.join(import.meta.dirname, '.files', n);
const SERVER = ['word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'html-to-pdf', 'pdf-to-pdfa'];

// id -> [input files, optional setup(page)]
const CASES = {
  'merge-pdf': [['a.pdf', 'b.pdf']],
  'split-pdf': [['a.pdf']],
  'remove-pages': [['a.pdf']],
  'extract-pages': [['a.pdf']],
  'organize-pdf': [['a.pdf']],
  'scan-to-pdf': [['image.png']],
  'compress-pdf': [['a.pdf']],
  'compress-pdf-to-size': [['a.pdf']],
  'repair-pdf': [['a.pdf']],
  'ocr-pdf': [['a.pdf']],
  'jpg-to-pdf': [['image.png']],
  'word-to-pdf': [['doc.docx']],
  'powerpoint-to-pdf': [['slides.pptx']],
  'excel-to-pdf': [['sheet.xlsx']],
  'html-to-pdf': [['page.html']],
  'pdf-to-jpg': [['a.pdf']],
  'pdf-to-word': [['a.pdf']],
  'pdf-to-powerpoint': [['a.pdf']],
  'pdf-to-excel': [['a.pdf']],
  'pdf-to-markdown': [['a.pdf']],
  'pdf-to-pdfa': [['a.pdf']],
  'rotate-pdf': [['a.pdf']],
  'add-page-numbers': [['a.pdf']],
  'add-watermark': [['a.pdf'], async (page) => { await page.locator('.side input[type=text]').first().fill('DRAFT'); }],
  'crop-pdf': [['a.pdf'], drag],
  'edit-pdf': [['a.pdf'], async (page) => { await page.locator('.modes [data-m=rect]').click(); await drag(page); }],
  'pdf-forms': [['a.pdf'], async (page) => { await page.locator('.side input[type=text]').first().fill('Ravi Kumar'); }],
  'unlock-pdf': [['a.pdf']],
  'protect-pdf': [['a.pdf'], async (page) => { const p = page.locator('.side input[type=password]'); await p.nth(0).fill('s3cret-pass'); await p.nth(1).fill('s3cret-pass'); }],
  'sign-pdf': [['a.pdf'], async (page) => { await page.locator('.modes [data-m=name]').click(); await page.locator('.side label.opt', { hasText: 'Name' }).locator('input').fill('Ravi Kumar'); await drag(page); }],
  'redact-pdf': [['a.pdf'], async (page) => { await page.locator('.side textarea').fill('salary'); }],
  'compare-pdf': [['a.pdf', 'b.pdf']],
  'summarize-pdf': [['a.pdf']],
};

// Drag a box on the first page preview (tools that place marks).
async function drag(page) {
  // The page preview is taller than the window: centre it and drag near its middle (clear of the sticky header).
  const pg = page.locator('.pg').first();
  await pg.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const b = await pg.boundingBox();
  const cy = b.y + b.height / 2;
  await page.mouse.move(b.x + b.width * 0.2, cy - 60);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.5, cy + 20, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.marks-info')).toContainText('1 item placed');
}

async function checkOutput(file, name) {
  const bytes = fs.readFileSync(file);
  expect(bytes.length, name).toBeGreaterThan(100);
  if (name.endsWith('.pdf')) {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    expect(doc.getPageCount()).toBeGreaterThan(0);
  } else if (/\.(zip|docx|pptx|xlsx)$/.test(name)) {
    expect(bytes.subarray(0, 2).toString()).toBe('PK');
  }
}

for (const [id, [files, setup]] of Object.entries(CASES)) {
  test(id, async ({ page }, info) => {
    const mobile = info.project.name.startsWith('mobile');
    // Marks need a real mouse drag; touch projects cover the rest. Server conversions are browser-independent.
    test.skip(mobile && ['crop-pdf', 'edit-pdf', 'sign-pdf'].includes(id), 'mouse-drag tools are covered on desktop');
    test.skip(info.project.name !== 'chromium' && SERVER.includes(id), 'server conversions: one browser is enough');
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/${id}`);
    await page.locator('input[type=file]').first().setInputFiles(files.map(F));
    await expect(page.locator('.go')).toBeEnabled();
    const fits = async (where) => { if (mobile) expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${where} scrolls sideways`).toBeLessThanOrEqual(0); };
    await fits('work view');
    if (setup) await setup(page);
    await page.locator('.go').click();
    await expect(page.locator('main.done, .side .err:not([hidden])').first()).toBeVisible({ timeout: 100_000 });
    const err = page.locator('.side .err:not([hidden])');
    expect(await err.count() ? await err.textContent() : null, 'tool error').toBeNull();
    if (await page.locator('main.done').count()) await fits('result view');
    const dl = page.locator('main.done .bigbtn');
    if (await dl.count()) {
      const [d] = await Promise.all([page.waitForEvent('download'), dl.click()]);
      const out = path.join(info.outputDir, d.suggestedFilename());
      await d.saveAs(out);
      await checkOutput(out, d.suggestedFilename());
      if (id === 'pdf-forms') expect((await PDFDocument.load(fs.readFileSync(out))).getForm().getTextField('fullname').getText()).toBe('Ravi Kumar');
    }
    expect(errors, 'uncaught page errors').toEqual([]);
  });
}

test('compress to 100 KB: a heavy scan comes out under 100,000 bytes', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium' && info.project.name !== 'firefox', 'heavy: two engines are enough');
  const input = fs.statSync(F('scan.pdf')).size;
  await page.goto('/compress-pdf-to-100kb');
  await expect(page.locator('h1')).toHaveText('Compress PDF to 100KB');
  await page.locator('input[type=file]').first().setInputFiles(F('scan.pdf'));
  const t0 = Date.now();
  await page.locator('.go').click();
  await expect(page.locator('main.done')).toBeVisible({ timeout: 110_000 });
  const secs = (Date.now() - t0) / 1000;
  await expect(page.locator('main.done .textout')).toContainText('KB');
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('main.done .bigbtn').click()]);
  const out = path.join(info.outputDir, d.suggestedFilename());
  await d.saveAs(out);
  const bytes = fs.readFileSync(out);
  expect(bytes.length).toBeLessThanOrEqual(100_000);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  console.log(`[${info.project.name}] compress-to-100kb: ${Math.round(input / 1000)} KB -> ${(bytes.length / 1000).toFixed(1)} KB in ${secs.toFixed(1)} s`);
});

test('NEET page: a PDF under the 50 KB minimum is padded into the 50-300 KB range, pages unchanged', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium' && info.project.name !== 'mobile-safari', 'one desktop, one phone');
  const input = fs.readFileSync(F('a.pdf'));
  expect(input.length).toBeLessThan(50 * 1024);
  await page.goto('/compress-pdf-for-neet');
  await expect(page.locator('h1')).toHaveText('Compress PDF for NEET');
  await page.locator('input[type=file]').first().setInputFiles(F('a.pdf'));
  await page.locator('.go').click();
  await expect(page.locator('main.done .textout')).toContainText('padding', { timeout: 60_000 });
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('main.done .bigbtn').click()]);
  const out = path.join(info.outputDir, d.suggestedFilename());
  await d.saveAs(out);
  const bytes = fs.readFileSync(out);
  expect(bytes.length).toBeGreaterThan(50 * 1024);
  expect(bytes.length).toBeLessThanOrEqual(300_000);
  const [a, b] = await Promise.all([PDFDocument.load(input), PDFDocument.load(bytes)]);
  expect(b.getPageCount()).toBe(a.getPageCount());
  expect(b.getPage(0).getSize()).toEqual(a.getPage(0).getSize());
});

// "Compress on this device": the file must never reach the server, and the result should match the server's.
async function onDevice(page, url, file) {
  const api = [], gsRuns = [];
  // Any POST is a file upload (the page's GET /api/auth/me sign-in check carries no file).
  await page.route('**/api/**', (route) => { if (route.request().method() !== 'GET') api.push(route.request().url()); return route.abort(); });
  page.on('console', (m) => { if (m.text().startsWith('[on-device gs]')) gsRuns.push(m.text()); });
  await page.goto(url);
  await page.locator('input[type=file]').first().setInputFiles(F(file));
  await page.locator('.side label.opt', { hasText: 'Compress on this device' }).locator('input').check();
  await page.locator('.go').click();
  await expect(page.locator('main.done, .side .err:not([hidden])').first()).toBeVisible({ timeout: 170_000 });
  return { api, gsRuns };
}
async function download(page, info) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('main.done .bigbtn').click()]);
  const out = path.join(info.outputDir, d.suggestedFilename());
  await d.saveAs(out);
  return fs.readFileSync(out);
}

test('on-device Compress PDF: nothing uploaded, smaller file, same pages', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium' && info.project.name !== 'mobile-safari', 'one desktop, one phone');
  test.setTimeout(200_000);
  const { api, gsRuns } = await onDevice(page, '/compress-pdf', 'scan.pdf');
  await expect(page.locator('.side .err:not([hidden])')).toHaveCount(0);
  const bytes = await download(page, info);
  expect(api, 'requests to the server').toEqual([]);
  expect(gsRuns.length, 'Ghostscript ran on the device').toBe(1);
  expect(bytes.length).toBeLessThan(fs.statSync(F('scan.pdf')).size);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
});

test('on-device Compress to 100 KB: Ghostscript steps run on the device, nothing uploaded, fits', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium' && info.project.name !== 'mobile-safari', 'one desktop, one phone');
  test.setTimeout(200_000);
  const { api, gsRuns } = await onDevice(page, '/compress-pdf-to-100kb', 'scan.pdf');
  await expect(page.locator('.side .err:not([hidden])')).toHaveCount(0);
  const bytes = await download(page, info);
  expect(api, 'requests to the server').toEqual([]);
  expect(gsRuns.length, 'Ghostscript ran on the device').toBeGreaterThan(0);
  expect(bytes.length).toBeLessThanOrEqual(100_000);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
});

test('on-device and server compression give the same size', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough');
  test.setTimeout(200_000);
  await page.goto('/compress-pdf');
  await page.locator('input[type=file]').first().setInputFiles(F('scan.pdf'));
  await page.locator('.go').click();
  await expect(page.locator('main.done')).toBeVisible({ timeout: 100_000 });
  const server = await download(page, info);
  await onDevice(page, '/compress-pdf', 'scan.pdf');
  const device = await download(page, info);
  expect(Math.abs(device.length - server.length) / server.length).toBeLessThan(0.01);
});

test('on-device: engine download failure gives a clear message; switch is off by default, also on exam pages', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough');
  for (const url of ['/compress-pdf', '/compress-pdf-to-size', '/compress-pdf-for-neet']) {
    await page.goto(url);
    await page.locator('input[type=file]').first().setInputFiles(F('a.pdf'));
    await expect(page.locator('.side label.opt', { hasText: 'Compress on this device' }).locator('input')).not.toBeChecked();
  }
  await page.route('**/*.wasm', (route) => route.abort());
  await onDevice(page, '/compress-pdf', 'scan.pdf');
  await expect(page.locator('.side .err')).toContainText('Could not download the compression engine');
});

test('damaged PDF gets a helpful message, not a library error', async ({ page }) => {
  await page.goto('/rotate-pdf');
  await page.locator('input[type=file]').first().setInputFiles(F('damaged.pdf'));
  await page.locator('.go').click();
  await expect(page.locator('.side .err')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.side .err')).not.toContainText(/instance of|is not a function|undefined/);
  await expect(page.locator('.side .err')).toContainText(/Repair|damaged|read/i);
});

test('home lists every tool and routes to it', async ({ page }) => {
  await page.goto('/');
  for (const id of Object.keys(CASES)) await expect(page.locator(`a[href="/${id}"]`).first()).toBeAttached();
});
