// Ghostscript compression settings, shared by the server (server.mjs) and on-device mode (gs-worker.js) so both
// give the same file. `ps` is PostScript to run before the input (null when not needed). Callers put the flags
// first, then -sOutputFile, then the ps file, then the input: Ghostscript runs files as it meets them.
export function compressArgs({ level, dpi, qf } = {}) {
  const common = ['-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.5', '-dDetectDuplicateImages=true', '-dBATCH', '-dNOPAUSE', '-dQUIET', '-dSAFER'];
  if (level === 'fit') {
    // Compress to size: images at most `dpi` and JPEG QFactor `qf` (0.15 near-original ... 1.3 rough); text and
    // vectors untouched. Both go into PostScript, so only clamped numbers ever reach it.
    const d = Math.round(Math.min(600, Math.max(36, Number(dpi) || 150)));
    const q = Math.min(2, Math.max(0.05, Number(qf) || 0.5)).toFixed(2);
    const dict = `<< /QFactor ${q} /Blend 1 /HSamples [2 1 1 2] /VSamples [2 1 1 2] >>`;
    return {
      flags: [...common, '-dDownsampleColorImages=true', '-dDownsampleGrayImages=true',
        `-dColorImageResolution=${d}`, `-dGrayImageResolution=${d}`, '-dColorImageDownsampleThreshold=1.0', '-dGrayImageDownsampleThreshold=1.0',
        '-dColorImageDownsampleType=/Bicubic', '-dGrayImageDownsampleType=/Bicubic',
        '-dAutoFilterColorImages=false', '-dAutoFilterGrayImages=false', '-dColorImageFilter=/DCTEncode', '-dGrayImageFilter=/DCTEncode'],
      ps: `<< /ColorImageDict ${dict} /GrayImageDict ${dict} >> setdistillerparams\n`,
    };
  }
  const preset = { extreme: '/screen', recommended: '/ebook', low: '/printer' }[level] || '/ebook';
  return { flags: [...common, `-dPDFSETTINGS=${preset}`], ps: null };
}
