// Image tools, all on the device: decode with the browser, draw on a canvas, encode. Loaded only when an
// image tool runs (see img() in tools.js). Byte-level work without a DOM is in imgbytes.js.
import { stripMetadata, jpegOrientation, padJpeg, fitSize, sniff } from './imgbytes.js';

export const TYPES = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
// iOS Safari refuses canvases over 16.7 million pixels (4096 × 4096); stay under it everywhere.
const MAX_AREA = 16_000_000;
const base = (name) => name.replace(/\.[^.]+$/, '');

export async function decode(f) {
  const blob = f.file || new Blob([f.bytes]);
  let bmp;
  try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch {
    throw new Error(/\.hei[cf]$/i.test(f.name)
      ? `${f.name}: HEIC photos open only in Safari. On other browsers, share the photo as JPG from your phone first.`
      : `${f.name} could not be opened as an image. Use a JPG, PNG, WebP, GIF, BMP or AVIF file.`);
  }
  if (!bmp.width || !bmp.height) { bmp.close(); throw new Error(`${f.name} is an empty image.`); }
  if (bmp.width * bmp.height > 4 * MAX_AREA) { bmp.close(); throw new Error(`${f.name} is ${bmp.width} × ${bmp.height} pixels, too large to edit in a browser. Use a picture under 64 megapixels.`); }
  return bmp;
}

// The format to save in: the file's own when the browser can write it, else PNG (keeps transparency).
export function ownType(f) {
  const k = sniff(f.bytes);
  return k === 'jpeg' ? TYPES.jpg : k === 'webp' ? TYPES.webp : TYPES.png;
}

export function canvas(w, h) {
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  if (w * h > MAX_AREA) throw new Error(`The result would be ${w} × ${h} pixels, more than a browser can draw. Choose a smaller size.`);
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
}

// Largest size with the same shape that fits the browser limit.
export function capArea(w, h) {
  const s = Math.min(1, Math.sqrt(MAX_AREA / (w * h)));
  return [Math.max(1, Math.floor(w * s)), Math.max(1, Math.floor(h * s))];
}

export async function encode(c, type = TYPES.jpg, quality = 0.9) {
  const blob = c.convertToBlob ? await c.convertToBlob({ type, quality }) : await new Promise((res) => c.toBlob(res, type, quality));
  if (!blob) throw new Error('This browser ran out of memory saving the image. Make it smaller with Resize image first.');
  // Browsers that can't write a format silently fall back to PNG.
  if (blob.type !== type) throw new Error(`This browser cannot save ${EXT[type].toUpperCase()} images. Choose JPG or PNG, or use Chrome.`);
  return new Uint8Array(await blob.arrayBuffer());
}

// Scale down in halves first: one big jump with drawImage makes jagged, aliased pictures.
export function scaled(src, w, h, bg) {
  let cur = src, cw = src.width, ch = src.height;
  while (cw / 2 >= w && ch / 2 >= h) {
    const step = canvas(cw / 2, ch / 2), x = step.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(cur, 0, 0, step.width, step.height);
    cur = step; cw = step.width; ch = step.height;
  }
  const c = canvas(w, h), x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
  x.imageSmoothingQuality = 'high';
  x.drawImage(cur, 0, 0, c.width, c.height);
  return c;
}

const out = (name, bytes, type) => ({ name: `${name}.${EXT[type]}`, bytes, type });
const flatBg = (type) => (type === TYPES.jpg ? '#ffffff' : null); // JPG has no transparency: white, not black

// Re-save at a quality; never hands back a bigger file than the original when the format is the same.
export async function compress(f, { quality = 0.75, format = 'same' } = {}) {
  const bmp = await decode(f), type = format === 'same' ? ownType(f) : TYPES[format];
  const [w, h] = capArea(bmp.width, bmp.height), full = w === bmp.width;
  const bytes = await encode(scaled(bmp, w, h, flatBg(type)), type, +quality);
  bmp.close();
  const same = type === ownType(f) && bytes.length >= f.bytes.length && full;
  return { ...out(`${base(f.name)}_compressed`, same ? f.bytes : bytes, type), saved: [f.bytes.length, same ? f.bytes.length : bytes.length] };
}

// JPG under `maxKB` (1 KB = 1,000 bytes) and at least `minKB` (1 KB = 1,024, padded if needed), the way
// application portals count.
export async function toSize(f, { maxKB, minKB = 0 }) {
  const max = Math.floor(+maxKB * 1000), min = +minKB ? Math.ceil(+minKB * 1024) + 64 : 0;
  if (min && min >= max - 512) throw new Error('Choose a minimum size that is smaller than the maximum.');
  const bmp = await decode(f), [w, h] = capArea(bmp.width, bmp.height);
  // One drawn canvas per size step; only the JPG quality changes between tries.
  let drawn = null;
  const enc = async (scale, q) => {
    if (drawn?.scale !== scale) drawn = { scale, c: scaled(bmp, w * scale, h * scale, '#ffffff') };
    return encode(drawn.c, TYPES.jpg, q);
  };
  const res = await fitSize(enc, { max, shortSide: Math.min(w, h) });
  bmp.close();
  let bytes = res.bytes, note;
  const px = `${Math.round(w * res.scale)} × ${Math.round(h * res.scale)} px`;
  if (!res.fits) note = `${f.name}: the smallest possible is ${Math.ceil(bytes.length / 1000)} KB, above ${maxKB} KB. Crop the picture to what matters and try again.`;
  else if (bytes.length < min) { bytes = padJpeg(bytes, min); note = `${f.name}: ${Math.ceil(bytes.length / 1000)} KB, ${px}. It was under the ${minKB} KB minimum, so empty padding was added; the picture is unchanged.`; }
  else note = `${f.name}: ${Math.ceil(bytes.length / 1000)} KB, ${px}${res.scale < 1 ? ', made smaller to fit' : ''}.`;
  return { file: { ...out(`${base(f.name)}_${maxKB}kb`, bytes, TYPES.jpg), saved: [f.bytes.length, bytes.length] }, note };
}

export async function resize(f, { mode = 'px', width, height, percent = 50, format = 'same' }) {
  const bmp = await decode(f), type = format === 'same' ? ownType(f) : TYPES[format];
  let w, h;
  if (mode === 'percent') { const p = Math.max(1, Math.min(400, +percent || 50)) / 100; w = bmp.width * p; h = bmp.height * p; }
  else {
    w = +width || 0; h = +height || 0;
    if (!w && !h) { bmp.close(); throw new Error('Type a width, a height or both'); }
    if (!w) w = (bmp.width * h) / bmp.height;
    if (!h) h = (bmp.height * w) / bmp.width;
  }
  const c = scaled(bmp, w, h, flatBg(type));
  bmp.close();
  return out(`${base(f.name)}_${c.width}x${c.height}`, await encode(c, type, 0.92), type);
}

export async function convert(f, { format = 'jpg', quality = 0.92 }) {
  const bmp = await decode(f), type = TYPES[format], [w, h] = capArea(bmp.width, bmp.height);
  const c = scaled(bmp, w, h, flatBg(type));
  bmp.close();
  return out(base(f.name), await encode(c, type, +quality), type);
}

// Centre crop to a width:height ratio.
export async function cropRatio(f, { ratio = '1:1' }) {
  const [rw, rh] = String(ratio).split(':').map(Number);
  if (!(rw > 0 && rh > 0)) throw new Error('Choose an aspect ratio');
  const bmp = await decode(f), type = ownType(f);
  let w = bmp.width, h = (bmp.width * rh) / rw;
  if (h > bmp.height) { h = bmp.height; w = (bmp.height * rw) / rh; }
  const [cw, ch] = capArea(w, h), c = canvas(cw, ch), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, (bmp.width - w) / 2, (bmp.height - h) / 2, w, h, 0, 0, c.width, c.height);
  bmp.close();
  return out(`${base(f.name)}_${rw}x${rh}`, await encode(c, type, 0.92), type);
}

export async function rotate(f, { turn = '90', flip = 'none' }) {
  const bmp = await decode(f), type = ownType(f), deg = +turn || 0;
  const [w, h] = capArea(bmp.width, bmp.height), side = deg % 180 ? [h, w] : [w, h];
  const c = canvas(...side), x = c.getContext('2d');
  x.translate(c.width / 2, c.height / 2);
  x.rotate((deg * Math.PI) / 180);
  x.scale(flip === 'h' ? -1 : 1, flip === 'v' ? -1 : 1);
  x.drawImage(bmp, -w / 2, -h / 2, w, h);
  bmp.close();
  return out(`${base(f.name)}_rotated`, await encode(c, type, 0.92), type);
}

// Per-pixel work on the decoded picture: fn(data) edits RGBA in place.
async function pixels(f, type, fn) {
  const bmp = await decode(f), [w, h] = capArea(bmp.width, bmp.height);
  const c = scaled(bmp, w, h);
  bmp.close();
  const x = c.getContext('2d'), img = x.getImageData(0, 0, c.width, c.height);
  fn(img.data, c.width, c.height);
  x.putImageData(img, 0, 0);
  return { c, type };
}

export async function grayscale(f) {
  const { c, type } = await pixels(f, ownType(f), (d) => {
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = Math.round(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
  });
  return out(`${base(f.name)}_bw`, await encode(type === TYPES.jpg ? flatten(c) : c, type, 0.92), type);
}

// Near-white pixels become transparent, with a soft edge so outlines aren't jagged. tolerance 1-100.
export async function removeWhite(f, { tolerance = 20 }) {
  const t = Math.max(1, Math.min(100, +tolerance || 20)) * 2.55, soft = Math.max(8, t / 2);
  const { c } = await pixels(f, TYPES.png, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      const gap = 255 - Math.min(d[i], d[i + 1], d[i + 2]); // how far from white
      if (gap <= t) d[i + 3] = 0;
      else if (gap < t + soft) d[i + 3] = Math.round(d[i + 3] * ((gap - t) / soft));
    }
  });
  return out(`${base(f.name)}_transparent`, await encode(c, TYPES.png), TYPES.png);
}

// Photo of a signature on paper -> clean ink on transparent (or white), cropped to the ink.
export async function signature(f, { strength = 'normal', ink = 'keep', background = 'transparent' }) {
  const cut = { light: 0.82, normal: 0.75, strong: 0.65 }[strength] || 0.75;
  const INK = { black: [17, 17, 17], blue: [16, 42, 140] }[ink];
  let box = null;
  const { c } = await pixels(f, TYPES.png, (d, w, h) => {
    const lum = new Float32Array(w * h);
    for (let p = 0, i = 0; i < d.length; i += 4, p++) lum[p] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    // Paper brightness: a high percentile, so shadows and the ink itself don't count.
    const hist = new Uint32Array(256);
    for (let p = 0; p < lum.length; p++) hist[lum[p] | 0]++;
    let paper = 255;
    for (let v = 0, seen = 0; v < 256; v++) { seen += hist[v]; if (seen >= lum.length * 0.9) { paper = Math.max(60, v); break; } }
    const hi = paper * cut, lo = hi - paper * 0.2;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let p = 0, i = 0; i < d.length; i += 4, p++) {
      const a = lum[p] >= hi ? 0 : lum[p] <= lo ? 1 : (hi - lum[p]) / (hi - lo);
      if (INK) [d[i], d[i + 1], d[i + 2]] = INK;
      d[i + 3] = Math.round(a * 255);
      if (a > 0.5) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 >= 0) box = { x0, y0, x1, y1 };
  });
  if (!box) throw new Error('No signature found. Use a photo of dark ink on light paper, or choose "Light" strength.');
  const pad = Math.round(Math.max(box.x1 - box.x0, box.y1 - box.y0) * 0.06) + 2;
  const x = Math.max(0, box.x0 - pad), y = Math.max(0, box.y0 - pad);
  const w = Math.min(c.width, box.x1 + pad + 1) - x, h = Math.min(c.height, box.y1 + pad + 1) - y;
  const type = background === 'white' ? TYPES.jpg : TYPES.png;
  const cropped = canvas(w, h), cx = cropped.getContext('2d');
  if (type === TYPES.jpg) { cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h); }
  cx.drawImage(c, x, y, w, h, 0, 0, w, h);
  return out(`${base(f.name)}_signature`, await encode(cropped, type, 0.95), type);
}

const POS = { tl: [0, 0], tc: [0.5, 0], tr: [1, 0], ml: [0, 0.5], mc: [0.5, 0.5], mr: [1, 0.5], bl: [0, 1], bc: [0.5, 1], br: [1, 1] };

export async function addText(f, { text = '', size = 6, color = '#ffffff', position = 'br', opacity = '0.8', shadow = true }) {
  if (!String(text).trim()) throw new Error('Type the text to add');
  const bmp = await decode(f), type = ownType(f), [w, h] = capArea(bmp.width, bmp.height);
  const c = scaled(bmp, w, h, flatBg(type)), x = c.getContext('2d');
  bmp.close();
  const px = Math.max(8, Math.round((Math.min(c.width, c.height) * (+size || 6)) / 100)), m = px * 0.8;
  x.font = `600 ${px}px system-ui, sans-serif`;
  x.globalAlpha = +opacity || 0.8;
  const lines = String(text).split('\n'), tw = Math.max(...lines.map((l) => x.measureText(l).width)), th = lines.length * px * 1.25;
  const [ax, ay] = POS[position] || POS.br;
  const left = m + ax * (c.width - 2 * m - tw), top = m + ay * (c.height - 2 * m - th);
  x.textBaseline = 'top';
  x.textAlign = ax === 0 ? 'left' : ax === 1 ? 'right' : 'center';
  const tx = ax === 0 ? left : ax === 1 ? left + tw : left + tw / 2;
  if (shadow) { x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = px / 6; x.shadowOffsetY = px / 16; }
  x.fillStyle = color;
  lines.forEach((l, i) => x.fillText(l, tx, top + i * px * 1.25));
  return out(`${base(f.name)}_text`, await encode(c, type, 0.92), type);
}

export async function border(f, { size = 20, color = '#ffffff' }) {
  const bmp = await decode(f), type = ownType(f), b = Math.max(1, Math.min(1000, Math.round(+size || 20)));
  const [w, h] = capArea(bmp.width + 2 * b, bmp.height + 2 * b), k = w / (bmp.width + 2 * b);
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, w, h);
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, b * k, b * k, bmp.width * k, bmp.height * k);
  bmp.close();
  return out(`${base(f.name)}_border`, await encode(c, type, 0.92), type);
}

export async function circle(f) {
  const bmp = await decode(f), s = Math.min(bmp.width, bmp.height), [d] = capArea(s, s);
  const c = canvas(d, d), x = c.getContext('2d');
  x.beginPath(); x.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2); x.clip();
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, d, d);
  bmp.close();
  return out(`${base(f.name)}_circle`, await encode(c, TYPES.png), TYPES.png);
}

// Several pictures in one: a column (same width) or a row (same height).
export async function merge(files, { direction = 'vertical', gap = 0, background = '#ffffff', format = 'jpg' }) {
  const bmps = [];
  try {
    for (const f of files) bmps.push(await decode(f));
    const vert = direction === 'vertical', g = Math.max(0, Math.min(500, +gap || 0));
    const side = Math.min(4000, Math.max(...bmps.map((b) => (vert ? b.width : b.height))));
    const parts = bmps.map((b) => (vert ? [side, (b.height * side) / b.width] : [(b.width * side) / b.height, side]));
    let W = vert ? side : parts.reduce((a, p) => a + p[0], 0) + g * (parts.length - 1);
    let H = vert ? parts.reduce((a, p) => a + p[1], 0) + g * (parts.length - 1) : side;
    const [cw] = capArea(W, H), k = cw / W;
    W *= k; H *= k;
    const type = TYPES[format], c = canvas(W, H), x = c.getContext('2d');
    if (type === TYPES.jpg || background !== 'transparent') { x.fillStyle = background === 'transparent' ? '#ffffff' : background; x.fillRect(0, 0, c.width, c.height); }
    x.imageSmoothingQuality = 'high';
    let at = 0;
    bmps.forEach((b, i) => {
      const [pw, ph] = parts[i].map((v) => v * k);
      if (vert) x.drawImage(b, 0, at, pw, ph); else x.drawImage(b, at, 0, pw, ph);
      at += (vert ? ph : pw) + g * k;
    });
    return out('merged_pdfturtle', await encode(c, type, 0.92), type);
  } finally { bmps.forEach((b) => b.close()); }
}

// Lossless when possible: only the metadata blocks are cut out. A JPEG turned by its camera tag is redrawn
// upright first, or it would show sideways once the tag is gone.
export async function removeMetadata(f) {
  const kind = sniff(f.bytes);
  if (kind && !(kind === 'jpeg' && jpegOrientation(f.bytes) !== 1)) {
    return { file: out(`${base(f.name)}_clean`, stripMetadata(f.bytes), ownType(f)), lossless: true };
  }
  const bmp = await decode(f), type = ownType(f), [w, h] = capArea(bmp.width, bmp.height);
  const c = scaled(bmp, w, h, flatBg(type));
  bmp.close();
  return { file: out(`${base(f.name)}_clean`, await encode(c, type, 0.95), type), lossless: false };
}

function flatten(c) {
  const f = canvas(c.width, c.height), x = f.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, f.width, f.height);
  x.drawImage(c, 0, 0);
  return f;
}
