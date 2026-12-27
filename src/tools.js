// Tool registry: what each tool shows (options/view) and what it runs.
// The PDF engines (pdf.js, pdf-lib, fontkit: ~550 KB gzipped) load after the first paint, not with the
// home page. Every run() awaits them (see the wrapper after TOOLS); other callers use engine().
let ops, r, loading;
export function engine() {
  loading ??= (async () => { [ops, r] = await Promise.all([import('./ops.js'), import('./render.js')]); return { ops, r }; })();
  return loading;
}

export const CATS = {
  organize: { label: 'Organize PDF', color: '#ee6c4d' },
  optimize: { label: 'Optimize PDF', color: '#8fbc5d' },
  convert: { label: 'Convert PDF', color: '#d6bf2d' },
  edit: { label: 'Edit PDF', color: '#ab6993' },
  security: { label: 'PDF Security', color: '#4a7aab' },
  ai: { label: 'PDF Intelligence', color: '#7253e2' },
  image: { label: 'Image tools', color: '#d9578f' },
};

// Image tools (images.js) load on first use, like the PDF engines.
let im;
const img = async () => (im ??= await import('./images.js'));
const eachImg = (fn) => async (ctx) => { const m = await img(), out = []; for (const f of ctx.files) out.push(await fn(m, f, ctx.opts)); return out; };
const FORMAT = (def = 'same') => ({ key: 'format', label: 'Save as', type: 'select', def, choices: [...(def === 'same' ? [['same', 'Same as the original']] : []), ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']] });
const SIZE_KB = [['10', '10 KB'], ['20', '20 KB'], ['30', '30 KB'], ['50', '50 KB'], ['100', '100 KB'], ['150', '150 KB'], ['200', '200 KB'], ['300', '300 KB'], ['500', '500 KB'], ['1000', '1 MB']];

const base = (name) => name.replace(/\.[^.]+$/, '');
const pdfOut = (name, bytes) => [{ name, bytes, type: 'application/pdf' }];
const one = (ctx) => ctx.files[0];
const POS6 = [['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']];
const POS9 = [['tl', 'Top left'], ['tc', 'Top center'], ['tr', 'Top right'], ['ml', 'Middle left'], ['mc', 'Center'], ['mr', 'Middle right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['br', 'Bottom right']];
const PDF = '.pdf,application/pdf';
// "Compress on this device": Ghostscript runs in the browser (render.js deviceGs), so the file is never uploaded.
const ON_DEVICE = { key: 'device', label: 'Compress on this device: nothing is uploaded (slower; the first time downloads an 11 MB engine)', type: 'checkbox', def: false };
const IMG = 'image/*';

// Apply a per-file PDF op to every file; single file -> one PDF, many -> zip.
const ext = (name) => name.split('.').pop().toLowerCase();
// Office -> PDF via LibreOffice on the server; in-browser text-only version if the server isn't available.
const office = (fallback) => async (ctx) => Promise.all(ctx.files.map(async (f) => ({
  name: `${base(f.name)}.pdf`, type: 'application/pdf',
  bytes: (await r.api('office', f.bytes, { ext: ext(f.name) })) ?? (await fallback(f.bytes, ext(f.name))),
})));

const each = (suffix, fn) => async (ctx) => {
  const out = [];
  for (const f of ctx.files) out.push({ name: `${base(f.name)}_${suffix}.pdf`, bytes: await fn(f.bytes, ctx.opts, ctx, f), type: 'application/pdf' });
  return out;
};

// Icon colour: per-tool override or the category colour.
export const color = (t) => t.color || CATS[t.cat].color;

export const TOOLS = [
  // ---------- Organize ----------
  { id: 'merge-pdf', cat: 'organize', glyph: '⧉', name: 'Merge PDF', desc: 'Combine PDFs in the order you want with the easiest PDF merger available.',
    accept: PDF, multi: true, minFiles: 2, btn: 'Merge PDF', done: 'PDFs have been merged!',
    note: 'Drag the files to put them in order.',
    run: async (ctx) => pdfOut('merged_pdfturtle.pdf', await ops.merge(ctx.files.map((f) => f.bytes))) },

  { id: 'split-pdf', cat: 'organize', glyph: '✂', name: 'Split PDF', desc: 'Separate one page or a whole set for easy conversion into independent PDF files.',
    accept: PDF, btn: 'Split PDF', done: 'PDF has been split!',
    options: [
      { key: 'mode', label: 'Split mode', type: 'select', def: 'ranges', choices: [['ranges', 'Custom ranges'], ['fixed', 'Fixed ranges (every N pages)'], ['all', 'Extract every page']] },
      { key: 'ranges', label: 'Ranges', type: 'text', def: '1-2, 3-', hint: 'e.g. 1-3, 5, 8-', show: (o) => o.mode === 'ranges' },
      { key: 'mergeRanges', label: 'Merge all ranges in one PDF', type: 'checkbox', def: false, show: (o) => o.mode === 'ranges' },
      { key: 'every', label: 'Pages per file', type: 'number', def: 1, min: 1, show: (o) => o.mode === 'fixed' },
    ],
    run: async (ctx) => (await ops.split(one(ctx).bytes, ctx.opts)).map((p) => ({ name: `${base(one(ctx).name)}_${p.label}.pdf`, bytes: p.bytes, type: 'application/pdf' })) },

  { id: 'remove-pages', cat: 'organize', glyph: '⌫', name: 'Remove pages', desc: 'Select and remove the PDF pages you don’t need. Get a new file without your deleted pages.',
    accept: PDF, btn: 'Remove pages', done: 'Pages have been removed!',
    options: [{ key: 'ranges', label: 'Pages to remove', type: 'text', def: '1', hint: 'e.g. 1, 3-5' }],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_removed.pdf`, await ops.removePages(one(ctx).bytes, ctx.opts.ranges)) },

  { id: 'extract-pages', cat: 'organize', glyph: '⇱', name: 'Extract pages', desc: 'Get a new document containing only the desired pages.',
    accept: PDF, btn: 'Extract pages', done: 'Pages have been extracted!',
    options: [{ key: 'ranges', label: 'Pages to extract', type: 'text', def: '1', hint: 'e.g. 1, 3-5' }],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_extracted.pdf`, await ops.extractPages(one(ctx).bytes, ctx.opts.ranges)) },

  { id: 'organize-pdf', cat: 'organize', glyph: '▤', name: 'Organize PDF', desc: 'Sort pages of your PDF file however you like. Delete PDF pages or add PDF pages to your document at your convenience.',
    accept: PDF, view: 'pages', btn: 'Organize', done: 'PDF has been organized!',
    note: 'Drag pages to reorder. Use the buttons on each page to rotate, delete or add a blank page after it.',
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_organized.pdf`, await ops.organize(one(ctx).bytes, ctx.pages)) },

  { id: 'scan-to-pdf', cat: 'organize', glyph: '⎙', name: 'Scan to PDF', desc: 'Capture document scans with your phone camera and turn them into a PDF instantly.',
    accept: IMG, capture: true, multi: true, btn: 'Create PDF', done: 'Your scan is a PDF!', pick: 'Take photos',
    options: [{ key: 'size', label: 'Page size', type: 'select', def: 'a4', choices: [['a4', 'A4'], ['letter', 'US Letter'], ['fit', 'Same as photo']] }],
    run: async (ctx) => pdfOut('scan_pdfturtle.pdf', await ops.imagesToPdf(await Promise.all(ctx.files.map((f) => r.normalizeImage(f.file))), { size: ctx.opts.size, orientation: 'auto', margin: 0 })) },

  // ---------- Optimize ----------
  { id: 'compress-pdf', cat: 'optimize', glyph: '⇲', name: 'Compress PDF', desc: 'Reduce file size while optimizing for maximal PDF quality.',
    accept: PDF, multi: true, btn: 'Compress PDF', done: 'PDFs have been compressed!',
    options: [{ key: 'level', label: 'Compression level', type: 'select', def: 'recommended', choices: [['extreme', 'Extreme — less quality, high compression'], ['recommended', 'Recommended — good quality, good compression'], ['low', 'Less — high quality, less compression']] }, ON_DEVICE],
    run: async (ctx) => {
      const out = [], dev = ctx.opts.device ? r.deviceGs(ctx.progress) : null;
      try {
        for (const f of ctx.files) {
          const params = { level: ctx.opts.level };
          const bytes = (await (dev ? dev.run(f.bytes, params) : r.api('compress', f.bytes, params))) ?? (await r.compress(f.bytes, ctx.opts.level));
          out.push({ name: `${base(f.name)}_compressed.pdf`, bytes, type: 'application/pdf', saved: [f.bytes.length, bytes.length] });
        }
      } finally { dev?.close(); }
      return out;
    } },

  { id: 'compress-pdf-to-size', cat: 'optimize', glyph: '⤓', name: 'Compress PDF to size', desc: 'Shrink a PDF under an exact size limit, like 100 KB or 200 KB, for online application forms and portals.',
    accept: PDF, multi: true, btn: 'Compress to size', done: 'Your PDFs fit the size limit!',
    note: 'The maximum counts 1 KB as 1,000 bytes and the minimum as 1,024, so the file passes portals that count either way.',
    options: [{ key: 'target', label: 'Maximum file size', type: 'select', def: '200', choices: [['50', '50 KB'], ['100', '100 KB'], ['150', '150 KB'], ['200', '200 KB'], ['300', '300 KB'], ['500', '500 KB'], ['1000', '1 MB'], ['2000', '2 MB']] },
      { key: 'min', label: 'Minimum file size', type: 'select', def: '0', choices: [['0', 'No minimum'], ['10', '10 KB'], ['20', '20 KB'], ['50', '50 KB'], ['100', '100 KB']] }, ON_DEVICE],
    run: async (ctx) => {
      const target = +ctx.opts.target * 1000, min = +ctx.opts.min ? +ctx.opts.min * 1024 + 512 : 0, files = [], notes = [];
      if (min >= target - 2048) throw new Error('Choose a minimum size that is smaller than the maximum.');
      const dev = ctx.opts.device ? r.deviceGs(ctx.progress) : null;
      try { for (const f of ctx.files) {
        const res = await r.compressTo(f.bytes, target, ctx.progress, dev);
        const padded = res.fits && res.bytes.length < min;
        if (padded) res.bytes = await r.padTo(res.bytes, min);
        files.push({ name: `${base(f.name)}_${ctx.opts.target}kb.pdf`, bytes: res.bytes, type: 'application/pdf', saved: [f.bytes.length, res.bytes.length] });
        const kb = Math.ceil(res.bytes.length / 1000);
        if (padded) notes.push(`${f.name}: ${kb} KB. It was under the ${ctx.opts.min} KB minimum, so empty padding was added to the file; the pages are unchanged.`);
        else if (!res.fits) notes.push(`${f.name}: the smallest possible is ${kb} KB, above the ${ctx.opts.target} KB limit. Remove pages you don't need (Remove pages) or split it into parts, then try again.`);
        else if (res.method.startsWith('images')) notes.push(`${f.name}: ${kb} KB. To fit, pages were saved as images${res.method === 'images-gray' ? ' in grayscale' : ''}, so text is no longer selectable. Check it is still readable before you upload it.`);
        else notes.push(`${f.name}: ${kb} KB${res.method === 'unchanged' ? ', already under the limit' : ', text still selectable'}.`);
      } } finally { dev?.close(); }
      return { files, view: 'text', text: notes.join('\n') };
    } },

  { id: 'repair-pdf', cat: 'optimize', glyph: '⚒', name: 'Repair PDF', desc: 'Repair a damaged PDF and recover data from corrupt PDF. Fix PDF files with our Repair tool.',
    accept: PDF, multi: true, btn: 'Repair PDF', done: 'PDFs have been repaired!',
    run: each('repaired', async (bytes) => {
      try { return await ops.repair(bytes); } catch { return r.rasterRepair(bytes); } // pdf.js is more forgiving
    }) },

  { id: 'ocr-pdf', cat: 'optimize', glyph: '⌕', name: 'OCR PDF', desc: 'Easily convert scanned PDF into searchable and selectable documents.',
    accept: PDF, btn: 'OCR PDF', done: 'Your PDF is now searchable!',
    options: [{ key: 'lang', label: 'Document language', type: 'select', def: 'eng', choices: [
      ['eng', 'English'], ['hin', 'Hindi'], ['ben', 'Bengali'], ['tel', 'Telugu'], ['tam', 'Tamil'], ['mar', 'Marathi'], ['guj', 'Gujarati'], ['kan', 'Kannada'], ['mal', 'Malayalam'], ['pan', 'Punjabi'], ['ori', 'Odia'], ['urd', 'Urdu'],
      ['ara', 'Arabic'], ['heb', 'Hebrew'], ['chi_sim', 'Chinese (Simplified)'], ['chi_tra', 'Chinese (Traditional)'], ['jpn', 'Japanese'], ['kor', 'Korean'], ['tha', 'Thai'], ['vie', 'Vietnamese'], ['ind', 'Indonesian'],
      ['spa', 'Spanish'], ['fra', 'French'], ['deu', 'German'], ['por', 'Portuguese'], ['ita', 'Italian'], ['nld', 'Dutch'], ['pol', 'Polish'], ['rus', 'Russian'], ['ukr', 'Ukrainian'], ['tur', 'Turkish'], ['ell', 'Greek'], ['swe', 'Swedish']] },
      { key: 'lang2', label: 'Second language (optional)', type: 'select', def: '', choices: [['', 'None'], ['eng', 'English'], ['hin', 'Hindi'], ['ara', 'Arabic'], ['chi_sim', 'Chinese (Simplified)'], ['spa', 'Spanish'], ['fra', 'French']] }],
    note: 'Text recognition runs on your device. The first run downloads the language model (~10 MB).',
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_ocr.pdf`, await r.ocr(one(ctx).bytes, [ctx.opts.lang, ctx.opts.lang2].filter(Boolean).join('+'), ctx.progress)) },

  // ---------- Convert to PDF ----------
  { id: 'jpg-to-pdf', cat: 'convert', glyph: '▣', name: 'JPG to PDF', desc: 'Convert JPG images to PDF in seconds. Easily adjust orientation and margins.',
    accept: IMG, multi: true, btn: 'Convert to PDF', done: 'Images have been converted to PDF!', pick: 'Select JPG images',
    options: [
      { key: 'orientation', label: 'Page orientation', type: 'select', def: 'portrait', choices: [['portrait', 'Portrait'], ['landscape', 'Landscape'], ['auto', 'Auto']] },
      { key: 'size', label: 'Page size', type: 'select', def: 'a4', choices: [['a4', 'A4 (297×210 mm)'], ['letter', 'US Letter (215×279.4 mm)'], ['fit', 'Fit (same page size as image)']] },
      { key: 'margin', label: 'Margin', type: 'select', def: '0', choices: [['0', 'No margin'], ['20', 'Small'], ['40', 'Big']] },
      { key: 'mergeAll', label: 'Merge all images in one PDF file', type: 'checkbox', def: true },
    ],
    run: async (ctx) => {
      const imgs = await Promise.all(ctx.files.map((f) => r.normalizeImage(f.file)));
      if (ctx.opts.mergeAll) return pdfOut('images_pdfturtle.pdf', await ops.imagesToPdf(imgs, ctx.opts));
      return Promise.all(imgs.map(async (im, i) => ({ name: `${base(ctx.files[i].name)}.pdf`, bytes: await ops.imagesToPdf([im], ctx.opts), type: 'application/pdf' })));
    } },

  { id: 'word-to-pdf', cat: 'convert', color: '#5f83c6', glyph: 'W', name: 'Word to PDF', desc: 'Make DOC and DOCX files easy to read by converting them to PDF.',
    accept: '.doc,.docx,.odt,.rtf,.txt', multi: true, btn: 'Convert to PDF', done: 'Word files have been converted!', pick: 'Select WORD files',
    run: office((bytes, e) => {
      if (e !== 'docx') throw new Error('Old .doc/.odt/.rtf files need the PDFturtle server (npm run server).');
      return r.wordToPdf(bytes);
    }) },

  { id: 'powerpoint-to-pdf', cat: 'convert', color: '#ff7651', glyph: 'P', name: 'PowerPoint to PDF', desc: 'Make PPT and PPTX slideshows easy to view by converting them to PDF.',
    accept: '.ppt,.pptx,.odp', multi: true, btn: 'Convert to PDF', done: 'Presentations have been converted!', pick: 'Select POWERPOINT files',
    run: office((bytes, e) => {
      if (e !== 'pptx') throw new Error('Old .ppt/.odp files need the PDFturtle server (npm run server).');
      return r.pptToPdf(bytes);
    }) },

  { id: 'excel-to-pdf', cat: 'convert', color: '#5ea162', glyph: 'X', name: 'Excel to PDF', desc: 'Make EXCEL spreadsheets easy to read by converting them to PDF.',
    accept: '.xlsx,.xls,.csv,.ods', multi: true, btn: 'Convert to PDF', done: 'Spreadsheets have been converted!', pick: 'Select EXCEL files',
    run: office((bytes) => r.excelToPdf(bytes)) },

  { id: 'html-to-pdf', cat: 'convert', glyph: '</>', name: 'HTML to PDF', desc: 'Convert webpages in HTML to PDF. Copy and paste the URL of the page you want and convert it to PDF with a click.',
    accept: '.html,.htm', multi: true, urlInput: true, btn: 'Convert to PDF', done: 'HTML has been converted!', pick: 'Select HTML files',
    options: [
      { key: 'screen', label: 'Screen size', type: 'select', def: '1440', choices: [['1920', 'Desktop HD (1920px)'], ['1440', 'Desktop (1440px)'], ['1024', 'Tablet (1024px)'], ['768', 'Tablet portrait (768px)'], ['375', 'Phone (375px)']] },
      { key: 'size', label: 'Page size', type: 'select', def: 'a4', choices: [['a4', 'A4'], ['letter', 'US Letter'], ['a3', 'A3'], ['legal', 'Legal']] },
      { key: 'orientation', label: 'Orientation', type: 'select', def: 'portrait', choices: [['portrait', 'Portrait'], ['landscape', 'Landscape']] },
      { key: 'margin', label: 'Margin', type: 'select', def: 'small', choices: [['none', 'No margin'], ['small', 'Small'], ['big', 'Big']] },
    ],
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => {
      const name = f.url ? `${new URL(f.url).hostname}.pdf` : `${base(f.name)}.pdf`;
      const page = { screen: ctx.opts.screen, size: ctx.opts.size, orientation: ctx.opts.orientation, margin: ctx.opts.margin };
      let bytes = f.url ? await r.api('html', '', { url: f.url, ...page }) : await r.api('html', f.bytes, page);
      if (!bytes && f.url) throw new Error('Converting a web address needs the PDFturtle server (npm run server).');
      bytes ??= await r.htmlToPdf(new TextDecoder().decode(f.bytes));
      return { name, bytes, type: 'application/pdf' };
    })) },

  // ---------- Convert from PDF ----------
  { id: 'pdf-to-jpg', cat: 'convert', glyph: '▧', name: 'PDF to JPG', desc: 'Convert each PDF page into a JPG image.',
    accept: PDF, btn: 'Convert to JPG', done: 'PDF has been converted to images!',
    options: [
      { key: 'mode', label: 'Mode', type: 'select', def: 'pages', choices: [['pages', 'Page to JPG (every page becomes an image)'], ['extract', 'Extract images (images inside the PDF)']] },
      { key: 'dpi', label: 'Image quality', type: 'select', def: '150', choices: [['96', 'Normal (96 DPI)'], ['150', 'High (150 DPI)'], ['300', 'Very high (300 DPI)']], show: (o) => o.mode !== 'extract' },
      { key: 'format', label: 'Format', type: 'select', def: 'jpg', choices: [['jpg', 'JPG'], ['png', 'PNG']] },
    ],
    run: async (ctx) => (ctx.opts.mode === 'extract' ? await r.extractImages(one(ctx).bytes, { format: ctx.opts.format }) : await r.pdfToImages(one(ctx).bytes, { dpi: +ctx.opts.dpi, format: ctx.opts.format })).map((p) => ({ name: `${base(one(ctx).name)}_${p.label}.${p.ext}`, bytes: p.bytes, type: `image/${p.ext === 'jpg' ? 'jpeg' : 'png'}` })) },

  { id: 'pdf-to-word', cat: 'convert', color: '#295795', glyph: 'W', name: 'PDF to Word', desc: 'Easily convert your PDF files into easy to edit DOCX documents.',
    accept: PDF, multi: true, btn: 'Convert to WORD', done: 'PDFs have been converted to Word!',
    note: 'Works on PDFs with real text. For scans, run OCR PDF first.',
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => ({ name: `${base(f.name)}.docx`, bytes: await r.pdfToWord(f.bytes), type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))) },

  { id: 'pdf-to-powerpoint', cat: 'convert', color: '#d04526', glyph: 'P', name: 'PDF to PowerPoint', desc: 'Turn your PDF files into easy to edit PPT and PPTX slideshows.',
    accept: PDF, multi: true, btn: 'Convert to PPTX', done: 'PDFs have been converted to PowerPoint!',
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => ({ name: `${base(f.name)}.pptx`, bytes: (await r.api('pdf2pptx', f.bytes)) ?? (await r.pdfToPptx(f.bytes)), type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }))) },

  { id: 'pdf-to-excel', cat: 'convert', color: '#2e7237', glyph: 'X', name: 'PDF to Excel', desc: 'Pull data straight from PDFs into Excel spreadsheets in a few short seconds.',
    accept: PDF, multi: true, btn: 'Convert to EXCEL', done: 'PDFs have been converted to Excel!',
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => ({ name: `${base(f.name)}.xlsx`, bytes: await r.pdfToExcel(f.bytes), type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))) },

  { id: 'pdf-to-markdown', cat: 'ai', glyph: 'M↓', name: 'PDF to Markdown', desc: 'Turn PDFs into Markdown files. Perfect for notes, docs, and LLMs.',
    accept: PDF, multi: true, btn: 'Convert to Markdown', done: 'PDFs have been converted to Markdown!',
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => ({ name: `${base(f.name)}.md`, bytes: new TextEncoder().encode(await r.pdfToMarkdown(f.bytes)), type: 'text/markdown' }))) },

  { id: 'pdf-to-pdfa', cat: 'convert', color: '#4a7aab', glyph: 'A', name: 'PDF to PDF/A', desc: 'Transform your PDF to PDF/A, the ISO-standardized version of PDF for long-term archiving.',
    accept: PDF, multi: true, btn: 'Convert to PDF/A', done: 'PDFs have been converted to PDF/A!',
    options: [{ key: 'level', label: 'PDF/A conformance', type: 'select', def: '2', choices: [['1', 'PDF/A-1b'], ['2', 'PDF/A-2b (recommended)'], ['3', 'PDF/A-3b']] }],
    run: each('pdfa', async (bytes, o) => {
      const out = await r.api('pdfa', bytes, { level: o.level });
      if (!out) throw new Error('PDF/A needs the PDFturtle server with Ghostscript (npm run server).');
      return out;
    }) },

  // ---------- Edit ----------
  { id: 'rotate-pdf', cat: 'edit', glyph: '↻', name: 'Rotate PDF', desc: 'Rotate your PDFs the way you need them. You can even rotate multiple PDFs at once!',
    accept: PDF, multi: true, rotateCards: true, btn: 'Rotate PDF', done: 'PDFs have been rotated!',
    note: 'Use the arrow on each file to rotate it, or rotate them all at once below.',
    options: [{ key: 'deg', label: 'Rotate all files', type: 'select', def: '0', choices: [['0', 'Only as set on each file'], ['90', 'Right (90°)'], ['-90', 'Left (90°)'], ['180', 'Upside down (180°)']] }],
    run: each('rotated', (bytes, o, ctx, f) => ops.rotate(bytes, +o.deg + (f.rot || 0))) },

  { id: 'add-page-numbers', cat: 'edit', glyph: '#', name: 'Page numbers', desc: 'Add page numbers into PDFs with ease. Choose your positions, dimensions, typography.',
    accept: PDF, multi: true, btn: 'Add page numbers', done: 'Page numbers have been added!',
    options: [
      { key: 'position', label: 'Position', type: 'grid', def: 'bc', choices: POS6 },
      { key: 'facing', label: 'Facing pages (mirror left/right)', type: 'checkbox', def: false },
      { key: 'margin', label: 'Margin', type: 'select', def: '30', choices: [['15', 'Small'], ['30', 'Recommended'], ['50', 'Big']] },
      { key: 'start', label: 'First number', type: 'number', def: 1, min: 0 },
      { key: 'from', label: 'From page', type: 'number', def: 1, min: 1 },
      { key: 'to', label: 'To page (blank = last)', type: 'number', def: '', min: 1 },
      { key: 'format', label: 'Text', type: 'select', def: '{n}', choices: [['{n}', 'Page number only'], ['Page {n}', 'Page {n}'], ['Page {n} of {p}', 'Page {n} of {p}'], ['{n} / {p}', '{n} / {p}']] },
      { key: 'size', label: 'Font size', type: 'number', def: 12, min: 6, max: 72 },
      { key: 'color', label: 'Color', type: 'color', def: '#000000' },
    ],
    run: each('numbered', (bytes, o) => ops.pageNumbers(bytes, o)) },

  { id: 'add-watermark', cat: 'edit', glyph: '◈', name: 'Watermark', desc: 'Stamp an image or text over your PDF in seconds. Choose the typography, transparency and position.',
    accept: PDF, multi: true, btn: 'Add watermark', done: 'Watermark has been added!',
    options: [
      { key: 'mode', label: 'Watermark type', type: 'select', def: 'text', choices: [['text', 'Place text'], ['image', 'Place image']] },
      { key: 'text', label: 'Text', type: 'text', def: 'CONFIDENTIAL', show: (o) => o.mode === 'text' },
      { key: 'bold', label: 'Bold', type: 'checkbox', def: true, show: (o) => o.mode === 'text' },
      { key: 'size', label: 'Font size', type: 'number', def: 48, min: 6, max: 200, show: (o) => o.mode === 'text' },
      { key: 'color', label: 'Color', type: 'color', def: '#d0021b', show: (o) => o.mode === 'text' },
      { key: 'image', label: 'Image', type: 'image', show: (o) => o.mode === 'image' },
      { key: 'scale', label: 'Image size (% of page)', type: 'number', def: 40, min: 5, max: 100, show: (o) => o.mode === 'image' },
      { key: 'position', label: 'Position', type: 'grid', def: 'mc', choices: POS9, show: (o) => !o.mosaic },
      { key: 'mosaic', label: 'Mosaic (repeat over page)', type: 'checkbox', def: false },
      { key: 'opacity', label: 'Transparency', type: 'select', def: '0.5', choices: [['1', 'No transparency'], ['0.75', '25%'], ['0.5', '50%'], ['0.25', '75%']] },
      { key: 'rotation', label: 'Rotation', type: 'select', def: '45', choices: [['0', 'Do not rotate'], ['45', '45°'], ['90', '90°'], ['180', '180°'], ['270', '270°']] },
      { key: 'pages', label: 'Pages (blank = all)', type: 'text', def: '', hint: 'e.g. 1-3, 5' },
      { key: 'layer', label: 'Layer', type: 'select', def: 'over', choices: [['over', 'Over the PDF content'], ['under', 'Below the PDF content']] },
    ],
    run: each('watermarked', (bytes, o) => ops.watermark(bytes, o)) },

  { id: 'crop-pdf', cat: 'edit', glyph: '⛶', name: 'Crop PDF', desc: 'Crop margins of PDF documents or select specific areas, then apply the changes to one page or the whole document.',
    accept: PDF, view: 'marks', single: true, modes: [['crop', 'Crop area']], btn: 'Crop PDF', done: 'PDF has been cropped!',
    note: 'Drag a box over the area to keep.',
    options: [{ key: 'scope', label: 'Apply to', type: 'select', def: 'all', choices: [['all', 'All pages'], ['page', 'Only the page I marked']] }],
    run: async (ctx) => {
      const m = ctx.marks[0];
      if (!m) throw new Error('Drag a box on the page to choose the crop area');
      return pdfOut(`${base(one(ctx).name)}_cropped.pdf`, await ops.crop(one(ctx).bytes, m, ctx.opts.scope === 'page' ? m.page : null));
    } },

  { id: 'edit-pdf', cat: 'edit', glyph: '✎', name: 'Edit PDF', desc: 'Add text, images, shapes or highlights to a PDF document. Edit the size, font, and color of the added content.',
    accept: PDF, view: 'marks', btn: 'Save changes', done: 'Your PDF has been edited!',
    modes: [['text', 'Text'], ['image', 'Image'], ['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['line', 'Line'], ['draw', 'Draw'], ['highlight', 'Highlight'], ['whiteout', 'White-out']],
    note: 'Pick a tool, then drag on the page. Drag anything you placed to move it, or its corner to resize.',
    options: [
      { key: 'text', label: 'Text', type: 'textarea', def: 'Your text', show: (o, mode) => mode === 'text' },
      { key: 'size', label: 'Font size', type: 'number', def: 14, min: 6, max: 96, show: (o, mode) => mode === 'text' },
      { key: 'color', label: 'Color', type: 'color', def: '#1a1a1a', show: (o, mode) => ['text', 'rect', 'ellipse', 'line', 'draw'].includes(mode) },
      { key: 'stroke', label: 'Line width', type: 'select', def: '2', choices: [['1', 'Thin'], ['2', 'Normal'], ['4', 'Thick']], show: (o, mode) => ['rect', 'ellipse', 'line', 'draw'].includes(mode) },
      { key: 'image', label: 'Image', type: 'image', show: (o, mode) => mode === 'image' },
    ],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_edited.pdf`, await ops.annotate(one(ctx).bytes, ctx.marks)) },

  { id: 'pdf-forms', cat: 'edit', glyph: '☑', name: 'PDF Forms', desc: 'Fill PDF forms yourself, or create interactive fillable PDFs with text fields and checkboxes.',
    accept: PDF, view: 'marks', fields: true, btn: 'Save form', done: 'Your form is ready!',
    modes: [['field-text', 'Text field'], ['field-check', 'Checkbox']],
    note: 'Existing fields are listed below to fill in. Drag on the page to add new fields.',
    options: [{ key: 'flatten', label: 'Flatten (make answers permanent)', type: 'checkbox', def: false }],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_form.pdf`, await ops.fillForm(one(ctx).bytes, { values: ctx.values, newFields: ctx.marks, flatten: ctx.opts.flatten })) },

  // ---------- Security ----------
  { id: 'unlock-pdf', cat: 'security', glyph: '🔓︎', name: 'Unlock PDF', desc: 'Remove PDF password security, giving you the freedom to use your PDFs as you want.',
    accept: PDF, multi: true, btn: 'Unlock PDF', done: 'PDFs have been unlocked!',
    options: [{ key: 'password', label: 'Current password (if it has one to open)', type: 'password', def: '' }],
    run: each('unlocked', (bytes, o) => ops.unlock(bytes, o.password)) },

  { id: 'protect-pdf', cat: 'security', glyph: '🔒︎', name: 'Protect PDF', desc: 'Protect PDF files with a password. Encrypt PDF documents to prevent unauthorized access.',
    accept: PDF, multi: true, btn: 'Protect PDF', done: 'PDFs have been protected!',
    options: [
      { key: 'password', label: 'Type password', type: 'password', def: '' },
      { key: 'repeat', label: 'Repeat password', type: 'password', def: '' },
    ],
    run: async (ctx) => {
      if (ctx.opts.password !== ctx.opts.repeat) throw new Error('Passwords do not match');
      return each('protected', (bytes, o) => ops.protect(bytes, o.password))(ctx);
    } },

  { id: 'sign-pdf', cat: 'security', glyph: '✍', name: 'Sign PDF', desc: 'Sign a document yourself: draw or type your signature and place it on the page.',
    accept: PDF, view: 'marks', modes: [['image', 'Signature'], ['initials', 'Initials'], ['name', 'Name'], ['date', 'Date']], signature: true, btn: 'Sign', done: 'Your PDF has been signed!',
    note: 'Draw or type your signature, then drag a box where it should go. Add initials, your name or today\'s date the same way.',
    options: [
      { key: 'initials', label: 'Initials', type: 'text', def: '', show: (o, mode) => mode === 'initials' },
      { key: 'name', label: 'Name', type: 'text', def: '', show: (o, mode) => mode === 'name' },
      { key: 'ink', label: 'Ink colour', type: 'color', def: '#1b2a6b', show: (o, mode) => mode !== 'image' },
    ],
    run: async (ctx) => {
      if (!ctx.marks.length) throw new Error('Drag a box on the page to place your signature');
      return pdfOut(`${base(one(ctx).name)}_signed.pdf`, await ops.annotate(one(ctx).bytes, ctx.marks));
    } },

  { id: 'redact-pdf', cat: 'security', glyph: '▬', name: 'Redact PDF', desc: 'Redact text and graphics to permanently remove sensitive information from a PDF.',
    accept: PDF, view: 'marks', modes: [['redact', 'Redact area']], btn: 'Redact', done: 'Your PDF has been redacted!',
    note: 'Drag boxes over what to remove, or type words to find and redact everywhere. Redacted pages are flattened to images so nothing underneath survives.',
    options: [{ key: 'search', label: 'Search & redact text', type: 'textarea', def: '', hint: 'One word or phrase per line' }],
    run: async (ctx) => {
      const terms = (ctx.opts.search || '').split('\n').filter((t) => t.trim());
      const found = terms.length ? await r.findTextBoxes(one(ctx).bytes, terms) : [];
      if (terms.length && !found.length && !ctx.marks.length) throw new Error('None of those words were found in the PDF');
      const marks = [...ctx.marks, ...found];
      if (!marks.length) throw new Error('Drag at least one box or type text to redact');
      return pdfOut(`${base(one(ctx).name)}_redacted.pdf`, await r.redact(one(ctx).bytes, marks));
    } },

  { id: 'compare-pdf', cat: 'security', glyph: '⇆', name: 'Compare PDF', desc: 'Show a side-by-side document comparison and easily spot changes between different file versions.',
    accept: PDF, multi: true, minFiles: 2, maxFiles: 2, btn: 'Compare', done: 'Comparison',
    note: 'Add the original first, then the new version.',
    options: [{ key: 'mode', label: 'Comparison', type: 'select', def: 'text', choices: [['text', 'Semantic text comparison'], ['visual', 'Content overlay (visual)']] }],
    run: async (ctx) => {
      if (ctx.opts.mode === 'visual') return { view: 'visual', pages: await r.compareVisual(ctx.files[0].bytes, ctx.files[1].bytes), names: ctx.files.map((f) => f.name) };
      const [a, b] = await Promise.all(ctx.files.slice(0, 2).map(async (f) => (await r.pageLines(f.bytes)).flat().map((l) => l.text)));
      return { view: 'diff', diff: r.diffLines(a, b), names: ctx.files.map((f) => f.name) };
    } },

  // ---------- More page tools (TOOL-BACKLOG.md batch 1) ----------
  { id: 'reverse-pdf', cat: 'organize', glyph: '⇅', name: 'Reverse PDF', desc: 'Flip the page order of a PDF so the last page comes first.',
    accept: PDF, multi: true, btn: 'Reverse pages', done: 'Page order has been reversed!',
    run: each('reversed', (bytes) => ops.reverse(bytes)) },

  { id: 'duplicate-pages', cat: 'organize', glyph: '⧠', name: 'Duplicate pages', desc: 'Repeat pages of a PDF, such as a form you need to print several times.',
    accept: PDF, btn: 'Duplicate pages', done: 'Pages have been duplicated!',
    options: [{ key: 'ranges', label: 'Pages to repeat (blank = all)', type: 'text', def: '', hint: 'e.g. 1, 3-5' },
      { key: 'copies', label: 'Copies of each page', type: 'number', def: 2, min: 2, max: 50 }],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_duplicated.pdf`, await ops.duplicatePages(one(ctx).bytes, ctx.opts)) },

  { id: 'extract-odd-even-pages', cat: 'organize', glyph: '⁑', name: 'Odd or even pages', desc: 'Keep only the odd or only the even pages of a PDF, for manual double-sided printing.',
    accept: PDF, btn: 'Extract pages', done: 'Pages have been extracted!',
    options: [{ key: 'which', label: 'Keep', type: 'select', def: 'odd', choices: [['odd', 'Odd pages (1, 3, 5…)'], ['even', 'Even pages (2, 4, 6…)']] }],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_${ctx.opts.which}.pdf`, await ops.oddEven(one(ctx).bytes, ctx.opts.which)) },

  { id: 'remove-blank-pages', cat: 'organize', glyph: '▭', name: 'Remove blank pages', desc: 'Find and delete empty pages in a PDF, like the blank backs of a double-sided scan.',
    accept: PDF, btn: 'Remove blank pages', done: 'Blank pages have been removed!',
    options: [{ key: 'level', label: 'Remove', type: 'select', def: '0', choices: [['0', 'Only fully blank pages'], ['0.003', 'Also nearly blank scanned pages (specks, shadows)']] }],
    run: async (ctx) => {
      const f = one(ctx), keepIdx = await r.nonBlankPages(f.bytes, +ctx.opts.level, ctx.progress);
      const total = (await ops.load(f.bytes)).getPageCount(), gone = total - keepIdx.length;
      return { files: pdfOut(`${base(f.name)}_no_blanks.pdf`, gone ? await ops.keepPages(f.bytes, keepIdx) : f.bytes), view: 'text',
        text: gone ? `Removed ${gone} blank page${gone > 1 ? 's' : ''}; ${keepIdx.length} of ${total} kept.` : `No blank pages found in ${total} pages. If a page looks empty but stayed, choose "Also nearly blank scanned pages".` };
    } },

  { id: 'merge-front-back-scans', cat: 'organize', glyph: '⇄', name: 'Merge front & back scans', desc: 'Combine a scan of the front sides and a scan of the back sides into one PDF in the right page order.',
    accept: PDF, multi: true, minFiles: 2, maxFiles: 2, btn: 'Merge scans', done: 'Your scans are in order!',
    note: 'Add the front sides first, then the back sides.',
    options: [{ key: 'reverseBack', label: 'Back sides were scanned last page first (usual for a sheet feeder)', type: 'checkbox', def: true }],
    run: async (ctx) => pdfOut(`${base(ctx.files[0].name)}_merged.pdf`, await ops.interleave(ctx.files[0].bytes, ctx.files[1].bytes, ctx.opts)) },

  { id: 'n-up-pdf', cat: 'organize', glyph: '⊞', name: 'N-up PDF', desc: 'Put 2, 4, 6, 9 or 16 pages on each sheet to print slides and notes on less paper.',
    accept: PDF, multi: true, btn: 'Make N-up PDF', done: 'Your pages are combined!',
    options: [{ key: 'per', label: 'Pages per sheet', type: 'select', def: '4', choices: [['2', '2 (side by side)'], ['4', '4 (2 × 2)'], ['6', '6 (2 × 3)'], ['9', '9 (3 × 3)'], ['16', '16 (4 × 4)']] },
      { key: 'size', label: 'Sheet size', type: 'select', def: 'a4', choices: [['a4', 'A4'], ['letter', 'US Letter'], ['a3', 'A3']] },
      { key: 'border', label: 'Draw a thin border around each page', type: 'checkbox', def: false }],
    run: each('n-up', (bytes, o) => ops.nUp(bytes, { ...o, per: +o.per })) },

  { id: 'pdf-booklet', cat: 'organize', glyph: '❐', name: 'PDF booklet', desc: 'Arrange pages so you can print double-sided, fold the stack in half and staple a booklet.',
    accept: PDF, btn: 'Make booklet', done: 'Your booklet is ready to print!',
    note: 'Print double-sided and choose "flip on short edge", then fold and staple.',
    options: [{ key: 'size', label: 'Sheet size', type: 'select', def: 'a4', choices: [['a4', 'A4 (A5 booklet)'], ['letter', 'US Letter'], ['a3', 'A3 (A4 booklet)']] }],
    run: async (ctx) => pdfOut(`${base(one(ctx).name)}_booklet.pdf`, await ops.booklet(one(ctx).bytes, ctx.opts)) },

  { id: 'resize-pdf', cat: 'edit', glyph: '⤢', name: 'Resize PDF pages', desc: 'Change the page size of a PDF to A4, US Letter, A3, A5 or Legal. Content is scaled to fit.',
    accept: PDF, multi: true, btn: 'Resize pages', done: 'Pages have been resized!',
    options: [{ key: 'size', label: 'Page size', type: 'select', def: 'a4', choices: [['a4', 'A4'], ['letter', 'US Letter'], ['legal', 'Legal'], ['a3', 'A3'], ['a5', 'A5']] },
      { key: 'orientation', label: 'Orientation', type: 'select', def: 'auto', choices: [['auto', 'Same as each page'], ['portrait', 'Portrait'], ['landscape', 'Landscape']] }],
    run: each('resized', (bytes, o) => ops.resizePages(bytes, o)) },

  { id: 'add-margins-pdf', cat: 'edit', glyph: '⬚', name: 'Add margins to PDF', desc: 'Add white space around every page, for binding, hole punching or notes.',
    accept: PDF, multi: true, btn: 'Add margins', done: 'Margins have been added!',
    options: [{ key: 'mm', label: 'Margin on each side (mm)', type: 'number', def: 10, min: 1, max: 200 }],
    run: each('margins', (bytes, o) => ops.addMargins(bytes, o)) },

  { id: 'header-footer-pdf', cat: 'edit', glyph: '☰', name: 'Header & footer', desc: 'Add a header and footer to every page: a title, the date, the file name or page numbers.',
    accept: PDF, multi: true, btn: 'Add header & footer', done: 'Header and footer have been added!',
    note: 'You can use {n} for the page number, {p} for the page count, {date} for today and {file} for the file name.',
    options: [{ key: 'header', label: 'Header', type: 'text', def: '{file}' }, { key: 'footer', label: 'Footer', type: 'text', def: 'Page {n} of {p}' },
      { key: 'align', label: 'Alignment', type: 'select', def: 'c', choices: [['l', 'Left'], ['c', 'Center'], ['r', 'Right']] },
      { key: 'size', label: 'Font size', type: 'number', def: 10, min: 6, max: 36 }, { key: 'color', label: 'Color', type: 'color', def: '#333333' }],
    run: each('header_footer', async (bytes, o, ctx, f) => {
      const fill = (s) => s.replaceAll('{date}', new Date().toLocaleDateString()).replaceAll('{file}', base(f.name));
      if (!o.header.trim() && !o.footer.trim()) throw new Error('Type a header, a footer or both');
      let out = bytes;
      for (const [text, edge] of [[o.header, 't'], [o.footer, 'b']]) if (text.trim()) out = await ops.pageNumbers(out, { format: fill(text), position: edge + o.align, size: o.size, color: o.color, margin: 20 });
      return out;
    }) },

  { id: 'bates-numbering', cat: 'edit', glyph: '№', name: 'Bates numbering', desc: 'Stamp legal Bates numbers like ABC000001 on every page, continuing across several PDFs.',
    accept: PDF, multi: true, btn: 'Add Bates numbers', done: 'Bates numbers have been added!',
    note: 'With several files, numbering continues from one file to the next in the order shown.',
    options: [{ key: 'prefix', label: 'Prefix', type: 'text', def: 'ABC' }, { key: 'start', label: 'First number', type: 'number', def: 1, min: 0 },
      { key: 'pad', label: 'Digits', type: 'number', def: 6, min: 1, max: 12 }, { key: 'position', label: 'Position', type: 'grid', def: 'br', choices: POS6 }],
    run: async (ctx) => {
      const out = [], prefix = String(ctx.opts.prefix || '').replace(/[{}]/g, '');
      let next = Math.max(0, Math.floor(+ctx.opts.start || 0));
      for (const f of ctx.files) {
        out.push({ name: `${base(f.name)}_bates.pdf`, type: 'application/pdf', bytes: await ops.pageNumbers(f.bytes, { format: `${prefix}{n}`, start: next, pad: ctx.opts.pad, position: ctx.opts.position, size: 10, margin: 20 }) });
        next += (await ops.load(f.bytes)).getPageCount();
      }
      return out;
    } },

  { id: 'flatten-pdf', cat: 'edit', glyph: '▱', name: 'Flatten PDF', desc: 'Turn filled form fields into fixed page content so answers can no longer be changed.',
    accept: PDF, multi: true, btn: 'Flatten PDF', done: 'PDFs have been flattened!',
    run: each('flattened', (bytes) => ops.flatten(bytes)) },

  { id: 'pdf-metadata', cat: 'edit', glyph: 'ⓘ', name: 'Edit PDF metadata', desc: 'Change the title, author, subject and keywords stored inside a PDF.',
    accept: PDF, btn: 'Save metadata', done: 'Metadata has been saved!',
    note: 'Fields you leave empty keep their current value.',
    options: [{ key: 'title', label: 'Title', type: 'text', def: '' }, { key: 'author', label: 'Author', type: 'text', def: '' },
      { key: 'subject', label: 'Subject', type: 'text', def: '' }, { key: 'keywords', label: 'Keywords (comma separated)', type: 'text', def: '' }],
    run: async (ctx) => {
      const bytes = await ops.setMeta(one(ctx).bytes, ctx.opts), m = await ops.getMeta(bytes);
      return { files: pdfOut(`${base(one(ctx).name)}.pdf`, bytes), view: 'text', text: ['Title', 'Author', 'Subject', 'Keywords'].map((k) => `${k}: ${m[k] || '(empty)'}`).join('\n') };
    } },

  { id: 'remove-pdf-metadata', cat: 'security', glyph: '⌀', name: 'Remove PDF metadata', desc: 'Strip the author, software, dates and other hidden details from a PDF before you share it.',
    accept: PDF, multi: true, btn: 'Remove metadata', done: 'Metadata has been removed!',
    run: each('clean', (bytes) => ops.removeMeta(bytes)) },

  { id: 'change-pdf-password', cat: 'security', glyph: '🔑︎', name: 'Change PDF password', desc: 'Replace the password of a protected PDF with a new one.',
    accept: PDF, btn: 'Change password', done: 'Password has been changed!',
    options: [{ key: 'old', label: 'Current password', type: 'password', def: '' }, { key: 'password', label: 'New password', type: 'password', def: '' }, { key: 'repeat', label: 'Repeat new password', type: 'password', def: '' }],
    run: async (ctx) => {
      if (ctx.opts.password !== ctx.opts.repeat) throw new Error('New passwords do not match');
      return pdfOut(`${base(one(ctx).name)}_protected.pdf`, await ops.changePassword(one(ctx).bytes, ctx.opts.old, ctx.opts.password));
    } },

  { id: 'pdf-to-text', cat: 'convert', glyph: 'T', name: 'PDF to Text', desc: 'Pull all the text out of a PDF into a plain .txt file you can copy and edit.',
    accept: PDF, multi: true, btn: 'Convert to Text', done: 'Text has been extracted!',
    note: 'Works on PDFs with real text. For scans, run OCR PDF first.',
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => {
      const text = await r.pdfText(f.bytes);
      if (!text.trim()) throw new Error(`No text found in ${f.name}. If it is a scan, run OCR PDF first.`);
      return { name: `${base(f.name)}.txt`, bytes: new TextEncoder().encode(text + '\n'), type: 'text/plain' };
    })) },

  { id: 'text-to-pdf', cat: 'convert', glyph: '¶', name: 'Text to PDF', desc: 'Turn plain .txt files into clean, printable PDFs. Works with every language.',
    accept: '.txt,text/plain', multi: true, btn: 'Convert to PDF', done: 'Text has been converted to PDF!', pick: 'Select TEXT files',
    options: [{ key: 'size', label: 'Font size', type: 'number', def: 11, min: 6, max: 24 }],
    run: async (ctx) => Promise.all(ctx.files.map(async (f) => ({ name: `${base(f.name)}.pdf`, type: 'application/pdf', bytes: await ops.textToPdf(new TextDecoder().decode(f.bytes), ctx.opts) }))) },

  { id: 'pdf-word-counter', cat: 'ai', glyph: '∑', name: 'PDF word counter', desc: 'Count the words, characters and pages in a PDF, and see how long it takes to read.',
    accept: PDF, btn: 'Count words', done: 'Word count',
    run: async (ctx) => {
      const text = await r.pdfText(one(ctx).bytes);
      if (!text.trim()) throw new Error('No text found. If this is a scan, run OCR PDF first.');
      const words = text.split(/\s+/).filter(Boolean).length, pages = (await ops.load(one(ctx).bytes)).getPageCount();
      return { view: 'text', text: [`Words: ${words.toLocaleString()}`, `Characters: ${text.replace(/\s/g, '').length.toLocaleString()} (${text.length.toLocaleString()} with spaces)`,
        `Pages: ${pages}`, `Reading time: about ${Math.max(1, Math.round(words / 230))} min`, `Speaking time: about ${Math.max(1, Math.round(words / 130))} min`].join('\n') };
    } },

  { id: 'pdf-info', cat: 'ai', glyph: '🛈︎', name: 'PDF info', desc: 'See what is inside a PDF: page count, page sizes, PDF version, form fields, author and dates.',
    accept: PDF, btn: 'Show info', done: 'PDF info',
    run: async (ctx) => {
      const f = one(ctx), [inf, facts] = await Promise.all([ops.info(f.bytes), r.pdfFacts(f.bytes)]);
      const m = inf.meta, day = (iso) => (iso ? new Date(iso).toLocaleString() : '(not set)');
      return { view: 'text', text: [`File size: ${(f.bytes.length / 1024).toFixed(1)} KB`, `Pages: ${inf.pages}`,
        `Page size: ${inf.sizes.map(([s, n]) => (inf.sizes.length > 1 ? `${s} (${n} pages)` : s)).join(', ')}`, `PDF version: ${facts.version}`,
        `Text: ${facts.hasText ? 'yes, the text can be selected' : 'none found in the first pages, so it is probably a scan (use OCR PDF)'}`,
        `Form fields: ${inf.fields || 'none'}`, ...['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'].map((k) => `${k}: ${m[k] || '(not set)'}`),
        `Created: ${day(m.Created)}`, `Modified: ${day(m.Modified)}`].join('\n') };
    } },

  // ---------- Images (TOOL-BACKLOG.md batch 2) ----------
  { id: 'compress-image', cat: 'image', glyph: '⇲', name: 'Compress image', desc: 'Make JPG, PNG and WebP pictures smaller while keeping them sharp.',
    accept: IMG, multi: true, btn: 'Compress images', done: 'Images have been compressed!',
    options: [{ key: 'quality', label: 'Quality', type: 'select', def: '0.75', choices: [['0.85', 'High: small saving, best look'], ['0.75', 'Recommended'], ['0.55', 'Smallest file']] }, FORMAT()],
    note: 'PNG keeps every pixel, so it shrinks less. For photos, save as JPG or WebP for much smaller files.',
    run: eachImg((m, f, o) => m.compress(f, o)) },

  { id: 'compress-image-to-size', cat: 'image', glyph: '⤓', name: 'Compress image to size', desc: 'Get a photo or signature under an exact size, like 20 KB or 50 KB, for application forms.',
    accept: IMG, multi: true, btn: 'Compress to size', done: 'Your images fit the size limit!',
    note: 'Saved as JPG, which every form accepts. Quality is lowered first; the picture is made smaller only if that is not enough.',
    options: [{ key: 'maxKB', label: 'Maximum file size', type: 'select', def: '50', choices: SIZE_KB },
      { key: 'minKB', label: 'Minimum file size', type: 'select', def: '0', choices: [['0', 'No minimum'], ['5', '5 KB'], ['10', '10 KB'], ['20', '20 KB'], ['50', '50 KB']] }],
    run: async (ctx) => {
      const m = await img(), files = [], notes = [];
      for (const f of ctx.files) { const res = await m.toSize(f, ctx.opts); files.push(res.file); notes.push(res.note); }
      return { files, view: 'text', text: notes.join('\n') };
    } },

  { id: 'resize-image', cat: 'image', glyph: '⤢', name: 'Resize image', desc: 'Change the width and height of pictures in pixels or by percentage.',
    accept: IMG, multi: true, btn: 'Resize images', done: 'Images have been resized!',
    options: [{ key: 'mode', label: 'Resize by', type: 'select', def: 'px', choices: [['px', 'Pixels'], ['percent', 'Percentage']] },
      { key: 'width', label: 'Width (px, blank = keep shape)', type: 'number', def: '', min: 1, show: (o) => o.mode === 'px' },
      { key: 'height', label: 'Height (px, blank = keep shape)', type: 'number', def: '', min: 1, show: (o) => o.mode === 'px' },
      { key: 'percent', label: 'Percentage', type: 'number', def: 50, min: 1, max: 400, show: (o) => o.mode === 'percent' }, FORMAT()],
    run: eachImg((m, f, o) => m.resize(f, o)) },

  { id: 'convert-image', cat: 'image', glyph: '⇄', name: 'Convert image', desc: 'Convert pictures between JPG, PNG and WebP. Opens AVIF, GIF and BMP too.',
    accept: IMG, multi: true, btn: 'Convert images', done: 'Images have been converted!',
    options: [FORMAT('jpg')],
    run: eachImg((m, f, o) => m.convert(f, o)) },

  { id: 'crop-image', cat: 'image', glyph: '⛶', name: 'Crop image', desc: 'Crop pictures to a square, 4:3, 16:9, passport photo or another common shape.',
    accept: IMG, multi: true, btn: 'Crop images', done: 'Images have been cropped!',
    note: 'The centre of the picture is kept.',
    options: [{ key: 'ratio', label: 'Shape', type: 'select', def: '1:1', choices: [['1:1', 'Square (1:1)'], ['35:45', 'Passport photo (35 × 45 mm)'], ['4:5', 'Portrait 4:5'], ['3:4', 'Portrait 3:4'], ['4:3', 'Landscape 4:3'], ['3:2', 'Photo 3:2'], ['16:9', 'Wide 16:9'], ['9:16', 'Story 9:16']] }],
    run: eachImg((m, f, o) => m.cropRatio(f, o)) },

  { id: 'rotate-image', cat: 'image', glyph: '↻', name: 'Rotate image', desc: 'Turn pictures by 90 or 180 degrees, or flip them like a mirror.',
    accept: IMG, multi: true, btn: 'Rotate images', done: 'Images have been rotated!',
    options: [{ key: 'turn', label: 'Turn', type: 'select', def: '90', choices: [['0', 'Do not turn'], ['90', 'Right (90°)'], ['270', 'Left (90°)'], ['180', 'Upside down (180°)']] },
      { key: 'flip', label: 'Flip', type: 'select', def: 'none', choices: [['none', 'Do not flip'], ['h', 'Mirror (left-right)'], ['v', 'Top to bottom']] }],
    run: eachImg((m, f, o) => m.rotate(f, o)) },

  { id: 'grayscale-image', cat: 'image', glyph: '◐', name: 'Black and white image', desc: 'Turn colour pictures into black and white (grayscale) in one click.',
    accept: IMG, multi: true, btn: 'Make black and white', done: 'Images are now black and white!',
    run: eachImg((m, f) => m.grayscale(f)) },

  { id: 'remove-white-background', cat: 'image', glyph: '◌', name: 'Remove white background', desc: 'Make the white background of a logo, product photo or drawing transparent.',
    accept: IMG, multi: true, btn: 'Remove background', done: 'Background has been removed!',
    note: 'Every near-white area becomes transparent, including white inside the picture. Saved as PNG.',
    options: [{ key: 'tolerance', label: 'How much off-white to remove (1-100)', type: 'number', def: 20, min: 1, max: 100 }],
    run: eachImg((m, f, o) => m.removeWhite(f, o)) },

  { id: 'signature-extractor', cat: 'image', glyph: '✒', name: 'Signature extractor', desc: 'Turn a phone photo of your signature into clean ink on a transparent or white background.',
    accept: IMG, btn: 'Extract signature', done: 'Your signature is ready!',
    note: 'Sign on plain white paper with a dark pen and take the photo in good light.',
    options: [{ key: 'strength', label: 'Strength', type: 'select', def: 'normal', choices: [['light', 'Light: keep faint strokes'], ['normal', 'Normal'], ['strong', 'Strong: remove shadows and paper texture']] },
      { key: 'ink', label: 'Ink colour', type: 'select', def: 'keep', choices: [['keep', 'As photographed'], ['black', 'Black'], ['blue', 'Blue']] },
      { key: 'background', label: 'Background', type: 'select', def: 'transparent', choices: [['transparent', 'Transparent (PNG)'], ['white', 'White (JPG, for forms)']] }],
    run: eachImg((m, f, o) => m.signature(f, o)) },

  { id: 'add-text-to-image', cat: 'image', glyph: 'A', name: 'Add text to image', desc: 'Write a caption, name, date or watermark on your pictures.',
    accept: IMG, multi: true, btn: 'Add text', done: 'Text has been added!',
    options: [{ key: 'text', label: 'Text', type: 'textarea', def: '' }, { key: 'position', label: 'Position', type: 'grid', def: 'bc', choices: POS9 },
      { key: 'size', label: 'Text size (% of the picture)', type: 'number', def: 6, min: 1, max: 40 }, { key: 'color', label: 'Color', type: 'color', def: '#ffffff' },
      { key: 'opacity', label: 'Transparency', type: 'select', def: '1', choices: [['1', 'No transparency'], ['0.75', '25%'], ['0.5', '50%']] },
      { key: 'shadow', label: 'Shadow behind text (easier to read)', type: 'checkbox', def: true }],
    run: eachImg((m, f, o) => m.addText(f, o)) },

  { id: 'add-border-image', cat: 'image', glyph: '▢', name: 'Add border to image', desc: 'Put a plain border of any colour around your pictures.',
    accept: IMG, multi: true, btn: 'Add border', done: 'Border has been added!',
    options: [{ key: 'size', label: 'Border width (px)', type: 'number', def: 20, min: 1, max: 1000 }, { key: 'color', label: 'Color', type: 'color', def: '#ffffff' }],
    run: eachImg((m, f, o) => m.border(f, o)) },

  { id: 'circle-crop-image', cat: 'image', glyph: '◯', name: 'Circle crop image', desc: 'Cut a picture into a circle with a transparent background, for profile pictures.',
    accept: IMG, multi: true, btn: 'Crop to circle', done: 'Images have been cropped!',
    run: eachImg((m, f) => m.circle(f)) },

  { id: 'merge-images', cat: 'image', glyph: '⊟', name: 'Merge images', desc: 'Join pictures into one, one under another or side by side.',
    accept: IMG, multi: true, minFiles: 2, btn: 'Merge images', done: 'Images have been merged!',
    note: 'Drag the pictures to put them in order.',
    options: [{ key: 'direction', label: 'Layout', type: 'select', def: 'vertical', choices: [['vertical', 'One under another'], ['horizontal', 'Side by side']] },
      { key: 'gap', label: 'Space between (px)', type: 'number', def: 0, min: 0, max: 500 },
      { key: 'background', label: 'Background', type: 'select', def: '#ffffff', choices: [['#ffffff', 'White'], ['#000000', 'Black'], ['transparent', 'Transparent (PNG only)']] },
      { key: 'format', label: 'Save as', type: 'select', def: 'jpg', choices: [['jpg', 'JPG'], ['png', 'PNG']] }],
    run: async (ctx) => [await (await img()).merge(ctx.files, ctx.opts)] },

  { id: 'remove-image-metadata', cat: 'image', glyph: '⌀', name: 'Remove photo metadata', desc: 'Strip location (GPS), camera and date details from photos before you share them.',
    accept: IMG, multi: true, btn: 'Remove metadata', done: 'Metadata has been removed!',
    run: async (ctx) => {
      const m = await img(), files = [], redrawn = [];
      for (const f of ctx.files) { const res = await m.removeMetadata(f); files.push(res.file); if (!res.lossless) redrawn.push(f.name); }
      const n = files.length;
      return { files, view: 'text', text: `Location, camera and date details removed from ${n} picture${n > 1 ? 's' : ''}.\n`
        + (redrawn.length ? `Re-saved so they stay the right way up: ${redrawn.join(', ')}. The others are unchanged apart from the removed details.` : 'The pictures themselves were not changed.') };
    } },

  // ---------- Intelligence ----------
  { id: 'summarize-pdf', cat: 'ai', glyph: '≡', name: 'AI Summarizer', desc: 'Quickly generate concise summaries of PDFs, providing clear and precise key points in seconds.',
    accept: PDF, btn: 'Summarize', done: 'Summary',
    options: [{ key: 'length', label: 'Summary length', type: 'select', def: '6', choices: [['3', 'Short'], ['6', 'Medium'], ['12', 'Long']] }],
    note: 'Uses Claude on the PDFturtle server when it is set up; otherwise picks the key sentences on your device.',
    run: async (ctx) => {
      const text = await r.pdfText(one(ctx).bytes);
      if (!text.trim()) throw new Error('No text found. If this is a scan, run OCR PDF first.');
      ctx.progress('Summarizing…');
      const ai = await r.aiApi('summarize', { text, length: +ctx.opts.length });
      const points = ai?.points ?? r.summarize(text, +ctx.opts.length);
      const summary = points.map((p) => `- ${p}`).join('\n');
      return { view: 'text', text: summary, files: [{ name: `${base(one(ctx).name)}_summary.md`, bytes: new TextEncoder().encode(summary + '\n'), type: 'text/markdown' }] };
    } },

  { id: 'translate-pdf', cat: 'ai', glyph: '文', name: 'Translate PDF', desc: 'Easily translate PDF files powered by AI. Headings and lists are kept.',
    accept: PDF, btn: 'Translate', done: 'Your PDF has been translated!',
    options: [{ key: 'target', label: 'Translate to', type: 'select', def: 'hi', choices: [['en', 'English'], ['hi', 'Hindi'], ['bn', 'Bengali'], ['te', 'Telugu'], ['ta', 'Tamil'], ['mr', 'Marathi'], ['gu', 'Gujarati'], ['kn', 'Kannada'], ['ml', 'Malayalam'], ['ur', 'Urdu'], ['ar', 'Arabic'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['pt', 'Portuguese'], ['it', 'Italian'], ['ru', 'Russian'], ['ja', 'Japanese'], ['ko', 'Korean'], ['zh', 'Chinese']] }],
    note: 'Uses Claude on the PDFturtle server when it is set up, otherwise the translator built into Chrome. Output is a Word file so every script displays correctly.',
    run: async (ctx) => {
      const blocks = r.blocksOf(await r.pageLines(one(ctx).bytes));
      if (!blocks.length) throw new Error('No text found. If this is a scan, run OCR PDF first.');
      ctx.progress('Translating…');
      const ai = await r.aiApi('translate', { blocks: blocks.map((b) => b.text), target: ctx.opts.target });
      const out = ai ? blocks.map((b, i) => ({ ...b, text: ai.blocks[i] })) : await r.translateBlocks(blocks, ctx.opts.target, ctx.progress);
      return [{ name: `${base(one(ctx).name)}_${ctx.opts.target}.docx`, bytes: await r.blocksToDocx(out), type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }];
    } },
];

// Library internals ("Expected instance of PDFDict", "x is not a function", ...) mean a damaged file; say so.
// Landing pages for common upload limits: the same tool with the size preset. `variant` keeps them out of
// menus and the home grid; they're reached from the Compress pages, search and the sitemap.
export const EXAM_PAGES = [['neet', 'NEET', 50, 300], ['jee-main', 'JEE Main', 50, 300], ['cuet', 'CUET', 50, 300]];
export const IMAGE_SIZE_PAGES = [20, 50, 100, 200];
export const IMAGE_CONVERT_PAGES = [['jpg', 'png'], ['png', 'jpg'], ['webp', 'jpg'], ['webp', 'png'], ['jpg', 'webp'], ['png', 'webp'], ['avif', 'jpg']];
export const SIZE_PAGES = [['50', '50kb', '50KB'], ['100', '100kb', '100KB'], ['200', '200kb', '200KB'], ['300', '300kb', '300KB'], ['500', '500kb', '500KB'], ['1000', '1mb', '1MB']];
{
  const sized = TOOLS.find((t) => t.id === 'compress-pdf-to-size');
  for (const [kb, slug, label] of SIZE_PAGES) {
    TOOLS.push({ ...sized, id: `compress-pdf-to-${slug}`, name: `Compress PDF to ${label}`, variant: true,
      desc: `Make your PDF smaller than ${label.replace(/(\d)([KM]B)/, '$1 $2')} to meet upload limits on application forms and portals. Free and private.`,
      options: sized.options.map((o) => (o.key === 'target' ? { ...o, def: kb } : o)) });
  }
  // Exam forms: the size range from the official bulletin preset (facts and sources in content.js EXAM_LIMITS).
  for (const [slug, exam, min, max] of EXAM_PAGES) {
    TOOLS.push({ ...sized, id: `compress-pdf-for-${slug}`, name: `Compress PDF for ${exam}`, variant: true,
      desc: `Get your ${exam} certificate PDFs between ${min} KB and ${max} KB, the size the application form accepts. Free, and private.`,
      options: sized.options.map((o) => ({ ...o, def: { target: String(max), min: String(min) }[o.key] ?? o.def })) });
  }
  // Image size and format pages, reached from the home page and search. They differ only in a preset, so they are
  // `noindex`: search engines treat a set of near-identical pages as filler and mark the whole site down for it.
  const imgSized = TOOLS.find((t) => t.id === 'compress-image-to-size');
  for (const kb of IMAGE_SIZE_PAGES) TOOLS.push({ ...imgSized, id: `compress-image-to-${kb}kb`, name: `Compress image to ${kb}KB`, variant: true, noindex: true,
    desc: `Make a photo or signature smaller than ${kb} KB for an online form. Free, and done on your device.`,
    options: imgSized.options.map((o) => (o.key === 'maxKB' ? { ...o, def: String(kb) } : o)) });
  const conv = TOOLS.find((t) => t.id === 'convert-image');
  for (const [from, to] of IMAGE_CONVERT_PAGES) TOOLS.push({ ...conv, id: `${from}-to-${to}`, name: `${from.toUpperCase()} to ${to.toUpperCase()}`, variant: true, noindex: true,
    btn: `Convert to ${to.toUpperCase()}`, desc: `Convert ${from.toUpperCase()} images to ${to.toUpperCase()} in your browser. Free, private, no upload.`,
    options: conv.options.map((o) => ({ ...o, def: to })) });
  // PDF to JPG with another preset, for people who search for these by name.
  const jpg = TOOLS.find((t) => t.id === 'pdf-to-jpg');
  const preset = (o, defs) => ({ ...o, def: defs[o.key] ?? o.def });
  TOOLS.push({ ...jpg, id: 'pdf-to-png', name: 'PDF to PNG', variant: true, btn: 'Convert to PNG', desc: 'Convert each PDF page into a sharp PNG image.',
    options: jpg.options.map((o) => preset(o, { format: 'png' })) });
  TOOLS.push({ ...jpg, id: 'extract-images-from-pdf', name: 'Extract images from PDF', variant: true, btn: 'Extract images', done: 'Images have been extracted!',
    desc: 'Save the photos and pictures inside a PDF as separate image files, at their original quality.',
    options: jpg.options.map((o) => preset(o, { mode: 'extract' })) });
}

const INTERNAL = /instance of|is not a function|call stack|Cannot read propert|undefined|Failed to parse/i;
for (const t of TOOLS) if (t.run) {
  const run = t.run;
  t.run = async (ctx) => {
    await engine();
    try { return await run(ctx); } catch (e) {
      if (!INTERNAL.test(e?.message || '')) throw e;
      console.error(e);
      throw new Error(t.cat === 'image' ? 'This picture could not be processed. Try another file, or save it as JPG or PNG first.'
        : t.id === 'repair-pdf' ? 'This PDF is too damaged to repair.' : 'This PDF is damaged in a way this tool can\'t handle. Try "Repair PDF" first, then run this tool on the repaired file.');
    }
  };
}
