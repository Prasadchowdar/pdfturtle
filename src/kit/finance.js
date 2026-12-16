// Finance & business calculators. Pure maths (exported for check.mjs) + fields + page text.
import { num, pick, check, text, area, date, need, day, result, f, money, pct, cents, plural, InputError } from './lib.js';

// ---------- maths ----------
// Level payment for a loan: P principal, yearlyRate as a fraction, n monthly payments.
export function loanPayment(P, yearlyRate, n) {
  const r = yearlyRate / 12;
  if (r === 0) return P / n;
  return (P * r) / (1 - (1 + r) ** -n);
}
// Year-by-year rows: [year, principal paid, interest paid, balance at year end].
export function loanSchedule(P, yearlyRate, n) {
  const r = yearlyRate / 12, pay = loanPayment(P, yearlyRate, n), rows = [];
  let bal = P, prin = 0, int = 0;
  for (let m = 1; m <= n; m++) {
    const i = bal * r;
    const p = m === n ? bal : pay - i; // last payment clears rounding drift
    bal -= p; prin += p; int += i;
    if (m % 12 === 0 || m === n) { rows.push([Math.ceil(m / 12), prin, int, Math.max(0, bal)]); prin = 0; int = 0; }
  }
  return rows;
}
const PER_YEAR = { 1: 'yearly', 2: 'every 6 months', 4: 'quarterly', 12: 'monthly', 365: 'daily' };
// Compound growth with optional end-of-month deposits; nPerYear = compounding periods per year.
export function compound(P, yearlyRate, years, nPerYear, monthly = 0) {
  const g = (1 + yearlyRate / nPerYear) ** (nPerYear * years);
  const im = (1 + yearlyRate / nPerYear) ** (nPerYear / 12) - 1; // effective monthly rate
  const months = Math.round(years * 12);
  const dep = monthly === 0 ? 0 : im === 0 ? monthly * months : (monthly * ((1 + im) ** months - 1)) / im;
  return P * g + dep;
}
// SIP: deposit at the start of each month, monthly compounding (the usual convention for SIP quotes).
export function sip(M, yearlyRate, years) {
  const n = Math.round(years * 12), i = yearlyRate / 12;
  return i === 0 ? M * n : M * (((1 + i) ** n - 1) / i) * (1 + i);
}
export const cagr = (start, end, years) => (end / start) ** (1 / years) - 1;
// Monthly deposit (end of month) needed to grow `now` to `target` in `years` at yearlyRate.
export function monthlyForGoal(target, now, yearlyRate, years) {
  const n = Math.round(years * 12), i = yearlyRate / 12;
  const left = target - now * (1 + i) ** n;
  if (left <= 0) return 0;
  return i === 0 ? left / n : (left * i) / ((1 + i) ** n - 1);
}
// Split a total into n shares that add up exactly, in cents: the first `extra` people pay one cent more.
export function splitCents(total, n) {
  const c = Math.round(total * 100), base = Math.floor(c / n), extra = c - base * n;
  return { base: base / 100, extra, high: (base + 1) / 100 };
}

// Number to English words. system: 'intl' (thousand, million, billion) or 'indian' (thousand, lakh, crore).
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function under1000(n) {
  const out = [];
  if (n >= 100) { out.push(`${ONES[Math.floor(n / 100)]} hundred`); n %= 100; }
  if (n >= 20) { out.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '')); } else if (n > 0) out.push(ONES[n]);
  return out.join(' ');
}
export function inWords(whole, system = 'intl') {
  if (!Number.isSafeInteger(whole) || whole < 0) throw new InputError('Enter a whole amount from 0 to 9,007,199,254,740,991.');
  if (whole === 0) return 'zero';
  const parts = [];
  let n = BigInt(whole);
  const take = (div) => { const q = n / div; n %= div; return Number(q); };
  if (system === 'indian') {
    // crore can itself be large: 1,00,00,000 crore -> "one lakh crore"
    const crore = take(10000000n);
    if (crore) parts.push(`${inWords(crore, 'indian')} crore`);
    const lakh = take(100000n);
    if (lakh) parts.push(`${under1000(lakh)} lakh`);
    const th = take(1000n);
    if (th) parts.push(`${under1000(th)} thousand`);
  } else {
    for (const [div, word] of [[10n ** 15n, 'quadrillion'], [10n ** 12n, 'trillion'], [10n ** 9n, 'billion'], [10n ** 6n, 'million'], [1000n, 'thousand']]) {
      const q = take(div);
      if (q) parts.push(`${under1000(q)} ${word}`);
    }
  }
  const rest = Number(n);
  if (rest) parts.push(under1000(rest));
  return parts.join(' ');
}

// Solve the missing one of "rate = top / bottom × scale". Exactly one of the three must be blank.
function solve3(v, keys, labels, scale, fmtRate) {
  const [a, b, c] = keys;
  const blank = keys.filter((k) => v[k] === '' || v[k] === undefined);
  if (blank.length !== 1) throw new InputError(`Fill in any two of ${labels[0]}, ${labels[1]} and ${labels[2]}, and leave the one to work out empty.`);
  let A = blank[0] === a ? null : need(v[a], labels[0], { min: 0 });
  let B = blank[0] === b ? null : need(v[b], labels[1], { gt: 0 });
  let C = blank[0] === c ? null : need(v[c], labels[2], { min: 0 });
  if (A === null) A = (C * B) / scale;
  else if (B === null) { if (C === 0) throw new InputError(`${labels[2]} must be more than 0 to work out ${labels[1]}.`); B = (A * scale) / C; } else C = (A / B) * scale;
  return { A, B, C, solved: blank[0], fmtRate };
}

// ---------- tools ----------
const RATE = (def) => num('rate', 'Interest rate (% per year)', def, { step: 0.01, min: 0 });
const solveNote = 'Leave one box empty: it is worked out from the other two.';

export const TOOLS = {
  'loan-calculator': {
    fields: [num('amount', 'Loan amount', 250000, { min: 0 }), RATE(6.5), num('years', 'Term (years)', 20, { min: 0 }), num('months', 'Plus months', 0, { min: 0, max: 11 })],
    compute(v) {
      const P = need(v.amount, 'the loan amount', { gt: 0 }), y = need(v.rate, 'the interest rate', { min: 0, max: 100 }) / 100;
      const n = Math.round(need(v.years, 'the term', { min: 0, max: 50 }) * 12 + need(v.months, 'the months', { min: 0, max: 11, int: true, optional: true }));
      if (n < 1) throw new InputError('The term must be at least 1 month.');
      const pay = loanPayment(P, y, n), rows = loanSchedule(P, y, n);
      const total = rows.reduce((s, r) => s + r[1] + r[2], 0);
      const csv = ['Year,Principal paid,Interest paid,Balance', ...rows.map((r) => [r[0], ...r.slice(1).map((x) => cents(x).toFixed(2))].join(','))].join('\n');
      return result([['Monthly payment', money(pay)], ['Total interest', money(total - P)], ['Total paid', money(total)], ['Number of payments', f(n, 0)]], {
        table: { head: ['Year', 'Principal paid', 'Interest paid', 'Balance'], rows: rows.map((r) => [r[0], money(r[1]), money(r[2]), money(r[3])]) },
        file: { name: 'loan-schedule.csv', type: 'text/csv', data: csv, label: 'Download schedule (CSV)' },
      });
    },
    content: {
      steps: ['Enter the amount you borrow, the yearly interest rate and the length of the loan.', 'Read the monthly payment, the total interest and the total you will pay back.', 'Scroll the year-by-year table, or download it as a CSV file for a spreadsheet.'],
      about: ['The payment uses the standard formula for a loan repaid in equal monthly instalments, with interest charged each month on the balance still owed. It works for mortgages, car loans, personal loans and student loans (often called the EMI).',
        'Early payments are mostly interest; later ones are mostly principal, which the table shows year by year. Fees, insurance and taxes your lender adds are not included, so check the official quote before you sign.'],
    },
  },

  'compound-interest': {
    fields: [num('principal', 'Starting amount', 10000, { min: 0 }), RATE(7), num('years', 'Years', 10, { min: 0 }),
      pick('n', 'Compounded', [['12', 'Monthly'], ['1', 'Yearly'], ['2', 'Every 6 months'], ['4', 'Quarterly'], ['365', 'Daily'], ['simple', 'Simple interest (no compounding)']], '12'),
      num('monthly', 'Monthly deposit (optional)', 0, { min: 0 })],
    compute(v) {
      const P = need(v.principal, 'the starting amount', { min: 0 }), y = need(v.rate, 'the interest rate', { min: 0, max: 1000 }) / 100;
      const t = need(v.years, 'the number of years', { gt: 0, max: 200 }), M = need(v.monthly, 'the monthly deposit', { min: 0, optional: true });
      if (v.n === 'simple') {
        const fv = P * (1 + y * t) + M * Math.round(t * 12);
        return result([['Final amount', money(fv)], ['Interest earned', money(P * y * t)], ['Total deposited', money(P + M * Math.round(t * 12))]],
          { note: 'Simple interest is paid on the starting amount only; monthly deposits are added without interest.' });
      }
      const nY = need(v.n, 'compounding', { gt: 0 }), fv = compound(P, y, t, nY, M), paid = P + M * Math.round(t * 12);
      const items = [['Final amount', money(fv)], ['Interest earned', money(fv - paid)], ['Total deposited', money(paid)]];
      if (y > 0) items.push(['Years to double (rule of 72)', f(72 / (y * 100), 1)], ['Years to double (exact)', f(Math.log(2) / (nY * Math.log(1 + y / nY)), 1)]);
      const rows = [];
      for (let yr = 1; yr <= Math.min(Math.ceil(t), 100); yr++) rows.push([yr, money(compound(P, y, Math.min(yr, t), nY, M))]);
      return result(items, { table: { head: ['Year', 'Balance'], rows }, note: `Compounded ${PER_YEAR[nY] || `${nY} times a year`}; deposits at the end of each month.` });
    },
    content: {
      steps: ['Enter the starting amount, the yearly interest rate and how many years it grows.', 'Choose how often interest is added, or simple interest.', 'Add a monthly deposit if you top up, then read the final amount and the year-by-year balance.'],
      about: ['Compound interest earns interest on the interest already added, so money grows faster the more often it compounds. Simple interest only ever pays on the starting amount.',
        'The rule of 72 is a quick way to see how long money takes to double: divide 72 by the rate. The exact figure is shown next to it. Returns on real investments go up and down; this shows a steady rate.'],
    },
  },

  'sip-calculator': {
    fields: [num('monthly', 'Monthly investment', 500, { min: 0 }), num('rate', 'Expected return (% per year)', 10, { step: 0.1, min: 0 }), num('years', 'Years', 15, { min: 0 })],
    compute(v) {
      const M = need(v.monthly, 'the monthly investment', { gt: 0 }), y = need(v.rate, 'the expected return', { min: 0, max: 100 }) / 100, t = need(v.years, 'the number of years', { gt: 0, max: 100 });
      const fv = sip(M, y, t), paid = M * Math.round(t * 12);
      return result([['Estimated value', money(fv)], ['Total invested', money(paid)], ['Estimated gain', money(fv - paid)]],
        { note: 'Assumes the same amount at the start of every month and the same return each year; real returns vary and are not guaranteed.' });
    },
    content: {
      steps: ['Enter the amount you plan to invest every month.', 'Enter the yearly return you expect and how many years you will keep investing.', 'Read the estimated value, how much you put in and the gain.'],
      about: ['A systematic investment plan (SIP) puts the same sum into a fund every month. This calculator uses the common SIP formula: each payment is made at the start of the month and grows at the monthly equivalent of the yearly return.',
        'Use it to compare plans, for example a higher monthly amount against more years. Markets rise and fall, so treat the result as an illustration, not a promise.'],
    },
  },

  'cagr-calculator': {
    fields: [num('start', 'Starting value', 10000, { min: 0 }), num('end', 'Ending value', 18000, { min: 0 }), num('years', 'Years', 5, { min: 0 })],
    compute(v) {
      const s = need(v.start, 'the starting value', { gt: 0 }), e = need(v.end, 'the ending value', { min: 0 }), t = need(v.years, 'the number of years', { gt: 0 });
      return result([['CAGR', pct(cagr(s, e, t))], ['Total growth', pct(e / s - 1)], ['Growth multiple', `${f(e / s, 3)}×`]]);
    },
    content: {
      steps: ['Enter the value at the start and at the end.', 'Enter how many years passed between them.', 'Read the compound annual growth rate and the total growth.'],
      about: ['CAGR is the steady yearly rate that would turn the starting value into the ending value over the period. It smooths out good and bad years, which makes investments, revenues or user counts over different periods easy to compare.',
        'Years can be a fraction, like 2.5. A falling value gives a negative CAGR.'],
    },
  },

  'inflation-calculator': {
    fields: [num('amount', 'Amount today', 1000, { min: 0 }), num('rate', 'Inflation (% per year)', 3, { step: 0.1 }), num('years', 'Years', 10, { min: 0 })],
    compute(v) {
      const a = need(v.amount, 'the amount', { min: 0 }), r = need(v.rate, 'the inflation rate', { min: -50, max: 1000 }) / 100, t = need(v.years, 'the number of years', { min: 0, max: 200 });
      const k = (1 + r) ** t;
      return result([['Future cost of the same things', money(a * k)], ['Future value of this money today', money(a / k)], ['Prices rise by', pct(k - 1)]]);
    },
    content: {
      steps: ['Enter an amount of money and the yearly inflation rate you expect.', 'Enter the number of years.', 'Read what the same things will cost then, and what your money will be worth in today’s terms.'],
      about: ['Inflation makes prices rise, so the same money buys less each year. At 3% a year, prices go up by about a third in ten years.',
        'Use it to plan savings, salary rises or retirement targets. Real inflation changes from year to year, so try a few rates.'],
    },
  },

  'savings-goal': {
    fields: [num('target', 'Goal amount', 20000, { min: 0 }), num('now', 'Saved already', 2000, { min: 0 }), num('years', 'Years to reach it', 3, { min: 0 }), num('rate', 'Interest or return (% per year)', 3, { step: 0.1, min: 0 })],
    compute(v) {
      const T = need(v.target, 'the goal amount', { gt: 0 }), now = need(v.now, 'the amount saved', { min: 0, optional: true });
      const t = need(v.years, 'the number of years', { gt: 0, max: 100 }), y = need(v.rate, 'the interest rate', { min: 0, max: 100, optional: true }) / 100;
      const m = monthlyForGoal(T, now, y, t), n = Math.round(t * 12);
      if (m === 0) return result([['Monthly saving needed', money(0)], ['Why', 'What you have already grows past the goal']]);
      return result([['Monthly saving needed', money(m)], ['Weekly equivalent', money((m * 12) / 52)], ['You put in', money(now + m * n)], ['Interest earned', money(T - now - m * n)]]);
    },
    content: {
      steps: ['Enter the amount you want to have and what you have saved so far.', 'Enter how many years you have and the interest your savings earn.', 'Read how much to put aside each month (and each week).'],
      about: ['The calculator works backwards from your goal: it finds the monthly deposit that, with interest, reaches the target on time. Deposits are counted at the end of each month.',
        'With no interest it is simply the gap divided by the number of months. A higher rate or a longer time lowers the monthly amount.'],
    },
  },

  'roi-calculator': {
    fields: [num('cost', 'Amount invested', 5000, { min: 0 }), num('final', 'Amount returned', 6500, { min: 0 }), num('years', 'Years held (optional)', '', { min: 0 })],
    compute(v) {
      const c = need(v.cost, 'the amount invested', { gt: 0 }), r = need(v.final, 'the amount returned', { min: 0 });
      const items = [['ROI', pct((r - c) / c)], ['Gain or loss', money(r - c)]];
      if (v.years !== '' && v.years !== undefined) items.push(['Yearly rate', pct(cagr(c, r, need(v.years, 'the years held', { gt: 0 })))]);
      return result(items);
    },
    content: {
      steps: ['Enter what you put in and what you got back (or what it is worth now).', 'Add how long you held it to see the yearly rate.', 'Read the return on investment and the gain or loss.'],
      about: ['ROI is the gain divided by the cost. It is simple to compare, but it ignores time: 30% over one year is far better than 30% over ten. The yearly rate fixes that by spreading the return over the years held.',
        'Include every cost (fees, repairs, taxes) in the amount invested for a fair number.'],
    },
  },

  'salary-calculator': {
    fields: [num('amount', 'Pay', 25, { min: 0 }), pick('per', 'Per', [['hour', 'Hour'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], 'hour'),
      num('hours', 'Hours per week', 40, { min: 0 }), num('days', 'Days per week', 5, { min: 0, max: 7 }), num('weeks', 'Paid weeks per year', 52, { min: 0, max: 53 })],
    compute(v) {
      const a = need(v.amount, 'the pay', { min: 0 }), h = need(v.hours, 'hours per week', { gt: 0, max: 168 }), d = need(v.days, 'days per week', { gt: 0, max: 7 }), w = need(v.weeks, 'weeks per year', { gt: 0, max: 53 });
      const perYear = { hour: h * w, day: d * w, week: w, month: 12, year: 1 }[v.per];
      if (!perYear) throw new InputError('Choose a pay period.');
      const year = a * perYear;
      return result([['Yearly', money(year)], ['Monthly', money(year / 12)], ['Weekly', money(year / w)], ['Daily', money(year / (d * w))], ['Hourly', money(year / (h * w))]],
        { note: 'Before tax and deductions. A month is a twelfth of the year.' });
    },
    content: {
      steps: ['Enter your pay and choose whether it is per hour, day, week, month or year.', 'Check the hours per week, days per week and paid weeks per year.', 'Read the same pay for every other period.'],
      about: ['Job offers quote pay in different ways. This converts between them using your working pattern, so an hourly rate and a yearly salary can be compared fairly.',
        'The figures are before tax. Tax and deductions depend on your country and situation.'],
    },
  },

  'vat-calculator': {
    fields: [num('amount', 'Amount', 100, { min: 0 }), num('rate', 'Tax rate (%)', 20, { step: 0.01, min: 0 }), pick('mode', 'This amount', [['add', 'Excludes tax: add it'], ['remove', 'Includes tax: take it out']], 'add')],
    compute(v) {
      const a = need(v.amount, 'the amount', { min: 0 }), r = need(v.rate, 'the tax rate', { min: 0, max: 1000 }) / 100;
      const net = v.mode === 'remove' ? a / (1 + r) : a, tax = net * r;
      return result([[v.mode === 'remove' ? 'Price without tax' : 'Price with tax', money(v.mode === 'remove' ? net : net + tax)], ['Tax', money(tax)], ['Net', money(net)], ['Gross', money(net + tax)]]);
    },
    content: {
      steps: ['Enter the amount and the tax rate, for example 20 for 20% VAT.', 'Say whether the amount already includes tax.', 'Read the net price, the tax and the gross price.'],
      about: ['Works for VAT, GST and sales tax. To take tax out of a price that includes it, the calculator divides by 1 plus the rate; subtracting the rate from the total would give the wrong answer.',
        'Rates differ by country and by product, so use the rate that applies to your sale.'],
    },
  },

  'discount-calculator': {
    fields: [num('price', 'Original price', 80, { min: 0 }), num('off', 'Discount (%)', 25, { min: 0, max: 100 }), num('off2', 'Extra discount (%) (optional)', '', { min: 0, max: 100 }), num('tax', 'Sales tax (%) (optional)', '', { min: 0 })],
    compute(v) {
      const p = need(v.price, 'the price', { min: 0 }), d1 = need(v.off, 'the discount', { min: 0, max: 100 }) / 100;
      const d2 = need(v.off2, 'the extra discount', { min: 0, max: 100, optional: true }) / 100, tx = need(v.tax, 'the tax', { min: 0, max: 1000, optional: true }) / 100;
      const sale = p * (1 - d1) * (1 - d2);
      const items = [['Sale price', money(sale)], ['You save', money(p - sale)], ['Total discount', p ? pct(1 - sale / p) : 'n/a']];
      if (tx) items.push(['With tax', money(sale * (1 + tx))]);
      return result(items, d2 ? { note: 'Discounts stack one after the other, so 25% then 10% is 32.5% off in total, not 35%.' } : {});
    },
    content: {
      steps: ['Enter the original price and the discount in percent.', 'Add a second discount or sales tax if there is one.', 'Read the sale price and how much you save.'],
      about: ['Shops often stack offers, like 25% off plus an extra 10%. The second discount applies to the already reduced price, which the calculator does for you.',
        'Sales tax is added after the discounts, as most tills do.'],
    },
  },

  'tip-calculator': {
    fields: [num('bill', 'Bill amount', 64, { min: 0 }), num('tip', 'Tip (%)', 15, { min: 0, max: 100 }), num('people', 'People', 2, { min: 1, step: 1 }), check('round', 'Round each share up to a whole number')],
    compute(v) {
      const b = need(v.bill, 'the bill', { min: 0 }), t = need(v.tip, 'the tip', { min: 0, max: 100 }) / 100, n = need(v.people, 'the number of people', { min: 1, max: 1000, int: true });
      let total = b * (1 + t), each = total / n;
      if (v.round) { each = Math.ceil(each); total = each * n; }
      return result([['Each person pays', money(each)], ['Tip', money(total - b)], ['Total', money(total)], ['Tip as a share of the bill', pct((total - b) / (b || 1))]]);
    },
    content: {
      steps: ['Enter the bill and the tip percentage.', 'Enter how many people are paying.', 'Read the tip, the total and each person’s share; tick rounding for easy cash.'],
      about: ['Usual tips differ from country to country, and in some places service is already included in the bill, so check before adding more.',
        'With rounding on, each share goes up to the next whole number and the extra goes to the tip.'],
    },
  },

  'split-bill': {
    fields: [num('total', 'Total bill', 100, { min: 0 }), num('people', 'People', 3, { min: 1, step: 1 }), num('tip', 'Tip (%) (optional)', '', { min: 0, max: 100 })],
    compute(v) {
      const b = need(v.total, 'the total', { min: 0 }), n = need(v.people, 'the number of people', { min: 1, max: 10000, int: true }), t = need(v.tip, 'the tip', { min: 0, max: 100, optional: true }) / 100;
      const total = cents(b * (1 + t)), s = splitCents(total, n);
      const items = [['Each share', money(s.base)], ['Total with tip', money(total)]];
      if (s.extra) items.push(['Fair to the cent', `${plural(s.extra, 'person', 'people')} pay ${money(s.high)}, ${plural(n - s.extra, 'person', 'people')} pay ${money(s.base)}`]);
      return result(items);
    },
    content: {
      howTo: 'How to split a bill', aboutTitle: 'About splitting a bill fairly',
      steps: ['Enter the total bill and the number of people.', 'Add a tip if you want one.', 'Read each share. If it does not divide evenly, the calculator says who pays the extra cent.'],
      about: ['100 shared by 3 is 33.33 each, which only adds up to 99.99. This calculator splits to the cent so the shares always add up to the exact total.',
        'For uneven splits, like one person who only had a drink, take their part off the total first.'],
    },
  },

  'unit-price': {
    fields: [num('p1', 'Item A price', 3.49, { min: 0 }), num('q1', 'Item A quantity', 500, { min: 0 }), num('p2', 'Item B price', 5.99, { min: 0 }), num('q2', 'Item B quantity', 1000, { min: 0 }),
      num('p3', 'Item C price (optional)', '', { min: 0 }), num('q3', 'Item C quantity (optional)', '', { min: 0 }), num('per', 'Show price per', 100, { min: 0 })],
    compute(v) {
      const per = need(v.per, 'the "price per" amount', { gt: 0 }), items = [];
      for (const k of ['1', '2', '3']) {
        if (k === '3' && v.p3 === '' && v.q3 === '') continue;
        const p = need(v[`p${k}`], `the price of item ${'ABC'[k - 1]}`, { min: 0 }), q = need(v[`q${k}`], `the quantity of item ${'ABC'[k - 1]}`, { gt: 0 });
        items.push({ name: `Item ${'ABC'[k - 1]}`, unit: (p / q) * per });
      }
      const best = items.reduce((a, b) => (b.unit < a.unit ? b : a));
      return result([['Best value', `${best.name} (${money(best.unit)} per ${f(per)})`], ...items.map((x) => [x.name, `${money(x.unit)} per ${f(per)}`]),
        ...items.filter((x) => x !== best).map((x) => [`${x.name} costs more by`, pct(x.unit / best.unit - 1)])]);
    },
    content: {
      steps: ['Enter the price and the quantity of each item, in the same unit (grams, millilitres, pieces).', 'Choose what to compare per, like 100 grams or 1 piece.', 'See which item is cheaper per unit and by how much.'],
      about: ['Bigger packs are not always cheaper. Comparing the price per unit shows the real deal, even across brands and pack sizes.',
        'Keep the units the same for every item: compare grams with grams, not grams with kilograms.'],
    },
  },

  'break-even-calculator': {
    fields: [num('fixed', 'Fixed costs (rent, salaries)', 5000, { min: 0 }), num('price', 'Price per unit', 25, { min: 0 }), num('variable', 'Variable cost per unit', 10, { min: 0 })],
    compute(v) {
      const F = need(v.fixed, 'the fixed costs', { min: 0 }), p = need(v.price, 'the price', { gt: 0 }), c = need(v.variable, 'the variable cost', { min: 0 });
      if (p <= c) throw new InputError('The price must be higher than the variable cost per unit, or every sale loses money.');
      const units = F / (p - c);
      return result([['Break-even units', f(Math.ceil(units - 1e-9), 0)], ['Break-even revenue', money(Math.ceil(units - 1e-9) * p)], ['Profit per unit', money(p - c)], ['Contribution margin', pct((p - c) / p)]]);
    },
    content: {
      steps: ['Enter your fixed costs for the period.', 'Enter the selling price and the variable cost of one unit.', 'Read how many units cover your costs, and the revenue that takes.'],
      about: ['Each sale adds its price minus its variable cost toward the fixed costs. Once those are covered you have broken even; every unit after that is profit.',
        'Units are rounded up, since half a sale does not count.'],
    },
  },

  'profit-margin': {
    fields: [pick('mode', 'I know', [['price', 'The cost and the selling price'], ['margin', 'The cost and the margin I want']], 'price'), num('cost', 'Cost', 60, { min: 0 }), num('price', 'Selling price', 100, { min: 0, when: { mode: 'price' } }), num('margin', 'Margin wanted (%)', 40, { min: 0, max: 99.99, when: { mode: 'margin' } })],
    compute(v) {
      const c = need(v.cost, 'the cost', { min: 0 });
      const p = v.mode === 'margin' ? c / (1 - need(v.margin, 'the margin', { min: 0, max: 99.99 }) / 100) : need(v.price, 'the selling price', { gt: 0 });
      return result([[v.mode === 'margin' ? 'Selling price' : 'Margin', v.mode === 'margin' ? money(p) : pct((p - c) / p)], ['Profit', money(p - c)], ['Margin', pct((p - c) / p)], ['Markup', c ? pct((p - c) / c) : 'n/a']]);
    },
    content: {
      steps: ['Choose whether you know the selling price or the margin you want.', 'Enter the cost, and the price or the margin.', 'Read the profit, the margin and the markup.'],
      about: ['Margin is profit as a share of the price; markup is profit as a share of the cost. A 50% markup is only a 33% margin, a common pricing mistake.',
        'To hit a target margin, the price is the cost divided by (1 minus the margin).'],
    },
  },

  'markup-calculator': {
    fields: [num('cost', 'Cost', 40, { min: 0 }), num('markup', 'Markup (%)', 50, { min: 0 })],
    compute(v) {
      const c = need(v.cost, 'the cost', { min: 0 }), m = need(v.markup, 'the markup', { min: 0, max: 100000 }) / 100, p = c * (1 + m);
      return result([['Selling price', money(p)], ['Profit', money(p - c)], ['Margin', p ? pct((p - c) / p) : 'n/a']]);
    },
    content: {
      steps: ['Enter what the item costs you.', 'Enter the markup percentage you add.', 'Read the selling price, the profit and the margin it gives.'],
      about: ['Markup is added on top of cost. Many shops price this way, then are surprised the margin is lower than the markup: 100% markup gives a 50% margin.',
        'Use the profit margin calculator when you start from the margin you want.'],
    },
  },

  'commission-calculator': {
    fields: [num('sales', 'Sales amount', 20000, { min: 0 }), num('rate', 'Commission rate (%)', 5, { step: 0.01, min: 0 }), num('base', 'Base pay (optional)', '', { min: 0 })],
    compute(v) {
      const s = need(v.sales, 'the sales amount', { min: 0 }), r = need(v.rate, 'the commission rate', { min: 0, max: 100 }) / 100, b = need(v.base, 'the base pay', { min: 0, optional: true });
      return result([['Commission', money(s * r)], ...(b ? [['Total pay', money(b + s * r)]] : []), ['Sales needed for 1,000 of commission', r ? money(1000 / r) : 'n/a']]);
    },
    content: {
      steps: ['Enter the value of the sales.', 'Enter the commission rate, and base pay if you get one.', 'Read the commission and the total pay.'],
      about: ['Commission is a share of the sales value. It is a quick check for sales staff, agents and affiliates on what a deal pays.',
        'Tiered plans pay different rates on different bands: work out each band separately and add them up.'],
    },
  },

  'freelance-rate-calculator': {
    fields: [num('income', 'Yearly income you want (after costs)', 60000, { min: 0 }), num('costs', 'Yearly business costs', 6000, { min: 0 }), num('tax', 'Tax rate (%)', 25, { min: 0, max: 90 }),
      num('hours', 'Billable hours per week', 25, { min: 0, max: 100 }), num('weeksOff', 'Weeks off per year', 6, { min: 0, max: 51 })],
    compute(v) {
      const inc = need(v.income, 'the income', { min: 0 }), cost = need(v.costs, 'the costs', { min: 0, optional: true }), tax = need(v.tax, 'the tax rate', { min: 0, max: 90, optional: true }) / 100;
      const h = need(v.hours, 'the billable hours', { gt: 0, max: 100 }), off = need(v.weeksOff, 'the weeks off', { min: 0, max: 51, optional: true });
      const hoursYear = h * (52 - off), need$ = inc / (1 - tax) + cost, hourly = need$ / hoursYear;
      return result([['Hourly rate', money(hourly)], ['Day rate (8 hours)', money(hourly * 8)], ['Yearly billing needed', money(need$)], ['Billable hours a year', f(hoursYear, 0)]]);
    },
    content: {
      steps: ['Enter the income you want to take home, your yearly business costs and your tax rate.', 'Enter how many hours a week you can actually bill and the weeks you take off.', 'Read the hourly and day rate you need to charge.'],
      about: ['Freelancers cannot bill every working hour: admin, sales and gaps between projects take time. Pricing on billable hours, not total hours, keeps the rate realistic.',
        'Tax is applied as a flat rate on the income part, a simplification. Check your local rules for the exact amount.'],
    },
  },

  'cpc-calculator': {
    fields: [num('cost', 'Ad spend', 500, { min: 0 }), num('clicks', 'Clicks', 1250, { min: 0 }), num('cpc', 'Cost per click', '', { min: 0 })],
    note: solveNote,
    compute(v) {
      const r = solve3(v, ['cost', 'clicks', 'cpc'], ['ad spend', 'clicks', 'cost per click'], 1);
      return result([['Cost per click', money(r.C)], ['Ad spend', money(r.A)], ['Clicks', f(r.B, 0)]]);
    },
    content: {
      steps: ['Enter any two of ad spend, clicks and cost per click.', 'Leave the one you want empty.', 'Read the missing value.'],
      about: ['Cost per click is ad spend divided by clicks. Turn it around to plan a budget: clicks you want times the expected CPC.',
        'Compare CPC across campaigns only with the same goal; a cheap click that never buys is not a bargain.'],
    },
  },

  'cpm-calculator': {
    fields: [num('cost', 'Ad spend', 300, { min: 0 }), num('impressions', 'Impressions', 120000, { min: 0 }), num('cpm', 'CPM (cost per 1,000)', '', { min: 0 })],
    note: solveNote,
    compute(v) {
      const r = solve3(v, ['cost', 'impressions', 'cpm'], ['ad spend', 'impressions', 'CPM'], 1000);
      return result([['CPM', money(r.C)], ['Ad spend', money(r.A)], ['Impressions', f(r.B, 0)]]);
    },
    content: {
      steps: ['Enter any two of ad spend, impressions and CPM.', 'Leave the one you want empty.', 'Read the missing value.'],
      about: ['CPM is the cost of 1,000 ad views (M is the Roman numeral for a thousand). It is how display, video and social ads are usually priced.',
        'Plan reach with it too: budget divided by CPM, times 1,000, is the number of impressions you can buy.'],
    },
  },

  'ctr-calculator': {
    fields: [num('clicks', 'Clicks', 240, { min: 0 }), num('impressions', 'Impressions', 12000, { min: 0 }), num('ctr', 'CTR (%)', '', { min: 0 })],
    note: solveNote,
    compute(v) {
      const r = solve3(v, ['clicks', 'impressions', 'ctr'], ['clicks', 'impressions', 'CTR'], 100);
      return result([['CTR', `${f(r.C, 2)}%`], ['Clicks', f(r.A, 0)], ['Impressions', f(r.B, 0)]]);
    },
    content: {
      steps: ['Enter any two of clicks, impressions and click-through rate.', 'Leave the one you want empty.', 'Read the missing value.'],
      about: ['Click-through rate is clicks divided by impressions. It tells you how well an ad, a search result or an email subject line gets attention.',
        'What counts as good depends on the channel: search ads, display banners and emails have very different averages.'],
    },
  },

  'roas-calculator': {
    fields: [num('revenue', 'Revenue from ads', 4000, { min: 0 }), num('spend', 'Ad spend', 1000, { min: 0 }), num('roas', 'ROAS (×)', '', { min: 0 })],
    note: solveNote,
    compute(v) {
      const r = solve3(v, ['revenue', 'spend', 'roas'], ['revenue', 'ad spend', 'ROAS'], 1);
      return result([['ROAS', `${f(r.C, 2)}× (${f(r.C * 100, 0)}%)`], ['Revenue', money(r.A)], ['Ad spend', money(r.B)]]);
    },
    content: {
      steps: ['Enter any two of revenue, ad spend and ROAS.', 'Leave the one you want empty.', 'Read the missing value.'],
      about: ['Return on ad spend is the revenue each unit of ad money brings back: 4× means 4 in sales for every 1 spent.',
        'ROAS uses revenue, not profit. Check your margins to know the ROAS you need to make money.'],
    },
  },

  'amount-in-words': {
    fields: [text('amount', 'Number or amount', '1234567.89'), pick('system', 'Number system', [['intl', 'International (million, billion)'], ['indian', 'Indian (lakh, crore)']]),
      pick('currency', 'Currency words', [['', 'None, just the number'], ['dollars|cents', 'Dollars and cents'], ['euros|cents', 'Euros and cents'], ['pounds|pence', 'Pounds and pence'], ['rupees|paise', 'Rupees and paise'], ['dirhams|fils', 'Dirhams and fils']], ''),
      check('upper', 'Capital letters (for cheques)')],
    compute(v) {
      const raw = String(v.amount || '').replace(/[,\s_]/g, '');
      if (!/^\d+(\.\d+)?$/.test(raw)) throw new InputError('Enter a positive number, like 1234.50.');
      const [w, d = ''] = raw.split('.');
      const whole = Number(w);
      if (!Number.isSafeInteger(whole)) throw new InputError('That number is too large.');
      let out;
      if (v.currency) {
        const [major, minor] = v.currency.split('|'), c = Number((d + '00').slice(0, 2)) + (d.length > 2 && +d[2] >= 5 ? 1 : 0);
        const wh = c === 100 ? whole + 1 : whole, cc = c === 100 ? 0 : c;
        out = `${inWords(wh, v.system)} ${wh === 1 ? major.replace(/s$/, '') : major}${cc ? ` and ${inWords(cc)} ${cc === 1 ? ({ pence: 'penny', paise: 'paisa' }[minor] || minor.replace(/s$/, '')) : minor}` : ''} only`;
      } else out = inWords(whole, v.system) + (d ? ` point ${[...d].map((x) => ONES[+x]).join(' ')}` : '');
      out = out[0].toUpperCase() + out.slice(1);
      if (v.upper) out = out.toUpperCase();
      return result([['In words', out]], { text: out });
    },
    content: {
      howTo: 'How to write an amount in words', aboutTitle: 'About writing amounts in words',
      steps: ['Type the number or amount, with or without commas.', 'Choose international or Indian grouping and, if you want, a currency.', 'Copy the words for your cheque, invoice or contract.'],
      about: ['Cheques and legal documents often need the amount written out in words so it cannot be changed. The Indian system groups large numbers in lakhs and crores; the international one in millions and billions.',
        'With a currency, the cents are rounded to two places and the text ends with "only", as banks expect.'],
    },
  },

  'electricity-cost-calculator': {
    fields: [num('watts', 'Power (watts)', 1500, { min: 0 }), num('hours', 'Hours used per day', 3, { min: 0, max: 24 }), num('price', 'Price per kWh', 0.25, { step: 0.001, min: 0 }), num('qty', 'How many', 1, { min: 1, step: 1 })],
    compute(v) {
      const w = need(v.watts, 'the power', { min: 0 }), h = need(v.hours, 'the hours per day', { min: 0, max: 24 }), p = need(v.price, 'the price per kWh', { min: 0 }), q = need(v.qty, 'how many', { min: 1, int: true, max: 100000 });
      const kwh = (w * h * q) / 1000;
      return result([['Cost per day', money(kwh * p)], ['Cost per month (30 days)', money(kwh * p * 30)], ['Cost per year', money(kwh * p * 365)], ['Energy per day', `${f(kwh, 3)} kWh`]]);
    },
    content: {
      steps: ['Enter the appliance’s power in watts (on its label) and how many hours a day it runs.', 'Enter your electricity price per kWh from your bill.', 'Read the running cost per day, month and year.'],
      about: ['Energy is power times time: a 1,500 W heater on for 2 hours uses 3 kWh. Multiply by your price per kWh for the cost.',
        'Fridges, air conditioners and heaters cycle on and off, so their real hours are lower than the hours they are switched on.'],
    },
  },

  'fuel-cost-calculator': {
    fields: [num('distance', 'Distance', 300, { min: 0 }), pick('dunit', 'Distance in', [['km', 'Kilometres'], ['mi', 'Miles']]),
      num('eff', 'Fuel economy', 7, { min: 0, step: 0.1 }), pick('eunit', 'Economy in', [['l100', 'Litres per 100 km'], ['kml', 'Km per litre'], ['mpgus', 'Miles per US gallon'], ['mpguk', 'Miles per UK gallon']]),
      num('price', 'Fuel price', 1.8, { min: 0, step: 0.01 }), pick('punit', 'Price per', [['l', 'Litre'], ['galus', 'US gallon'], ['galuk', 'UK gallon']]), check('round', 'Return trip (double it)')],
    compute(v) {
      let km = need(v.distance, 'the distance', { min: 0 }) * (v.dunit === 'mi' ? 1.609344 : 1);
      if (v.round) km *= 2;
      const e = need(v.eff, 'the fuel economy', { gt: 0 });
      const l100 = { l100: e, kml: 100 / e, mpgus: 235.214583 / e, mpguk: 282.480936 / e }[v.eunit];
      const litres = (km * l100) / 100, perUnit = { l: 1, galus: 3.785411784, galuk: 4.54609 }[v.punit];
      const cost = (litres / perUnit) * need(v.price, 'the fuel price', { min: 0 });
      return result([['Fuel cost', money(cost)], ['Fuel needed', `${f(litres, 1)} litres (${f(litres / 3.785411784, 1)} US gal)`], ['Cost per km', money(cost / (km || 1))], ['Cost per mile', money((cost / (km || 1)) * 1.609344)]]);
    },
    content: {
      steps: ['Enter the trip distance in kilometres or miles.', 'Enter your car’s fuel economy in the unit you know.', 'Enter the fuel price and read the cost of the trip.'],
      about: ['Mixes units freely: miles per US gallon with a price per litre works. US and UK gallons are different sizes, which is why the same car shows a higher mpg in the UK.',
        'Real use depends on speed, traffic and load, so add a little margin for a long drive.'],
    },
  },

  'invoice-generator': {
    fields: [pick('kind', 'Document', [['invoice', 'Invoice'], ['quote', 'Quote / estimate'], ['receipt', 'Receipt']]),
      text('number', 'Number', 'INV-0001'), date('issued', 'Date'),
      num('terms', 'Payment due in (days)', 14, { min: 0, step: 1, when: { kind: 'invoice' } }),
      num('valid', 'Valid for (days)', 30, { min: 0, step: 1, when: { kind: 'quote' } }),
      text('paidBy', 'Paid by', 'Bank transfer', { when: { kind: 'receipt' } }),
      area('from', 'From (your name, address, tax number)', 'Your Company Ltd\n1 Example Street\nhello@example.com', { rows: 4 }),
      area('to', 'To (client)', 'Client Name\nClient address', { rows: 3 }),
      area('items', 'Items: description | quantity | unit price (one per line)', 'Website design | 1 | 1200\nHosting, per month | 12 | 15.50', { rows: 5 }),
      text('currency', 'Currency code (USD, EUR, GBP, INR, JPY…)', 'USD'),
      num('discount', 'Discount (%)', 0, { min: 0, max: 100 }),
      text('taxLabel', 'Tax name', 'Tax'), num('tax', 'Tax rate (%)', 0, { min: 0, max: 100 }),
      area('notes', 'Notes or payment details', 'Thank you for your business.', { rows: 3 }),
      pick('paper', 'Paper size', [['A4', 'A4'], ['Letter', 'US Letter']])],
    compute(v) {
      const cur = currencyOf(v.currency);
      const lines = parseLines(v.items, ['description', 'quantity', 'unit price'], 2).map((cols, i) => {
        const [desc, q, p] = cols.length === 2 ? [cols[0], '1', cols[1]] : cols;
        const qty = parseAmount(q, `the quantity on line ${i + 1}`), price = parseAmount(p, `the price on line ${i + 1}`);
        return { desc, qty, price, total: roundMinor(qty * price * 10 ** cur.digits) };
      });
      const sub = lines.reduce((s, l) => s + l.total, 0);
      const disc = roundMinor((sub * need(v.discount, 'the discount', { min: 0, max: 100, optional: true })) / 100);
      const rate = need(v.tax, 'the tax rate', { min: 0, max: 100, optional: true });
      const tax = roundMinor(((sub - disc) * rate) / 100), total = sub - disc + tax;
      const m = (minor) => cur.fmt(minor / 10 ** cur.digits);
      const issued = day(v.issued, 'the date');
      const title = { invoice: 'Invoice', quote: 'Quote', receipt: 'Receipt' }[v.kind] || 'Invoice';
      const meta = [[`${title} no.`, String(v.number || '').trim() || '-'], ['Date', longDate(issued)]];
      if (v.kind === 'invoice') meta.push(['Due', longDate(issued + need(v.terms, 'the payment days', { min: 0, int: true, optional: true }))]);
      if (v.kind === 'quote') meta.push(['Valid until', longDate(issued + need(v.valid, 'the days the quote is valid', { min: 0, int: true, optional: true }))]);
      if (v.kind === 'receipt' && String(v.paidBy || '').trim()) meta.push(['Paid by', String(v.paidBy).trim()]);
      const taxName = String(v.taxLabel || '').trim() || 'Tax';
      const totals = [['Subtotal', m(sub)]];
      if (disc) totals.push([`Discount (${f(+v.discount, 2)}%)`, `-${m(disc)}`]);
      if (rate) totals.push([`${taxName} (${f(rate, 3)}%)`, m(tax)]);
      totals.push([v.kind === 'receipt' ? 'Total paid' : v.kind === 'quote' ? 'Total' : 'Total due', m(total), true]);
      const rows = lines.map((l) => [l.desc, f(l.qty, 6), cur.fmt(l.price, 6), m(l.total)]);
      const name = `${title.toLowerCase()}-${fileSafe(v.number) || ymdOf(issued)}.pdf`;
      return result([[totals.at(-1)[0], m(total)], ...totals.slice(0, -1), ...meta.slice(1)], {
        table: { head: ['Description', 'Qty', 'Unit price', 'Amount'], rows },
        note: `${lines.length} line${lines.length > 1 ? 's' : ''}. Each line is rounded to the currency's smallest unit; ${taxName.toLowerCase()} is worked out once on the total after any discount.`,
        text: [...meta.map(([k, x]) => `${k}: ${x}`), '', ...rows.map((r) => r.join('\t')), '', ...totals.map(([k, x]) => `${k}: ${x}`)].join('\n'),
        files: [{ label: `Download ${title.toLowerCase()} PDF`, name, type: 'application/pdf', make: () => pdfOf({
          title, size: v.paper, fileTitle: `${title} ${String(v.number || '').trim()}`.trim(), meta,
          parties: [{ label: 'From', text: v.from }, { label: v.kind === 'receipt' ? 'Received from' : v.kind === 'quote' ? 'For' : 'Bill to', text: v.to }],
          table: { head: ['Description', 'Qty', 'Unit price', 'Amount'], rows, align: ['left', 'right', 'right', 'right'], widths: [5, 1.2, 2, 2] },
          totals, notes: [{ label: 'Notes', text: v.notes }],
        }) }],
      });
    },
    content: {
      howTo: 'How to make an invoice, quote or receipt',
      steps: ['Choose invoice, quote or receipt, and fill in the number and date.', 'Type your details and your client’s, one line each.', 'List the items as "description | quantity | unit price", one per line. Paste straight from a spreadsheet works too (tab-separated).', 'Set the currency code, any discount and the tax rate, then download the PDF.'],
      about: ['Totals are worked out in whole cents (or yen, or fils) so they always add up: each line is rounded to the currency\'s smallest unit, then any discount and the tax are applied once to the total. Currencies with no decimals (JPY, KRW) or three (KWD, BHD) are handled.',
        'Names, addresses and descriptions can be in any language: the PDF uses fonts for Latin, Cyrillic, Greek, Arabic, Hebrew, Indian scripts, Thai, Chinese, Japanese and Korean, and currency signs like ₹, ₩ and ₺ draw correctly.',
        'Nothing you type leaves your browser and there is no watermark. Check the tax rules where you work: some countries require extra details on an invoice, such as your tax number.'],
    },
  },

  'expense-report': {
    fields: [text('name', 'Name', 'Your name'), text('period', 'Period or trip', 'December 2026'),
      area('items', 'Expenses: date | description | category | amount (one per line)', '2026-12-02 | Taxi to client meeting | Travel | 23.40\n2026-12-02 | Lunch with client | Meals | 48.00\n2026-12-05 | Train ticket | Travel | 64.10', { rows: 6 }),
      text('currency', 'Currency code', 'USD'), area('notes', 'Notes', '', { rows: 2 }), pick('paper', 'Paper size', [['A4', 'A4'], ['Letter', 'US Letter']])],
    compute(v) {
      const cur = currencyOf(v.currency);
      const rows = parseLines(v.items, ['date', 'description', 'category', 'amount'], 2).map((cols, i) => {
        let dateNo = null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(cols[0])) dateNo = day(cols.shift(), `the date on line ${i + 1}`);
        const amount = roundMinor(parseAmount(cols.pop(), `the amount on line ${i + 1}`) * 10 ** cur.digits);
        const [desc = '', category = 'Other'] = cols;
        if (!desc) throw new InputError(`Line ${i + 1}: add a description.`);
        return { dateNo, desc, category: category || 'Other', amount };
      });
      const m = (minor) => cur.fmt(minor / 10 ** cur.digits);
      const byCat = new Map();
      for (const r of rows) byCat.set(r.category, (byCat.get(r.category) || 0) + r.amount);
      const total = rows.reduce((s, r) => s + r.amount, 0);
      const cats = [...byCat].sort((a, b) => b[1] - a[1]);
      const table = rows.map((r) => [r.dateNo === null ? '' : longDate(r.dateNo), r.desc, r.category, m(r.amount)]);
      const base = fileSafe(`expenses-${v.period || ''}`) || 'expenses';
      const csv = [['Date', 'Description', 'Category', 'Amount', 'Currency'], ...rows.map((r) => [r.dateNo === null ? '' : ymdOf(r.dateNo), r.desc, r.category, (r.amount / 10 ** cur.digits).toFixed(cur.digits), cur.code])]
        .map((r) => r.map(csvCell).join(',')).join('\r\n');
      const totals = [...cats.map(([c, a]) => [c, m(a)]), ['Total', m(total), true]];
      return result([['Total', m(total)], ['Expenses', String(rows.length)], ...cats.map(([c, a]) => [c, m(a)])], {
        table: { head: ['Date', 'Description', 'Category', 'Amount'], rows: table },
        text: [...table.map((r) => r.join('\t')), '', ...totals.map(([k, x]) => `${k}: ${x}`)].join('\n'),
        files: [
          { label: 'Download PDF report', name: `${base}.pdf`, type: 'application/pdf', make: () => pdfOf({
            title: 'Expense report', size: v.paper, meta: [['Name', String(v.name || '').trim() || '-'], ['Period', String(v.period || '').trim() || '-'], ['Total', m(total)]],
            table: { head: ['Date', 'Description', 'Category', 'Amount'], rows: table, align: ['left', 'left', 'left', 'right'], widths: [1.6, 3.4, 1.6, 1.6] },
            totals, notes: [{ label: 'Notes', text: v.notes }] }) },
          { label: 'Download CSV', name: `${base}.csv`, type: 'text/csv;charset=utf-8', data: `\uFEFF${csv}` },
        ],
      });
    },
    content: {
      howTo: 'How to make an expense report',
      steps: ['Type each expense on its own line as "date | description | category | amount". The date (YYYY-MM-DD) is optional.', 'Pick the currency and add your name and the period.', 'Check the totals by category, then download the PDF to submit, or the CSV for a spreadsheet.'],
      about: ['Amounts are added in whole cents so the category totals always match the grand total. "1,234.50" and "1.234,50" both read as one thousand two hundred thirty-four and a half.',
        'The CSV opens in Excel, Google Sheets and Numbers with accented and non-Latin text intact. Cells that start with =, +, - or @ are written as plain text, so a description can never run as a spreadsheet formula.'],
    },
  },
};

// ---------- business documents ----------
// Currency by ISO code, with its number of minor-unit digits from Intl (USD 2, JPY 0, KWD 3).
export function currencyOf(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) throw new InputError('Enter a 3-letter currency code, like USD, EUR, GBP or INR.');
  const known = Intl.supportedValuesOf?.('currency');
  if (known && !known.includes(c)) throw new InputError(`${c} is not a currency code this browser knows.`);
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency: c }).resolvedOptions().maximumFractionDigits;
  const fmts = new Map();
  const fmt = (x, max = digits) => {
    if (!fmts.has(max)) fmts.set(max, new Intl.NumberFormat(undefined, { style: 'currency', currency: c, minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, max) }));
    return fmts.get(max).format(x);
  };
  return { code: c, digits, fmt };
}

// Round half away from zero to a whole minor unit, after cleaning float noise (0.1 * 3 * 100 = 30.000000000000004).
export const roundMinor = (x) => Math.sign(x) * Math.round(Math.abs(Number(x.toPrecision(12))));

// "1,234.50", "1.234,50", "1 234,5", "$19.99", "-5" -> number. A lone comma with 3 digits after it is a
// thousands separator ("1,234" = 1234); with 1-2 digits it is a decimal comma ("12,5" = 12.5).
export function parseAmount(raw, label) {
  let s = String(raw ?? '').replace(/[\s\u00a0\u202f'’]/g, '');
  const neg = /^-|^\(.*\)$/.test(s) || /^[^\d]*-/.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (!s || !/\d/.test(s)) throw new InputError(`Enter ${label}.`);
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  let norm;
  if (dots && commas) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const [int, frac, extra] = s.split(dec);
    if (extra !== undefined || /[.,]/.test(frac)) throw new InputError(`${cap(label)} is not a number I can read.`);
    norm = `${int.replace(/[.,]/g, '')}.${frac}`;
  } else if (commas || dots) {
    const sep = commas ? ',' : '.', n = commas || dots;
    if (n > 1 || (sep === ',' && /^\d{1,3}(,\d{3})+$/.test(s))) {
      // Thousands groups (1,234,567), or Indian lakh/crore groups with commas (2,50,000 or 1,23,45,678).
      const grouped = new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(s) || (sep === ',' && /^\d{1,2}(,\d{2})*,\d{3}$/.test(s));
      if (!grouped) throw new InputError(`${cap(label)} is not a number I can read.`);
      norm = s.split(sep).join('');
    } else norm = s.replace(sep, '.');
  } else norm = s;
  const x = Number(norm);
  if (!Number.isFinite(x) || x > 1e12) throw new InputError(`${cap(label)} is not a number I can read.`);
  return neg ? -x : x;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Lines split on "|" or tabs (pasted from a spreadsheet). Blank lines are skipped.
export function parseLines(src, cols, minCols) {
  const lines = String(src || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw new InputError(`Add at least one line: ${cols.join(' | ')}.`);
  if (lines.length > 500) throw new InputError('That is more than 500 lines. Split it into several documents.');
  return lines.map((l, i) => {
    const parts = l.split(/\t|\|/).map((x) => x.trim());
    if (parts.length < minCols || parts.length > cols.length) throw new InputError(`Line ${i + 1}: write it as "${cols.join(' | ')}".`);
    return parts;
  });
}

const longDate = (dayNo) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(dayNo * 86400000);
const ymdOf = (dayNo) => new Date(dayNo * 86400000).toISOString().slice(0, 10);
const fileSafe = (s) => String(s || '').trim().replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
// CSV cell: quoted when needed; a leading = + - @ (or tab/CR) gets a ' so spreadsheets show text, not a formula.
export const csvCell = (x) => {
  let s = String(x ?? '');
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// The PDF engine and fonts load only now, when the download button is clicked.
async function pdfOf(doc) {
  const [{ makeDoc }, { loadFont }, { setFontLoader }] = await Promise.all([import('./pdfdoc.js'), import('../fonts.js'), import('../text.js')]);
  setFontLoader(loadFont);
  return makeDoc(doc);
}
