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
  'reverse-pdf': [['a.pdf']],
  'duplicate-pages': [['a.pdf']],
  'extract-odd-even-pages': [['a.pdf']],
  'remove-blank-pages': [['a.pdf']],
  'merge-front-back-scans': [['a.pdf', 'a.pdf']],
  'n-up-pdf': [['a.pdf']],
  'pdf-booklet': [['a.pdf']],
  'resize-pdf': [['a.pdf']],
  'add-margins-pdf': [['a.pdf']],
  'header-footer-pdf': [['a.pdf']],
  'bates-numbering': [['a.pdf', 'b.pdf']],
  'flatten-pdf': [['a.pdf']],
  'pdf-metadata': [['a.pdf'], async (page) => { await page.locator('.side input[type=text]').first().fill('My notes'); }],
  'remove-pdf-metadata': [['a.pdf']],
  'change-pdf-password': [['a.pdf'], async (page) => { const p = page.locator('.side input[type=password]'); await p.nth(1).fill('n3w-pass'); await p.nth(2).fill('n3w-pass'); }],
  'pdf-to-text': [['a.pdf']],
  'text-to-pdf': [['notes.txt']],
  'pdf-word-counter': [['a.pdf']],
  'pdf-info': [['a.pdf']],
  'pdf-to-png': [['a.pdf']],
  'extract-images-from-pdf': [['scan.pdf']],
  'compress-image': [['photo.png']],
  'compress-image-to-size': [['image.png']],
  'resize-image': [['image.png'], async (page) => { await page.locator('.side input[type=number]').first().fill('100'); }],
  'convert-image': [['image.png']],
  'crop-image': [['image.png']],
  'rotate-image': [['image.png']],
  'grayscale-image': [['image.png']],
  'remove-white-background': [['signature.png']],
  'signature-extractor': [['signature.png']],
  'add-text-to-image': [['image.png'], async (page) => { await page.locator('.side textarea').fill('Ravi Kumar\n12/12/2026'); }],
  'add-border-image': [['image.png']],
  'circle-crop-image': [['image.png']],
  'merge-images': [['image.png', 'photo.png']],
  'remove-image-metadata': [['image.png']],
  'compress-image-to-50kb': [['photo.png']],
  'png-to-jpg': [['image.png']],
  'png-to-webp': [['image.png']],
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
  } else if (/\.(jpg|png|webp)$/.test(name)) {
    const magic = { jpg: 'ffd8', png: '89504e47', webp: '52494646' }[name.split('.').pop()];
    expect(bytes.subarray(0, magic.length / 2).toString('hex'), `${name} is a real ${name.split('.').pop()}`).toBe(magic);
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
    // Playwright's Firefox hands WebP to its internal viewer, so no download event fires (a PNG does).
    // There, check that Firefox decoded the result instead.
    if (info.project.name === 'firefox' && id.endsWith('-webp')) {
      await expect(page.locator('.imgout figcaption')).toContainText(/\.webp · .* × \d+ px/);
    } else if (await dl.count()) {
      const [d] = await Promise.all([page.waitForEvent('download'), dl.click()]);
      const out = path.join(info.outputDir, d.suggestedFilename());
      await d.saveAs(out);
      await checkOutput(out, d.suggestedFilename());
      if (id === 'bates-numbering') expect(d.suggestedFilename()).toMatch(/\.zip$/);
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
// A link from another page used to carry the original, readable page into the "redacted" file.
test('redacting a page leaves nothing of it in the file, even when another page links to it', async ({ page }, info) => {
  const { PDFRawStream, PDFName, StandardFonts, decodePDFRawStream } = await import('@cantoo/pdf-lib');
  const d = await PDFDocument.create(), font = await d.embedFont(StandardFonts.Helvetica);
  const [one, two] = [1, 2].map((i) => { const p = d.addPage([400, 400]); p.drawText(i === 1 ? 'Contents' : 'TOPSECRET', { x: 40, y: 300, size: 24, font }); return p; });
  one.node.addAnnot(d.context.register(d.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [40, 300, 90, 320], Dest: [two.ref, PDFName.of('Fit')] })));
  const file = { name: 'linked.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) };
  const holds = async (bytes, word) => (await PDFDocument.load(bytes)).context.enumerateIndirectObjects().some(([, o]) => o instanceof PDFRawStream && !o.dict.get(PDFName.of('Filter'))?.toString().includes('DCT')
    && Buffer.from(decodePDFRawStream(o).decode()).toString('latin1').toUpperCase().includes(Buffer.from(word).toString('hex').toUpperCase()));
  expect(await holds(file.buffer, 'TOPSECRET')).toBe(true);
  await page.goto('/redact-pdf');
  await page.locator('input[type=file]').first().setInputFiles(file);
  await page.locator('.side textarea').fill('TOPSECRET');
  await page.locator('.go').click();
  await expect(page.locator('main.done')).toBeVisible({ timeout: 60_000 });
  const out = await download(page, info);
  expect(await holds(out, 'TOPSECRET')).toBe(false);
  expect(await holds(out, 'Contents')).toBe(true);
});

// The normal OCR layout pass skips ruled tables altogether; the marks table of this scan must be read too.
test('OCR reads the words and numbers inside a ruled table', async ({ page }, info) => {
  await page.goto('/ocr-pdf');
  await page.locator('input[type=file]').first().setInputFiles(path.join(import.meta.dirname, '..', 'seo-audit', 'size-tests', 'samples', 'marksheet-scan-3p.pdf'));
  await page.locator('.go').click();
  await expect(page.locator('main.done')).toBeVisible({ timeout: 110_000 });
  const out = path.join(info.outputDir, 'ocr.pdf');
  await (await import('node:fs/promises')).writeFile(out, await download(page, info));
  await page.goto('/pdf-to-text');
  await page.locator('input[type=file]').first().setInputFiles(out);
  await page.locator('.go').click();
  await expect(page.locator('main.done')).toBeVisible({ timeout: 60_000 });
  const text = (await download(page, info)).toString();
  for (const w of ['Mathematics', 'Computer Applications', '97', '144', 'ASHA KUMARI', 'Controller of Examinations']) expect(text).toContain(w);
});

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

test('remove blank pages drops the empty page and keeps the rest', async ({ page }, info) => {
  await page.goto('/remove-blank-pages');
  await page.locator('input[type=file]').first().setInputFiles(F('blanks.pdf'));
  await page.locator('.go').click();
  await expect(page.locator('.textout')).toContainText('Removed 1 blank page; 2 of 3 kept.', { timeout: 60_000 });
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('main.done .bigbtn').click()]);
  const out = path.join(info.outputDir, d.suggestedFilename());
  await d.saveAs(out);
  expect((await PDFDocument.load(fs.readFileSync(out))).getPageCount()).toBe(2);
});

// Image tools: real results, not just "a file came out".
async function runAndSave(page, info, id, files, setup) {
  await page.goto(`/${id}`);
  await page.locator('input[type=file]').first().setInputFiles(files.map((x) => (typeof x === 'string' ? F(x) : x)));
  if (setup) await setup(page);
  await page.locator('.go').click();
  await expect(page.locator('main.done')).toBeVisible({ timeout: 60_000 });
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator('main.done .bigbtn').click()]);
  const out = path.join(info.outputDir, d.suggestedFilename());
  await d.saveAs(out);
  return fs.readFileSync(out);
}

test('compress image to 50 KB: a multi-MB photo comes out a JPG under 50,000 bytes, with a preview', async ({ page }, info) => {
  const bytes = await runAndSave(page, info, 'compress-image-to-50kb', ['photo.png']);
  expect(bytes.length).toBeLessThanOrEqual(50_000);
  expect(bytes.length).toBeGreaterThan(5_000);
  expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8');
  await expect(page.locator('.imgout figcaption')).toContainText(/× \d+ px/);
  await expect(page.locator('.textout')).toContainText('KB');
});

test('compress image to size: a minimum pads a tiny picture up into the range', async ({ page }, info) => {
  const bytes = await runAndSave(page, info, 'compress-image-to-size', ['image.png'], async (p) => {
    await p.locator('.side select').nth(0).selectOption('50'); await p.locator('.side select').nth(1).selectOption('20');
  });
  expect(bytes.length).toBeGreaterThanOrEqual(20 * 1024);
  expect(bytes.length).toBeLessThanOrEqual(50_000);
  await expect(page.locator('.textout')).toContainText('padding');
});

test('signature extractor: ink kept, paper transparent, cropped to the signature', async ({ page }, info) => {
  const bytes = await runAndSave(page, info, 'signature-extractor', ['signature.png']);
  const res = await page.evaluate(async (b64) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height }), x = c.getContext('2d');
    x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let clear = 0, ink = 0;
    for (let i = 3; i < d.length; i += 4) { if (d[i] === 0) clear++; if (d[i] > 200) ink++; }
    return { w: bmp.width, h: bmp.height, clear: clear / (d.length / 4), ink };
  }, bytes.toString('base64'));
  expect(res.w).toBeLessThan(900);          // cropped to the ink, not the whole photo
  expect(res.h).toBeLessThan(260);
  expect(res.clear).toBeGreaterThan(0.6);   // the paper is gone
  expect(res.ink).toBeGreaterThan(1000);    // the stroke stayed
});

test('remove photo metadata: GPS and camera details gone, picture bytes untouched', async ({ page }, info) => {
  // A real JPEG from the browser, then an EXIF block with a fake GPS note added after SOI.
  await page.goto('/remove-image-metadata');
  const jpg = Buffer.from(await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 200 }), x = c.getContext('2d');
    x.fillStyle = '#3a7'; x.fillRect(0, 0, 320, 200); x.fillStyle = '#fff'; x.fillText('photo', 20, 100);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));
    return [...new Uint8Array(await blob.arrayBuffer())];
  }));
  const note = Buffer.from('Exif\0\0MM\0\x2a\0\0\0\x08\0\0GPS 17.3850N 78.4867E iPhone 15', 'latin1');
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, (note.length + 2) >> 8, (note.length + 2) & 255]), note]);
  const tagged = Buffer.concat([jpg.subarray(0, 2), app1, jpg.subarray(2)]);
  const bytes = await runAndSave(page, info, 'remove-image-metadata', [{ name: 'holiday.jpg', mimeType: 'image/jpeg', buffer: tagged }]);
  expect(bytes.toString('latin1')).not.toContain('78.4867E');
  expect(bytes.equals(jpg), 'exactly the original picture bytes').toBe(true);
  await expect(page.locator('.textout')).toContainText('were not changed');
});

// Security: text read out of a user's file (metadata, file names) is shown as text, never run as HTML.
test('PDF info and image tools show hostile metadata and file names as plain text', async ({ page }) => {
  const evil = '<img src=x onerror="window.__pwned=1">';
  const doc = await PDFDocument.load(fs.readFileSync(F('a.pdf')));
  doc.setTitle(evil); doc.setAuthor('<script>window.__pwned=2</script>');
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); void d.dismiss(); });
  await page.goto('/pdf-info');
  await page.locator('input[type=file]').first().setInputFiles({ name: `${evil}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) });
  await page.locator('.go').click();
  await expect(page.locator('.textout')).toContainText('Title: <img src=x onerror=');
  expect(await page.locator('main img[src="x"], main script').count()).toBe(0);
  await page.goto('/compress-image');
  await page.locator('input[type=file]').first().setInputFiles({ name: `${evil}.png`, mimeType: 'image/png', buffer: fs.readFileSync(F('image.png')) });
  await page.locator('.go').click();
  await expect(page.locator('.imgout figcaption')).toContainText('<img src=x');
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(dialogs).toEqual([]);
});

// Memory: a big photo processed again and again in one tab must keep working (bitmaps and canvases freed).
test('compressing a big photo 8 times in one tab keeps working', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'one browser is enough');
  test.setTimeout(240_000);
  await page.goto('/compress-image-to-50kb');
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value;
  await cdp.send('Performance.enable');
  let first;
  for (let i = 0; i < 8; i++) {
    await page.locator('input[type=file]').first().setInputFiles(F('photo.png'));
    await page.locator('.go').click();
    await expect(page.locator('.textout')).toContainText('KB', { timeout: 60_000 });
    await page.locator('main.done .back').click();
    await page.locator('.fcard .x').first().click();
    await cdp.send('HeapProfiler.collectGarbage');
    if (i === 1) first = await heap();
  }
  expect(await heap(), 'JS heap after 8 runs vs after 2').toBeLessThan(first * 1.5 + 5e6);
});

test('a file that is not really an image gets a clear message, not a crash', async ({ page }) => {
  await page.goto('/compress-image-to-size');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is not a picture') });
  await page.locator('.go').click();
  await expect(page.locator('.side .err')).toContainText('could not be opened as an image');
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
