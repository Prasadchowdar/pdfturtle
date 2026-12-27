// Builds the fictional sample documents used for the "Tested" sections of the compress-to-size pages.
// Everything here is invented (school, names, numbers) and marked SAMPLE. Output: ./samples/*.pdf
// Run: set PLAYWRIGHT_BROWSERS_PATH=0 && node seo-audit/size-tests/make-samples.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PDFDocument } from '@cantoo/pdf-lib';
import { sheet, certificate, marksheet, formPage, reportHTML } from './templates.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'samples');
fs.mkdirSync(outDir, { recursive: true });
const A4 = [595.28, 841.89];

const browser = await chromium.launch();
async function shoot(html, w, h, quality) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html);
  const jpg = await page.screenshot({ type: 'jpeg', quality });
  await page.close();
  return jpg;
}
async function imagePdf(file, jpgs) {
  const doc = await PDFDocument.create();
  for (const j of jpgs) { const img = await doc.embedJpg(j); doc.addPage(A4).drawImage(img, { x: 0, y: 0, width: A4[0], height: A4[1] }); }
  fs.writeFileSync(path.join(outDir, file), await doc.save());
}

// 200 DPI flatbed-style scans (1654 x 2339 px per A4 page).
await imagePdf('certificate-scan.pdf', [await shoot(sheet(1654, 2339, certificate), 1654, 2339, 88)]);
await imagePdf('marksheet-scan-3p.pdf', await Promise.all([1, 2, 3].map((p) => shoot(sheet(1654, 2339, marksheet(p), { tint: '#fbfbf7' }), 1654, 2339, 88))));
// Phone photos: higher resolution, uneven light, slight tilt, more grain.
const phone = { grain: 0.24, tint: '#f3efe4', tilt: -1.1, shadow: 'radial-gradient(ellipse at 30% 20%, rgba(0,0,0,0) 35%, rgba(40,30,10,.3) 100%)' };
await imagePdf('form-phone-photo-2p.pdf', await Promise.all([1, 2].map((p) => shoot(sheet(2480, 3508, formPage(p), phone), 2480, 3508, 90))));
// Typed document with selectable text, printed by Chrome (6+ pages).
{
  const page = await browser.newPage();
  await page.setContent(reportHTML());
  fs.writeFileSync(path.join(outDir, 'typed-report.pdf'), await page.pdf({ format: 'A4', margin: { top: '22mm', bottom: '22mm', left: '20mm', right: '20mm' } }));
  await page.close();
}
await browser.close();
for (const f of fs.readdirSync(outDir)) console.log(f.padEnd(26), (fs.statSync(path.join(outDir, f)).size / 1000).toFixed(0), 'KB');
