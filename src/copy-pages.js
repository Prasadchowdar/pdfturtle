// Copy pages into another PDF without bringing along what was on the pages left behind.
// pdf-lib's own copyPages follows every reference it meets, so one link, form field or reading-order tag on a kept
// page pulled the text of deleted (or redacted!) pages into the new file, invisible but easy to extract. It also
// left links between kept pages pointing at hidden duplicates. Use this instead, everywhere.
import { PDFObjectCopier, PDFPage, PDFPageLeaf, PDFDict, PDFArray, PDFStream, PDFRawStream, PDFRef, PDFName, PDFNull, decodePDFRawStream } from '@cantoo/pdf-lib';

const N = (s) => PDFName.of(s);
const DOCUMENT_PARTS = new Set(['Page', 'Pages', 'Catalog', 'StructTreeRoot', 'StructElem', 'Outlines', 'Thread', 'Bead'].map(N));
// Objects that belong to the document or to another page. Only reached by mistake: pages and the annotations of the
// kept pages are handed to the copier directly.
const foreign = (o) => o instanceof PDFPageLeaf || (o instanceof PDFDict && (DOCUMENT_PARTS.has(o.get(N('Type')))
  || (o.has(N('S')) && o.has(N('P')) && !o.has(N('Subtype'))) // a structure element without its optional Type
  || (o.has(N('Subtype')) && o.has(N('Rect'))) // an annotation
  || o.has(N('FT')) || (o.has(N('T')) && o.has(N('Kids'))))); // a form field
const FIELD_KEYS = ['FT', 'Ff', 'V', 'DV', 'DA', 'Q', 'MaxLen', 'Opt'];

const annotsOf = (page) => page.node.Annots()?.asArray() ?? [];
const names = (stream) => {
  const text = new TextDecoder('latin1').decode(stream instanceof PDFRawStream ? decodePDFRawStream(stream).decode() : stream.getContents());
  return new Set([...text.matchAll(/\/([^\s/[\]()<>{}%]+)/g)].map((m) => N(m[1])));
};

// Many PDF writers (FPDF, jsPDF) list the pictures of all pages in one shared table. Returns the ones that only
// pages left behind use, so they can stay behind too. When a kept page can't be read, all it lists is kept.
function strayImages(ctx, kept, dropped) {
  const tables = (res) => ['XObject', 'Properties'].map((k) => res?.lookup(N(k))).filter((d) => d instanceof PDFDict);
  const stray = new Set(dropped.flatMap((p) => tables(p.node.Resources()).flatMap((d) => d.values())).filter((v) => v instanceof PDFRef));
  if (!stray.size) return stray;
  const seen = new Set();
  const keepAll = (o, skipResources) => { // everything reachable from o is needed (an image's mask, a form's group)
    if (o instanceof PDFRef) { stray.delete(o); o = ctx.lookup(o); if (foreign(o)) return; }
    if (!o || seen.has(o)) return;
    if (o instanceof PDFStream || o instanceof PDFDict) {
      seen.add(o);
      for (const [k, v] of (o.dict ?? o).entries()) if (!(skipResources && k === N('Resources')) && k !== N('Parent') && k !== N('P')) keepAll(v);
    } else if (o instanceof PDFArray) { seen.add(o); o.asArray().forEach((v) => keepAll(v)); }
  };
  const walked = new Map(); // stream -> resource tables it was read with
  const walk = (stream, res) => {
    if (!(stream instanceof PDFStream) || walked.get(stream)?.has(res)) return;
    walked.set(stream, (walked.get(stream) ?? new Set()).add(res));
    const used = names(stream);
    for (const d of tables(res)) for (const [k, v] of d.entries()) if (used.has(k)) {
      const o = ctx.lookup(v), form = o instanceof PDFStream && o.dict.get(N('Subtype')) === N('Form');
      if (v instanceof PDFRef) stray.delete(v);
      keepAll(o, form);
      if (form) walk(o, o.dict.lookup(N('Resources')) ?? res);
    }
  };
  for (const p of kept) {
    const res = p.node.Resources();
    try {
      const c = p.node.Contents();
      for (const s of c instanceof PDFArray ? c.asArray().map((r) => ctx.lookup(r)) : [c]) walk(s, res);
      // Patterns, drawn fonts and soft masks can draw pictures from the page's table as well.
      for (const k of ['Pattern', 'Font', 'ExtGState']) {
        const d = res?.lookup(N(k));
        for (const v of d instanceof PDFDict ? d.values() : []) {
          const o = ctx.lookup(v), dict = o?.dict ?? o;
          const parts = k === 'Pattern' ? [o] : k === 'Font' ? (dict?.lookup?.(N('CharProcs'))?.values?.() ?? []) : [dict?.lookup?.(N('SMask'))?.lookup?.(N('G'))];
          for (const part of parts) { const s = part instanceof PDFRef ? ctx.lookup(part) : part; walk(s, s?.dict?.lookup(N('Resources')) ?? dict?.lookup?.(N('Resources')) ?? res); }
        }
      }
    } catch { keepAll(res); }
    annotsOf(p).forEach((a) => { const o = ctx.lookup(a); if (o instanceof PDFDict) { for (const [k, v] of o.entries()) if (k !== N('Parent') && k !== N('P')) keepAll(v); } });
  }
  return stray;
}

// -> the copied PDFPages, in the order of `indices` (repeats allowed). Add them to `out` yourself.
export async function copyPages(out, src, indices) {
  await src.flush();
  const ctx = src.context, pages = src.getPages(), wanted = new Set(indices);
  const kept = pages.filter((_, i) => wanted.has(i)), dropped = pages.filter((_, i) => !wanted.has(i));
  const copier = PDFObjectCopier.for(ctx, out.context), to = copier.traversedObjects;
  for (const p of dropped) to.set(p.ref, PDFNull);
  for (const r of strayImages(ctx, kept, dropped)) to.set(r, PDFNull);
  for (const p of kept) to.set(p.ref, out.context.nextRef()); // links between kept pages arrive at the kept page
  const own = new Set(kept.flatMap(annotsOf));
  for (const a of own) {
    const d = ctx.lookup(a);
    if (!(d instanceof PDFDict)) continue;
    // A form box takes its settings from its field, whose tree spans all pages: keep the settings, let go of the tree.
    if (d.get(N('Subtype')) === N('Widget')) {
      const parents = new Set();
      for (let f = d.lookup(N('Parent')); f instanceof PDFDict && !parents.has(f); f = f.lookup(N('Parent'))) {
        parents.add(f);
        for (const k of FIELD_KEYS) if (!d.has(N(k)) && f.has(N(k))) d.set(N(k), f.get(N(k)));
      }
      d.delete(N('Parent'));
    }
  }
  const follow = copier.copyPDFIndirectObject;
  copier.copyPDFIndirectObject = (ref) => { if (!to.has(ref) && !own.has(ref) && foreign(ctx.lookup(ref))) to.set(ref, PDFNull); return follow(ref); };
  const placed = new Set();
  return indices.map((i) => {
    const p = pages[i], ref = placed.has(p.ref) ? out.context.nextRef() : to.get(p.ref);
    placed.add(p.ref);
    const node = copier.copy(p.node);
    node.delete(N('B')); // article threads run through other pages
    out.context.assign(ref, node);
    return PDFPage.of(node, ref, out);
  });
}
