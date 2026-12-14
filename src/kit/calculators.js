// Calculators & converters. Pure maths (exported for check.mjs) + fields + page text.
import { num, text, area, pick, date, time, check, need, day, ymd, numbers, result, f, plural, gcd, evaluate, InputError } from './lib.js';

// ---------- maths ----------
// Fractions as [numerator, denominator] in lowest terms, denominator > 0.
export function frac(n, d) {
  if (d === 0) throw new InputError('A fraction cannot have 0 at the bottom.');
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new InputError('Those numbers are too large.');
  const g = gcd(n, d) || 1, s = d < 0 ? -1 : 1;
  return [(s * n) / g, (s * d) / g];
}
// "3/4", "-1 1/2", "2", "0.75" -> fraction
export function parseFrac(s, label) {
  const t = String(s || '').trim();
  let m;
  if ((m = /^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(t))) { const sg = m[1] ? -1 : 1; return frac(sg * (+m[2] * +m[4] + +m[3]), +m[4]); }
  if ((m = /^(-?\d+)\s*\/\s*(-?\d+)$/.exec(t))) return frac(+m[1], +m[2]);
  if ((m = /^(-?)(\d*)\.(\d+)$/.exec(t)) && m[3].length <= 9) { const k = 10 ** m[3].length; return frac((m[1] ? -1 : 1) * (+(m[2] || 0) * k + +m[3]), k); }
  if (/^-?\d+$/.test(t)) return frac(+t, 1);
  throw new InputError(`Enter ${label} as a fraction like 3/4, a mixed number like 1 1/2, or a decimal.`);
}
export function fracOp([a, b], op, [c, d]) {
  if (op === '+') return frac(a * d + c * b, b * d);
  if (op === '-') return frac(a * d - c * b, b * d);
  if (op === '*') return frac(a * c, b * d);
  if (c === 0) throw new InputError('You cannot divide by zero.');
  return frac(a * d, b * c);
}
export const mixed = ([n, d]) => (d === 1 ? `${n}` : Math.abs(n) < d ? `${n}/${d}` : `${n < 0 ? '-' : ''}${Math.floor(Math.abs(n) / d)} ${Math.abs(n) % d}/${d}`);

export function lcm(list) { return list.reduce((a, b) => (a === 0n || b === 0n ? 0n : (a / gcd(a, b)) * b)); }
export function factorize(n) {
  const out = [];
  for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) while (n % p === 0) { out.push(p); n /= p; }
  if (n > 1) out.push(n);
  return out;
}
export function quadratic(a, b, c) {
  if (a === 0) {
    if (b === 0) throw new InputError(c === 0 ? 'Every x is a solution (0 = 0).' : 'There is no solution: the equation says a non-zero number equals 0.');
    return { linear: true, roots: [-c / b] };
  }
  const D = b * b - 4 * a * c, vx = -b / (2 * a);
  if (D >= 0) {
    // stable form: avoid subtracting two nearly equal numbers
    const q = -0.5 * (b + Math.sign(b || 1) * Math.sqrt(D));
    const r = [q / a, q === 0 ? 0 : c / q].sort((x, y) => x - y);
    return { D, roots: r, vertex: [vx, a * vx * vx + b * vx + c] };
  }
  return { D, complex: [vx, Math.sqrt(-D) / (2 * Math.abs(a))], vertex: [vx, a * vx * vx + b * vx + c] };
}
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
export function toRoman(n) {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new InputError('Roman numerals go from 1 to 3999.');
  let s = '';
  for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; }
  return s;
}
export function fromRoman(s) {
  const t = s.toUpperCase();
  if (!/^[MDCLXVI]+$/.test(t)) throw new InputError('Use only the letters M, D, C, L, X, V and I, or type a number.');
  let n = 0;
  for (let i = 0; i < t.length; i++) {
    const v = ROMAN.find(([, r]) => r === t[i])[0], next = ROMAN.find(([, r]) => r === t[i + 1])?.[0] || 0;
    n += v < next ? -v : v;
  }
  if (n < 1 || n > 3999 || toRoman(n) !== t) throw new InputError(`"${s}" is not a correctly written Roman numeral${n >= 1 && n <= 3999 ? ` (did you mean ${toRoman(n)}?)` : ''}.`);
  return n;
}
// Percentile by linear interpolation between closest ranks (the spreadsheet PERCENTILE.INC method).
export function percentile(sorted, p) {
  const h = (sorted.length - 1) * p, lo = Math.floor(h);
  return sorted[lo] + (h - lo) * ((sorted[lo + 1] ?? sorted[lo]) - sorted[lo]);
}
export function stats(xs) {
  const s = [...xs].sort((a, b) => a - b), n = s.length, mean = s.reduce((a, b) => a + b, 0) / n;
  const ss = s.reduce((a, b) => a + (b - mean) ** 2, 0);
  const counts = new Map();
  for (const x of s) counts.set(x, (counts.get(x) || 0) + 1);
  const top = Math.max(...counts.values());
  return { n, sum: s.reduce((a, b) => a + b, 0), mean, median: percentile(s, 0.5), min: s[0], max: s[n - 1], sorted: s,
    modes: top > 1 ? [...counts].filter(([, c]) => c === top).map(([x]) => x) : [], varP: ss / n, varS: n > 1 ? ss / (n - 1) : NaN };
}
// Calendar difference: whole years, months and days from a to b (day numbers, a <= b).
const parts = (d) => { const x = new Date(d * 86400000); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; };
const daysIn = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export function addMonths(d, k) {
  const [y, m, dd] = parts(d), t = new Date(Date.UTC(y, m + k, 1));
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(dd, daysIn(t.getUTCFullYear(), t.getUTCMonth()))) / 86400000;
}
export function ymdDiff(a, b) {
  const [y1, m1, d1] = parts(a), [y2, m2, d2] = parts(b);
  let months = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1 && addMonths(a, months) > b) months--;
  if (addMonths(a, months) > b) months--;
  return { years: Math.floor(months / 12), months: months % 12, days: b - addMonths(a, months) };
}
// Monday to Friday between a (inclusive) and b (exclusive).
export function workingDays(a, b) {
  let n = 0;
  const full = Math.floor((b - a) / 7);
  n += full * 5;
  for (let d = a + full * 7; d < b; d++) { const w = new Date(d * 86400000).getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
export function addWorkingDays(a, k) {
  let d = a, left = Math.abs(k);
  const step = k < 0 ? -1 : 1;
  while (left > 0) { d += step; const w = new Date(d * 86400000).getUTCDay(); if (w !== 0 && w !== 6) left--; }
  return d;
}
export function isoWeek(d) {
  const w = (new Date(d * 86400000).getUTCDay() + 6) % 7; // Monday = 0
  const th = d - w + 3, y = new Date(th * 86400000).getUTCFullYear();
  return [y, 1 + Math.floor((th - Date.UTC(y, 0, 1) / 86400000) / 7)];
}
// "1:30", "1:02:03", "2h 15m", "45m", "90s", "-0:20" -> seconds
export function parseDuration(s) {
  const t = s.trim().toLowerCase();
  const sign = t.startsWith('-') ? -1 : 1, b = t.replace(/^[-+]/, '').trim();
  let m;
  if ((m = /^(\d+):([0-5]?\d)(?::([0-5]?\d))?$/.exec(b))) return sign * (+m[1] * 3600 + +m[2] * 60 + +(m[3] || 0));
  if ((m = /^(?:(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:utes?|s)?)?)?\s*(?:(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?|s)?)?)?$/.exec(b)) && (m[1] || m[2] || m[3])) {
    return sign * Math.round(+(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0));
  }
  throw new InputError(`Could not read "${s.trim().slice(0, 20)}". Use 1:30, 1:30:15 or 1h 30m.`);
}
export const hms = (sec) => { const s = Math.abs(Math.round(sec)); return `${sec < 0 ? '-' : ''}${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
export const bmr = (sex, kg, cm, age) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161); // Mifflin-St Jeor

// Units: factor to the base unit of the group. Temperature is converted by formula.
export const UNITS = {
  Length: { mm: ['millimetre', 0.001], cm: ['centimetre', 0.01], m: ['metre', 1], km: ['kilometre', 1000], in: ['inch', 0.0254], ft: ['foot', 0.3048], yd: ['yard', 0.9144], mi: ['mile', 1609.344], nmi: ['nautical mile', 1852] },
  Weight: { mg: ['milligram', 1e-6], g: ['gram', 0.001], kg: ['kilogram', 1], t: ['tonne', 1000], oz: ['ounce', 0.028349523125], lb: ['pound', 0.45359237], st: ['stone', 6.35029318] },
  Temperature: { c: ['°C Celsius'], f: ['°F Fahrenheit'], k: ['K Kelvin'] },
  Volume: { ml: ['millilitre', 0.001], l: ['litre', 1], m3: ['cubic metre', 1000], tsp: ['US teaspoon', 0.00492892159375], tbsp: ['US tablespoon', 0.01478676478125], floz: ['US fluid ounce', 0.0295735295625],
    cup: ['US cup', 0.2365882365], pt: ['US pint', 0.473176473], qt: ['US quart', 0.946352946], gal: ['US gallon', 3.785411784], ukfloz: ['UK fluid ounce', 0.0284130625], ukpt: ['UK pint', 0.56826125], ukgal: ['UK gallon', 4.54609] },
  Area: { mm2: ['square millimetre', 1e-6], cm2: ['square centimetre', 1e-4], m2: ['square metre', 1], ha: ['hectare', 1e4], km2: ['square kilometre', 1e6], in2: ['square inch', 0.00064516], ft2: ['square foot', 0.09290304], yd2: ['square yard', 0.83612736], acre: ['acre', 4046.8564224], mi2: ['square mile', 2589988.110336] },
  Speed: { ms: ['metre per second', 1], kmh: ['kilometre per hour', 1 / 3.6], mph: ['mile per hour', 0.44704], kn: ['knot', 1852 / 3600], fts: ['foot per second', 0.3048] },
  Data: { bit: ['bit', 1 / 8], B: ['byte', 1], KB: ['kilobyte (1,000 B)', 1e3], MB: ['megabyte (1,000 KB)', 1e6], GB: ['gigabyte (1,000 MB)', 1e9], TB: ['terabyte (1,000 GB)', 1e12],
    KiB: ['kibibyte (1,024 B)', 1024], MiB: ['mebibyte (1,024 KiB)', 1048576], GiB: ['gibibyte (1,024 MiB)', 1073741824], TiB: ['tebibyte (1,024 GiB)', 1099511627776] },
  Time: { s: ['second', 1], min: ['minute', 60], h: ['hour', 3600], d: ['day', 86400], wk: ['week', 604800], yr: ['year (365.25 days)', 31557600] },
};
// The unit people most often want next to each one (metric <-> imperial).
const PARTNER = { mm: 'in', cm: 'in', m: 'ft', km: 'mi', in: 'cm', ft: 'm', yd: 'm', mi: 'km', nmi: 'km', mg: 'g', g: 'oz', kg: 'lb', t: 'lb', oz: 'g', lb: 'kg', st: 'kg', c: 'f', f: 'c', k: 'c',
  ml: 'floz', l: 'gal', m3: 'l', tsp: 'ml', tbsp: 'ml', floz: 'ml', cup: 'ml', pt: 'l', qt: 'l', gal: 'l', ukfloz: 'ml', ukpt: 'l', ukgal: 'l', mm2: 'in2', cm2: 'in2', m2: 'ft2', ha: 'acre', km2: 'mi2',
  in2: 'cm2', ft2: 'm2', yd2: 'm2', acre: 'ha', mi2: 'km2', ms: 'kmh', kmh: 'mph', mph: 'kmh', kn: 'kmh', fts: 'ms', bit: 'B', B: 'KB', KB: 'KiB', MB: 'MiB', GB: 'GiB', TB: 'TiB', KiB: 'KB', MiB: 'MB',
  GiB: 'GB', TiB: 'TB', s: 'min', min: 'h', h: 'min', d: 'h', wk: 'd', yr: 'd' };
const toK = { c: (x) => x + 273.15, f: (x) => ((x - 32) * 5) / 9 + 273.15, k: (x) => x };
const fromK = { c: (x) => x - 273.15, f: (x) => ((x - 273.15) * 9) / 5 + 32, k: (x) => x };
export function convert(value, group, from, to) {
  if (group === 'Temperature') return fromK[to](toK[from](value));
  return (value * UNITS[group][from][1]) / UNITS[group][to][1];
}

// ---------- tools ----------
const PCT_MODES = [['of', 'What is X% of Y?'], ['what', 'X is what percent of Y?'], ['change', 'Percentage change from X to Y'], ['inc', 'Increase Y by X%'], ['dec', 'Decrease Y by X%'], ['whole', 'X is Y% of what?']];
const METRIC = [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, ft, in)']];
const heightCm = (v) => (v.system === 'imperial'
  ? (need(v.ft, 'the feet', { min: 0, max: 9 }) * 12 + need(v.inch, 'the inches', { min: 0, max: 11.99, optional: true })) * 2.54
  : need(v.cm, 'the height', { gt: 0, max: 300 }));
const weightKg = (v) => need(v.weight, 'the weight', { gt: 0, max: 1500 }) * (v.system === 'imperial' ? 0.45359237 : 1);
const bodyFields = [pick('system', 'Units', METRIC), num('weight', 'Weight (kg or lb)', 70, { min: 0 }), num('cm', 'Height (cm)', 175, { min: 0, when: { system: 'metric' } }),
  num('ft', 'Height: feet', 5, { min: 0, when: { system: 'imperial' } }), num('inch', 'Height: inches', 9, { min: 0, max: 11.99, when: { system: 'imperial' } })];

export const TOOLS = {
  'percentage-calculator': {
    fields: [pick('mode', 'Question', PCT_MODES), num('x', 'X', 15, { step: 'any' }), num('y', 'Y', 80, { step: 'any' })],
    compute(v) {
      const x = need(v.x, 'X'), y = need(v.y, 'Y');
      const q = PCT_MODES.find(([k]) => k === v.mode)?.[1] || '';
      let a;
      switch (v.mode) {
        case 'of': a = f((x / 100) * y, 6); break;
        case 'what': if (!y) throw new InputError('Y cannot be 0.'); a = `${f((x / y) * 100, 6)}%`; break;
        case 'change': if (!x) throw new InputError('The starting value X cannot be 0.'); a = `${(y - x) / Math.abs(x) >= 0 ? '+' : ''}${f(((y - x) / Math.abs(x)) * 100, 6)}%`; break;
        case 'inc': a = f(y * (1 + x / 100), 6); break;
        case 'dec': a = f(y * (1 - x / 100), 6); break;
        case 'whole': if (!y) throw new InputError('Y cannot be 0.'); a = f(x / (y / 100), 6); break;
        default: throw new InputError('Choose a question.');
      }
      return result([['Answer', a], ['Question', q.replace('X', f(x, 6)).replace('Y', f(y, 6))]]);
    },
    content: {
      steps: ['Choose the question you want answered.', 'Type X and Y.', 'Read the answer, which updates as you type.'],
      about: ['Covers the everyday percentage questions: a share of a number, what percent one number is of another, the change between two values, adding or taking off a percentage, and finding the whole from a part.',
        'Percentage change is measured from the starting value: going from 50 to 75 is +50%, but from 75 back to 50 is −33.3%.'],
    },
  },

  'fraction-calculator': {
    fields: [text('a', 'First fraction', '3/4'), pick('op', 'Operation', [['+', 'Add (+)'], ['-', 'Subtract (−)'], ['*', 'Multiply (×)'], ['/', 'Divide (÷)']]), text('b', 'Second fraction', '1 2/3')],
    compute(v) {
      const r = fracOp(parseFrac(v.a, 'the first fraction'), v.op, parseFrac(v.b, 'the second fraction'));
      return result([['Answer', `${r[0]}/${r[1]}`.replace(/\/1$/, '')], ['Mixed number', mixed(r)], ['Decimal', f(r[0] / r[1], 10)]]);
    },
    content: {
      steps: ['Type two fractions: 3/4, a mixed number like 1 2/3, a whole number or a decimal.', 'Choose add, subtract, multiply or divide.', 'Read the answer in lowest terms, as a mixed number and as a decimal.'],
      about: ['To add or subtract, the fractions are brought to a common denominator; to divide, the second one is flipped and multiplied. The result is always reduced by the greatest common divisor.',
        'Decimals are turned into exact fractions first, so 0.75 becomes 3/4.'],
    },
  },

  'proportion-calculator': {
    fields: [pick('mode', 'Do', [['solve', 'Solve a : b = c : x'], ['simplify', 'Simplify a ratio']]), num('a', 'a', 3, { when: { mode: 'solve' } }), num('b', 'b', 4, { when: { mode: 'solve' } }), num('c', 'c', 9, { when: { mode: 'solve' } }),
      text('ratio', 'Ratio (like 1920:1080 or 12:18:24)', '1920:1080', { when: { mode: 'simplify' } })],
    compute(v) {
      if (v.mode === 'simplify') {
        const ns = String(v.ratio || '').split(':').map((s) => s.trim());
        if (ns.length < 2 || ns.some((s) => !/^\d+$/.test(s))) throw new InputError('Enter whole numbers separated by colons, like 16:9.');
        const big = ns.map(BigInt), g = big.reduce((a, b) => gcd(a, b));
        if (g === 0n) throw new InputError('At least one number must be more than 0.');
        return result([['Simplified', big.map((x) => x / g).join(' : ')], ['Divided by', String(g)]]);
      }
      const a = need(v.a, 'a'), b = need(v.b, 'b'), c = need(v.c, 'c');
      if (a === 0) throw new InputError('a cannot be 0.');
      return result([['x', f((b * c) / a, 8)], ['Check', `${f(a, 8)} : ${f(b, 8)} = ${f(c, 8)} : ${f((b * c) / a, 8)}`]]);
    },
    content: {
      steps: ['Choose to solve a proportion or simplify a ratio.', 'Fill in the three known values, or type the ratio with colons.', 'Read x, or the ratio in its simplest form.'],
      about: ['A proportion says two ratios are equal. If 3 is to 4 as 9 is to x, then x = 4 × 9 ÷ 3 = 12: the rule of three used for recipes, maps and currency sums.',
        'Simplifying divides every part by their greatest common divisor, so 1920:1080 becomes 16:9.'],
    },
  },

  'gcd-lcm': {
    fields: [area('list', 'Whole numbers (separate with spaces or commas)', '12, 18, 30')],
    compute(v) {
      const xs = numbers(v.list, 'whole numbers');
      if (xs.length > 50) throw new InputError('Enter up to 50 numbers.');
      for (const x of xs) if (!Number.isInteger(x) || x < 0 || x > 1e12) throw new InputError('Use whole numbers from 0 to 1,000,000,000,000.');
      const big = xs.map(BigInt);
      const items = xs.length > 1 ? [['Greatest common divisor', String(big.reduce((a, b) => gcd(a, b)))], ['Least common multiple', String(lcm(big))]] : [];
      for (const x of xs.slice(0, 10)) {
        const fs = x > 1 ? factorize(x) : [];
        items.push([`${f(x, 0)}`, x < 2 ? 'neither prime nor composite' : fs.length === 1 ? 'prime' : `= ${fs.join(' × ')}`]);
      }
      return result(items);
    },
    content: {
      howTo: 'How to find the GCD, LCM and prime factors', aboutTitle: 'About GCD, LCM and prime factors',
      steps: ['Type two or more whole numbers.', 'Read the greatest common divisor and the least common multiple.', 'See whether each number is prime, and its prime factors.'],
      about: ['The greatest common divisor (also called HCF or GCF) is the largest number that divides all of them; the least common multiple is the smallest number they all divide. Both come from Euclid’s algorithm.',
        'Enter a single number to check whether it is prime. Large least common multiples are worked out exactly, without rounding.'],
    },
  },

  'quadratic-solver': {
    fields: [num('a', 'a', 1, { step: 'any' }), num('b', 'b', -3, { step: 'any' }), num('c', 'c', 2, { step: 'any' })],
    compute(v) {
      const a = need(v.a, 'a'), b = need(v.b, 'b'), c = need(v.c, 'c'), q = quadratic(a, b, c);
      if (q.linear) return result([['x', f(q.roots[0], 8)]], { note: 'a is 0, so this is a straight line, not a quadratic.' });
      const vert = ['Vertex', `(${f(q.vertex[0], 8)}, ${f(q.vertex[1], 8)})`], disc = ['Discriminant b² − 4ac', f(q.D, 8)];
      if (q.complex) return result([['Roots (complex)', `${f(q.complex[0], 8)} ± ${f(q.complex[1], 8)}i`], disc, vert], { note: 'The discriminant is negative, so the parabola never crosses the x axis.' });
      return result([[q.D === 0 ? 'Root (double)' : 'Roots', q.D === 0 ? f(q.roots[0], 8) : `x₁ = ${f(q.roots[0], 8)}, x₂ = ${f(q.roots[1], 8)}`], disc, vert]);
    },
    content: {
      steps: ['Write your equation as ax² + bx + c = 0.', 'Type a, b and c (use negative numbers for minus signs).', 'Read the roots, the discriminant and the vertex.'],
      about: ['The roots come from the quadratic formula. The discriminant b² − 4ac tells you what to expect: positive gives two real roots, zero gives one, negative gives two complex roots.',
        'The calculator uses a numerically stable form of the formula, so roots stay accurate even when b is much larger than a and c.'],
    },
  },

  'scientific-calculator': {
    fields: [text('expr', 'Calculation', '2^10 + sqrt(144) * sin(30)'), pick('angle', 'Angles in', [['deg', 'Degrees'], ['rad', 'Radians']])],
    note: 'Use + − * / ^ ( ) and %, ! for factorial, and sqrt, cbrt, sin, cos, tan, asin, acos, atan, ln, log, log2, exp, abs, round, floor, ceil, pi, e. % is the remainder (modulo).',
    compute(v) {
      const x = evaluate(v.expr, { deg: v.angle !== 'rad' });
      return result([['Result', Number.isNaN(x) ? 'Undefined' : !Number.isFinite(x) ? (x > 0 ? 'Infinity' : '−Infinity') : f(x, 12)], ...(Number.isFinite(x) && Math.abs(x) >= 1e15 ? [['Scientific notation', x.toExponential(10)]] : [])]);
    },
    content: {
      steps: ['Type the calculation the way you would write it, for example (3 + 4) * 2^3.', 'Choose degrees or radians for sin, cos and tan.', 'Read the result as you type.'],
      about: ['Follows the usual order of operations: brackets, powers, then multiplication and division, then addition and subtraction. Powers group from the right, so 2^3^2 is 2^9.',
        'Covers remainders (modulo), factorials, logarithms and exponents. It reads your calculation with its own parser and never runs it as code.'],
    },
  },

  'roman-numerals': {
    fields: [text('value', 'Number or Roman numeral', '2026')],
    compute(v) {
      const s = String(v.value || '').trim();
      if (!s) throw new InputError('Type a number or a Roman numeral.');
      if (/^\d+$/.test(s)) { const r = toRoman(+s); return result([['Roman numeral', r]], { text: r }); }
      const n = fromRoman(s);
      return result([['Number', String(n)]], { text: String(n) });
    },
    content: {
      steps: ['Type a number from 1 to 3999, or a Roman numeral like MMXXVI.', 'Read the conversion.', 'Copy it for a date, a chapter number or a tattoo design.'],
      about: ['Roman numerals use I, V, X, L, C, D and M. A smaller letter before a larger one is subtracted: IV is 4, XC is 90.',
        'The converter checks that a numeral is written the standard way, so IIII or VX are flagged, and suggests the correct form.'],
    },
  },

  'statistics-calculator': {
    fields: [pick('mode', 'Data', [['list', 'A list of numbers'], ['weighted', 'Values with weights']]), area('list', 'Numbers (spaces, commas or new lines)', '4, 8, 15, 16, 23, 42', { when: { mode: 'list' } }),
      area('pairs', 'One "value weight" pair per line', '85 0.3\n90 0.5\n70 0.2', { when: { mode: 'weighted' } }), num('p', 'Percentile (0 to 100)', 90, { min: 0, max: 100, when: { mode: 'list' } })],
    compute(v) {
      if (v.mode === 'weighted') {
        const lines = String(v.pairs || '').split('\n').map((l) => l.trim()).filter(Boolean);
        if (!lines.length) throw new InputError('Enter at least one "value weight" pair.');
        let sw = 0, swx = 0;
        for (const l of lines) {
          const [x, w, extra] = l.split(/[\s,;]+/).map(Number);
          if (!Number.isFinite(x) || !Number.isFinite(w) || extra !== undefined) throw new InputError(`Could not read "${l.slice(0, 30)}": write a value and a weight, like 85 0.3.`);
          if (w < 0) throw new InputError('Weights cannot be negative.');
          sw += w; swx += w * x;
        }
        if (!sw) throw new InputError('The weights add up to 0.');
        return result([['Weighted average', f(swx / sw, 6)], ['Total weight', f(sw, 6)]]);
      }
      const xs = numbers(v.list);
      const s = stats(xs), p = need(v.p, 'the percentile', { min: 0, max: 100 });
      return result([['Mean (average)', f(s.mean, 6)], ['Median', f(s.median, 6)], ['Mode', s.modes.length ? s.modes.map((x) => f(x, 6)).join(', ') : 'none (no value repeats)'],
        ['Standard deviation (sample)', Number.isNaN(s.varS) ? 'needs 2+ values' : f(Math.sqrt(s.varS), 6)], ['Standard deviation (population)', f(Math.sqrt(s.varP), 6)],
        ['Variance (sample)', Number.isNaN(s.varS) ? 'needs 2+ values' : f(s.varS, 6)], ['Count', f(s.n, 0)], ['Sum', f(s.sum, 6)], ['Minimum', f(s.min, 6)], ['Maximum', f(s.max, 6)], ['Range', f(s.max - s.min, 6)],
        ['Quartiles Q1 / Q3', `${f(percentile(s.sorted, 0.25), 6)} / ${f(percentile(s.sorted, 0.75), 6)}`], [`${f(p, 2)}th percentile`, f(percentile(s.sorted, p / 100), 6)]]);
    },
    content: {
      steps: ['Paste or type your numbers, separated by spaces, commas or new lines.', 'Choose a percentile if you need one, or switch to values with weights.', 'Read the mean, median, mode, spread and percentiles.'],
      about: ['Use the sample standard deviation when your numbers are a sample of a bigger group, and the population one when they are the whole group. Percentiles and quartiles use the same method as spreadsheets (PERCENTILE.INC).',
        'Weighted average multiplies each value by its weight, as in a grade where the exam counts more than homework.'],
    },
  },

  'age-calculator': {
    fields: [date('birth', 'Date of birth', '2000-01-15'), date('on', 'Age on', 'today')],
    compute(v) {
      const a = day(v.birth, 'the date of birth'), b = day(v.on, 'the date');
      if (b < a) throw new InputError('The date of birth is after the "age on" date.');
      const d = ymdDiff(a, b), [, bm, bd] = parts(a), [by] = parts(b);
      // next birthday (29 February counts as 28 February in other years)
      const next = (y) => Date.UTC(y, bm, Math.min(bd, daysIn(y, bm))) / 86400000;
      const nb = next(by) >= b ? next(by) : next(by + 1); // nb === b: the birthday is today
      return result([['Age', `${plural(d.years, 'year')}, ${plural(d.months, 'month')}, ${plural(d.days, 'day')}`], ['In months', f(d.years * 12 + d.months, 0)], ['In weeks', f(Math.floor((b - a) / 7), 0)], ['In days', f(b - a, 0)],
        ['Next birthday', nb === b ? 'Today 🎉' : `in ${plural(nb - b, 'day')} (${ymd(nb)})`]]);
    },
    content: {
      steps: ['Pick the date of birth.', 'Keep today, or pick another date to see the age on that day (useful for exam and job age limits).', 'Read the exact age and the days to the next birthday.'],
      about: ['Counts whole years, then whole months, then the remaining days, the way people normally state an age. Month lengths and leap years are handled.',
        'For forms with an age limit on a cut-off date, put that date in "age on". Someone born on 29 February has their birthday on 28 February in other years here.'],
    },
  },

  'date-difference': {
    fields: [pick('mode', 'Calculate', [['between', 'Time between two dates'], ['add', 'Add or subtract days']]), date('a', 'Start date', 'today'), date('b', 'End date', '2027-01-01', { when: { mode: 'between' } }),
      check('inclusive', 'Count the end date too'), num('n', 'Days to add (negative to subtract)', 30, { step: 1, when: { mode: 'add' } }), check('work', 'Count working days only (Mon to Fri)')],
    compute(v) {
      const a = day(v.a, 'the start date');
      const wk = (d) => { const [y, w] = isoWeek(d); return `week ${w} of ${y}`; };
      if (v.mode === 'add') {
        const n = need(v.n, 'the number of days', { int: true, min: -100000, max: 100000 }), d = v.work ? addWorkingDays(a, n) : a + n;
        const wd = new Date(d * 86400000).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' });
        return result([['Date', `${ymd(d)} (${wd})`], ['ISO week', wk(d)]]);
      }
      let b = day(v.b, 'the end date'), x = a;
      if (b < x) [x, b] = [b, x];
      const end = b + (v.inclusive ? 1 : 0), d = ymdDiff(x, end), days = end - x;
      return result([['Days', f(days, 0)], ['Working days (Mon to Fri)', f(workingDays(x, end), 0)], ['Weeks and days', `${plural(Math.floor(days / 7), 'week')}, ${plural(days % 7, 'day')}`],
        ['Years, months, days', `${plural(d.years, 'year')}, ${plural(d.months, 'month')}, ${plural(d.days, 'day')}`], ['ISO weeks', `${wk(x)} to ${wk(b)}`]],
      { note: 'Working days skip Saturdays and Sundays; public holidays are not taken out.' });
    },
    content: {
      steps: ['Choose to count the time between two dates, or to add days to a date.', 'Pick the dates, or the number of days (negative goes back in time).', 'Read days, working days, weeks and months, and the ISO week number.'],
      about: ['By default the start date counts and the end date does not, so Monday to Friday is 4 days; tick "count the end date" to make it 5, as for leave or hotel stays.',
        'Working days skip weekends only. Public holidays differ by country, so subtract them yourself.'],
    },
  },

  'time-calculator': {
    fields: [pick('mode', 'Calculate', [['sum', 'Add up durations'], ['between', 'Time between two clock times']]), area('list', 'Durations, one per line (1:30, 45m, 2h 15m, -0:20 to subtract)', '1:30\n2h 15m\n45m\n-0:20', { when: { mode: 'sum' } }),
      time('start', 'Start time', '09:00', { when: { mode: 'between' } }), time('end', 'End time', '17:30', { when: { mode: 'between' } }), num('break', 'Minus a break of (minutes)', 0, { min: 0, when: { mode: 'between' } })],
    compute(v) {
      if (v.mode === 'between') {
        const t = (s, l) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); if (!m || +m[1] > 23 || +m[2] > 59) throw new InputError(`Enter ${l}.`); return +m[1] * 60 + +m[2]; };
        let mins = t(v.end, 'the end time') - t(v.start, 'the start time');
        const overnight = mins < 0;
        if (overnight) mins += 1440;
        mins -= need(v.break, 'the break', { min: 0, max: 1440, optional: true });
        if (mins < 0) throw new InputError('The break is longer than the time between the two times.');
        return result([['Duration', hms(mins * 60).replace(/:00$/, '')], ['Decimal hours', f(mins / 60, 4)], ['Minutes', f(mins, 0)]], overnight ? { note: 'The end time is earlier than the start, so it is counted as the next day.' } : {});
      }
      const lines = String(v.list || '').split('\n').filter((l) => l.trim());
      if (!lines.length) throw new InputError('Enter at least one duration.');
      const total = lines.reduce((s, l) => s + parseDuration(l), 0);
      return result([['Total', hms(total)], ['Decimal hours', f(total / 3600, 4)], ['Minutes', f(total / 60, 2)]]);
    },
    content: {
      steps: ['Choose to add up durations or to measure the time between two clock times.', 'Type the durations one per line, or pick the start and end times.', 'Read the total in hours and minutes and in decimal hours for timesheets.'],
      about: ['Durations can be written as 1:30, 1:30:15 or 1h 30m; start a line with a minus sign to take it away. Decimal hours (1.5 for an hour and a half) are what most payroll forms want.',
        'An end time earlier than the start time is treated as the next day, for night shifts.'],
    },
  },

  'bmi-calculator': {
    fields: bodyFields,
    compute(v) {
      const kg = weightKg(v), m = heightCm(v) / 100;
      if (m <= 0.3) throw new InputError('Enter a height.');
      const bmi = kg / (m * m);
      const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy weight' : bmi < 30 ? 'Overweight' : 'Obesity';
      const lo = 18.5 * m * m, hi = 24.9 * m * m, imp = v.system === 'imperial';
      return result([['BMI', f(bmi, 1)], ['Category', cat], ['Healthy weight for this height', imp ? `${f(lo / 0.45359237, 1)} to ${f(hi / 0.45359237, 1)} lb` : `${f(lo, 1)} to ${f(hi, 1)} kg`]],
        { note: 'For adults 18 and over. BMI does not tell muscle from fat; ask a doctor about your own health.' });
    },
    content: {
      steps: ['Choose metric or imperial units.', 'Enter your weight and height.', 'Read your BMI, its category and the healthy weight range for your height.'],
      about: ['Body mass index is weight in kilograms divided by height in metres squared. The categories are the World Health Organization’s adult ranges: under 18.5 underweight, 18.5 to 24.9 healthy, 25 to 29.9 overweight, 30 and over obesity.',
        'BMI is a screening number, not a diagnosis. Athletes, older people and some ethnic groups may need different cut-offs, and children use age charts instead.'],
    },
  },

  'calorie-calculator': {
    fields: [pick('sex', 'Sex', [['male', 'Male'], ['female', 'Female']]), num('age', 'Age (years)', 30, { min: 0 }), ...bodyFields,
      pick('activity', 'Activity', [['1.2', 'Little or no exercise'], ['1.375', 'Light exercise 1 to 3 days a week'], ['1.55', 'Moderate exercise 3 to 5 days a week'], ['1.725', 'Hard exercise 6 to 7 days a week'], ['1.9', 'Very hard exercise or a physical job']], '1.375')],
    compute(v) {
      const age = need(v.age, 'the age', { min: 15, max: 100 }), kg = weightKg(v), cm = heightCm(v), b = bmr(v.sex, kg, cm, age), tdee = b * need(v.activity, 'the activity level', { gt: 1 });
      const floor = v.sex === 'male' ? 1500 : 1200, kcal = (x) => `${f(Math.round(x), 0)} kcal${x < floor ? ' (below a safe minimum without medical advice)' : ''}`;
      return result([['To keep your weight', kcal(tdee)], ['To lose about 0.5 kg (1 lb) a week', kcal(tdee - 500)], ['To lose about 0.25 kg a week', kcal(tdee - 250)], ['To gain about 0.25 kg a week', kcal(tdee + 250)], ['Resting (BMR)', kcal(b).replace(/ \(.*/, '')]],
        { note: 'Estimates for adults from the Mifflin-St Jeor formula. Needs vary; talk to a doctor or dietitian before big changes.' });
    },
    content: {
      steps: ['Enter your sex, age, weight and height.', 'Pick how active you are on a normal week.', 'Read the daily calories to keep, lose or gain weight.'],
      about: ['The resting figure uses the Mifflin-St Jeor equation, which studies found to be the most accurate of the common formulas. It is multiplied by an activity factor for your daily total.',
        'A deficit of about 500 kcal a day loses roughly half a kilo a week. Very low intakes are flagged, because they are hard to sustain and can be unsafe without supervision.'],
    },
  },

  'pace-calculator': {
    fields: [num('distance', 'Distance', 10, { min: 0, step: 'any' }), pick('unit', 'Unit', [['km', 'Kilometres'], ['mi', 'Miles']]), num('h', 'Time: hours', 0, { min: 0 }), num('m', 'Time: minutes', 55, { min: 0, max: 59 }), num('s', 'Time: seconds', 0, { min: 0, max: 59 })],
    compute(v) {
      const km = need(v.distance, 'the distance', { gt: 0, max: 100000 }) * (v.unit === 'mi' ? 1.609344 : 1);
      const sec = need(v.h, 'the hours', { min: 0, optional: true }) * 3600 + need(v.m, 'the minutes', { min: 0, optional: true }) * 60 + need(v.s, 'the seconds', { min: 0, optional: true });
      if (sec <= 0) throw new InputError('Enter the time it took.');
      const perKm = sec / km, pace = (x) => hms(x).replace(/^0:0?/, '');
      return result([['Pace per km', pace(perKm)], ['Pace per mile', pace(perKm * 1.609344)], ['Speed', `${f(km / (sec / 3600), 2)} km/h, ${f(km / 1.609344 / (sec / 3600), 2)} mph`]], {
        table: { head: ['Race', 'Finish time at this pace'], rows: [['5 km', 5], ['10 km', 10], ['Half marathon', 21.0975], ['Marathon', 42.195]].map(([n, d]) => [n, hms(perKm * d)]) },
      });
    },
    content: {
      steps: ['Enter the distance in kilometres or miles.', 'Enter the time it took.', 'Read your pace per km and per mile, your speed, and race times at that pace.'],
      about: ['Pace is time per distance, the way runners usually talk; speed is distance per time. The table shows where the same pace would take you over 5 km, 10 km, a half and a full marathon.',
        'Few people hold the same pace over longer races, so treat longer predictions as a best case.'],
    },
  },

  'resolution-calculator': {
    fields: [num('w', 'Width (pixels)', 6000, { min: 0, step: 1 }), num('h', 'Height (pixels)', 4000, { min: 0, step: 1 }), num('dpi', 'Print resolution (DPI)', 300, { min: 0 })],
    compute(v) {
      const w = need(v.w, 'the width', { gt: 0, int: true, max: 1e6 }), h = need(v.h, 'the height', { gt: 0, int: true, max: 1e6 }), dpi = need(v.dpi, 'the DPI', { gt: 0, max: 10000 });
      const g = gcd(w, h);
      return result([['Megapixels', `${f((w * h) / 1e6, 2)} MP`], ['Aspect ratio', `${w / g}:${h / g} (${f(w / h, 3)}:1)`], [`Print size at ${f(dpi)} DPI`, `${f(w / dpi, 2)} × ${f(h / dpi, 2)} in (${f((w / dpi) * 2.54, 1)} × ${f((h / dpi) * 2.54, 1)} cm)`],
        ['Pixels', f(w * h, 0)]]);
    },
    content: {
      steps: ['Enter the width and height of the image in pixels.', 'Enter the print resolution: 300 DPI for photo prints, 150 for posters seen from further away.', 'Read the megapixels, the aspect ratio and the largest sharp print size.'],
      about: ['Print size is pixels divided by dots per inch. A 6000 × 4000 photo prints sharply at 20 × 13.3 inches at 300 DPI.',
        'The aspect ratio is reduced to its simplest form, like 3:2 or 16:9, so you can see which frames and screens it fits without cropping.'],
    },
  },

  'unit-converter': {
    fields: [num('value', 'Value', 1, { step: 'any' }), { key: 'from', label: 'From', type: 'select', def: 'Length:m', groups: Object.entries(UNITS).map(([g, us]) => [g, Object.entries(us).map(([k, [name]]) => [`${g}:${k}`, name])]) }],
    compute(v) {
      const x = need(v.value, 'the value'), [g, from] = String(v.from || '').split(':');
      if (!UNITS[g]?.[from]) throw new InputError('Choose a unit.');
      if (g === 'Temperature' && convert(x, g, from, 'k') < 0) throw new InputError('That is below absolute zero (−273.15 °C).');
      if (g !== 'Temperature' && g !== 'Time' && x < 0 && g !== 'Speed') throw new InputError('Enter a value of 0 or more.');
      const rows = Object.entries(UNITS[g]).filter(([k]) => k !== from).map(([k, [name]]) => [name, f(convert(x, g, from, k), 8)]);
      const to = PARTNER[from] && PARTNER[from] !== from ? PARTNER[from] : Object.keys(UNITS[g]).find((k) => k !== from);
      const name = UNITS[g][to][0];
      return result([[name[0].toUpperCase() + name.slice(1), f(convert(x, g, from, to), 8)]], { table: { head: ['Unit', 'Value'], rows } });
    },
    content: {
      steps: ['Type a value.', 'Choose its unit: length, weight, temperature, volume, area, speed, data or time.', 'Read it in every other unit of the same kind.'],
      about: ['Uses the exact international definitions, like 1 inch = 2.54 cm and 1 pound = 0.45359237 kg. US and UK gallons, pints and fluid ounces are listed separately because they differ.',
        'Data units come in two sets: kilobytes of 1,000 bytes (used by drive makers) and kibibytes of 1,024 bytes (used by many operating systems), which is why a new drive seems smaller than its label.'],
    },
  },
};
