// Everyday utilities: QR codes, barcodes, a QR scanner, timers, random tools, time zones and UTM links.
// compute() stays pure (Node runs it in check.mjs). Timers and the scanner add a live() widget that the
// page's abort signal stops (intervals, scheduled sounds, camera tracks).
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import * as BarcodeMod from 'jsbarcode/bin/barcodes/index.js';
import { num, pick, check, text, area, date, time, color, need, day, result, f, plural, InputError, randBelow, randUpTo53, sample } from './lib.js';

// CommonJS default export reached the same way in Node and in Vite.
const BARCODES = [BarcodeMod, BarcodeMod.default, BarcodeMod.default?.default].find((m) => m?.CODE128);

// ---------- QR codes ----------
const HEX = /^#[0-9a-f]{6}$/i;
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// The code as a module matrix (byte mode is UTF-8, so any language and emoji work).
export function qrMatrix(payload, ecl = 'M') {
  if (!payload) throw new InputError('Type what the QR code should hold.');
  try {
    const q = QRCode.create(payload, { errorCorrectionLevel: ecl });
    return { n: q.modules.size, data: q.modules.data, version: q.version };
  } catch (e) {
    if (/too big|amount of data/i.test(e.message)) throw new InputError('That is too much for one QR code. Shorten it, or pick a lower error correction level.');
    throw e;
  }
}
// One path per run of dark modules in a row: small files, sharp edges, 4-module quiet zone.
export function qrSvg({ n, data }, fg = '#000000', bg = '#ffffff', margin = 4) {
  if (!HEX.test(fg) || !HEX.test(bg)) throw new InputError('Pick colours with the colour boxes.');
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n;) {
      if (!data[y * n + x]) { x++; continue; }
      let run = 1;
      while (x + run < n && data[y * n + x + run]) run++;
      d += `M${x + margin} ${y + margin}h${run}v1h-${run}z`;
      x += run;
    }
  }
  const s = n + 2 * margin;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s * 8}" height="${s * 8}" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges"><rect width="${s}" height="${s}" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
}

// Payloads that phone cameras understand.
const wifiEsc = (s) => String(s).replace(/([\\;,:"])/g, '\\$1');
const vEsc = (s) => String(s).replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
export function qrPayload(v) {
  const t = (k) => String(v[k] ?? '').trim();
  switch (v.type) {
    case 'wifi': {
      if (!t('ssid')) throw new InputError('Enter the Wi-Fi network name.');
      if (v.security !== 'nopass' && !t('pass')) throw new InputError('Enter the Wi-Fi password, or choose "No password".');
      return `WIFI:T:${v.security === 'nopass' ? 'nopass' : v.security};S:${wifiEsc(v.ssid)};${v.security === 'nopass' ? '' : `P:${wifiEsc(v.pass)};`}${v.hidden ? 'H:true;' : ''};`;
    }
    case 'email': {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t('to'))) throw new InputError('Enter a valid email address.');
      const q = [t('subject') && `subject=${encodeURIComponent(t('subject'))}`, t('body') && `body=${encodeURIComponent(t('body'))}`].filter(Boolean).join('&');
      return `mailto:${t('to')}${q ? `?${q}` : ''}`;
    }
    case 'phone': case 'sms': {
      const p = t('phone').replace(/[^\d+]/g, '');
      if (!/^\+?\d{3,}$/.test(p)) throw new InputError('Enter a phone number (digits, with + and country code if you like).');
      return v.type === 'phone' ? `tel:${p}` : `SMSTO:${p}:${t('message')}`;
    }
    case 'vcard': {
      if (!t('name')) throw new InputError('Enter the name for the contact card.');
      const parts = t('name').split(/\s+/), last = parts.length > 1 ? parts.pop() : '';
      return ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(last)};${vEsc(parts.join(' '))};;;`, `FN:${vEsc(t('name'))}`,
        t('org') && `ORG:${vEsc(t('org'))}`, t('phone') && `TEL;TYPE=CELL:${vEsc(t('phone'))}`, t('email') && `EMAIL:${vEsc(t('email'))}`,
        t('url') && `URL:${vEsc(t('url'))}`, 'END:VCARD'].filter(Boolean).join('\n');
    }
    default: {
      const s = String(v.content ?? '');
      if (!s.trim()) throw new InputError('Type a link or some text.');
      return s;
    }
  }
}

// ---------- barcodes ----------
export const BARCODE_FORMATS = [
  ['CODE128', 'Code 128 (letters, digits, symbols)'], ['EAN13', 'EAN-13 (retail, 12 or 13 digits)'], ['UPC', 'UPC-A (US retail, 11 or 12 digits)'],
  ['EAN8', 'EAN-8 (small packs, 7 or 8 digits)'], ['CODE39', 'Code 39 (A-Z, 0-9, - . $ / + % space)'], ['ITF14', 'ITF-14 (cartons, 13 or 14 digits)'],
  ['codabar', 'Codabar (libraries, labs)'],
];
// GS1 check digit (EAN-13, EAN-8, UPC-A, ITF-14): weights 3,1,3,... from the right.
export function gs1Check(digits) {
  let s = 0;
  for (let i = 0; i < digits.length; i++) s += +digits[digits.length - 1 - i] * (i % 2 ? 1 : 3);
  return (10 - (s % 10)) % 10;
}
const GS1 = { EAN13: 13, UPC: 12, EAN8: 8, ITF14: 14 };
// Clean and check a value for a format; returns { value, check } or throws a message that says what to fix.
export function barcodeValue(format, raw) {
  let s = String(raw ?? '').trim();
  if (!s) throw new InputError('Type the value for the barcode.');
  const len = GS1[format];
  let checkDigit = null;
  if (len) {
    s = s.replace(/[\s-]/g, '');
    if (!/^\d+$/.test(s)) throw new InputError('This format takes digits only.');
    if (s.length === len - 1) { checkDigit = gs1Check(s); s += checkDigit; }
    else if (s.length === len) {
      const want = gs1Check(s.slice(0, -1));
      if (+s.at(-1) !== want) throw new InputError(`The last digit (check digit) should be ${want}, not ${s.at(-1)}. Leave it off and it is added for you.`);
      checkDigit = want;
    } else throw new InputError(`This format needs ${len - 1} digits (the check digit is added) or all ${len}.`);
  } else if (format === 'CODE128') {
    if (!/^[\x20-\x7e]+$/.test(s)) throw new InputError('Code 128 takes plain English letters, digits and symbols only (no accents or emoji).');
    if (s.length > 80) throw new InputError('Keep it to 80 characters or fewer; long barcodes are hard to scan.');
  } else if (format === 'CODE39') {
    s = s.toUpperCase();
    if (!/^[0-9A-Z\-. $/+%]+$/.test(s)) throw new InputError('Code 39 takes A-Z, 0-9, space and - . $ / + % only.');
    if (s.length > 40) throw new InputError('Keep Code 39 to 40 characters or fewer.');
  } else if (format === 'codabar') {
    s = s.toUpperCase();
    if (!/^[A-D]?[0-9\-$:/.+]+[A-D]?$/.test(s)) throw new InputError('Codabar takes digits and - $ : / . +, with optional start and stop letters A-D.');
  }
  const enc = new BARCODES[format](s, {});
  if (!enc.valid()) throw new InputError('That value does not fit this barcode format.');
  return { value: s, check: checkDigit };
}

// ---------- time zones ----------
// Offset of a zone at an instant, in minutes (Kathmandu: +345). Intl only formats instants, so the
// wall clock it shows is read back as if it were UTC.
const dtf = new Map();
function partsAt(zone, ms) {
  if (!dtf.has(zone)) {
    try {
      dtf.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short' }));
    } catch { throw new InputError(`Unknown time zone: ${zone}`); }
  }
  const p = Object.fromEntries(dtf.get(zone).formatToParts(ms).map((x) => [x.type, x.value]));
  const y = p.era === 'BC' || p.era === 'B' ? 1 - +p.year : +p.year;
  return Date.UTC(y, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
}
export const offsetAt = (zone, ms) => Math.round((partsAt(zone, ms) - Math.floor(ms / 1000) * 1000) / 60000);
// Wall clock time in a zone -> instant. Gaps (clocks jump forward) move later, like most calendars;
// overlaps (clocks go back) take the earlier time. Both are reported.
export function zonedToInstant(dateStr, timeStr, zone) {
  const d = day(dateStr, 'the date');
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || ''));
  if (!m || +m[1] > 23 || +m[2] > 59) throw new InputError('Enter a time like 09:30.');
  const wall = d * 86400000 + (+m[1] * 60 + +m[2]) * 60000;
  const offs = [...new Set([offsetAt(zone, wall - 86400000), offsetAt(zone, wall + 86400000), offsetAt(zone, wall)])];
  const fits = offs.map((o) => wall - o * 60000).filter((t) => partsAt(zone, t) === wall).sort((a, b) => a - b);
  if (fits.length) return { ms: fits[0], ambiguous: fits.length > 1 ? fits : null, gap: false };
  return { ms: wall - offsetAt(zone, wall - 86400000) * 60000, ambiguous: null, gap: true };
}
export const fmtOffset = (min) => `UTC${min < 0 ? '−' : '+'}${Math.floor(Math.abs(min) / 60)}${Math.abs(min) % 60 ? `:${String(Math.abs(min) % 60).padStart(2, '0')}` : ''}`;
const FALLBACK_ZONES = ['UTC', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Stockholm', 'Europe/Warsaw', 'Europe/Athens', 'Europe/Istanbul', 'Europe/Moscow',
  'Africa/Cairo', 'Africa/Lagos', 'Africa/Johannesburg', 'Africa/Nairobi', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Singapore',
  'Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Asia/Seoul', 'Australia/Perth', 'Australia/Adelaide', 'Australia/Sydney', 'Pacific/Auckland', 'Pacific/Honolulu', 'America/Anchorage',
  'America/Los_Angeles', 'America/Denver', 'America/Phoenix', 'America/Chicago', 'America/New_York', 'America/Toronto', 'America/Mexico_City', 'America/Bogota', 'America/Lima', 'America/Santiago',
  'America/Sao_Paulo', 'America/Argentina/Buenos_Aires', 'America/Halifax', 'America/St_Johns'];
// Chrome's list still uses some old names (Asia/Calcutta, Europe/Kiev); people search for today's names.
// Every browser accepts both spellings, so the modern one is shown and used.
export const MODERN_ZONE = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Europe/Kiev': 'Europe/Kyiv',
  'Asia/Rangoon': 'Asia/Yangon', 'Asia/Dacca': 'Asia/Dhaka', 'Asia/Thimbu': 'Asia/Thimphu', 'Asia/Ulan_Bator': 'Asia/Ulaanbaatar', 'Asia/Macao': 'Asia/Macau',
  'America/Godthab': 'America/Nuuk', 'America/Buenos_Aires': 'America/Argentina/Buenos_Aires', 'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Louisville': 'America/Kentucky/Louisville', 'Atlantic/Faeroe': 'Atlantic/Faroe', 'Africa/Asmera': 'Africa/Asmara', 'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk', 'Pacific/Enderbury': 'Pacific/Kanton', 'Asia/Chongqing': 'Asia/Shanghai', 'Etc/UTC': 'UTC', 'Etc/GMT': 'UTC' };
const modern = (z) => MODERN_ZONE[z] || z;
let ZONES;
try { ZONES = Intl.supportedValuesOf('timeZone'); } catch { ZONES = FALLBACK_ZONES; }
ZONES = [...new Set(['UTC', ...ZONES.map(modern)])];
const localZone = (() => { try { return modern(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); } catch { return 'UTC'; } })();
const zoneLabel = (z) => z.replace(/_/g, ' ').replace(/\//g, ' / ');
const ZONE_GROUPS = (() => {
  const g = new Map([['Your time zone', [['local', `Your time zone (${zoneLabel(localZone)})`]]]]);
  for (const z of ZONES) {
    const region = z.includes('/') ? z.split('/')[0] : 'Other';
    if (!g.has(region)) g.set(region, []);
    g.get(region).push([z, zoneLabel(z)]);
  }
  return [...g];
})();
const zoneOf = (z) => (z === 'local' ? localZone : z);
const WORLD = [['Los Angeles', 'America/Los_Angeles'], ['New York', 'America/New_York'], ['São Paulo', 'America/Sao_Paulo'], ['London', 'Europe/London'], ['Paris', 'Europe/Paris'],
  ['Cairo', 'Africa/Cairo'], ['Dubai', 'Asia/Dubai'], ['Mumbai', 'Asia/Kolkata'], ['Singapore', 'Asia/Singapore'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney'], ['Auckland', 'Pacific/Auckland']];

// ---------- UTM links ----------
export function utmLink(v) {
  let raw = String(v.url || '').trim();
  if (!raw) throw new InputError('Paste the link to tag.');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;
  let u;
  try { u = new URL(raw); } catch { throw new InputError('That does not look like a web address.'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new InputError('Only http and https links can carry UTM tags.');
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') throw new InputError('That does not look like a web address.');
  const tags = [['utm_source', v.source], ['utm_medium', v.medium], ['utm_campaign', v.campaign], ['utm_term', v.term], ['utm_content', v.content], ['utm_id', v.id]];
  if (!String(v.source || '').trim()) throw new InputError('Enter the campaign source (where the traffic comes from, like newsletter or facebook).');
  for (const [k, val] of tags) {
    let s = String(val || '').trim();
    if (v.lower) s = s.toLowerCase();
    if (s) u.searchParams.set(k, s); else u.searchParams.delete(k);
  }
  return u.href; // URL keeps any #fragment after the query, where it belongs
}

// ---------- timers ----------
export const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const hms = h || d ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
  return d ? `${plural(d, 'day')} ${hms}` : hms;
};
// Beeps on the audio clock, which background tabs do not throttle (setInterval can run a minute late there).
// unlock() must run inside a click (autoplay rules); schedule() returns a cancel function.
function beeper(signal) {
  let ctx = null;
  const live = new Set();
  const unlock = async () => {
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') await ctx.resume();
    } catch { ctx = null; }
  };
  const schedule = (delayMs, count = 3) => {
    if (!ctx) return () => {};
    const nodes = [];
    const t0 = ctx.currentTime + Math.max(0, delayMs) / 1000;
    for (let i = 0; i < count; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t0 + i * 0.45);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.45 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.45 + 0.3);
      o.connect(g).connect(ctx.destination); o.start(t0 + i * 0.45); o.stop(t0 + i * 0.45 + 0.32);
      nodes.push(o); live.add(o);
      o.onended = () => live.delete(o);
    }
    return () => { for (const o of nodes) { try { o.stop(); } catch { /* already stopped */ } live.delete(o); } };
  };
  signal.addEventListener('abort', () => { for (const o of live) { try { o.stop(); } catch { /* done */ } } void ctx?.close(); });
  return { unlock, schedule };
}
// Calls fn now and every 250 ms (and when the tab becomes visible again) until the page is left.
function ticker(signal, fn) {
  const id = setInterval(fn, 250);
  const vis = () => { if (!document.hidden) fn(); };
  document.addEventListener('visibilitychange', vis, { signal });
  signal.addEventListener('abort', () => clearInterval(id));
  fn();
}
// Shows the time left in the tab title while running; the router sets the next page's title after we leave.
function titled(signal) {
  const base = document.title;
  signal.addEventListener('abort', () => { if (document.title.startsWith('⏱')) document.title = base; });
  return (s) => { if (!signal.aborted) document.title = s ? `⏱ ${s} · ${base}` : base; };
}
const buzz = () => { try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ } };

function countdownLive({ host, signal, values, h }) {
  host.append(h(`<div class="timer"><p class="timer-phase" hidden></p><div class="timer-clock" role="timer" aria-live="off">0:00</div>
    <div class="kit-acts timer-acts"><button type="button" class="kit-btn kit-primary" data-a="start">Start</button>
    <button type="button" class="kit-btn" data-a="pause" hidden>Pause</button><button type="button" class="kit-btn" data-a="reset">Reset</button></div>
    <p class="timer-done" role="alert" hidden>Time is up!</p></div>`));
  const $ = (s) => host.querySelector(s);
  const face = $('.timer-clock'), done = $('.timer-done'), startB = $('[data-a=start]'), pauseB = $('[data-a=pause]');
  const sound = beeper(signal), title = titled(signal);
  let deadline = null, left = 0, cancelBeep = () => {}, ok = true;
  // Before Start the clock shows the time set in the form (live for "to a date", which moves every second).
  const preview = () => { if (!ok) return 0; try { return target(); } catch { return 0; } };
  const target = () => { // ms the next run lasts, from the current fields
    const v = values();
    if (v.mode === 'until') return untilMs(v) ?? 0;
    return durationMs(v);
  };
  const paint = () => {
    const ms = deadline ? deadline - Date.now() : left || preview();
    face.textContent = clock(ms);
    if (deadline) title(clock(ms));
    if (deadline && ms <= 0) {
      deadline = null; left = 0; title(null);
      done.hidden = false; buzz();
      startB.hidden = false; startB.textContent = 'Start'; pauseB.hidden = true;
    }
  };
  ticker(signal, paint);
  startB.onclick = async () => {
    if (!ok) return;
    await sound.unlock();
    if (!left) { try { left = target(); } catch { return; } } // the form shows what is wrong
    if (left <= 0) return;
    done.hidden = true;
    deadline = Date.now() + left;
    if (values().sound !== false) cancelBeep = sound.schedule(left);
    startB.hidden = true; pauseB.hidden = values().mode === 'until';
    paint();
  };
  pauseB.onclick = () => {
    if (!deadline) return;
    left = Math.max(0, deadline - Date.now()); deadline = null; cancelBeep(); title(null);
    startB.hidden = false; startB.textContent = 'Resume'; pauseB.hidden = true;
  };
  $('[data-a=reset]').onclick = () => {
    deadline = null; cancelBeep(); title(null); done.hidden = true;
    left = 0; paint();
    startB.hidden = false; startB.textContent = 'Start'; pauseB.hidden = true;
  };
  return {
    update(v, valid) { // field changes show on the clock only while it is not running
      ok = valid; startB.disabled = !valid;
      if (!deadline && !left) paint();
    },
  };
}
function durationMs(v) {
  const hrs = need(v.h, 'the hours', { min: 0, int: true, optional: true }), min = need(v.m, 'the minutes', { min: 0, int: true, optional: true });
  const sec = need(v.s, 'the seconds', { min: 0, int: true, optional: true });
  const ms = ((hrs * 60 + min) * 60 + sec) * 1000;
  if (ms <= 0) throw new InputError('Set a time of at least 1 second.');
  if (ms > 100 * 3600000) throw new InputError('Keep the timer under 100 hours.');
  return ms;
}
function untilMs(v) {
  const d = day(v.date, 'the date'), m = /^(\d{1,2}):(\d{2})$/.exec(String(v.at || ''));
  if (!m) throw new InputError('Enter the time, like 17:00.');
  const [y, mo, dd] = new Date(d * 86400000).toISOString().slice(0, 10).split('-').map(Number);
  const at = new Date(y, mo - 1, dd, +m[1], +m[2]).getTime(); // the reader's own time zone
  const ms = at - Date.now();
  if (ms <= 0) throw new InputError('That date and time has already passed.');
  if (ms > 3660 * 86400000) throw new InputError('Pick a date within the next ten years.');
  return ms;
}

function pomodoroLive({ host, signal, values, h }) {
  host.append(h(`<div class="timer"><p class="timer-phase">Focus</p><div class="timer-clock" role="timer" aria-live="off">25:00</div>
    <div class="kit-acts timer-acts"><button type="button" class="kit-btn kit-primary" data-a="start">Start</button>
    <button type="button" class="kit-btn" data-a="pause" hidden>Pause</button><button type="button" class="kit-btn" data-a="skip">Skip</button>
    <button type="button" class="kit-btn" data-a="reset">Reset</button></div><p class="timer-count muted">Focus blocks done: 0</p>
    <p class="timer-done" role="status" aria-live="polite"></p></div>`));
  const $ = (s) => host.querySelector(s);
  const face = $('.timer-clock'), phaseEl = $('.timer-phase'), countEl = $('.timer-count'), msg = $('.timer-done'), startB = $('[data-a=start]'), pauseB = $('[data-a=pause]');
  const sound = beeper(signal), title = titled(signal);
  const NAMES = { work: 'Focus', short: 'Short break', long: 'Long break' };
  let phase = 'work', done = 0, deadline = null, left = 0, cancelBeep = () => {}, ok = true;
  const lengthOf = (p) => { const v = values(); return need(v[p], 'the minutes', { gt: 0, max: 600 }) * 60000; };
  const nextPhase = () => {
    if (phase === 'work') { done++; phase = done % Math.max(1, Math.round(+values().every || 4)) === 0 ? 'long' : 'short'; } else phase = 'work';
    phaseEl.textContent = NAMES[phase]; countEl.textContent = `Focus blocks done: ${done}`;
    msg.textContent = phase === 'work' ? 'Break over: time to focus.' : `Nice work. ${NAMES[phase]} now.`;
  };
  const armBeep = () => { cancelBeep(); if (values().sound !== false && deadline) cancelBeep = sound.schedule(deadline - Date.now(), 2); };
  const paint = () => {
    // A slow tick (background tab) may have missed several ends: step through them from the deadlines.
    while (deadline && deadline <= Date.now()) {
      const ended = deadline;
      nextPhase(); buzz();
      if (values().auto) { deadline = ended + lengthOf(phase); armBeep(); } else { deadline = null; left = lengthOf(phase); startB.hidden = false; startB.textContent = 'Start'; pauseB.hidden = true; title(null); }
    }
    const ms = deadline ? deadline - Date.now() : left;
    face.textContent = clock(ms);
    if (deadline) title(`${clock(ms)} ${NAMES[phase]}`);
  };
  left = 25 * 60000;
  ticker(signal, paint);
  startB.onclick = async () => {
    if (!ok) return;
    await sound.unlock();
    if (!left) left = lengthOf(phase);
    deadline = Date.now() + left; left = 0; msg.textContent = '';
    armBeep();
    startB.hidden = true; pauseB.hidden = false; paint();
  };
  pauseB.onclick = () => {
    if (!deadline) return;
    left = Math.max(0, deadline - Date.now()); deadline = null; cancelBeep(); title(null);
    startB.hidden = false; startB.textContent = 'Resume'; pauseB.hidden = true;
  };
  $('[data-a=skip]').onclick = () => {
    const running = !!deadline;
    cancelBeep(); nextPhase(); msg.textContent = '';
    if (running) { deadline = Date.now() + lengthOf(phase); armBeep(); } else left = lengthOf(phase);
    paint();
  };
  $('[data-a=reset]').onclick = () => {
    cancelBeep(); deadline = null; phase = 'work'; done = 0; msg.textContent = ''; title(null);
    phaseEl.textContent = NAMES.work; countEl.textContent = 'Focus blocks done: 0';
    left = ok ? lengthOf('work') : 0; face.textContent = clock(left);
    startB.hidden = false; startB.textContent = 'Start'; pauseB.hidden = true;
  };
  return {
    update(v, valid) {
      ok = valid; startB.disabled = !valid;
      if (!deadline && valid && startB.textContent === 'Start') { left = lengthOf(phase); face.textContent = clock(left); }
    },
  };
}

// ---------- QR scanner ----------
// Reads a QR code from an image (file, paste) or the camera. The camera stops on a result, on Stop, when the
// tab is hidden, and when the page is left (abort signal), so the camera light never stays on.
function scannerLive({ host, signal, h }) {
  host.append(h(`<div class="scan">
    <div class="kit-acts scan-acts"><button type="button" class="kit-btn kit-primary" data-a="file">Scan an image</button>
    <button type="button" class="kit-btn" data-a="cam">Use camera</button><button type="button" class="kit-btn" data-a="stop" hidden>Stop camera</button>
    <input type="file" accept="image/*" hidden></div>
    <video class="scan-video" playsinline muted autoplay hidden></video>
    <p class="scan-msg muted" role="status">Choose a photo or screenshot of a QR code, paste one (Ctrl+V), or use your camera.</p>
    <div class="scan-out" aria-live="polite"></div></div>`));
  const $ = (s) => host.querySelector(s);
  const input = $('input[type=file]'), video = $('video'), msg = $('.scan-msg'), outEl = $('.scan-out'), camB = $('[data-a=cam]'), stopB = $('[data-a=stop]');
  let stream = null, timer = 0, decoder = null;
  const jsQR = async () => (decoder ??= (await import('jsqr')).default);
  const say = (s, err = false) => { msg.textContent = s; msg.classList.toggle('err', err); msg.classList.toggle('muted', !err); };
  const stopCam = () => {
    clearTimeout(timer);
    for (const t of stream?.getTracks() || []) t.stop();
    stream = null; video.srcObject = null; video.hidden = true; stopB.hidden = true; camB.hidden = false;
  };
  signal.addEventListener('abort', stopCam);
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream) { stopCam(); say('Camera stopped while the tab was hidden. Press "Use camera" to scan again.'); } }, { signal });
  window.addEventListener('pagehide', stopCam, { signal });

  const show = (data) => {
    outEl.replaceChildren(scanResult(data, h));
    say('Found a QR code.');
  };
  // Try a moderate size first (fast), then full size up to 2400 px for small codes in big photos.
  const decodeFrom = async (src, w, hgt, sizes = [1000, 2400]) => {
    const read = await jsQR();
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    for (const max of sizes) {
      const k = Math.min(1, max / Math.max(w, hgt));
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hgt * k));
      g.drawImage(src, 0, 0, c.width, c.height);
      const r = read(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
      if (r) return r.data;
      if (k === 1) break;
    }
    return null;
  };
  const fromFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { say('That is not an image. Choose a photo or screenshot.', true); return; }
    stopCam(); say('Reading…'); outEl.replaceChildren();
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { say('This browser cannot open that image type. Try a JPG or PNG (iPhone HEIC photos: take a screenshot of them).', true); return; }
    try {
      const data = await decodeFrom(bmp, bmp.width, bmp.height);
      if (signal.aborted) return;
      if (data === null) say('No QR code found in that image. Make sure the whole code is in the picture and not blurred.', true); else show(data);
    } catch (e) { console.error('qr decode failed', e); say('Could not read that image. Try another one.', true); } finally { bmp.close?.(); }
  };
  $('[data-a=file]').onclick = () => input.click();
  input.onchange = () => { void fromFile(input.files[0]); input.value = ''; };
  document.addEventListener('paste', (e) => { const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/')); if (item) void fromFile(item.getAsFile()); }, { signal });

  camB.onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { say('This browser cannot use the camera here. Scan an image instead.', true); return; }
    outEl.replaceChildren(); say('Starting the camera…');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (signal.aborted) { for (const t of s.getTracks()) t.stop(); return; }
      stream = s; video.srcObject = s; video.hidden = false; camB.hidden = true; stopB.hidden = false;
      await video.play();
      say('Point the camera at a QR code.');
      const read = await jsQR();
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
      const scan = () => {
        if (!stream) return;
        if (video.videoWidth) {
          const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
          c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k);
          g.drawImage(video, 0, 0, c.width, c.height);
          const r = read(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
          if (r) { stopCam(); show(r.data); return; }
        }
        timer = setTimeout(scan, 200);
      };
      scan();
    } catch (e) {
      stopCam();
      say(e?.name === 'NotAllowedError' ? 'Camera access was refused. Allow it in your browser’s site settings, or scan an image instead.'
        : e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'No camera found. Scan an image instead.'
          : 'The camera could not start (another app may be using it). Scan an image instead.', true);
    }
  };
  stopB.onclick = () => { stopCam(); say('Camera stopped.'); };
}
// What a scanned code holds: links are shown (never opened by themselves), Wi-Fi details are split out.
export function describeScan(data) {
  if (/^https?:\/\//i.test(data)) { try { const u = new URL(data); return { kind: 'Link', url: u.href, host: u.hostname }; } catch { /* plain text */ } }
  if (/^WIFI:/i.test(data)) {
    const get = (k) => { const m = new RegExp(`[:;]${k}:((?:\\\\.|[^;\\\\])*)`, 'i').exec(data); return m ? m[1].replace(/\\(.)/g, '$1') : ''; };
    return { kind: 'Wi-Fi network', fields: [['Network', get('S')], ['Password', get('P') || '(none)'], ['Security', get('T') || 'none']] };
  }
  if (/^mailto:/i.test(data)) return { kind: 'Email' };
  if (/^tel:/i.test(data)) return { kind: 'Phone number' };
  if (/^SMSTO:/i.test(data)) return { kind: 'Text message' };
  if (/^BEGIN:VCARD/i.test(data)) return { kind: 'Contact card' };
  return { kind: 'Text' };
}
function scanResult(data, h) {
  const d = describeScan(data);
  const el = h('<div class="kit-res"><div class="kit-main"><span></span><output class="scan-text"></output></div></div>');
  el.querySelector('span').textContent = d.kind;
  el.querySelector('output').textContent = data;
  if (d.fields) { const dl = h('<dl class="kit-list"></dl>'); for (const [k, x] of d.fields) { const row = h('<div><dt></dt><dd></dd></div>'); row.querySelector('dt').textContent = k; row.querySelector('dd').textContent = x; dl.append(row); } el.append(dl); }
  const acts = h('<div class="kit-acts"></div>');
  if (d.url) {
    const a = h('<a class="kit-btn" target="_blank" rel="noopener noreferrer nofollow"></a>');
    a.href = d.url; a.textContent = `Open ${d.host}`;
    acts.append(a);
    el.append(h('<p class="kit-note">Check the address before you open it: QR codes can point anywhere.</p>'));
  }
  const copy = h('<button type="button" class="kit-btn">Copy text</button>');
  copy.onclick = async () => { try { await navigator.clipboard.writeText(data); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select the text to copy'; } };
  acts.append(copy);
  el.append(acts);
  return el;
}

// ---------- random ----------
const COLOR_STYLES = { any: [0, 100, 15, 85], pastel: [45, 85, 75, 88], vivid: [75, 100, 45, 58], dark: [40, 90, 15, 32], muted: [10, 35, 35, 65] };
export function hslToHex(hh, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + hh / 30) % 12, a = s * Math.min(l, 1 - l);
  const c = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `#${[c(0), c(8), c(4)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const listOf = (s) => String(s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

export const TOOLS = {
  'qr-generator': {
    fields: [pick('type', 'What the code holds', [['text', 'Link or text'], ['wifi', 'Wi-Fi network'], ['email', 'Email'], ['phone', 'Phone number'], ['sms', 'Text message (SMS)'], ['vcard', 'Contact card']]),
      area('content', 'Link or text', 'https://pdfturtle.com', { rows: 3, when: { type: 'text' } }),
      text('ssid', 'Network name (SSID)', '', { when: { type: 'wifi' } }), text('pass', 'Password', '', { when: { type: 'wifi' } }),
      pick('security', 'Security', [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP (old)'], ['nopass', 'No password']], 'WPA', { when: { type: 'wifi' } }),
      check('hidden', 'Hidden network', false, { when: { type: 'wifi' } }),
      text('to', 'Email address', '', { when: { type: 'email' } }), text('subject', 'Subject', '', { when: { type: 'email' } }), area('body', 'Message', '', { rows: 3, when: { type: 'email' } }),
      text('name', 'Full name', '', { when: { type: 'vcard' } }), text('org', 'Company', '', { when: { type: 'vcard' } }),
      text('phone', 'Phone number', '', { when: { type: ['phone', 'sms', 'vcard'] } }),
      area('message', 'Message', '', { rows: 3, when: { type: 'sms' } }),
      text('email', 'Email', '', { when: { type: 'vcard' } }), text('url', 'Website', '', { when: { type: 'vcard' } }),
      pick('ecl', 'Error correction', [['L', 'Low (7%): smallest code'], ['M', 'Medium (15%)'], ['Q', 'Quartile (25%)'], ['H', 'High (30%): for printing or a logo on top']], 'M'),
      color('fg', 'Code colour', '#000000'), color('bg', 'Background', '#ffffff'),
      pick('png', 'PNG size', [['512', '512 px'], ['1024', '1024 px'], ['2048', '2048 px (print)']], '1024')],
    compute(v) {
      const payload = qrPayload(v);
      const m = qrMatrix(payload, v.ecl);
      const fg = String(v.fg || '#000000'), bg = String(v.bg || '#ffffff');
      const svg = qrSvg(m, fg, bg);
      const c = contrast(fg, bg);
      const notes = [];
      if (c < 3) notes.push('The colours are too close: many phones will not read this code. Use a dark code on a light background.');
      else if (lum(fg) > lum(bg)) notes.push('A light code on a dark background: some older scanner apps cannot read inverted codes.');
      notes.push('Test the code with your phone before you print it.');
      const kind = { text: /^https?:\/\//i.test(payload.trim()) ? 'Link' : 'Text', wifi: 'Wi-Fi network', email: 'Email', phone: 'Phone number', sms: 'Text message', vcard: 'Contact card' }[v.type] || 'Text';
      return result([['QR code for', kind], ['Size', `${m.n} × ${m.n} modules (version ${m.version})`], ['Characters', f([...payload].length, 0)]], {
        image: { svg, name: 'qr-code', alt: `QR code: ${kind}`, png: +v.png || 1024 }, text: payload, note: notes.join(' '),
      });
    },
    content: {
      steps: ['Choose what the code should hold: a link or text, Wi-Fi details, an email, a phone number, a text message or a contact card.', 'Fill in the details; the code updates as you type.', 'Pick colours and the error correction level if you like.', 'Download it as PNG for documents and screens, or SVG for print at any size.'],
      about: ['Codes are made in your browser and never expire: there is no tracking link in between, so the code works for as long as the link or details inside it do.',
        'A Wi-Fi code lets guests join by pointing their camera at it, without typing the password. Higher error correction makes the code bigger but lets it survive scratches, folds or a small logo on top.',
        'Text in any language and emoji are stored as UTF-8, which every modern phone reads.'],
    },
  },

  'barcode-generator': {
    fields: [pick('format', 'Barcode type', BARCODE_FORMATS), text('value', 'Value', 'PDFTURTLE-2026'),
      num('height', 'Bar height (px)', 90, { min: 20, max: 300, step: 1 }), check('label', 'Show the text under the bars', true)],
    compute(v) {
      const { value, check: cd } = barcodeValue(v.format, v.value);
      const height = need(v.height, 'the bar height', { min: 20, max: 300 });
      const name = BARCODE_FORMATS.find(([k]) => k === v.format)?.[1].split(' (')[0] || v.format;
      const items = [['Barcode', value], ['Type', name]];
      if (cd !== null) items.push(['Check digit', String(cd)]);
      return result(items, {
        image: {
          // JsBarcode draws into an <svg> element (browser only); its text is set as text, never as markup.
          svg: () => {
            const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            JsBarcode(el, value, { format: v.format, height, displayValue: !!v.label, margin: 12, background: '#ffffff', lineColor: '#000000', font: 'monospace', fontSize: 18, flat: false });
            return new XMLSerializer().serializeToString(el);
          },
          name: `barcode-${value.replace(/[^\w-]+/g, '-').slice(0, 40)}`, alt: `${name} barcode: ${value}`, png: 1200,
        },
        text: value, note: 'Print at full size or larger, with white space on both sides, and test it with a scanner before printing many.',
      });
    },
    content: {
      steps: ['Pick the barcode type your shop, warehouse or system expects.', 'Type the value. For EAN-13, UPC-A, EAN-8 and ITF-14 you can leave off the last digit: the check digit is worked out for you.', 'Download PNG for labels and documents or SVG for print at any size.'],
      about: ['Code 128 holds any short text and is the usual choice for shipping labels and asset tags. EAN-13 and UPC-A are the codes on retail products; real product numbers come from GS1, so use your own numbers only inside your own shop or stock system.',
        'If you type a full EAN or UPC number and the last digit is wrong, you will be told the correct one, which catches most typing mistakes.'],
    },
  },

  'qr-scanner': {
    fields: [],
    live: scannerLive,
    content: {
      steps: ['Choose a photo or screenshot with a QR code, or paste one with Ctrl+V.', 'Or press "Use camera" and point it at the code (your browser asks for permission first).', 'Read the text, copy it, or open the link after checking where it goes.'],
      about: ['Everything happens on your device: the image and the camera picture are never uploaded. The camera turns off as soon as a code is found, when you leave the page, or when you switch tabs.',
        'Links are not opened automatically. QR codes can point anywhere, including fake login pages, so look at the address first. Wi-Fi codes show the network name and password so you can type them on a laptop.'],
    },
  },

  'countdown-timer': {
    fields: [pick('mode', 'Count down', [['time', 'A length of time'], ['until', 'To a date and time']]),
      num('h', 'Hours', 0, { min: 0, step: 1, when: { mode: 'time' } }), num('m', 'Minutes', 5, { min: 0, step: 1, when: { mode: 'time' } }), num('s', 'Seconds', 0, { min: 0, step: 1, when: { mode: 'time' } }),
      date('date', 'Date', 'today', { when: { mode: 'until' } }), time('at', 'Time', '23:59', { when: { mode: 'until' } }), check('sound', 'Beep at the end', true)],
    live: countdownLive,
    compute(v) {
      const ms = v.mode === 'until' ? untilMs(v) : durationMs(v);
      const ends = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(Date.now() + ms);
      return result([['Timer', clock(ms)], [v.mode === 'until' ? 'Ends' : 'Ends if started now', ends]]);
    },
    content: {
      steps: ['Set a length of time, or choose "To a date and time" for an event countdown.', 'Press Start. The time left also shows in the tab title.', 'A beep (and a vibration on phones) tells you when time is up. Pause, resume or reset at any time.'],
      about: ['The timer keeps exact time from the clock rather than counting ticks, so it stays right in a background tab, and the beep is scheduled on the sound card\'s own clock so it is not late either.',
        'Keep the tab open: closing it stops the timer.'],
    },
  },

  'pomodoro-timer': {
    fields: [num('work', 'Focus (minutes)', 25, { min: 1, max: 600, step: 1 }), num('short', 'Short break (minutes)', 5, { min: 1, max: 600, step: 1 }),
      num('long', 'Long break (minutes)', 15, { min: 1, max: 600, step: 1 }), num('every', 'Long break after this many focus blocks', 4, { min: 1, max: 12, step: 1 }),
      check('auto', 'Start the next block by itself', true), check('sound', 'Beep at the end of each block', true)],
    live: pomodoroLive,
    compute(v) {
      const w = need(v.work, 'the focus minutes', { gt: 0, max: 600 }), s = need(v.short, 'the short break', { gt: 0, max: 600 });
      const l = need(v.long, 'the long break', { gt: 0, max: 600 }), n = need(v.every, 'the number of focus blocks', { min: 1, max: 12, int: true });
      const cycle = n * w + (n - 1) * s + l;
      return result([['One full cycle', clock(cycle * 60000)], ['Focus time per cycle', clock(n * w * 60000)], ['Blocks', `${n} × ${f(w)} min focus, ${n - 1} × ${f(s)} min break, then ${f(l)} min`]]);
    },
    content: {
      steps: ['Keep the classic 25 / 5 / 15 minutes or set your own.', 'Press Start and work on one thing until the beep.', 'Take the break; after every few focus blocks comes a longer break. Skip or reset whenever you need to.'],
      about: ['The Pomodoro technique splits work into short, timed blocks with breaks in between, which makes it easier to start and to keep going.',
        'Times are kept from the clock, so a background tab stays accurate, and the tab title shows the time left.'],
    },
  },

  'random-number': {
    fields: [num('min', 'From', 1, { step: 1 }), num('max', 'To', 100, { step: 1 }), num('count', 'How many', 1, { min: 1, max: 10000, step: 1 }),
      check('unique', 'No repeats', false), check('sort', 'Sort the results', false)],
    compute(v) {
      const lo = need(v.min, 'the lowest number', { int: true, min: -(2 ** 52), max: 2 ** 52 }), hi = need(v.max, 'the highest number', { int: true, min: -(2 ** 52), max: 2 ** 52 });
      if (hi < lo) throw new InputError('"To" must be at least "From".');
      const n = need(v.count, 'how many numbers', { min: 1, max: 10000, int: true }), span = hi - lo + 1;
      let out;
      if (v.unique) {
        if (n > span) throw new InputError(`There are only ${f(span, 0)} different numbers between ${f(lo, 0)} and ${f(hi, 0)}.`);
        if (span <= 100000) out = sample(Array.from({ length: span }, (_, i) => lo + i), n);
        else { const seen = new Set(); while (seen.size < n) seen.add(lo + randUpTo53(span)); out = sample([...seen]); }
      } else out = Array.from({ length: n }, () => lo + randUpTo53(span));
      if (v.sort) out.sort((a, b) => a - b);
      const shown = out.slice(0, 200).map((x) => f(x, 0)).join(', ') + (out.length > 200 ? ` … (${f(out.length - 200, 0)} more, use Copy)` : '');
      return result([[n === 1 ? 'Your number' : 'Your numbers', shown], ['Range', `${f(lo, 0)} to ${f(hi, 0)} (${f(span, 0)} possible)`]], { text: out.join('\n'), again: 'Generate again' });
    },
    content: {
      steps: ['Set the lowest and highest number (both can come up).', 'Choose how many, and tick "No repeats" for a draw where each number comes up once.', 'Press "Generate again" for a new draw.'],
      about: ['Numbers come from your browser\'s cryptographic random generator, the same one used for passwords, and every number in the range is exactly as likely as any other (no "modulo bias").',
        'For a raffle with names instead of numbers, use the random name picker.'],
    },
  },

  'random-picker': {
    fields: [area('list', 'Names or items, one per line', 'Alice\nBob\nCharlie\nDiana\nEthan\nFatima', { rows: 7 }),
      pick('mode', 'What to do', [['pick', 'Pick winners'], ['shuffle', 'Shuffle the whole list'], ['teams', 'Split into teams']]),
      num('count', 'How many winners', 1, { min: 1, step: 1, when: { mode: 'pick' } }), num('teams', 'Number of teams', 2, { min: 2, step: 1, when: { mode: 'teams' } }),
      check('dedupe', 'Remove duplicate lines', true)],
    compute(v) {
      let items = listOf(v.list);
      if (v.dedupe) items = [...new Set(items)];
      if (items.length < 2) throw new InputError('Add at least two names or items, one per line.');
      if (items.length > 100000) throw new InputError('Keep the list under 100,000 lines.');
      if (v.mode === 'shuffle') {
        const s = sample(items);
        return result([['New order', s.slice(0, 50).join(', ') + (s.length > 50 ? '…' : '')], ['Items', f(s.length, 0)]], { text: s.join('\n'), table: { head: ['#', 'Item'], rows: s.map((x, i) => [String(i + 1), x]) }, again: 'Shuffle again' });
      }
      if (v.mode === 'teams') {
        const k = need(v.teams, 'the number of teams', { min: 2, max: items.length, int: true });
        const teams = Array.from({ length: k }, () => []);
        sample(items).forEach((x, i) => teams[i % k].push(x)); // sizes differ by at most one
        return result([['Teams', `${k} teams of ${Math.floor(items.length / k)}${items.length % k ? `–${Math.ceil(items.length / k)}` : ''}`], ...teams.map((tm, i) => [`Team ${i + 1}`, tm.join(', ')])],
          { text: teams.map((tm, i) => `Team ${i + 1}: ${tm.join(', ')}`).join('\n'), again: 'Make new teams' });
      }
      const n = need(v.count, 'how many winners', { min: 1, max: items.length, int: true });
      const won = sample(items, n);
      return result([[n === 1 ? 'Winner' : 'Winners', won.join(', ')], ['Picked from', plural(items.length, 'entry', 'entries')]], { text: won.join('\n'), again: 'Pick again' });
    },
    content: {
      steps: ['Paste the names or items, one per line.', 'Pick winners, shuffle the list, or split it into teams.', 'Press the button again for a new draw.'],
      about: ['Every entry has exactly the same chance: the list is shuffled with the Fisher-Yates method using your browser\'s cryptographic random numbers. Teams differ in size by at most one person.',
        'Duplicate lines are removed unless you untick the box, so someone listed twice does not get two chances by mistake. Nothing you paste is uploaded.'],
    },
  },

  'random-color': {
    fields: [num('count', 'How many colours', 6, { min: 1, max: 48, step: 1 }),
      pick('style', 'Style', [['any', 'Any'], ['pastel', 'Pastel'], ['vivid', 'Vivid'], ['dark', 'Dark'], ['muted', 'Muted']]),
      pick('format', 'Copy as', [['hex', 'HEX (#1e90ff)'], ['rgb', 'RGB (rgb(30, 144, 255))'], ['hsl', 'HSL (hsl(210 100% 56%))']])],
    compute(v) {
      const n = need(v.count, 'how many colours', { min: 1, max: 48, int: true });
      const [s0, s1, l0, l1] = COLOR_STYLES[v.style] || COLOR_STYLES.any;
      const cols = Array.from({ length: n }, () => {
        const hh = randBelow(360), s = s0 + randBelow(s1 - s0 + 1), l = l0 + randBelow(l1 - l0 + 1);
        return { hex: hslToHex(hh, s, l), hh, s, l };
      });
      const as = (c) => (v.format === 'rgb' ? `rgb(${hexToRgb(c.hex).join(', ')})` : v.format === 'hsl' ? `hsl(${c.hh} ${c.s}% ${c.l}%)` : c.hex);
      return result([[n === 1 ? 'Colour' : 'Colours', cols.map(as).join(', ')]], { swatches: cols.map((c) => c.hex), text: cols.map(as).join('\n'), again: 'New colours', note: 'Click a colour to copy its HEX code.' });
    },
    content: {
      steps: ['Choose how many colours and a style: pastel, vivid, dark or muted.', 'Click a swatch to copy its HEX code, or copy the whole list in HEX, RGB or HSL.', 'Press "New colours" until you like what you see.'],
      about: ['Colours are picked in HSL (hue, saturation, lightness), which keeps a style together: pastels stay soft and light, vivid colours stay strong.',
        'Use them for mood boards, charts, game prototypes or placeholder designs. Check text contrast before using a colour behind words.'],
    },
  },

  'timezone-converter': {
    fields: [date('date', 'Date'), time('time', 'Time', '09:00'),
      { key: 'from', label: 'From time zone', type: 'select', def: 'local', groups: ZONE_GROUPS },
      { key: 'to', label: 'To time zone', type: 'select', def: 'UTC', groups: ZONE_GROUPS.slice(1) }],
    compute(v) {
      const from = zoneOf(v.from), to = zoneOf(v.to);
      const { ms, ambiguous, gap } = zonedToInstant(v.date, v.time, from);
      const show = (zone, opts = {}) => new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', ...opts }).format(ms);
      const oFrom = offsetAt(from, ms), oTo = offsetAt(to, ms), diff = oTo - oFrom;
      const notes = [];
      if (gap) notes.push(`${v.time} does not exist in ${zoneLabel(from)} that day (the clocks jump forward), so the time just after the change is used.`);
      if (ambiguous) notes.push(`${v.time} happens twice in ${zoneLabel(from)} that day (the clocks go back); the first one is used.`);
      const diffTxt = diff === 0 ? 'Same time' : `${diff > 0 ? '+' : '−'}${Math.floor(Math.abs(diff) / 60)} h${Math.abs(diff) % 60 ? ` ${Math.abs(diff) % 60} min` : ''}`;
      const items = [[`In ${zoneLabel(to)}`, `${show(to)} (${fmtOffset(oTo)})`], ['From', `${show(from)} (${fmtOffset(oFrom)})`], ['Difference', diffTxt]];
      if (to !== 'UTC' && from !== 'UTC') items.push(['UTC', show('UTC')]);
      return result(items, {
        note: notes.join(' ') || undefined,
        table: { head: ['City', 'Local time', 'Offset'], rows: WORLD.map(([city, z]) => [city, show(z, { year: undefined }), fmtOffset(offsetAt(z, ms))]) },
      });
    },
    content: {
      steps: ['Pick the date and time, and the time zone they are in (your own is chosen for you).', 'Pick the time zone to convert to.', 'Read the converted time, the difference, and the same moment in major cities.'],
      about: ['Daylight saving time is worked out for the exact date you pick, from the time zone rules built into your browser. When a time is skipped (clocks jump forward) or happens twice (clocks go back), you are told which one is used.',
        'Time zones are listed by region and city, because a city\'s rules are what count: New York and Bogotá share an offset in winter but not in summer.'],
    },
  },

  'utm-builder': {
    fields: [text('url', 'Link to your page', 'https://example.com/landing'), text('source', 'Campaign source (utm_source)', 'newsletter'),
      text('medium', 'Campaign medium (utm_medium)', 'email'), text('campaign', 'Campaign name (utm_campaign)', 'spring_sale'),
      text('term', 'Campaign term (utm_term, optional)', ''), text('content', 'Campaign content (utm_content, optional)', ''), text('id', 'Campaign ID (utm_id, optional)', ''),
      check('lower', 'Make values lowercase', true)],
    compute(v) {
      const link = utmLink(v);
      const notes = [];
      if (link.length > 2000) notes.push('This link is over 2,000 characters; some apps cut long links. Shorten the values.');
      if (!String(v.medium || '').trim()) notes.push('Add a medium (email, social, cpc…) so the visits are grouped correctly in your analytics.');
      return result([['Tagged link', link], ['Length', `${f(link.length, 0)} characters`]], { text: link, note: notes.join(' ') || 'Analytics tools treat "Email" and "email" as different values, so keep the same spelling in every link.' });
    },
    content: {
      steps: ['Paste the page link.', 'Fill in the source, medium and campaign name; term, content and ID are optional.', 'Copy the tagged link and use it in your email, ad or post.'],
      about: ['UTM tags tell analytics tools such as Google Analytics, Matomo or Plausible where a visit came from. Source is the site or list (newsletter, facebook), medium is the kind of traffic (email, social, cpc) and campaign names the promotion.',
        'Existing parameters and any #section part of the link are kept. Spaces and special characters are encoded for you.'],
    },
  },
};
