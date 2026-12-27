// Self-check for the pdf-lib operations. Run: npm run check
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, degrees } from '@cantoo/pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as ops from './src/ops.js';

async function makePdf(n, label = 'P') {
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) d.addPage([600, 800]).drawText(`${label}${i}`, { x: 50, y: 700, size: 20, font });
  return d.save();
}
const pages = async (b) => (await PDFDocument.load(b)).getPageCount();
async function text(bytes, password) {
  const pdf = await getDocument({ data: bytes.slice(), password, verbosity: 0 }).promise;
  const out = [];
  for (let i = 1; i <= pdf.numPages; i++) out.push((await (await pdf.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ').trim());
  return out;
}

const a = await makePdf(3, 'A'), b = await makePdf(2, 'B');

assert.deepEqual(ops.parseRanges('1-2, 4, 6-', 7), [[0, 1], [3], [5, 6]]);
assert.throws(() => ops.parseRanges('9', 3), /outside/);
assert.throws(() => ops.parseRanges('x', 3), /not a page range/);

assert.deepEqual(await text(await ops.merge([a, b])), ['A1', 'A2', 'A3', 'B1', 'B2']);

const parts = await ops.split(a, { mode: 'ranges', ranges: '1, 2-3' });
assert.deepEqual(parts.map((p) => p.label), ['1', '2-3']);
assert.deepEqual(await text(parts[1].bytes), ['A2', 'A3']);
assert.equal((await ops.split(a, { mode: 'fixed', every: 2 })).length, 2);
assert.equal((await ops.split(a, { mode: 'all' })).length, 3);
assert.equal((await ops.split(a, { mode: 'ranges', ranges: '1,3', mergeRanges: true })).length, 1);

assert.deepEqual(await text(await ops.extractPages(a, '3,1')), ['A3', 'A1']);
assert.deepEqual(await text(await ops.removePages(a, '2')), ['A1', 'A3']);
await assert.rejects(ops.removePages(a, '1-3'), /every page/);

const rot = await PDFDocument.load(await ops.rotate(a, 90));
assert.equal(rot.getPage(0).getRotation().angle, 90);

const org = await ops.organize(a, [{ i: 2, rot: 180 }, { blank: true }, { i: 0, rot: 0 }]);
assert.deepEqual(await text(org), ['A3', '', 'A1']);
assert.equal((await PDFDocument.load(org)).getPage(0).getRotation().angle, 180);

assert.ok((await text(await ops.pageNumbers(a, { format: 'Page {n} of {p}', position: 'bc' })))[1].includes('Page 2 of 3'));
assert.ok((await text(await ops.watermark(a, { mode: 'text', text: 'DRAFT', position: 'mc', rotation: 45 })))[0].includes('DRAFT'));
assert.ok((await text(await ops.watermark(a, { mode: 'text', text: 'X', mosaic: true })))[0].split('X').length - 1 === 9);

const locked = await ops.protect(a, 'pw123');
await assert.rejects(ops.load(locked), /password-protected/);
await assert.rejects(ops.unlock(locked, 'nope'), /Wrong password/);
const unlocked = await ops.unlock(locked, 'pw123');
assert.deepEqual(await text(unlocked), ['A1', 'A2', 'A3']);

const cropped = await PDFDocument.load(await ops.crop(a, { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }));
const cb = cropped.getPage(0).getCropBox();
assert.deepEqual([cb.x, cb.y, cb.width, cb.height], [150, 200, 300, 400]);

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwH4QZYAwAR8oH+Tq6RJQAAAAASUVORK5CYII=', 'base64');
const imgPdf = await PDFDocument.load(await ops.imagesToPdf([{ bytes: png, type: 'image/png' }], { size: 'a4', orientation: 'landscape' }));
assert.ok(imgPdf.getPage(0).getWidth() > imgPdf.getPage(0).getHeight());

const ann = await ops.annotate(a, [
  { page: 0, x: 0.1, y: 0.1, w: 0.5, h: 0.1, kind: 'text', text: 'Hello edit', size: 14, color: '#ff0000' },
  { page: 1, x: 0.1, y: 0.1, w: 0.2, h: 0.1, kind: 'image', image: { bytes: png, type: 'image/png' } },
  { page: 2, x: 0.1, y: 0.1, w: 0.2, h: 0.1, kind: 'highlight' },
]);
assert.ok((await text(ann))[0].includes('Hello edit'));

const form = await ops.fillForm(a, { newFields: [{ page: 0, x: 0.1, y: 0.5, w: 0.4, h: 0.05, kind: 'field-text', text: 'name' }, { page: 0, x: 0.1, y: 0.6, w: 0.03, h: 0.02, kind: 'field-check', text: 'agree' }] });
const fields = await ops.listFields(form);
assert.deepEqual(fields.map((f) => [f.name, f.type]), [['name', 'TextField'], ['agree', 'CheckBox']]);
const filled = await ops.fillForm(form, { values: { name: 'Asha', agree: true } });
assert.deepEqual((await ops.listFields(filled)).map((f) => f.value), ['Asha', true]);
assert.equal((await ops.listFields(await ops.fillForm(filled, { flatten: true }))).length, 0);

assert.equal(await pages(await ops.repair(a)), 3);
assert.equal(ops.winAnsi('aकb“c”'), 'a?b“c”');

const doc = await ops.layoutText([{ text: 'Title', size: 22, bold: true }, { text: 'word '.repeat(2000) }]);
assert.ok((await pages(doc)) > 1);
const tbl = await ops.tablesToPdf([{ name: 'Sheet1', rows: [['a', 'b'], ['1', '2']] }]);
assert.ok((await text(tbl))[0].includes('Sheet1'));

// ---------- Unicode text (Noto fonts via fontkit) ----------
import fs from 'node:fs';
const { FONT_FILES } = await import('./src/font-files.js');
ops.setFontLoader(async (key) => fs.readFileSync(`node_modules/${FONT_FILES[key]}`));

assert.equal(ops.fontKey('Hello'), 'helvetica');
assert.equal(ops.fontKey('Page ४'), 'devanagari');
assert.equal(ops.fontKey('Привет'), 'latin');
assert.equal(ops.fontKey('你好'), 'sc');
assert.equal(ops.fontKey('こんにちは'), 'jp');
assert.equal(ops.fontKey('नमस्ते', true), 'devanagari-bold');
assert.equal(ops.fontKey('සිංහල'), 'sinhala');
assert.equal(ops.fontKey('ଓଡ଼ିଆ'), 'oriya');

// Extraction returns Indic pre-base vowel signs (ि, ெ) in visual order, so compare the characters, not their order.
const chars = (s) => [...s.normalize('NFD').replace(/\s+/g, '')]; // NFD: Tamil ொ comes back as ெ + ா
const has = async (bytes, want, page = 0) => {
  const got = chars((await text(bytes))[page]);
  for (const c of chars(want)) {
    const i = got.indexOf(c);
    assert.ok(i >= 0, `"${c}" of "${want}" missing from page ${page + 1}`);
    got.splice(i, 1);
  }
};
const uni = await ops.layoutText([{ text: 'नमस्ते दुनिया', size: 20, bold: true }, { text: 'తెలుగు వచనం' }, { text: 'மொழி' }, { text: 'مرحبا بالعالم' }, { text: '你好世界' }, { text: 'Привет мир' }]);
for (const s of ['नमस्ते दुनिया', 'తెలుగు వచనం', 'மொழி', '你好世界', 'Привет мир']) await has(uni, s);
assert.ok(uni.length < 400_000, `fonts must be subset, got ${uni.length} bytes`); // full SC font alone is 10 MB
await has(await ops.watermark(a, { mode: 'text', text: 'गोपनीय', position: 'mc' }), 'गोपनीय');
await has(await ops.pageNumbers(a, { format: 'पृष्ठ {n}', position: 'bc' }), 'पृष्ठ 2', 1);
await has(await ops.annotate(a, [{ page: 0, x: 0.1, y: 0.1, w: 0.6, h: 0.1, kind: 'text', text: 'నమస్కారం', size: 14 }]), 'నమస్కారం');
await has(await ops.tablesToPdf([{ name: 'தமிழ்', rows: [['பெயர்', 'Qty'], ['வணக்கம்', '5']] }]), 'வணக்கம்');
const uniForm = await ops.fillForm(form, { values: { name: 'प्रसाद' }, flatten: true });
await has(uniForm, 'प्रसाद');

// ---------- mixed scripts in one string ----------
const keys = (s) => ops.splitRuns(s).filter((r) => !r.neutral).map((r) => r.key);
assert.deepEqual(keys('Page ४'), ['devanagari']); // Latin letters ride along in the script font
assert.deepEqual(keys('नमस्ते दुनिया'), ['devanagari']);
assert.deepEqual(keys('नमस्ते مرحبا 你好 Привет'), ['devanagari', 'arabic', 'sc', 'latin']);
assert.deepEqual(keys('Hello world'), ['helvetica']);

// Visual order from the Unicode bidi algorithm (bidi-js): runs left to right, trimmed.
const vis = (s) => ops.lineRuns(s).map((r) => r.source.trim()).filter(Boolean);
assert.deepEqual(vis('Hello مرحبا world'), ['Hello', 'مرحبا', 'world']);
assert.deepEqual(vis('مرحبا world'), ['world', 'مرحبا']); // right-to-left line
assert.deepEqual(vis('مرحبا 2026 بالعالم'), ['بالعالم', '2026', 'مرحبا']); // numbers stay left-to-right
assert.deepEqual(vis('مرحبا Hello World 2026 שלום'), ['שלום', 'Hello World 2026', 'مرحبا']);
assert.deepEqual(vis('x שלום مرحبا y'), ['x', 'مرحبا', 'שלום', 'y']); // two RTL scripts in an LTR line
assert.ok(ops.lineRuns('قال (مرحبا) لي').some((r) => r.shape.includes(')') && r.shape.indexOf(')') < (r.shape.indexOf('(') + 1 || Infinity)), 'brackets mirrored in RTL text');

const mixedLine = 'नमस्ते مرحبا 你好 Привет తెలుగు 2026';
await has(await ops.layoutText([{ text: mixedLine }]), mixedLine);
await has(await ops.watermark(a, { mode: 'text', text: 'गोपनीय · سري · 机密', position: 'mc' }), 'गोपनीय · سري · 机密');
await has(await ops.pageNumbers(a, { format: 'पृष्ठ {n} · صفحة', position: 'bc' }), 'पृष्ठ 1 · صفحة');
await has(await ops.annotate(a, [{ page: 0, x: 0.1, y: 0.1, w: 0.8, h: 0.2, kind: 'text', text: mixedLine, size: 12 }]), mixedLine);
await has(await ops.tablesToPdf([{ name: 'Mix', rows: [['తెలుగు 你好', 'مرحبا ok']] }]), 'తెలుగు 你好');
const twoFields = await ops.fillForm(form, { values: { name: 'प्रसाद' }, newFields: [{ page: 0, x: 0.5, y: 0.5, w: 0.3, h: 0.05, kind: 'field-text', text: 'city' }] });
await has(await ops.fillForm(twoFields, { values: { city: 'القاهرة' }, flatten: true }), 'القاهرة');

// One answer mixing scripts: hand-built multi-font appearance (live field and flattened).
const mixedAnswer = 'प्रसाद (القاهرة) 你好 Ivan Иван';
const liveMixed = await ops.fillForm(form, { values: { name: mixedAnswer } });
assert.equal((await ops.listFields(liveMixed)).find((f) => f.name === 'name').value, mixedAnswer); // value kept
await has(await ops.fillForm(form, { values: { name: mixedAnswer }, flatten: true }), mixedAnswer);
{
  const d = await PDFDocument.load(a), p = d.getPage(0), f = d.getForm();
  const ml = f.createTextField('notes'); ml.enableMultiline(); ml.addToPage(p, { x: 50, y: 300, width: 220, height: 90 });
  const dd = f.createDropdown('lang'); dd.addOptions(['English', 'हिन्दी · العربية · 中文']); dd.addToPage(p, { x: 300, y: 300, width: 200, height: 24 });
  const longMixed = 'पहली पंक्ति first line, مرحبا بالعالم, 你好世界, తెలుగు వచనం and more words to force wrapping';
  const out = await ops.fillForm(await d.save(), { values: { notes: longMixed, lang: 'हिन्दी · العربية · 中文' }, flatten: true });
  await has(out, longMixed);
  await has(out, 'हिन्दी · العربية · 中文');
}

// ---------- copy-paste order ----------
// visualToLogical: repairs pdf.js output for shaped Indic text, leaves logical text alone.
assert.deepEqual(ops.visualToLogical(['िकताब', 'दुिनया', 'पंिक्त']), ['किताब', 'दुनिया', 'पंक्ति']);
assert.deepEqual(ops.visualToLogical(['ெமாழி', 'ைகயில்']), ['மொழி', 'கையில்']); // Tamil two-part and pre-base vowels
assert.deepEqual(ops.visualToLogical(['েদশ েকাথায়']), ['দেশ কোথায়']); // Bengali, incl. two-part ো
const logical = ['किताब', 'राजकिशोर'];
assert.equal(ops.visualToLogical(logical), logical); // already logical: untouched (same array)
assert.deepEqual(ops.visualToLogical(['िकताब राजिकशोर']), ['किताब राजकिशोर']); // page evidence fixes the ambiguous word too

// Firefox (pdf.js) reads content-stream order and ignores ActualText: we emit logical order, so its text
// must equal what was typed with no repair step.
const hindiLine = 'नमस्ते दुनिया — क्षत्रिय श्रीमान किताब धर्म स्थिति';
// Like Firefox's text layer: items joined as-is (pdf.js adds its own space items for real gaps), EOL -> newline.
const firefox = async (bytes, page = 0) => {
  const pdf = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const { items } = await (await pdf.getPage(page + 1)).getTextContent();
  return items.map((i) => i.str + (i.hasEOL ? '\n' : '')).join('').replace(/\s+/g, ' ').trim();
};
assert.equal(await firefox(await ops.layoutText([{ text: hindiLine }])), hindiLine);
assert.equal((await firefox(await ops.layoutText([{ text: 'தமிழ் மொழி கையில்' }]))).normalize('NFC'), 'தமிழ் மொழி கையில்');
for (const t of ['দেশ কোথায়', 'ශ්‍රී ලංකාව සිංහල', 'ଓଡ଼ିଆ ଭାଷା କେଉଁଠି']) assert.equal((await firefox(await ops.layoutText([{ text: t }]))).normalize('NFC'), t.normalize('NFC'), `Firefox copy of "${t}"`);

// PDFium (Chrome/Edge's engine) honours ActualText: copied text must equal what was typed, in order.
const { init: initPdfium } = await import('@embedpdf/pdfium');
const pdfium = await initPdfium({ wasmBinary: fs.readFileSync('node_modules/@embedpdf/pdfium/dist/pdfium.wasm') });
pdfium.PDFiumExt_Init();
function pdfiumText(bytes) {
  const m = pdfium.pdfium, ptr = m.wasmExports.malloc(bytes.length);
  m.HEAPU8.set(bytes, ptr);
  const doc = pdfium.FPDF_LoadMemDocument(ptr, bytes.length, '');
  const out = [];
  for (let i = 0; i < pdfium.FPDF_GetPageCount(doc); i++) {
    const page = pdfium.FPDF_LoadPage(doc, i), tp = pdfium.FPDFText_LoadPage(page), n = pdfium.FPDFText_CountChars(tp);
    const buf = m.wasmExports.malloc((n + 1) * 2);
    pdfium.FPDFText_GetText(tp, 0, n, buf);
    out.push(m.UTF16ToString(buf).replace(/\s+/g, ' ').trim());
    m.wasmExports.free(buf); pdfium.FPDFText_ClosePage(tp); pdfium.FPDF_ClosePage(page);
  }
  pdfium.FPDF_CloseDocument(doc); m.wasmExports.free(ptr);
  return out;
}
const copied = (bytes, page = 0) => pdfiumText(bytes)[page];
assert.equal(copied(await ops.layoutText([{ text: hindiLine }])), hindiLine);
assert.equal(copied(await ops.layoutText([{ text: 'தமிழ் மொழி கையில்' }])), 'தமிழ் மொழி கையில்');
assert.equal(copied(await ops.layoutText([{ text: 'مرحبا بالعالم' }])), 'مرحبا بالعالم');
assert.ok(copied(await ops.watermark(a, { mode: 'text', text: 'गोपनीय दस्तावेज़', position: 'mc' })).includes('गोपनीय दस्तावेज़'));
assert.ok(copied(await ops.annotate(a, [{ page: 0, x: 0.1, y: 0.1, w: 0.8, h: 0.1, kind: 'text', text: 'किताब पढ़िए', size: 14 }])).includes('किताब पढ़िए'));
assert.ok(copied(await ops.fillForm(form, { values: { name: 'प्रसाद किताब' }, flatten: true })).includes('प्रसाद किताब'));
const MIXED = ['English with Arabic مرحبا بالعالم inside, then more English.', 'Hello مرحبا بالعالم world', 'مرحبا Hello World 2026 שלום',
  'نص عربي طويل مع كلمة English واحدة', 'नमस्ते مرحبا 你好 Привет తెలుగు 2026', 'العدد 42 هنا', 'مرحبا بالعالم', 'قال (مرحبا) لي'];
for (const line of MIXED) assert.equal(copied(await ops.layoutText([{ text: line }])), line, `Chrome copy of "${line}"`);
for (const line of MIXED) assert.equal(await firefox(await ops.layoutText([{ text: line }])), line, `Firefox copy of "${line}"`);
{
  const filled = await ops.fillForm(form, { values: { name: 'مرحبا Hello World 2026' }, flatten: true });
  assert.ok(copied(filled).includes('مرحبا Hello World 2026'), 'Chrome copy of mixed form answer');
  assert.ok((await firefox(filled)).includes('مرحبا Hello World 2026'), 'Firefox copy of mixed form answer');
}

// ---------- rotated pages, combed and rotated fields ----------
{
  const d = await PDFDocument.create(); const pg = d.addPage([600, 800]); pg.setRotation(degrees(90));
  assert.deepEqual(ops.markRect(pg, { x: 0, y: 0, w: 0.5, h: 0.5 }), { x: 0, y: 0, width: 300, height: 400 });
  const rotated = await ops.annotate(await d.save(), [{ page: 0, x: 0.1, y: 0.1, w: 0.8, h: 0.2, kind: 'text', text: 'Rotated नमस्ते', size: 20 }]);
  assert.ok((await firefox(rotated)).includes('Rotated नमस्ते'), 'text on a rotated page');
  const f = d.getForm();
  const comb = f.createTextField('comb'); comb.setMaxLength(6); comb.enableCombing(); comb.addToPage(pg, { x: 50, y: 50, width: 240, height: 30 });
  const turned = f.createTextField('turned'); turned.addToPage(pg, { x: 50, y: 200, width: 40, height: 300 });
  turned.acroField.getWidgets()[0].getOrCreateAppearanceCharacteristics().setRotation(90);
  const filled = await ops.fillForm(await d.save(), { values: { comb: 'АБВГДЕ', turned: 'Привет мир' }, flatten: true });
  const t = await firefox(filled);
  assert.ok(['А', 'Б', 'В', 'Г', 'Д', 'Е'].every((c) => t.includes(c)) && t.includes('Привет мир'), `combed/rotated fields: ${t}`);
  if (process.env.ROT_OUT) fs.writeFileSync(process.env.ROT_OUT, rotated); // debugging aid
}

// Watermark: page range and below-content layer.
{
  const wm = await ops.watermark(a, { mode: 'text', text: 'ONLYTWO', pages: '2', layer: 'under' });
  const pagesText = await text(wm);
  assert.ok(!pagesText[0].includes('ONLYTWO') && pagesText[1].includes('ONLYTWO') && !pagesText[2].includes('ONLYTWO'), 'watermark page range');
  const first = (await PDFDocument.load(wm)).getPage(1).node.Contents();
  assert.ok(first.size() > 1, 'watermark stream moved to the front');
}

// Batch 1 tools (TOOL-BACKLOG.md): page order.
{
  assert.deepEqual(await text(await ops.reverse(a)), ['A3', 'A2', 'A1']);
  assert.deepEqual(await text(await ops.oddEven(a, 'odd')), ['A1', 'A3']);
  assert.deepEqual(await text(await ops.oddEven(a, 'even')), ['A2']);
  assert.deepEqual(await text(await ops.duplicatePages(a, { ranges: '2', copies: 3 })), ['A1', 'A2', 'A2', 'A2', 'A3']);
  assert.deepEqual(await text(await ops.duplicatePages(b, { copies: 2 })), ['B1', 'B1', 'B2', 'B2']);
  await assert.rejects(ops.keepPages(a, []), /blank/);
  // Front F1..F3, backs scanned last first: R3 R2 R1 -> F1 R1 F2 R2 F3 R3.
  const front = await makePdf(3, 'F'), backRev = await ops.reverse(await makePdf(3, 'R'));
  assert.deepEqual(await text(await ops.interleave(front, backRev)), ['F1', 'R1', 'F2', 'R2', 'F3', 'R3']);
  assert.deepEqual(await text(await ops.interleave(front, await makePdf(3, 'R'), { reverseBack: false })), ['F1', 'R1', 'F2', 'R2', 'F3', 'R3']);
  assert.deepEqual(await text(await ops.interleave(front, await ops.reverse(await makePdf(2, 'R')))), ['F1', 'R1', 'F2', 'R2', 'F3']);
  await assert.rejects(ops.interleave(front, await makePdf(1, 'R')), /should match/);
}

// Sheets: N-up, booklet, resize, margins keep every page (text survives) at the right sheet size.
{
  const six = await makePdf(6, 'S');
  const nup = await ops.nUp(six, { per: 4 });
  assert.equal(await pages(nup), 2);
  assert.deepEqual((await text(nup)).map((t) => t.split(' ').length), [4, 2]);
  const two = (await PDFDocument.load(await ops.nUp(six, { per: 2 }))).getPage(0).getSize();
  assert.ok(two.width > two.height, '2-up is landscape');
  assert.deepEqual(ops.bookletOrder(6), [[null, 0], [1, null], [5, 2], [3, 4]]);
  assert.deepEqual(ops.bookletOrder(4), [[3, 0], [1, 2]]);
  const book = await ops.booklet(six);
  assert.equal(await pages(book), 4);
  assert.equal((await text(book))[2], 'S6 S3');
  // A rotated source page is drawn turned, and still lands on the sheet.
  const turned = await ops.rotate(a, 90);
  const rs = await PDFDocument.load(await ops.resizePages(turned, { size: 'a4' }));
  const sz = rs.getPage(0).getSize();
  assert.ok(sz.width > sz.height, 'auto orientation follows the rotated page');
  assert.equal((await text(await ops.resizePages(turned)))[0], 'A1');
  const mg = (await PDFDocument.load(await ops.addMargins(a, { mm: 10 }))).getPage(0).getSize();
  assert.equal(Math.round(mg.width), Math.round(600 + 2 * 10 * 72 / 25.4));
  assert.equal((await text(await ops.addMargins(a)))[1], 'A2');
}

// Forms, metadata, password, info, text to PDF.
{
  const fd = await PDFDocument.create();
  const pg = fd.addPage([600, 800]);
  fd.getForm().createTextField('name').addToPage(pg, { x: 50, y: 600, width: 200, height: 24 });
  fd.getForm().getTextField('name').setText('Asha');
  const flat = await PDFDocument.load(await ops.flatten(await fd.save()));
  assert.equal(flat.getForm().getFields().length, 0);
  assert.ok((await text(await flat.save()))[0].includes('Asha'));
  await assert.rejects(ops.flatten(a), /no form fields/);

  const withMeta = await ops.setMeta(a, { title: 'Notes', author: 'Ravi', keywords: 'exam, physics' });
  const m = await ops.getMeta(withMeta);
  assert.equal(m.Title, 'Notes'); assert.equal(m.Author, 'Ravi'); assert.equal(m.Keywords, 'exam physics');
  assert.equal((await ops.getMeta(await ops.setMeta(withMeta, { title: '' }))).Title, 'Notes', 'empty field keeps the old value');
  const bare = await ops.getMeta(await ops.removeMeta(withMeta));
  assert.ok(!bare.Title && !bare.Author && !bare.Producer && !bare.Created, `metadata removed: ${JSON.stringify(bare)}`);
  assert.ok(!Buffer.from(await ops.removeMeta(withMeta)).toString('latin1').includes('Ravi'), 'no copy of the author left in the file');

  const pw1 = await ops.protect(a, 'old');
  const pw2 = await ops.changePassword(pw1, 'old', 'new');
  await assert.rejects(ops.unlock(pw2, 'old'), /Wrong password/);
  assert.deepEqual(await text(pw2, 'new'), ['A1', 'A2', 'A3']);
  await assert.rejects(ops.changePassword(pw1, 'bad', 'new'), /Wrong password/);

  const inf = await ops.info(withMeta);
  assert.equal(inf.pages, 3); assert.deepEqual(inf.sizes, [['212 × 282 mm', 3]]); assert.equal(inf.meta.Title, 'Notes');

  const tp = await ops.textToPdf('Hello world\n\nSecond paragraph');
  assert.ok((await text(tp))[0].includes('Second paragraph'));
  assert.ok((await text(await ops.pageNumbers(a, { format: 'X{n}', pad: 4 })))[1].endsWith('X0002'));
}

// Image bytes (batch 2): metadata stripping, JPEG padding, fit-to-size search.
{
  const ib = await import('./src/imgbytes.js');
  const seg = (m, data) => [0xff, m, (data.length + 2) >> 8, (data.length + 2) & 255, ...data];
  const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
  // EXIF (big-endian TIFF) with one IFD0 entry: orientation = 6, and a GPS-ish secret string after it.
  const exif = (o) => [...ascii('Exif'), 0, 0, ...ascii('MM'), 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0, ...ascii('SECRET-GPS')];
  const jpeg = (o) => Uint8Array.from([0xff, 0xd8, ...seg(0xe0, ascii('JFIF\0')), ...seg(0xe1, exif(o)), ...seg(0xfe, ascii('author Ravi')), ...seg(0xee, ascii('Adobe')), 0xff, 0xda, 1, 2, 3, 0xff, 0xd9]);
  assert.equal(ib.sniff(jpeg(1)), 'jpeg');
  assert.equal(ib.jpegOrientation(jpeg(6)), 6);
  assert.equal(ib.jpegOrientation(Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0])), 1);
  const clean = ib.stripMetadata(jpeg(1)), cs = Buffer.from(clean).toString('latin1');
  assert.ok(!cs.includes('SECRET-GPS') && !cs.includes('Ravi'), 'EXIF and comment removed');
  assert.ok(cs.includes('JFIF') && cs.includes('Adobe'), 'JFIF and Adobe colour segments kept');
  assert.deepEqual([...clean.subarray(-6)], [0xff, 0xda, 1, 2, 3, 0xff, 0xd9].slice(-6), 'image data copied as is');
  assert.throws(() => ib.stripMetadata(Uint8Array.from([0xff, 0xd8, 0x00, 0x11])), /valid JPEG/);
  // PNG: signature + IHDR + tEXt + IDAT + IEND (CRCs are copied, never checked).
  const chunk = (t, data) => [0, 0, 0, data.length, ...ascii(t), ...data, 0, 0, 0, 0];
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, ...chunk('IHDR', Array(13).fill(1)), ...chunk('tEXt', ascii('Author\0Ravi')), ...chunk('IDAT', [9, 9]), ...chunk('IEND', [])]);
  const pc = Buffer.from(ib.stripMetadata(png)).toString('latin1');
  assert.ok(!pc.includes('Ravi') && pc.includes('IHDR') && pc.includes('IDAT') && pc.includes('IEND'), 'PNG text chunk removed, image chunks kept');
  // WebP: RIFF size and VP8X flags are rewritten.
  const le32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24];
  const rchunk = (id, data) => [...ascii(id), ...le32(data.length), ...data, ...(data.length & 1 ? [0] : [])];
  const body = [...ascii('WEBP'), ...rchunk('VP8X', [0x0c, 0, 0, 0, 1, 0, 0, 1, 0, 0]), ...rchunk('VP8 ', [1, 2, 3, 4]), ...rchunk('EXIF', ascii('SECRET')), ...rchunk('XMP ', ascii('XMPDATA'))];
  const webp = Uint8Array.from([...ascii('RIFF'), ...le32(body.length), ...body]);
  const wc = ib.stripMetadata(webp), ws = Buffer.from(wc).toString('latin1');
  assert.ok(!ws.includes('SECRET') && !ws.includes('XMPDATA') && ws.includes('VP8 '), 'WebP EXIF/XMP removed');
  assert.equal(new DataView(wc.buffer).getUint32(4, true), wc.length - 8, 'RIFF size matches');
  assert.equal(wc[20] & 0x0c, 0, 'VP8X EXIF/XMP flags cleared');
  assert.equal(ib.stripMetadata(Uint8Array.from([1, 2, 3, 4])), null);
  // Padding keeps a valid JPEG (comments right after SOI) and reaches the minimum, including > 64 KB.
  for (const min of [500, 200_000]) {
    const p = ib.padJpeg(jpeg(1), min);
    assert.ok(p.length >= min && p.length < min + 8, `padded to ${min}`);
    assert.deepEqual([p[0], p[1], p[2], p[3]], [0xff, 0xd8, 0xff, 0xfe]);
    assert.deepEqual([...ib.stripMetadata(p).subarray(-7)], [0xff, 0xda, 1, 2, 3, 0xff, 0xd9], 'still parses after padding');
  }
  // Fit-to-size against a fake encoder: bytes ~ pixels × quality.
  const fake = (W, H) => async (s, q) => new Uint8Array(Math.round(W * H * s * s * (0.1 + q) * 0.5));
  const easy = await ib.fitSize(fake(400, 300), { max: 1e6, shortSide: 300 });
  assert.ok(easy.fits && easy.scale === 1 && easy.quality === 0.92, 'small picture keeps full quality');
  const mid = await ib.fitSize(fake(400, 300), { max: 40_000, shortSide: 300 });
  assert.ok(mid.fits && mid.scale === 1 && mid.quality >= 0.5 && mid.bytes.length <= 40_000, 'quality drops first');
  const big = await ib.fitSize(fake(4000, 3000), { max: 50_000, shortSide: 3000 });
  assert.ok(big.fits && big.scale < 1 && big.bytes.length <= 50_000 && big.quality >= 0.5, `then the picture shrinks: ${JSON.stringify({ s: big.scale, q: big.quality, n: big.bytes.length })}`);
  const never = await ib.fitSize(async () => new Uint8Array(10_000), { max: 5_000, shortSide: 1000 });
  assert.equal(never.fits, false);
}

// Deleted pages must be gone, not hidden. Page 1 reaches page 2 in every way we know: a link, a form field on both
// pages, a button that submits all fields, a reading-order tag and a shared table of pictures. Nothing of page 2 may be
// in the new file, while page 1 keeps its own picture (with its mask) and links between kept pages still work.
{
  const { PDFName, PDFString, PDFRawStream, PDFDict, decodePDFRawStream, StandardFonts } = await import('@cantoo/pdf-lib');
  const N = PDFName.of.bind(PDFName);
  const d = await PDFDocument.create(), c = d.context, font = await d.embedFont(StandardFonts.Helvetica);
  const pages = [1, 2, 3].map((i) => { const p = d.addPage([300, 300]); p.drawText(`SECRET${i}`, { x: 20, y: 200, size: 20, font }); return p; });
  const add = (o) => c.register(c.obj(o));
  const img = (tag, extra = {}) => c.register(c.stream(tag.padEnd(12, '.'), { Type: 'XObject', Subtype: 'Image', Width: 2, Height: 2, BitsPerComponent: 8, ColorSpace: 'DeviceRGB', ...extra }));
  const mask = img('MASKONE'), shared = add({ ExtGState: c.obj({}), Font: c.obj({ F: font.ref }), XObject: c.obj({ I1: img('PICONE', { SMask: mask }), I2: mask, I3: img('PICTWO'), Fm: c.register(c.stream('/I4 Do', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 9, 9] })), I4: img('PICFORM') }) });
  pages.forEach((p, i) => { p.node.set(N('Resources'), shared); p.node.set(N('Contents'), c.register(c.stream(`BT /F 20 Tf (SECRET${i + 1}) Tj ET /${['I1', 'I3', 'I1'][i]} Do ${i === 0 ? '/Fm Do' : ''}`))); });
  const f = d.getForm().createTextField('group.name'); f.addToPage(pages[0], { x: 5, y: 5, width: 50, height: 10 });
  const g = d.getForm().createTextField('group.salary'); g.setText('SALARY2'); g.addToPage(pages[1], { x: 5, y: 5, width: 50, height: 10 });
  const elem2 = add({ S: 'P', P: pages[1].ref, Pg: pages[1].ref, ActualText: PDFString.of('TAG2') });
  const elem1 = add({ S: 'P', P: elem2, Pg: pages[0].ref });
  for (const a of [{ Dest: [pages[1].ref, 'Fit'] }, { Dest: [pages[2].ref, 'Fit'] }, { A: { S: 'SubmitForm', Fields: [g.ref] } }, { A: { S: 'GoTo', D: [pages[1].ref, 'Fit'], SD: [elem1, 'Fit'] } }]) pages[0].node.addAnnot(add({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 9, 9], ...a }));
  const src = await d.save();
  const everything = async (bytes) => (await PDFDocument.load(bytes)).context.enumerateIndirectObjects().map(([, o]) => (o instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(o).decode()).toString('latin1') : o.toString())).join('\n');
  const seen = async (bytes) => { const t = await everything(bytes); return ['SECRET1', 'SECRET2', 'SECRET3', 'PICONE', 'MASKONE', 'PICTWO', 'PICFORM', 'TAG2', 'SALARY2'].filter((x) => t.includes(x) || t.toUpperCase().includes(Buffer.from(x).toString('hex').toUpperCase())); };
  assert.equal((await seen(src)).length, 9, 'the test file holds every marker');
  const page1 = ['SECRET1', 'PICONE', 'MASKONE', 'PICFORM'];
  assert.deepEqual(await seen(await ops.removePages(src, '2')), ['SECRET1', 'SECRET3', 'PICONE', 'MASKONE', 'PICFORM'], 'remove pages');
  assert.deepEqual(await seen(await ops.extractPages(src, '1')), page1, 'extract pages');
  assert.deepEqual(await seen((await ops.split(src, { mode: 'all' }))[0].bytes), page1, 'split, first part');
  assert.deepEqual(await seen((await ops.split(src, { mode: 'all' }))[1].bytes), ['SECRET2', 'PICTWO', 'SALARY2'], 'split, second part keeps its own');
  assert.deepEqual(await seen(await ops.organize(src, [{ i: 2 }, { blank: true }, { i: 0, rot: 90 }])), ['SECRET1', 'SECRET3', 'PICONE', 'MASKONE', 'PICFORM'], 'organize');
  const links = async (bytes) => { const x = await PDFDocument.load(bytes), refs = x.getPages().map((p) => p.ref); return x.getPages().flatMap((p) => (p.node.Annots()?.asArray() ?? []).map((r) => x.context.lookup(r, PDFDict).lookup(N('Dest'))).filter(Boolean).map((t) => refs.indexOf(t.get(0)))); };
  assert.deepEqual(await links(await ops.removePages(src, '2')), [-1, 1], 'the link to the kept page follows it');
  assert.deepEqual(await links(await ops.merge([src, src])), [1, 2, 4, 5], 'links work inside each merged file');
  assert.equal((await PDFDocument.load(await ops.extractPages(src, '1, 1'))).getPageCount(), 2, 'a page can be taken twice');
}

// OCR second pass: adds a table cell the first pass skipped; never a word already read, a weak guess or a stray mark.
{
  const w = (text, x0, y0, x1, y1, confidence = 90) => ({ text, confidence, bbox: { x0, y0, x1, y1 } });
  const first = [w('Total', 0, 0, 50, 10), w(' ', 0, 0, 500, 500)];
  const second = [w('Total', 1, 0, 51, 11), w('97', 200, 40, 220, 50), w('l1', 200, 60, 220, 70, 30), w('|', 300, 0, 302, 90), w('गणित', 100, 40, 150, 50)];
  assert.deepEqual(ops.missedWords(first, second).map((x) => x.text), ['97', 'गणित']);
  assert.deepEqual(ops.missedWords([], []), []);
}

// Every tool page has its own search text (no thin template pages): meta, steps and about.
{
  const { TOOLS } = await import('./src/tools.js');
  const { TOOL_CONTENT } = await import('./src/content.js');
  for (const t of TOOLS) assert.ok(TOOL_CONTENT[t.id]?.meta && TOOL_CONTENT[t.id]?.about?.length, `content.js has no entry for ${t.id}`);
  assert.equal(new Set(TOOLS.map((t) => t.id)).size, TOOLS.length, 'tool ids are unique');
}

// What search engines see. In December 2026 Google dropped nearly the whole site: many pages were near-copies or a
// few lines of text under a very long menu. So every page offered to search must say enough that no other page
// says, no two may be mostly the same, and the menu must stay short. Pages that can't meet this get `noindex`.
{
  const { metaFor, indexablePaths, allPaths } = await import('./src/seo.js');
  const { mainHTML, headerHTML, footerHTML } = await import('./src/shell.js');
  const { KIT_DEFS } = await import('./src/kit/all.js');
  const words = (html) => html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#?\w+;/g, "'").toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
  const all = allPaths(), listed = indexablePaths();
  assert.equal(new Set(all).size, all.length, 'every path once');
  for (const p of all) assert.ok(metaFor(p), `${p} exists`);
  // Five-word phrases on each page, and how many pages use each phrase.
  const phrases = new Map(listed.map((p) => { const w = words(mainHTML(p, (id) => KIT_DEFS[id]?.content)); return [p, new Set(w.slice(4).map((_, i) => w.slice(i, i + 5).join(' ')))]; }));
  const used = new Map();
  for (const set of phrases.values()) for (const x of set) used.set(x, (used.get(x) || 0) + 1);
  const own = listed.map((p) => [p, [...phrases.get(p)].filter((x) => used.get(x) === 1).length]).sort((a, b) => a[1] - b[1]);
  const overlap = [];
  for (let i = 0; i < listed.length; i++) for (let j = i + 1; j < listed.length; j++) {
    const a = phrases.get(listed[i]), b = phrases.get(listed[j]);
    let n = 0;
    for (const x of a) if (b.has(x)) n++;
    overlap.push([n / Math.min(a.size, b.size), listed[i], listed[j]]);
  }
  overlap.sort((a, b) => b[0] - a[0]);
  if (process.env.SEO_REPORT) { console.log(own.slice(0, 40).map((x) => x.join(' ')).join('\n')); console.log(overlap.slice(0, 15).map((x) => x.join(' ')).join('\n')); }
  assert.deepEqual(own.filter(([, n]) => n < 40), [], 'indexable pages with too little text of their own (write more, or set noindex)');
  // 0.5, not lower: the short ad-metric calculators (CPC, CPM, CTR, ROAS) reach 0.48 through the list of related
  // tools, which is the same on each. The pages themselves explain different things.
  assert.deepEqual(overlap.filter(([x]) => x > 0.5), [], 'indexable pages that are mostly the same text');
  const links = (html) => (html.match(/<a /g) || []).length;
  assert.ok(links(headerHTML()) <= 45 && links(footerHTML()) <= 20, 'menu and footer stay short: they repeat on every page');
}

// "Type in, get the result" tools (kit/*): reference answers for every formula, then every tool on its defaults.
{
  const fi = await import('./src/kit/finance.js'), ca = await import('./src/kit/calculators.js'), lib = await import('./src/kit/lib.js');
  const { KIT, SECTIONS } = await import('./src/kit/registry.js'), { KIT_DEFS } = await import('./src/kit/all.js'), { TOOLS } = await import('./src/tools.js');
  const near = (x, want, tol = 0.005, msg = '') => assert.ok(Math.abs(x - want) <= tol, `${msg} got ${x}, want ${want}`);
  // money
  near(fi.loanPayment(250000, 0.065, 240), 1863.93, 0.005, 'loan payment');
  near(fi.loanPayment(100000, 0, 120), 833.333, 0.001, 'zero-rate loan');
  const sch = fi.loanSchedule(250000, 0.065, 240);
  near(sch.reduce((s, r) => s + r[1], 0), 250000, 1e-6, 'schedule repays the principal'); assert.equal(sch.at(-1)[3], 0); assert.equal(sch.length, 20);
  near(fi.compound(10000, 0.07, 10, 12), 20096.61, 0.005, 'compound monthly');
  near(fi.compound(1000, 0.05, 1, 1), 1050, 1e-9, 'compound yearly');
  near(fi.compound(0, 0, 1, 12, 100), 1200, 1e-9, 'deposits at 0%');
  near(fi.sip(500, 0.1, 15), 208962.13, 0.01, 'SIP');
  near(fi.cagr(10000, 18000, 5), 0.124746, 1e-6, 'CAGR');
  near(fi.monthlyForGoal(1200, 0, 0, 1), 100, 1e-9, 'goal at 0%'); assert.equal(fi.monthlyForGoal(100, 1000, 0.05, 1), 0);
  assert.deepEqual(fi.splitCents(100, 3), { base: 33.33, extra: 1, high: 33.34 });
  assert.deepEqual(fi.splitCents(0.05, 2), { base: 0.02, extra: 1, high: 0.03 });
  assert.equal(fi.inWords(1234567), 'one million two hundred thirty-four thousand five hundred sixty-seven');
  assert.equal(fi.inWords(12345678, 'indian'), 'one crore twenty-three lakh forty-five thousand six hundred seventy-eight');
  assert.equal(fi.inWords(0), 'zero'); assert.equal(fi.inWords(100), 'one hundred'); assert.equal(fi.inWords(1000000000000, 'indian'), 'one lakh crore');
  assert.throws(() => fi.inWords(-1), lib.InputError);
  assert.equal(KIT_DEFS['amount-in-words'].compute({ amount: '1001.999', system: 'intl', currency: 'dollars|cents', upper: false }).items[0][1], 'One thousand two dollars only', 'cents round up into a dollar');
  assert.equal(KIT_DEFS['amount-in-words'].compute({ amount: '1.01', system: 'intl', currency: 'pounds|pence', upper: false }).items[0][1], 'One pound and one penny only');
  assert.equal(lib.cents(1.005), 1.01); assert.equal(lib.cents(-2.675), -2.68);
  // expressions: precedence, associativity, functions, and refusing anything that is not maths
  const ev = (s, o) => lib.evaluate(s, o);
  assert.equal(ev('2+3*4'), 14); assert.equal(ev('2^3^2'), 512); assert.equal(ev('-2^2'), -4); assert.equal(ev('(1+2)*3'), 9); assert.equal(ev('10 % 3'), 1);
  assert.equal(ev('5!'), 120); assert.equal(ev('2**10'), 1024); assert.equal(ev('3!!'), 720); near(ev('sin(30)', { deg: true }), 0.5, 1e-12); near(ev('cos(pi)'), -1, 1e-12);
  assert.equal(ev('sqrt(16)+log(100)'), 6); assert.equal(ev('1e3/4'), 250); assert.equal(ev('2 × 3 ÷ 4'), 1.5); assert.equal(ev('sin(180)', { deg: true }), 0);
  for (const bad of ['2+', ')', 'alert(1)', 'constructor', 'constructor(1)', 'toString(1)', '__proto__(1)', 'valueOf(2)', '2 3', '', '(-1)!']) assert.throws(() => ev(bad), lib.InputError, bad);
  // fractions, divisors, equations, numerals
  assert.deepEqual(ca.fracOp(ca.parseFrac('3/4'), '+', ca.parseFrac('1 2/3')), [29, 12]);
  assert.deepEqual(ca.parseFrac('0.75'), [3, 4]); assert.deepEqual(ca.parseFrac('-1 1/2'), [-3, 2]); assert.deepEqual(ca.parseFrac('4/-8'), [-1, 2]);
  assert.throws(() => ca.fracOp([1, 2], '/', [0, 1]), lib.InputError); assert.throws(() => ca.parseFrac('1/0'), lib.InputError);
  assert.equal(ca.mixed([29, 12]), '2 5/12'); assert.equal(ca.mixed([-7, 2]), '-3 1/2'); assert.equal(ca.mixed([1, 3]), '1/3');
  assert.equal(ca.lcm([12n, 18n, 30n]), 180n); assert.deepEqual(ca.factorize(360), [2, 2, 2, 3, 3, 5]); assert.deepEqual(ca.factorize(97), [97]);
  assert.deepEqual(ca.quadratic(1, -3, 2).roots, [1, 2]); assert.deepEqual(ca.quadratic(1, 0, 1).complex, [-0, 1]);
  near(ca.quadratic(1, -1e8, 1).roots[0], 1e-8, 1e-20, 'stable small root');
  assert.deepEqual(ca.quadratic(0, 2, -4).roots, [2]);
  assert.equal(ca.toRoman(2026), 'MMXXVI'); assert.equal(ca.fromRoman('mcmxciv'), 1994); assert.throws(() => ca.fromRoman('IIII'), /IV/); assert.throws(() => ca.toRoman(4000));
  // statistics (spreadsheet PERCENTILE.INC values)
  assert.equal(ca.percentile([1, 2, 3, 4], 0.25), 1.75); const st = ca.stats([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(Math.sqrt(st.varP), 2); assert.deepEqual(st.modes, [4]); assert.equal(st.median, 4.5);
  // dates (UTC day numbers: no time-zone or daylight-saving drift)
  const D = (s) => lib.day(s, 'date');
  assert.deepEqual(ca.ymdDiff(D('2000-01-15'), D('2026-12-14')), { years: 26, months: 10, days: 29 });
  assert.deepEqual(ca.ymdDiff(D('2000-01-31'), D('2000-02-29')), { years: 0, months: 1, days: 0 });
  assert.deepEqual(ca.ymdDiff(D('2001-01-31'), D('2001-03-01')), { years: 0, months: 1, days: 1 });
  assert.equal(ca.workingDays(D('2026-12-14'), D('2026-12-21')), 5); assert.equal(ca.workingDays(D('2026-12-19'), D('2026-12-21')), 0);
  assert.equal(lib.ymd(ca.addWorkingDays(D('2026-12-18'), 1)), '2026-12-21'); assert.equal(lib.ymd(ca.addWorkingDays(D('2026-12-21'), -1)), '2026-12-18');
  assert.deepEqual(ca.isoWeek(D('2021-01-03')), [2020, 53]); assert.deepEqual(ca.isoWeek(D('2021-01-04')), [2021, 1]); assert.deepEqual(ca.isoWeek(D('2026-12-31')), [2026, 53]);
  assert.throws(() => D('2026-02-30'), /not a real date/);
  assert.equal(ca.parseDuration('1:30'), 5400); assert.equal(ca.parseDuration('2h 15m'), 8100); assert.equal(ca.parseDuration('-0:20'), -1200);
  assert.equal(ca.parseDuration('45m'), 2700); assert.equal(ca.parseDuration('1:02:03'), 3723); assert.throws(() => ca.parseDuration('abc'), lib.InputError);
  assert.equal(ca.hms(-90), '-0:01:30');
  // units and body
  near(ca.convert(100, 'Temperature', 'c', 'f'), 212, 1e-9); near(ca.convert(-40, 'Temperature', 'f', 'c'), -40, 1e-9); near(ca.convert(1, 'Length', 'mi', 'km'), 1.609344, 1e-12);
  near(ca.convert(1, 'Data', 'GiB', 'GB'), 1.073741824, 1e-12); near(ca.convert(1, 'Volume', 'ukgal', 'gal'), 1.200949925, 1e-8);
  assert.equal(ca.bmr('male', 70, 175, 30), 1648.75); assert.equal(ca.bmr('female', 60, 165, 40), 1270.25);
  // every kit tool: listed once, has code and real page text, and computes on its default inputs
  const ids = KIT.map((k) => k.id);
  assert.equal(new Set(ids).size, ids.length, 'kit ids are unique');
  for (const id of ids) assert.ok(!TOOLS.some((x) => x.id === id), `${id} clashes with a PDF/image tool`);
  for (const s of Object.values(SECTIONS)) assert.ok(!TOOLS.some((x) => x.id === s.path) && !ids.includes(s.path), `section path ${s.path} clashes`);
  assert.deepEqual(Object.keys(KIT_DEFS).sort(), [...ids].sort(), 'every listed kit tool has code, and no code is unlisted');
  const { kitInfoHTML } = await import('./src/shell.js');
  for (const k of KIT) {
    const d = KIT_DEFS[k.id];
    for (const [, h2] of kitInfoHTML(k, d.content).matchAll(/<h2>(.*?)<\/h2>/g)) assert.ok(!/\b[a-z][A-Z]|the \w+ the /.test(h2) && !/use the (split|amount|gcd)/i.test(h2), `${k.id} heading reads badly: ${h2}`);
    assert.ok(d.content?.steps?.length >= 3 && d.content.about?.length >= 2, `${k.id} needs steps and about text`);
    const v = Object.fromEntries(d.fields.map((x) => [x.key, x.def === 'today' ? '2026-12-14' : x.def]));
    const vis = Object.fromEntries(d.fields.filter((x) => !x.when || Object.entries(x.when).every(([kk, w]) => [w].flat().map(String).includes(String(v[kk])))).map((x) => [x.key, v[x.key]]));
    if (!d.compute) { assert.equal(typeof d.live, 'function', `${k.id} has neither compute nor live`); continue; }
    const r = d.compute(vis);
    assert.ok(r.items.length && r.items.every(([a, b]) => typeof a === 'string' && typeof b === 'string' && b.length), `${k.id} gives labelled text results`);
    // and an empty form gives a friendly message, never a crash
    const empty = Object.fromEntries(Object.keys(vis).map((kk) => [kk, '']));
    try { d.compute(empty); } catch (e) { assert.ok(e instanceof lib.InputError, `${k.id} with empty fields threw ${e}`); }
  }
}

// Everyday utilities, invoices and expense reports (kit/utilities.js, kit/finance.js, kit/pdfdoc.js).
{
  const u = await import('./src/kit/utilities.js'), fi = await import('./src/kit/finance.js'), lib = await import('./src/kit/lib.js');
  const jsQR = (await import('jsqr')).default;
  // QR: what we encode, an independent decoder reads back exactly (UTF-8 in every script, emoji, URLs).
  const decode = (m) => {
    const sc = 4, q = 4, W = (m.n + 2 * q) * sc, px = new Uint8ClampedArray(W * W * 4).fill(255);
    for (let y = 0; y < m.n; y++) for (let x = 0; x < m.n; x++) if (m.data[y * m.n + x]) for (let dy = 0; dy < sc; dy++) for (let dx = 0; dx < sc; dx++) { const i = (((y + q) * sc + dy) * W + (x + q) * sc + dx) * 4; px[i] = px[i + 1] = px[i + 2] = 0; }
    return jsQR(px, W, W)?.data;
  };
  for (const s of ['HELLO WORLD', 'https://pdfturtle.com/loan-calculator?a=1&b=2#x', 'é 漢字 🙂 नमस्ते مرحبا', 'WIFI:T:WPA;S:My\\;Net;P:p\\:w;;'])
    for (const ecl of ['L', 'H']) assert.equal(decode(u.qrMatrix(s, ecl)), s, `QR round trip ${s} ${ecl}`);
  assert.throws(() => u.qrMatrix('x'.repeat(8000)), lib.InputError);
  assert.throws(() => u.qrSvg(u.qrMatrix('a'), '#000"/><script>', '#fff'), lib.InputError, 'colours are checked before going into the SVG');
  assert.match(u.qrSvg(u.qrMatrix('a')), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+"/);
  assert.equal(u.qrPayload({ type: 'wifi', ssid: 'Café;1', pass: 'a"b:c', security: 'WPA', hidden: true }), 'WIFI:T:WPA;S:Café\\;1;P:a\\"b\\:c;H:true;;');
  assert.equal(u.qrPayload({ type: 'wifi', ssid: 'Open', pass: '', security: 'nopass' }), 'WIFI:T:nopass;S:Open;;');
  assert.equal(u.qrPayload({ type: 'email', to: 'a@b.co', subject: 'Hi & bye', body: '' }), 'mailto:a@b.co?subject=Hi%20%26%20bye');
  assert.equal(u.qrPayload({ type: 'sms', phone: '+1 (555) 010-2030', message: 'Hey' }), 'SMSTO:+15550102030:Hey');
  assert.match(u.qrPayload({ type: 'vcard', name: 'Ada Lovelace', org: 'A, B; C', phone: '', email: '', url: '' }), /N:Lovelace;Ada;;;\nFN:Ada Lovelace\nORG:A\\, B\\; C/);
  assert.deepEqual(u.describeScan('WIFI:T:WPA;S:My\\;Net;P:p\\:w;;').fields, [['Network', 'My;Net'], ['Password', 'p:w'], ['Security', 'WPA']]);
  assert.equal(u.describeScan('javascript:alert(1)').kind, 'Text', 'only http(s) links become links');
  assert.ok(u.contrast('#000000', '#ffffff') > 20 && u.contrast('#777777', '#888888') < 1.5);
  // Barcodes: GS1 check digits, and clear messages for what does not fit.
  assert.equal(u.gs1Check('400638133393'), 1); assert.equal(u.gs1Check('03600029145'), 2); assert.equal(u.gs1Check('9638507'), 4); assert.equal(u.gs1Check('1540014128876'), 3);
  assert.deepEqual(u.barcodeValue('EAN13', '400638133393'), { value: '4006381333931', check: 1 });
  assert.deepEqual(u.barcodeValue('UPC', '036000 291452'), { value: '036000291452', check: 2 });
  assert.throws(() => u.barcodeValue('EAN13', '4006381333932'), /should be 1/);
  assert.throws(() => u.barcodeValue('EAN13', '12345'), /12 digits/);
  assert.throws(() => u.barcodeValue('CODE128', 'café'), lib.InputError);
  assert.equal(u.barcodeValue('CODE39', 'abc-12').value, 'ABC-12'); assert.throws(() => u.barcodeValue('CODE39', 'a_b'), lib.InputError);
  // Time zones: daylight-saving gap and overlap, half- and quarter-hour offsets.
  const NY = 'America/New_York', iso = (ms) => new Date(ms).toISOString();
  assert.equal(iso(u.zonedToInstant('2026-07-01', '09:00', NY).ms), '2026-07-01T13:00:00.000Z');
  const gap = u.zonedToInstant('2026-03-08', '02:30', NY); assert.ok(gap.gap); assert.equal(iso(gap.ms), '2026-03-08T07:30:00.000Z');
  const amb = u.zonedToInstant('2026-11-01', '01:30', NY); assert.deepEqual(amb.ambiguous.map(iso), ['2026-11-01T05:30:00.000Z', '2026-11-01T06:30:00.000Z']); assert.equal(iso(amb.ms), '2026-11-01T05:30:00.000Z');
  assert.equal(u.offsetAt('Asia/Kathmandu', Date.UTC(2026, 0, 1)), 345); assert.equal(u.offsetAt('America/St_Johns', Date.UTC(2026, 0, 1)), -210);
  assert.equal(iso(u.zonedToInstant('2026-12-16', '00:15', 'Asia/Kolkata').ms), '2026-12-15T18:45:00.000Z');
  assert.equal(u.fmtOffset(345), 'UTC+5:45'); assert.equal(u.fmtOffset(-210), 'UTC−3:30');
  assert.throws(() => u.zonedToInstant('2026-12-16', '25:00', NY), lib.InputError);
  // UTM: keeps the query and the #fragment, replaces old tags, refuses other schemes.
  assert.equal(u.utmLink({ url: 'example.com/p?a=1&utm_source=old#top', source: 'News Letter', medium: 'Email', campaign: '', lower: true }), 'https://example.com/p?a=1&utm_source=news+letter&utm_medium=email#top');
  for (const bad of ['javascript:alert(1)', 'ftp://x.com/a', 'notaurl']) assert.throws(() => u.utmLink({ url: bad, source: 's' }), lib.InputError, bad);
  assert.throws(() => u.utmLink({ url: 'https://x.com', source: '' }), /source/);
  // Timers: clock text.
  assert.equal(u.clock(0), '0:00'); assert.equal(u.clock(1), '0:01', 'rounds up so 0:00 means done'); assert.equal(u.clock(3723000), '1:02:03'); assert.equal(u.clock(90061000), '1 day 1:01:01');
  // Randomness: uniform (no modulo bias), whole range reachable, picks without repeats.
  const N = 60000, counts = new Array(6).fill(0);
  for (let i = 0; i < N; i++) counts[lib.randBelow(6)]++;
  const chi = counts.reduce((s, c) => s + (c - N / 6) ** 2 / (N / 6), 0);
  assert.ok(chi < 25, `randBelow looks biased: chi² ${chi.toFixed(1)} over ${counts}`);
  const big = Array.from({ length: 2000 }, () => lib.randUpTo53(2 ** 40));
  assert.ok(big.every((x) => Number.isInteger(x) && x >= 0 && x < 2 ** 40) && Math.max(...big) > 2 ** 39, 'large ranges reach the top half');
  const pk = lib.sample(Array.from({ length: 50 }, (_, i) => i), 50); assert.equal(new Set(pk).size, 50);
  const rn = u.TOOLS['random-number'].compute({ min: '1', max: '10', count: '10', unique: true, sort: true });
  assert.equal(rn.text, '1\n2\n3\n4\n5\n6\n7\n8\n9\n10'); assert.throws(() => u.TOOLS['random-number'].compute({ min: 1, max: 5, count: 6, unique: true }), /only 5/);
  const teams = u.TOOLS['random-picker'].compute({ list: 'a\nb\nc\nd\ne\na', mode: 'teams', teams: 2, dedupe: true });
  assert.equal(teams.items[0][1], '2 teams of 2–3'); assert.equal(teams.items.slice(1).flatMap(([, x]) => x.split(', ')).sort().join(''), 'abcde');
  assert.equal(u.hslToHex(0, 100, 50), '#ff0000'); assert.equal(u.hslToHex(210, 100, 56), '#1f8fff');
  // Money parsing and rounding for invoices and expense reports.
  for (const [s, x] of [['1,234.50', 1234.5], ['1.234,50', 1234.5], ['1 234,5', 1234.5], ['$19.99', 19.99], ['12,5', 12.5], ['1,234', 1234], ['1.234.567', 1234567], ['(10)', -10], ['-5', -5], ['0.125', 0.125], ['₹ 2,50,000', 250000], ['1,23,45,678.90', 12345678.9]])
    assert.equal(fi.parseAmount(s, 'x'), x, s);
  for (const bad of ['1,23,4', 'abc', '1.2.3', '']) assert.throws(() => fi.parseAmount(bad, 'the price'), fi.InputError ?? lib.InputError, bad);
  assert.equal(fi.roundMinor(0.1 * 3 * 100), 30); assert.equal(fi.roundMinor(100.5), 101); assert.equal(fi.roundMinor(-100.5), -101); assert.equal(fi.roundMinor(1.005 * 100), 101);
  assert.equal(fi.currencyOf('jpy').digits, 0); assert.equal(fi.currencyOf('KWD').digits, 3); assert.equal(fi.currencyOf('usd').digits, 2);
  assert.throws(() => fi.currencyOf('US'), lib.InputError); assert.throws(() => fi.currencyOf('ZZZ'), lib.InputError);
  const inv = fi.TOOLS['invoice-generator'].compute({ kind: 'invoice', number: 'INV/7', issued: '2026-12-16', terms: 14, from: 'A', to: 'B', items: 'Design | 1 | 1200\nHosting\t12\t15.50\nCredit | 1 | -0.005', currency: 'USD', discount: 10, taxLabel: 'VAT', tax: 20, notes: '', paper: 'A4' });
  const sub = 120000 + 18600 - 1, disc = Math.round(sub * 0.1), tax = Math.round((sub - disc) * 0.2);
  assert.equal(inv.items[0][1], new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format((sub - disc + tax) / 100), 'invoice total in whole cents');
  assert.equal(inv.files[0].name, 'invoice-INV-7.pdf');
  assert.throws(() => fi.TOOLS['invoice-generator'].compute({ kind: 'invoice', issued: '2026-12-16', items: 'only one column', currency: 'USD' }), /Line 1/);
  const jp = fi.TOOLS['invoice-generator'].compute({ kind: 'quote', issued: '2026-12-16', valid: 30, items: '寿司 | 3 | 1,980', currency: 'JPY', tax: 10 });
  assert.equal(jp.items[0][1], new Intl.NumberFormat(undefined, { style: 'currency', currency: 'JPY' }).format(6534));
  const exp = fi.TOOLS['expense-report'].compute({ name: 'x', period: 'Dec', items: '2026-12-02 | Taxi | Travel | 23.40\nLunch | Meals | 48\n@SUM(A1) | Other | 1.10', currency: 'EUR', notes: '', paper: 'A4' });
  const csv = exp.files[1].data;
  assert.ok(csv.startsWith('\uFEFFDate,Description') && csv.includes("'@SUM(A1)") && csv.includes(',Lunch,Meals,48.00,EUR'), 'CSV is spreadsheet-safe');
  assert.equal(fi.csvCell('-12.5'), '-12.5'); assert.equal(fi.csvCell('=1+1'), "'=1+1"); assert.equal(fi.csvCell('a,"b"'), '"a,""b"""');
  // The PDF itself: multi-page, any script, text that copies back out.
  const { makeDoc } = await import('./src/kit/pdfdoc.js');
  const rows = Array.from({ length: 60 }, (_, i) => [`Item ${i} with a long description that wraps onto a second line`, '1', '₹1,000.00', '₹1,000.00']);
  rows.push(['寿司 と ラーメン', '2', '¥980', '¥1,960'], ['مرحبا بالعالم', '1', '€5', '€5'], ['नमस्ते दुनिया', '1', 'zł3', 'zł3'], ['x'.repeat(300), '1', '1', '1']);
  const bytes = await makeDoc({ title: 'Invoice', size: 'Letter', meta: [['Invoice no.', 'INV-1']], parties: [{ label: 'From', text: 'Ünïcödé GmbH\nStraße 1' }, { label: 'Bill to', text: '李雷\n北京' }],
    table: { head: ['Description', 'Qty', 'Unit price', 'Amount'], rows, align: ['left', 'right', 'right', 'right'], widths: [5, 1.2, 2, 2] }, totals: [['Subtotal', '₹60,000.00'], ['Total due', '₹60,000.00', true]], notes: [{ label: 'Notes', text: 'Thanks' }] });
  const pdoc = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  let all = '';
  for (let p = 1; p <= pdoc.numPages; p++) all += (await (await pdoc.getPage(p)).getTextContent()).items.map((i) => i.str).join(' ') + '\n';
  assert.ok(pdoc.numPages >= 3, 'long tables continue on new pages');
  for (const w of ['Invoice', '₹60,000.00', '寿司', '李雷', 'Straße', 'Total due', `1 / ${pdoc.numPages}`, 'Item 59']) assert.ok(all.includes(w), `invoice PDF text has ${w}`);
}

console.log('check.mjs: all ops checks passed');
