// Measures the facts quoted on the main tool pages (src/content.js) with PDFturtle's own code, and writes
// seo-audit/size-tests/tool-results.json (and src/pages-fit.js, which the size pages show):
//   pages    - how sharp a 1 to 20 page scan stays under each size limit
//   levels   - the three Compress PDF levels on the four sample documents
//   ocr      - share of words OCR reads correctly, by scan resolution and after compressing
//   edit     - file sizes and image bytes before and after rotate, split, remove pages, extract and merge
// Needs the dev site (vite, :5178) and the API server (:5179) running, started with a high PDFTURTLE_RATE.
// Run: set PLAYWRIGHT_BROWSERS_PATH=0 && node seo-audit/size-tests/measure-tools.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PDFDocument, PDFRawStream, PDFName } from '@cantoo/pdf-lib';
import * as ops from '../../src/ops.js';
import { sheet, certificate, marksheet, formPage, reportHTML } from './templates.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = process.env.SITE || 'http://localhost:5178/';
const A4 = [595.28, 841.89], LIMITS = [50, 100, 200, 300, 500, 1000];
const sample = (f) => new Uint8Array(fs.readFileSync(path.join(here, 'samples', f)));
const browser = await chromium.launch();

async function shoot(html, w, h, quality) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html);
  const jpg = await page.screenshot({ type: 'jpeg', quality });
  const text = await page.evaluate(() => document.body.innerText);
  await page.close();
  return { jpg, text };
}
async function toPdf(jpgs) {
  const doc = await PDFDocument.create();
  for (const j of jpgs) doc.addPage(A4).drawImage(await doc.embedJpg(j), { x: 0, y: 0, width: A4[0], height: A4[1] });
  return doc.save();
}
// Bytes cross into the page as base64. Any failed server call aborts the run: the code would quietly fall back
// to page images and the published numbers would be wrong.
const inPage = async (fn, bytes, arg) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(900_000);
  await page.goto(SITE);
  const out = await page.evaluate(async ({ src, b64, arg }) => {
    if (!window.__fails) {
      window.__fails = [];
      const f = window.fetch;
      window.fetch = async (...a) => { const res = await f(...a); if (String(a[0]).startsWith('/api/') && !res.ok) window.__fails.push(`${a[0]} ${res.status}`); return res; };
    }
    const r = await import('/src/render.js');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const v = await (0, eval)(`(${src})`)(r, bytes, arg);
    if (window.__fails.length) throw new Error(`server call failed: ${window.__fails.join('; ')}`);
    return v;
  }, { src: fn.toString(), b64: Buffer.from(bytes).toString('base64'), arg });
  await page.close();
  return out;
};
// ONLY=pages,ocr re-measures just those parts and keeps the saved results of the others.
const SAVE = path.join(here, 'tool-results.json'), PARTS = (process.env.ONLY || 'pages,levels,ocr,edit').split(',');
const out = { ...(fs.existsSync(SAVE) ? JSON.parse(fs.readFileSync(SAVE, 'utf8')) : {}), date: new Date().toISOString().slice(0, 10) };
// Three at a time: quick, without starving the timings or the laptop.
const pool = async (jobs) => { const res = []; let i = 0; await Promise.all([1, 2, 3].map(async () => { while (i < jobs.length) { const k = i++; res[k] = await jobs[k](); console.log(JSON.stringify(res[k])); } })); return res; };

// 1. Pages against limits: distinct 200 DPI colour scans, so nothing can be shared between pages.
const quiet = async (jobs) => { const res = []; for (let i = 0; i < jobs.length; i += 4) res.push(...await Promise.all(jobs.slice(i, i + 4).map((j) => j()))); return res; };
const scans = await quiet(Array.from({ length: PARTS.includes('pages') ? 20 : 10 }, (_, i) => () => shoot(sheet(1654, 2339, marksheet(i + 1), { tint: '#fbfbf7' }), 1654, 2339, 88)));
if (PARTS.includes('pages')) out.pages = await pool([1, 2, 3, 5, 10, 20].flatMap((n) => LIMITS.map((kb) => async () => {
  const bytes = await toPdf(scans.slice(0, n).map((x) => x.jpg));
  return { n, original: bytes.length, kb, ...(await inPage(async (r, b, t) => { const x = await r.compressTo(b, t); return { size: x.bytes.length, fits: x.fits, method: x.method, dpi: x.dpi ?? null }; }, bytes, kb * 1000)) };
})));

// 2. Compress PDF levels.
if (PARTS.includes('levels')) out.levels = await pool(['certificate-scan.pdf', 'marksheet-scan-3p.pdf', 'form-phone-photo-2p.pdf', 'typed-report.pdf'].flatMap((f) => ['low', 'recommended', 'extreme'].map((level) => async () => {
  const bytes = sample(f);
  return { f, level, original: bytes.length, size: await inPage(async (r, b, l) => { const x = await r.api('compress', b, { level: l }); if (!x) throw new Error('no server'); return x.length; }, bytes, level) };
})));

// 3. OCR: words read correctly / words on the page, ignoring case and punctuation. toString()-ed into the page.
const norm = (s) => s.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const score = (truth, got) => { const bag = new Map(); for (const w of norm(got)) bag.set(w, (bag.get(w) || 0) + 1); const t = norm(truth); let hit = 0; for (const w of t) if (bag.get(w)) { hit++; bag.set(w, bag.get(w) - 1); } const g = norm(got).length; return { words: t.length, hit, extra: g - hit }; };
const ocr = (label, bytes, truth, limit, ocrFirst = false) => ({ label, run: async () => {
  const v = await inPage(async (r, b, { t, ocrFirst }) => {
    if (t && !ocrFirst) b = (await r.compressTo(b, t)).bytes;
    let x = await r.ocr(b, 'eng'), did = {};
    if (ocrFirst) { b = x; const c = await r.compressTo(x, t); x = c.bytes; did = { fits: c.fits, method: c.method, dpi: c.dpi ?? null }; }
    return { before: b.length, after: x.length, ...did, text: await r.pdfText(x) };
  }, bytes, { t: limit, ocrFirst });
  const { text, ...sizes } = v;
  return { label, limit: limit || null, ...score(truth, text), ...sizes };
} });
const jobs = [];
for (const dpi of [72, 100, 150, 200, 300]) {
  const s = dpi / 200, w = Math.round(1654 * s), h = Math.round(2339 * s);
  // Same page, photographed at a lower resolution: draw it at 200 DPI and let the browser scale the picture.
  const big = await browser.newPage({ viewport: { width: 1654, height: 2339 }, deviceScaleFactor: s });
  await big.setContent(sheet(1654, 2339, marksheet(1), { tint: '#fbfbf7' }));
  const jpg = await big.screenshot({ type: 'jpeg', quality: 88, scale: 'device' });
  await big.close();
  jobs.push(ocr(`mark sheet scanned at ${dpi} DPI (${w}x${h})`, await toPdf([jpg]), scans[0].text));
}
const cert = await shoot(sheet(1654, 2339, certificate), 1654, 2339, 88);
jobs.push(ocr('certificate, 200 DPI', await toPdf([cert.jpg]), cert.text));
const phone = { grain: 0.24, tint: '#f3efe4', tilt: -1.1, shadow: 'radial-gradient(ellipse at 30% 20%, rgba(0,0,0,0) 35%, rgba(40,30,10,.3) 100%)' };
const form = await shoot(sheet(2480, 3508, formPage(1), phone), 2480, 3508, 90);
jobs.push(ocr('phone photo of a handwritten-style form', await toPdf([form.jpg]), form.text));
const three = await toPdf(scans.slice(0, 3).map((s) => s.jpg)), threeText = scans.slice(0, 3).map((s) => s.text).join(' ');
for (const kb of [0, 500, 300, 200, 100, 50]) jobs.push(ocr('3-page mark sheet, compressed first', three, threeText, kb * 1000));
for (const kb of [500, 300, 200, 100]) jobs.push(ocr('3-page mark sheet, OCR first, then compressed', three, threeText, kb * 1000, true));
// Plain printed text: the second OCR pass must not add words that are not there.
const report = await shoot(sheet(1654, 2339, `<div style="position:absolute;inset:140px 160px;font-size:32px;line-height:1.6">${reportHTML().match(/<body>([\s\S]*?)<h2>2\./)[1]}</div>`), 1654, 2339, 88);
jobs.push(ocr('printed report page, 200 DPI', await toPdf([report.jpg]), report.text));
if (PARTS.includes('ocr')) { // CASE=<part of a label> re-measures only those rows
  const pick = jobs.filter((j) => j.label.includes(process.env.CASE || ''));
  const fresh = await pool(pick.map((j) => j.run));
  out.ocr = [...(process.env.CASE ? out.ocr.filter((x) => !x.label.includes(process.env.CASE)) : []), ...fresh];
}

// 4. Page edits: nothing may be re-encoded, so every image stream must come out byte for byte the same.
const images = async (bytes) => { const d = await PDFDocument.load(bytes); return d.context.enumerateIndirectObjects().map(([, o]) => o).filter((o) => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype'))?.toString() === '/Image').map((o) => Buffer.from(o.contents).toString('base64')).sort(); };
const src = await toPdf(scans.slice(0, 10).map((s) => s.jpg)), before = await images(src), typed = sample('typed-report.pdf');
const same = async (b, n) => { const im = await images(b); return im.length === n && im.every((x) => before.includes(x)); };
const rot = await ops.rotate(src, 90), rem = await ops.removePages(src, '2, 5-7'), ext = await ops.extractPages(src, '1, 4'), parts = await ops.split(src, { mode: 'fixed', every: 3 });
out.edit = {
  source: src.length, rotate: [rot.length, await same(rot, 10)], remove4of10: [rem.length, await same(rem, 6)], extract2of10: [ext.length, await same(ext, 2)],
  splitEvery3: await Promise.all(parts.map(async (p) => [p.label, p.bytes.length, (await images(p.bytes)).every((x) => before.includes(x))])),
  typed: { source: typed.length, rotate: (await ops.rotate(typed, 90)).length, removeOne: (await ops.removePages(typed, '1')).length, split: (await ops.split(typed, { mode: 'all' })).map((p) => p.bytes.length) },
  merge: { parts: ['certificate-scan.pdf', 'marksheet-scan-3p.pdf', 'typed-report.pdf'].map((f) => sample(f).length), merged: (await ops.merge(['certificate-scan.pdf', 'marksheet-scan-3p.pdf', 'typed-report.pdf'].map(sample))).length },
};
console.log('edit', JSON.stringify(out.edit));
await browser.close();
fs.writeFileSync(SAVE, `${JSON.stringify(out, null, 1)}\n`);
fs.writeFileSync(path.join(here, '../../src/pages-fit.js'), `// Generated by seo-audit/size-tests/measure-tools.mjs - do not edit by hand.\n// A 200 DPI colour scan of n pages, compressed to at most kb x 1,000 bytes.\nexport const PAGES_FIT = [\n${out.pages.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\n`);
console.log('wrote tool-results.json and src/pages-fit.js');
