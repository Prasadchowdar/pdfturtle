// PDF/A settings for Ghostscript. PDF/A needs an embedded colour profile. Ours (srgb.icc, from Ghostscript, AGPL) is
// written into the script itself: "%rom%iccprofiles/srgb.icc" exists only in some builds, not in Debian's, where
// every conversion failed. Run directly, this file converts a PDF with the installed Ghostscript and fails if the
// result is not marked as PDF/A. The Dockerfile runs it, so a broken engine never goes live.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ICC = readFileSync(new URL('./srgb.icc', import.meta.url));
export const PDFA_DEF = `%!
[/_objdef {icc_PDFA} /type /stream /OBJ pdfmark
[{icc_PDFA} << /N 3 >> /PUT pdfmark
[{icc_PDFA} <${ICC.toString('hex')}> /PUT pdfmark
[/_objdef {OutputIntent_PDFA} /type /dict /OBJ pdfmark
[{OutputIntent_PDFA} << /Type /OutputIntent /S /GTS_PDFA1 /DestOutputProfile {icc_PDFA} /OutputConditionIdentifier (sRGB IEC61966-2.1) /Info (sRGB) >> /PUT pdfmark
[{Catalog} << /OutputIntents [ {OutputIntent_PDFA} ] >> /PUT pdfmark
`;
export const pdfaFlags = (level) => ['-dPDFA=' + level, '-dBATCH', '-dNOPAUSE', '-dQUIET', '-dSAFER', '-dPDFACompatibilityPolicy=1',
  '-sColorConversionStrategy=RGB', '-sDEVICE=pdfwrite'];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { execFileSync } = await import('node:child_process'), { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'), path = await import('node:path'), assert = await import('node:assert/strict');
  const { PDFDocument, PDFName, PDFDict, PDFRawStream, decodePDFRawStream, StandardFonts, rgb } = await import('@cantoo/pdf-lib');
  const dir = mkdtempSync(path.join(tmpdir(), 'pdfa-')), at = (n) => path.join(dir, n);
  try {
    const d = await PDFDocument.create(), p = d.addPage([300, 300]);
    p.drawText('PDF/A check', { x: 40, y: 200, size: 20, font: await d.embedFont(StandardFonts.Helvetica) });
    p.drawRectangle({ x: 40, y: 40, width: 100, height: 60, color: rgb(1, 0, 0) });
    writeFileSync(at('in.pdf'), await d.save()); writeFileSync(at('def.ps'), PDFA_DEF);
    for (const level of ['1', '2', '3']) {
      const run = [...pdfaFlags(level), `-sOutputFile=${at('out.pdf')}`, at('def.ps'), at('in.pdf')];
      if (process.argv[2] === 'wasm') execFileSync(process.execPath, [fileURLToPath(new URL('./gs-wasm.mjs', import.meta.url)), at('in.pdf'), at('out.pdf'), ...pdfaFlags(level), at('def.ps')]);
      else execFileSync(process.env.GS || 'gs', run);
      const out = await PDFDocument.load(readFileSync(at('out.pdf'))), cat = out.catalog;
      const profile = cat.lookup(PDFName.of('OutputIntents')).lookup(0, PDFDict).lookup(PDFName.of('DestOutputProfile'), PDFRawStream);
      assert.deepEqual(Buffer.from(decodePDFRawStream(profile).decode()), ICC, 'the colour profile arrives whole');
      const xmp = Buffer.from(decodePDFRawStream(cat.lookup(PDFName.of('Metadata'), PDFRawStream)).decode()).toString();
      assert.match(xmp, new RegExp(`pdfaid:part=['"]${level}['"]|<pdfaid:part>${level}<`), `marked as PDF/A-${level}`);
    }
    console.log('pdfa.mjs: PDF/A 1b, 2b and 3b work');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
