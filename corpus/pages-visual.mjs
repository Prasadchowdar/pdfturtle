// Real PDFs: keep pages 1, 3, 5 with src/copy-pages.js and check they look exactly as pdf-lib's plain copy does.
// Catches a picture wrongly left behind. Needs the dev site (vite, :5178). Run: node corpus/pages-visual.mjs [part] [parts]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
const dir = path.join(import.meta.dirname, 'pdfjs', 'test', 'pdfs'), [part, parts] = [+(process.argv[2] || 0), +(process.argv[3] || 1)];
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.pdf') && fs.statSync(path.join(dir, f)).size < 3e6).filter((_, i) => i % parts === part);
const browser = await chromium.launch();
const tally = { same: 0, onePage: 0, unreadable: 0, bad: [], smaller: 0, slow: [] };
const open = async () => { const p = await browser.newPage(); await p.route('**/__pdf/**', (r) => r.fulfill({ body: fs.readFileSync(path.join(dir, decodeURIComponent(new URL(r.request().url()).pathname.slice(7)))) })); await p.goto('http://localhost:5178/page/cookies'); return p; };
await Promise.all([1, 2].map(async () => {
  let page = await open();
  while (files.length) {
    const f = files.pop();
    const work = page.evaluate(async (f) => {
      const ops = await import('/src/ops.js'), r = await import('/src/render.js');
      const bytes = new Uint8Array(await (await fetch(`/__pdf/${encodeURIComponent(f)}`)).arrayBuffer());
      const both = [];
      let keep;
      for (const ours of [false, true]) {
        let src;
        try { src = await ops.load(bytes); src.getPages(); } catch { return 'unreadable'; }
        const n = src.getPageCount();
        if (n < 2) return 'onePage';
        keep = [0, 2, 4].filter((i) => i < n);
        const out = await ops.newPdf();
        try { (ours ? await ops.copyPages(out, src, keep) : await out.copyPages(src, keep)).forEach((p) => out.addPage(p)); both.push(await out.save()); } catch (e) { if (!ours) return 'unreadable'; return { error: e.message }; }
      }
      const docs = [];
      for (const b of both) try { docs.push(await r.openPdf(b)); } catch (e) { if (!docs.length) return 'unreadable'; return { error: `cannot open: ${e.message}` }; }
      for (let i = 1; i <= keep.length; i++) {
        const data = [];
        for (const d of docs) try { const c = await r.renderPage(d, i, 0.6); data.push(c.getContext('2d').getImageData(0, 0, c.width, c.height).data); } catch (e) { data.push(String(e.message)); }
        if (typeof data[0] === 'string') continue;
        if (typeof data[1] === 'string') return { error: data[1] };
        let diff = 0;
        for (let k = 0; k < data[0].length; k += 4) if (Math.abs(data[0][k] - data[1][k]) + Math.abs(data[0][k + 1] - data[1][k + 1]) + Math.abs(data[0][k + 2] - data[1][k + 2]) > 30) diff++;
        if (diff > 5) return { error: `page ${keep[i - 1] + 1}: ${diff} pixels differ` };
      }
      return { sizes: both.map((b) => b.length) };
    }, f);
    const v = await Promise.race([work, new Promise((res) => setTimeout(res, 15_000, 'slow'))]).catch((e) => ({ error: e.message.slice(0, 120) }));
    if (v === 'slow') { tally.slow.push(f); await page.close(); void work.catch(() => {}); page = await open(); }
    else if (typeof v === 'string') tally[v]++;
    else if (v.error) tally.bad.push(`${f}: ${v.error}`);
    else { tally.same++; if (v.sizes[1] < v.sizes[0] * 0.98) tally.smaller++; }
  }
}));
await browser.close();
console.log(JSON.stringify(tally, null, 1));
process.exit(tally.bad.length ? 1 : 0);
