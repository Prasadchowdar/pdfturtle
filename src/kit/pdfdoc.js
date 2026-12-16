// Simple business documents (invoice, quote, receipt, expense report) as PDF. Loaded only when someone
// clicks a download button. Text goes through the shared text engine (text.js), so names, addresses and
// currency symbols in any script draw correctly (Noto fonts, shaping, right-to-left). The caller sets the
// font loader: fonts.js in the browser, files on disk in check.mjs.
import { PDFDocument, rgb } from '@cantoo/pdf-lib';
import { textKit } from '../text.js';

const PAPER = { A4: [595.28, 841.89], Letter: [612, 792] };
const INK = rgb(0.13, 0.13, 0.17), MUTED = rgb(0.42, 0.42, 0.48), LINE = rgb(0.85, 0.85, 0.89);

// doc: { title, size, meta: [[label, value]], parties: [{ label, text }], table: { head, rows, align, widths },
//        totals: [[label, value, bold]], notes: [{ label, text }], fileTitle }
export async function makeDoc(doc) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.fileTitle || doc.title);
  pdf.setCreator('PDFturtle');
  pdf.setProducer('PDFturtle');
  const [W, H] = PAPER[doc.size] || PAPER.A4;
  const M = 50, right = W - M, width = W - 2 * M;
  const kits = new Map();
  const kit = async (s, bold = false) => {
    const k = `${bold ? 1 : 0}${s}`;
    if (!kits.has(k)) kits.set(k, await textKit(pdf, s, bold));
    return kits.get(k);
  };
  const lineH = async (s, size, bold) => size * ((await kit(s, bold)).tall ? 1.6 : 1.35);

  let page, y;
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };
  newPage();
  const room = (need) => { if (y - need < M) newPage(); };
  const draw = async (s, x, size, { bold = false, color = INK, align = 'left', maxW } = {}) => {
    if (!s) return;
    const k = await kit(s, bold);
    let text = s;
    if (maxW && k.width(text, size) > maxW) { // last resort for one very long word: trim with an ellipsis
      while (text.length > 1 && k.width(`${text}…`, size) > maxW) text = text.slice(0, -1);
      text += '…';
    }
    const w = (await kit(text, bold)).width(text, size);
    const at = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    (await kit(text, bold)).draw(page, text, { x: at, y, size, color });
  };
  // Word wrap by measured width; a word longer than the line is broken by characters.
  const wrap = async (s, size, maxW, bold = false) => {
    const out = [];
    for (const para of String(s).split('\n')) {
      const k = await kit(para, bold);
      let line = '';
      for (const word of para.split(/(\s+)/)) {
        const tryLine = line + word;
        if (!line || k.width(tryLine.trimEnd(), size) <= maxW) { line = tryLine; continue; }
        out.push(line.trimEnd());
        line = word.trimStart();
        while (line && k.width(line, size) > maxW) {
          let n = line.length;
          while (n > 1 && k.width(line.slice(0, n), size) > maxW) n--;
          out.push(line.slice(0, n));
          line = line.slice(n);
        }
      }
      out.push(line.trimEnd());
    }
    return out;
  };

  // Title and the details block (number, dates) on the right.
  await draw(doc.title, M, 24, { bold: true });
  let metaY = y;
  for (const [label, value] of doc.meta || []) {
    y = metaY;
    await draw(`${label}: `, right - 150, 9.5, { color: MUTED });
    await draw(value, right, 9.5, { align: 'right', bold: true, maxW: 150 });
    metaY -= 15;
  }
  y = Math.min(y - 40, metaY - 14);

  // Parties side by side (From / Bill to), each wrapped to its column.
  const parties = (doc.parties || []).filter((p) => p.text?.trim());
  if (parties.length) {
    const colW = (width - 20 * (parties.length - 1)) / parties.length;
    const cols = await Promise.all(parties.map((p) => wrap(p.text.trim(), 10, colW)));
    const top = y;
    let low = y;
    for (const [i, p] of parties.entries()) {
      y = top;
      const x = M + i * (colW + 20);
      await draw(p.label.toUpperCase(), x, 8, { color: MUTED, bold: true });
      y -= 14;
      for (const [j, line] of cols[i].entries()) { await draw(line, x, 10, { bold: j === 0 }); y -= await lineH(line, 10); }
      low = Math.min(low, y);
    }
    y = low - 20;
  }

  // Items table: header row (repeated on new pages), wrapped first column, numbers right-aligned.
  if (doc.table) {
    const { head, rows, align = [], widths } = doc.table;
    const fr = widths || head.map((_, i) => (i === 0 ? 3 : 1));
    const sum = fr.reduce((a, b) => a + b, 0);
    const colW = fr.map((x) => (x / sum) * width);
    const colX = colW.map((_, i) => M + colW.slice(0, i).reduce((a, b) => a + b, 0));
    const cellX = (i) => (align[i] === 'right' ? colX[i] + colW[i] - 4 : colX[i] + 4);
    const header = async () => {
      room(40);
      page.drawRectangle({ x: M, y: y - 6, width, height: 20, color: rgb(0.95, 0.95, 0.97) });
      for (const [i, c] of head.entries()) await draw(c, cellX(i), 9, { bold: true, align: align[i], maxW: colW[i] - 8 });
      y -= 24;
    };
    await header();
    for (const row of rows) {
      const first = await wrap(row[0], 10, colW[0] - 8);
      let h = 0;
      for (const l of first) h += await lineH(l, 10);
      if (y - h - 8 < M) { newPage(); await header(); }
      const top = y;
      for (const l of first) { await draw(l, cellX(0), 10); y -= await lineH(l, 10); }
      const after = y;
      y = top;
      for (let i = 1; i < row.length; i++) await draw(row[i], cellX(i), 10, { align: align[i], maxW: colW[i] - 8 });
      y = after - 4;
      page.drawLine({ start: { x: M, y: y + 6 }, end: { x: right, y: y + 6 }, thickness: 0.5, color: LINE });
      y -= 8;
    }
  }

  // Totals, right-aligned.
  if (doc.totals?.length) {
    room(doc.totals.length * 18 + 10);
    y -= 6;
    for (const [label, value, bold] of doc.totals) {
      if (bold) { page.drawLine({ start: { x: right - 220, y: y + 13 }, end: { x: right, y: y + 13 }, thickness: 0.8, color: INK }); }
      await draw(label, right - 220, bold ? 11.5 : 10, { bold, color: bold ? INK : MUTED, maxW: 120 });
      await draw(value, right, bold ? 11.5 : 10, { bold, align: 'right', maxW: 100 });
      y -= bold ? 22 : 17;
    }
  }

  // Notes (payment details, terms).
  for (const n of (doc.notes || []).filter((x) => x.text?.trim())) {
    y -= 10;
    room(40);
    await draw(n.label.toUpperCase(), M, 8, { color: MUTED, bold: true });
    y -= 14;
    for (const l of await wrap(n.text.trim(), 10, width)) { room(16); await draw(l, M, 10); y -= await lineH(l, 10); }
  }

  // Page numbers when there is more than one page.
  const pages = pdf.getPages();
  if (pages.length > 1) {
    for (const [i, p] of pages.entries()) {
      const s = `${i + 1} / ${pages.length}`;
      const k = await kit(s);
      k.draw(p, s, { x: W / 2 - k.width(s, 8) / 2, y: 28, size: 8, color: MUTED });
    }
  }
  return pdf.save();
}
