// "Type in, get the result" tools: names and descriptions only, loaded with every page (menus, search,
// sitemap, prerender). Each section's fields, maths and page text live in kit/<section>.js and load only
// when one of its tools is opened.

export const SECTIONS = {
  finance: { label: 'Finance & business calculators', path: 'finance-calculators', color: '#23774a',
    lead: 'Loans, interest, savings, prices, margins and ad metrics: free calculators that work out the numbers in your browser.' },
  calc: { label: 'Calculators & converters', path: 'calculators', color: '#b4541f',
    lead: 'Percentages, fractions, dates, health, units and a scientific calculator: free, instant and private.' },
  util: { label: 'Everyday utilities', path: 'utilities', color: '#5b45b0',
    lead: 'QR codes, barcodes, timers, random pickers, time zones and link tagging: free tools that run in your browser.' },
};

// [id, section, glyph, name, short description, search words]
const ROWS = [
  // ---------- finance ----------
  ['loan-calculator', 'finance', '⌂', 'Loan calculator', 'Monthly payment, total interest and a year-by-year schedule for any loan or mortgage.', 'emi mortgage home car personal loan repayment amortization'],
  ['compound-interest', 'finance', '↗', 'Compound interest calculator', 'See how savings grow with compound or simple interest and monthly top-ups.', 'simple interest rule of 72 savings growth investment'],
  ['sip-calculator', 'finance', '⇡', 'Monthly investment (SIP) calculator', 'What a fixed monthly investment could grow to at an expected yearly return.', 'sip systematic investment plan mutual fund monthly saving'],
  ['cagr-calculator', 'finance', '⤴', 'CAGR calculator', 'The average yearly growth rate between a start value and an end value.', 'compound annual growth rate return'],
  ['inflation-calculator', 'finance', '⇧', 'Inflation calculator', 'What today’s money will cost in the future, and what it will be worth.', 'purchasing power future cost'],
  ['savings-goal', 'finance', '◎', 'Savings goal calculator', 'How much to save each month to reach a target amount by a date.', 'saving plan target monthly'],
  ['roi-calculator', 'finance', '⟳', 'ROI calculator', 'Return on investment as a percentage, with the yearly rate if you add the time held.', 'return on investment profit gain'],
  ['salary-calculator', 'finance', '¤', 'Salary converter', 'Turn an hourly, daily, weekly, monthly or yearly pay into all the others.', 'hourly wage annual income pay converter'],
  ['vat-calculator', 'finance', '⅌', 'VAT & sales tax calculator', 'Add tax to a net price, or take it out of a gross price.', 'gst sales tax vat inclusive exclusive'],
  ['discount-calculator', 'finance', '−', 'Discount calculator', 'The sale price and how much you save, with an optional second discount and tax.', 'sale price percent off savings'],
  ['tip-calculator', 'finance', '+', 'Tip calculator', 'The tip, the total and each person’s share of a bill.', 'gratuity restaurant'],
  ['split-bill', 'finance', '÷', 'Split the bill', 'Share a bill fairly to the cent, with an optional tip.', 'split check share expenses friends'],
  ['unit-price', 'finance', '≈', 'Unit price comparison', 'Compare price per kilo, litre or item to find the better deal.', 'price per unit best value grocery'],
  ['break-even-calculator', 'finance', '⨯', 'Break-even calculator', 'How many units you must sell to cover your fixed costs.', 'break even point fixed variable cost'],
  ['profit-margin', 'finance', '▤', 'Profit margin calculator', 'Profit, margin and markup from cost and price, or the price for a target margin.', 'gross margin revenue'],
  ['markup-calculator', 'finance', '▲', 'Markup calculator', 'The selling price for a markup on cost, and the margin it gives.', 'markup percentage price'],
  ['commission-calculator', 'finance', '¢', 'Commission calculator', 'Commission on a sale, with an optional base pay.', 'sales commission rate earnings'],
  ['freelance-rate-calculator', 'finance', '✎', 'Freelance rate calculator', 'The hourly and day rate you need to reach a yearly income.', 'hourly rate contractor consultant'],
  ['cpc-calculator', 'finance', '⌖', 'CPC calculator', 'Cost per click from ad spend and clicks, or any one from the other two.', 'cost per click advertising ppc'],
  ['cpm-calculator', 'finance', '◉', 'CPM calculator', 'Cost per thousand views from ad spend and impressions, or any one from the other two.', 'cost per mille impressions advertising'],
  ['ctr-calculator', 'finance', '↘', 'CTR calculator', 'Click-through rate from clicks and impressions, or any one from the other two.', 'click through rate ads email'],
  ['roas-calculator', 'finance', '⇄', 'ROAS calculator', 'Return on ad spend from revenue and ad cost, or any one from the other two.', 'return on ad spend marketing'],
  ['amount-in-words', 'finance', 'Ⓐ', 'Amount in words', 'Write a number or an amount of money in words, for cheques and invoices.', 'number to words cheque check spell out lakh crore'],
  ['electricity-cost-calculator', 'finance', 'ϟ', 'Electricity cost calculator', 'What an appliance costs to run per day, month and year.', 'power energy kwh watt bill'],
  ['fuel-cost-calculator', 'finance', '⇢', 'Fuel cost calculator', 'The fuel and money a trip needs, in litres or gallons, km or miles.', 'petrol gas trip mpg mileage'],
  ['invoice-generator', 'finance', '❏', 'Invoice generator', 'Make an invoice, quote or receipt as a PDF, with discount and tax worked out.', 'invoice maker receipt quote estimate bill template pdf'],
  ['expense-report', 'finance', '≡', 'Expense report', 'List expenses, total them by category, and download a PDF or CSV report.', 'expenses reimbursement claim receipts travel report'],
  // ---------- calculators & converters ----------
  ['percentage-calculator', 'calc', '%', 'Percentage calculator', 'X% of Y, what percent X is of Y, percentage change and more.', 'percent increase decrease change'],
  ['fraction-calculator', 'calc', '½', 'Fraction calculator', 'Add, subtract, multiply and divide fractions, simplified, with mixed numbers.', 'fractions simplify mixed number'],
  ['proportion-calculator', 'calc', '∷', 'Ratio & proportion calculator', 'Solve a:b = c:x and simplify any ratio.', 'ratio rule of three proportion'],
  ['gcd-lcm', 'calc', '⋮', 'GCD, LCM & prime factors', 'Greatest common divisor, least common multiple and prime factors of whole numbers.', 'hcf gcf lcm prime number checker factorization'],
  ['quadratic-solver', 'calc', 'x²', 'Quadratic equation solver', 'Roots of ax² + bx + c = 0, real or complex, with the vertex.', 'quadratic formula roots discriminant'],
  ['scientific-calculator', 'calc', '√', 'Scientific calculator', 'Type any calculation: powers, roots, logs, trig, factorials and brackets.', 'calculator log sin cos exponent modulo factorial'],
  ['roman-numerals', 'calc', 'Ⅻ', 'Roman numeral converter', 'Numbers to Roman numerals and back, from 1 to 3999.', 'roman numbers converter'],
  ['statistics-calculator', 'calc', 'σ', 'Statistics calculator', 'Mean, median, mode, standard deviation, percentiles and weighted average.', 'average mean median standard deviation variance percentile'],
  ['age-calculator', 'calc', '⧗', 'Age calculator', 'Exact age in years, months and days, and the days to the next birthday.', 'birthday age on date'],
  ['date-difference', 'calc', '▦', 'Date calculator', 'Days, weeks and working days between dates, or add days to a date.', 'days between dates working days add days week number'],
  ['time-calculator', 'calc', '◷', 'Time calculator', 'Add up hours and minutes, or find the time between two clock times.', 'hours minutes duration timesheet'],
  ['bmi-calculator', 'calc', 'Ω', 'BMI calculator', 'Body mass index for adults in metric or imperial units, with the healthy range.', 'body mass index weight height'],
  ['calorie-calculator', 'calc', '◬', 'Calorie calculator', 'Daily calories to keep, lose or gain weight, from the Mifflin-St Jeor formula.', 'bmr tdee calories diet'],
  ['pace-calculator', 'calc', '⚑', 'Running pace calculator', 'Pace per km and per mile, speed, and finish times for common races.', 'running pace speed marathon 5k'],
  ['resolution-calculator', 'calc', '▣', 'Resolution & print size calculator', 'Megapixels, aspect ratio and print size of an image at any DPI.', 'megapixels aspect ratio dpi print size'],
  ['unit-converter', 'calc', '⇋', 'Unit converter', 'Length, weight, temperature, volume, area, speed and data units.', 'convert metric imperial length weight temperature'],
  // ---------- everyday utilities ----------
  ['qr-generator', 'util', '⊞', 'QR code generator', 'Make a QR code for a link, text, Wi-Fi, email, phone or contact card, as PNG or SVG.', 'qr code maker wifi vcard link url'],
  ['qr-scanner', 'util', '⌕', 'QR code scanner', 'Read a QR code from a photo, a screenshot or your camera, right in the browser.', 'qr reader scan decode camera image'],
  ['barcode-generator', 'util', '⦀', 'Barcode generator', 'Code 128, EAN-13, UPC-A, Code 39 and ITF-14 barcodes, with the check digit worked out.', 'barcode ean upc code128 product label sku'],
  ['countdown-timer', 'util', '◔', 'Countdown timer', 'A timer for any length of time or to a date, with a beep at the end.', 'timer countdown alarm event online timer'],
  ['pomodoro-timer', 'util', '◕', 'Pomodoro timer', 'Focus in 25-minute blocks with short and long breaks, and a beep when each ends.', 'pomodoro focus study timer productivity'],
  ['random-number', 'util', '#', 'Random number generator', 'Fair random numbers in any range, with or without repeats.', 'rng dice lottery random integer draw'],
  ['random-picker', 'util', '☰', 'Random name picker', 'Pick winners from a list, shuffle it, or split it into fair teams.', 'raffle giveaway draw shuffle teams wheel name picker'],
  ['random-color', 'util', '◐', 'Random colour generator', 'Random colours in HEX, RGB or HSL, from pastel to vivid.', 'color palette hex rgb random colour generator'],
  ['timezone-converter', 'util', '⊙', 'Time zone converter', 'Convert a time between any two time zones, with daylight saving worked out.', 'time zone world clock meeting planner utc gmt est ist'],
  ['utm-builder', 'util', '⇥', 'UTM link builder', 'Add utm_source, medium and campaign tags to a link for your analytics.', 'utm campaign url builder google analytics tracking link'],
];

export const KIT = ROWS.map(([id, sec, glyph, name, desc, keys]) => ({ id, sec, glyph, name, desc, keys, kit: true }));
export const kitById = (id) => KIT.find((t) => t.id === id);
export const sectionByPath = (path) => Object.entries(SECTIONS).find(([, s]) => s.path === path);
export const kitColor = (t) => SECTIONS[t.sec].color;

// The section's code, loaded on demand (Vite splits each into its own file).
const LOADERS = { finance: () => import('./finance.js'), calc: () => import('./calculators.js'), util: () => import('./utilities.js') };
export const loadSection = (sec) => LOADERS[sec]();
