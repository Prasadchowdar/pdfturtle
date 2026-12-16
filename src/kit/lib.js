// Shared pieces for "type in, get the result" tools (kit/*). No DOM here: the maths runs in Node for
// check.mjs and in the browser for kitview.js.

// ---------- fields ----------
// Every field: { key, label, type, def, ... }. type: number | text | textarea | select | date | time | checkbox | color.
export const num = (key, label, def, more = {}) => ({ key, label, type: 'number', def, ...more });
export const text = (key, label, def = '', more = {}) => ({ key, label, type: 'text', def, ...more });
export const area = (key, label, def = '', more = {}) => ({ key, label, type: 'textarea', def, ...more });
export const pick = (key, label, choices, def = choices[0][0], more = {}) => ({ key, label, type: 'select', def, choices, ...more });
export const date = (key, label, def = 'today', more = {}) => ({ key, label, type: 'date', def, ...more });
export const time = (key, label, def, more = {}) => ({ key, label, type: 'time', def, ...more });
export const check = (key, label, def = false, more = {}) => ({ key, label, type: 'checkbox', def, ...more });
export const color = (key, label, def, more = {}) => ({ key, label, type: 'color', def, ...more });

// ---------- reading input ----------
// A wrong or missing value throws an Error whose message is shown to the user as is.
export class InputError extends Error {}
export function need(v, label, { min = -Infinity, max = Infinity, gt, int = false, optional = false } = {}) {
  if (v === '' || v === undefined || v === null) {
    if (optional) return 0;
    throw new InputError(`Enter ${label}.`);
  }
  const x = typeof v === 'number' ? v : Number(String(v).replace(/,/g, '').trim());
  if (!Number.isFinite(x)) throw new InputError(`${cap(label)} must be a number.`);
  if (int && !Number.isInteger(x)) throw new InputError(`${cap(label)} must be a whole number.`);
  if (gt !== undefined && !(x > gt)) throw new InputError(`${cap(label)} must be more than ${gt}.`);
  if (x < min) throw new InputError(`${cap(label)} must be at least ${min}.`);
  if (x > max) throw new InputError(`${cap(label)} must be at most ${max}.`);
  return x;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// "2026-12-14" -> UTC day number (no time zones, no daylight saving surprises).
export function day(v, label) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) throw new InputError(`Enter ${label}.`);
  const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const back = new Date(d);
  if (back.getUTCMonth() !== +m[2] - 1) throw new InputError(`${cap(label)} is not a real date.`);
  return d / 86400000;
}
export const ymd = (dayNo) => new Date(dayNo * 86400000).toISOString().slice(0, 10);
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Numbers from free text: "12, 7.5 3\n-2" -> [12, 7.5, 3, -2]. Thousands separators are not supported
// (a comma separates values), so the help text says so.
export function numbers(s, label = 'numbers') {
  const parts = String(s || '').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) throw new InputError(`Enter some ${label}.`);
  return parts.map((p) => {
    const x = Number(p);
    if (!Number.isFinite(x)) throw new InputError(`"${p.slice(0, 20)}" is not a number.`);
    return x;
  });
}

// ---------- formatting (the reader's own locale: 1,234.5 or 1.234,5) ----------
const nf = new Map();
const fmtr = (min, max) => {
  const k = `${min}:${max}`;
  if (!nf.has(k)) nf.set(k, new Intl.NumberFormat(undefined, { minimumFractionDigits: min, maximumFractionDigits: max }));
  return nf.get(k);
};
// Plain number, up to `dp` decimals, trailing zeros dropped.
export const f = (x, dp = 2) => (Number.isFinite(x) ? fmtr(0, dp).format(Object.is(x, -0) ? 0 : x) : 'Too large to show');
// Money: always 2 decimals, no currency symbol (works for any currency).
export const money = (x) => (Number.isFinite(x) ? fmtr(2, 2).format(Math.abs(x) < 0.005 ? 0 : x) : 'Too large to show');
export const pct = (x, dp = 2) => (Number.isFinite(x) ? `${f(x * 100, dp)}%` : 'n/a');
export const plural = (n, one, many = `${one}s`) => `${f(n, 0)} ${n === 1 ? one : many}`;

// ---------- randomness ----------
// Uniform whole number in [0, n) from the browser's secure generator. Rejection sampling: plain
// "random % n" favours small numbers whenever 2^32 is not a multiple of n.
const buf = new Uint32Array(1);
export function randBelow(n) {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new RangeError(`randBelow(${n})`);
  const limit = 2 ** 32 - (2 ** 32 % n);
  for (;;) { crypto.getRandomValues(buf); if (buf[0] < limit) return buf[0] % n; }
}
// Uniform whole number in [0, n) for n up to 2^53 (two draws: high and low parts).
export function randUpTo53(n) {
  if (n <= 2 ** 32) return randBelow(n);
  const hiN = Math.ceil(n / 2 ** 32);
  for (;;) { const x = randBelow(hiN) * 2 ** 32 + randBelow(2 ** 32); if (x < n) return x; }
}
// Fisher-Yates: the first k of a uniformly shuffled copy (k = all: a full shuffle).
export function sample(list, k = list.length) {
  const a = [...list];
  for (let i = 0; i < k && i < a.length - 1; i++) { const j = i + randBelow(a.length - i); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, k);
}

// ---------- results ----------
// compute(values) returns { items: [[label, value], ...], table?, text?, note?, file?, image?, swatches?, again? }.
// The first item is shown large. text is a block the user can copy. file is a download:
// { name, type, data } or { name, type, make: async () => bytes } (built only when clicked).
// image: { svg: string | () => string, name, alt } shown as a picture with SVG and PNG downloads.
// swatches: ['#rrggbb', ...]. again: a button label that runs compute again (random tools).
export const result = (items, more = {}) => ({ items, ...more });

// Round half away from zero to cents, without binary-float surprises like 1.005 -> 1.00.
export const cents = (x) => Math.sign(x) * Math.round((Math.abs(x) + Number.EPSILON) * 100) / 100;

// Greatest common divisor (BigInt-safe for whole numbers).
export function gcd(a, b) {
  a = a < 0 ? -a : a; b = b < 0 ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}

// ---------- safe expression evaluator (no eval) ----------
// + - * / ^ % (modulo), ! (factorial), parentheses, unary minus, implicit nothing.
// Functions: sin cos tan asin acos atan sqrt cbrt ln log (base 10) log2 exp abs floor ceil round.
// Constants: pi, e. deg: trig functions take and return degrees.
const FN = {
  sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, abs: Math.abs,
  floor: Math.floor, ceil: Math.ceil, round: Math.round,
};
const TRIG = { sin: Math.sin, cos: Math.cos, tan: Math.tan }, ATRIG = { asin: Math.asin, acos: Math.acos, atan: Math.atan };
export function factorial(n) {
  if (!Number.isInteger(n) || n < 0) throw new InputError('Factorial (!) needs a whole number of 0 or more.');
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}
export function evaluate(src, { deg = false } = {}) {
  const s = String(src).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi');
  if (s.length > 500) throw new InputError('That expression is too long.');
  let i = 0;
  const ws = () => { while (s[i] === ' ') i++; };
  const fail = () => { throw new InputError(i >= s.length ? 'The expression ends too early.' : `Could not read the expression at "${s.slice(i, i + 10)}".`); };
  const toRad = (x) => (deg ? (x * Math.PI) / 180 : x), fromRad = (x) => (deg ? (x * 180) / Math.PI : x);
  function primary() {
    ws();
    if (s[i] === '(') { i++; const v = expr(); ws(); if (s[i] !== ')') fail(); i++; return v; }
    const n = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (n) { i += n[0].length; return Number(n[0]); }
    const w = /^[a-z]+\d?/i.exec(s.slice(i));
    if (!w) fail();
    const name = w[0].toLowerCase();
    i += w[0].length;
    if (name === 'pi') return Math.PI;
    if (name === 'e') return Math.E;
    const own = (o) => (Object.hasOwn(o, name) ? o[name] : undefined); // never 'constructor', 'toString', '__proto__'
    const fn = own(FN) || own(TRIG) || own(ATRIG);
    if (!fn) { i -= w[0].length; throw new InputError(`Unknown name "${w[0]}".`); }
    ws();
    const arg = s[i] === '(' ? primary() : unary();
    if (own(TRIG)) {
      const r = fn(toRad(arg));
      return Math.abs(r) < 1e-12 ? 0 : (deg && name === 'tan' && Math.abs(((arg % 180) + 180) % 180 - 90) < 1e-9 ? NaN : r);
    }
    return own(ATRIG) ? fromRad(fn(arg)) : fn(arg);
  }
  function postfix() {
    let v = primary();
    for (ws(); s[i] === '!'; ws()) { i++; v = factorial(v); }
    return v;
  }
  function power() {
    const b = postfix();
    ws();
    if (s[i] === '^' || (s[i] === '*' && s[i + 1] === '*')) { i += s[i] === '^' ? 1 : 2; return b ** unary(); } // right-assoc
    return b;
  }
  function unary() {
    ws();
    if (s[i] === '-') { i++; return -unary(); }
    if (s[i] === '+') { i++; return unary(); }
    return power();
  }
  function term() {
    let v = unary();
    for (;;) {
      ws();
      const op = s[i];
      if (op === '*' && s[i + 1] !== '*') { i++; v *= unary(); } else if (op === '/') { i++; v /= unary(); } else if (op === '%') { i++; v %= unary(); } else return v;
    }
  }
  function expr() {
    let v = term();
    for (;;) {
      ws();
      if (s[i] === '+') { i++; v += term(); } else if (s[i] === '-') { i++; v -= term(); } else return v;
    }
  }
  if (!s.trim()) throw new InputError('Type a calculation, like 2 + 3 * 4.');
  const v = expr();
  ws();
  if (i < s.length) fail();
  return v;
}
