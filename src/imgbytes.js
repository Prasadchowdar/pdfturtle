// Image file bytes without a DOM (check.mjs runs these in Node): metadata stripping, size padding and the
// search for a quality/scale that fits a size limit. Decoding and drawing live in images.js.

const u16 = (b, i, le) => (le ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1]);
const u32 = (b, i, le) => (le ? (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0 : ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0);

export function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return 'webp';
  return null;
}

// JPEG segments before the image data: [{ marker, start, end }]. Throws on a malformed file.
function jpegSegments(b) {
  const segs = [];
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) throw new Error('Not a valid JPEG');
    const marker = b[i + 1];
    if (marker === 0xff) { i++; continue; } // fill byte
    if (marker === 0xda) return { segs, sos: i }; // start of scan: the rest is image data
    const len = u16(b, i + 2);
    if (len < 2 || i + 2 + len > b.length) throw new Error('Not a valid JPEG');
    segs.push({ marker, start: i, end: i + 2 + len });
    i += 2 + len;
  }
  throw new Error('Not a valid JPEG');
}

// EXIF orientation (1-8) from a JPEG, 1 when absent.
export function jpegOrientation(b) {
  const { segs } = jpegSegments(b);
  for (const s of segs) {
    if (s.marker !== 0xe1 || String.fromCharCode(...b.subarray(s.start + 4, s.start + 8)) !== 'Exif') continue;
    const t = s.start + 10, le = b[t] === 0x49;
    const ifd = t + u32(b, t + 4, le);
    if (ifd + 2 > s.end) return 1;
    for (let k = 0, n = u16(b, ifd, le); k < n; k++) {
      const e = ifd + 2 + k * 12;
      if (e + 12 > s.end) break;
      if (u16(b, e, le) === 0x0112) return u16(b, e + 8, le) || 1;
    }
  }
  return 1;
}

// APP1 (EXIF, XMP), APP13 (IPTC) and comments hold camera, GPS, author and software details. APP0 (JFIF),
// APP2 (colour profile) and APP14 (Adobe colour transform) change how the picture looks, so they stay.
const JPEG_DROP = new Set([0xe1, 0xed, 0xfe]);
const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);

// Lossless: the image data is copied byte for byte. Returns null when the format isn't one of these three.
export function stripMetadata(b) {
  const kind = sniff(b);
  if (kind === 'jpeg') {
    const { segs, sos } = jpegSegments(b);
    const keep = segs.filter((s) => !JPEG_DROP.has(s.marker));
    return concat([b.subarray(0, 2), ...keep.map((s) => b.subarray(s.start, s.end)), b.subarray(sos)]);
  }
  if (kind === 'png') {
    const parts = [b.subarray(0, 8)];
    for (let i = 8; i + 12 <= b.length;) {
      const len = u32(b, i), end = i + 12 + len;
      if (end > b.length) throw new Error('Not a valid PNG');
      if (!PNG_DROP.has(String.fromCharCode(...b.subarray(i + 4, i + 8)))) parts.push(b.subarray(i, end));
      i = end;
    }
    return concat(parts);
  }
  if (kind === 'webp') {
    const parts = [];
    let vp8x = -1;
    for (let i = 12; i + 8 <= b.length;) {
      const id = String.fromCharCode(...b.subarray(i, i + 4)), len = u32(b, i + 4, true), end = i + 8 + len + (len & 1);
      if (end > b.length + 1) throw new Error('Not a valid WebP');
      if (id !== 'EXIF' && id !== 'XMP ') { if (id === 'VP8X') vp8x = parts.length; parts.push(b.slice(i, Math.min(end, b.length))); }
      i = end;
    }
    if (vp8x >= 0) parts[vp8x][8] &= ~0x0c; // clear the "has EXIF" and "has XMP" flags
    const body = concat(parts), head = new Uint8Array(12);
    head.set(b.subarray(0, 12));
    new DataView(head.buffer).setUint32(4, body.length + 4, true);
    return concat([head, body]);
  }
  return null;
}

// Grow a JPEG to at least `min` bytes with comment segments after SOI. Viewers ignore comments, so the
// picture is unchanged; portals that demand a minimum size accept it.
export function padJpeg(b, min) {
  if (b.length >= min) return b;
  const parts = [b.subarray(0, 2)];
  let need = min - b.length;
  while (need > 0) {
    const data = Math.min(65533, Math.max(1, need - 4)), seg = new Uint8Array(4 + data);
    seg.set([0xff, 0xfe, (data + 2) >> 8, (data + 2) & 255]);
    seg.fill(0x20, 4);
    parts.push(seg);
    need -= seg.length;
  }
  parts.push(b.subarray(2));
  return concat(parts);
}

// Find the best picture under `max` bytes. encode(scale, quality) -> bytes. Quality drops first (not below
// 0.5), then the picture gets smaller, down to `minSide` pixels on its short side; only there may quality
// go lower. Returns { bytes, scale, quality, fits }.
export async function fitSize(encode, { max, shortSide, minSide = 64 }) {
  const qAt = async (scale, lo, hi) => {
    let best = null;
    const top = await encode(scale, hi);
    if (top.length <= max) return { bytes: top, scale, quality: hi };
    for (let k = 0; k < 7; k++) {
      const q = (lo + hi) / 2, out = await encode(scale, q);
      if (out.length <= max) { best = { bytes: out, scale, quality: q }; lo = q; } else hi = q;
    }
    if (best) return best;
    const bottom = await encode(scale, lo);
    return bottom.length <= max ? { bytes: bottom, scale, quality: lo } : { bytes: bottom, scale, quality: lo, over: true };
  };
  let scale = 1, last;
  for (let round = 0; round < 12; round++) {
    const floor = shortSide * scale <= minSide ? 0.1 : 0.5;
    last = await qAt(scale, floor, 0.92);
    if (!last.over) return { ...last, fits: true };
    if (floor === 0.1) break;
    // Size grows roughly with pixel count, so shrink the side by the square root of the overshoot.
    scale = Math.max(minSide / shortSide, scale * Math.min(0.9, Math.sqrt(max / last.bytes.length) * 0.95));
  }
  return { ...last, fits: false };
}

export function concat(parts) {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
