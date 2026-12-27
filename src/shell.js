// Page markup as HTML strings, shared by the browser (main.js builds the live page from these) and the server
// (prerendered into index.html so crawlers that don't run JavaScript still see real content). No DOM here.
import { TOOLS, CATS, color, SIZE_PAGES, EXAM_PAGES, IMAGE_SIZE_PAGES, IMAGE_CONVERT_PAGES } from './tools.js';
import { TOOL_CONTENT } from './content.js';
import { pageHTML, SOURCE_URL } from './pages.js';
import { workflowCard } from './workflows.js';
import { SIZE_RESULTS } from './size-results.js';
import { PAGES_FIT } from './pages-fit.js';
import { KIT, SECTIONS, kitById, sectionByPath, kitColor } from './kit/registry.js';

export { SOURCE_URL };
const GITHUB_MARK = '<svg width="22" height="22" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const byId = (id) => TOOLS.find((t) => t.id === id);

const CONVERT_TO = ['jpg-to-pdf', 'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'html-to-pdf'];
const CONVERT_FROM = ['pdf-to-jpg', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel', 'pdf-to-pdfa', 'pdf-to-markdown'];
// The menu is on every page, so it holds the most-used tools only: with all 80 links in it, two thirds of the words
// on a typical page were the same menu. /page/tools has the full list, and the home page has search.
export const MENU = { organize: ['merge-pdf', 'split-pdf', 'remove-pages', 'organize-pdf'], optimize: ['compress-pdf', 'compress-pdf-to-size', 'ocr-pdf'],
  edit: ['edit-pdf', 'rotate-pdf', 'add-page-numbers', 'pdf-forms'], security: ['protect-pdf', 'unlock-pdf', 'sign-pdf'], image: ['compress-image', 'resize-image', 'convert-image'] };
export const link = (id) => { const t = byId(id); return `<a href="/${t.id}"><span class="mini" style="--c:${color(t)}">${t.glyph}</span>${esc(t.name)}</a>`; };

export const headerHTML = () => `<header class="top">
  <a class="logo" href="/"><picture><source media="(max-width: 520px)" srcset="/logo-mark.svg" width="58" height="36"><img src="/logo.svg" alt="PDFturtle" width="179" height="36"></picture></a>
  <nav>
    <a class="hide-sm" href="/merge-pdf">Merge PDF</a>
    <a class="hide-sm" href="/split-pdf">Split PDF</a>
    <a class="hide-sm" href="/compress-pdf">Compress PDF</a>
    <div class="menu hide-sm"><button aria-expanded="false">Convert PDF ▾</button><div class="drop cols">
      <div><span class="dh">Convert to PDF</span>${CONVERT_TO.map(link).join('')}</div>
      <div><span class="dh">Convert from PDF</span>${CONVERT_FROM.map(link).join('')}</div></div></div>
    <div class="menu"><button aria-expanded="false">All PDF tools ▾</button><div class="drop cols mega">
      ${Object.entries(MENU).map(([k, ids]) => `<div><span class="dh">${CATS[k].label}</span>${ids.map(link).join('')}</div>`).join('')}
      <div><span class="dh">More free tools</span>${Object.values(SECTIONS).map((s) => `<a href="/${s.path}"><span class="mini" style="--c:${s.color}">${KIT.find((x) => SECTIONS[x.sec] === s).glyph}</span>${esc(s.label)}</a>`).join('')}<a class="see-all" href="/page/tools">See all ${TOOLS.filter((t) => !t.variant).length + KIT.length} tools →</a></div>
    </div></div>
  </nav>
  <a class="gh" href="${SOURCE_URL}" rel="noopener" title="PDFturtle is open source: view the code on GitHub" aria-label="PDFturtle is open source: view the code on GitHub">${GITHUB_MARK}</a>
</header>`;

export const footerHTML = () => `<footer class="site-foot"><div class="foot-cols">
  <div><h2>Product</h2><a href="/">Home</a><a href="/page/features">Features</a><a href="/page/pricing">Pricing</a><a href="/page/tools">Tools</a><a href="/page/faq">FAQ</a></div>
  <div><h2>Resources</h2><a href="/workflows">Workflows</a><a href="/page/developers">Developers & self-hosting</a></div>
  <div><h2>Solutions</h2><a href="/page/business">Business</a><a href="/page/education">Education</a></div>
  <div><h2>Legal</h2><a href="/page/security">Security</a><a href="/page/privacy">Privacy policy</a><a href="/page/terms">Terms & conditions</a><a href="/page/cookies">Cookies</a></div>
  <div><h2>Company</h2><a href="/page/about">About us</a><a href="/page/contact">Contact us</a></div>
</div><div class="foot-line"><span>© PDFturtle ${new Date().getFullYear()} · Your PDF editor</span></div></footer>`;

const card = (t) => `<a class="card" href="/${t.id}" data-cat="${t.cat}">
  <span class="ico" style="--c:${color(t)}">${t.glyph}</span>
  <h2>${esc(t.name)}</h2><p>${esc(t.desc)}</p></a>`;

// Homepage order: the most-used tools first; tools listed only in menus go last.
const HOME_ORDER = ['merge-pdf', 'split-pdf', 'compress-pdf', 'compress-pdf-to-size', 'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel', 'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf',
  'edit-pdf', 'pdf-to-jpg', 'jpg-to-pdf', 'sign-pdf', 'add-watermark', 'rotate-pdf', 'html-to-pdf', 'unlock-pdf', 'protect-pdf', 'organize-pdf', 'pdf-to-pdfa',
  'repair-pdf', 'add-page-numbers', 'scan-to-pdf', 'ocr-pdf', 'compare-pdf', 'redact-pdf', 'crop-pdf', 'pdf-forms', 'summarize-pdf', 'translate-pdf', 'pdf-to-markdown'];

export const homeMainHTML = () => `<main class="home">
  <h1>Every tool you need to work with PDFs in one place</h1>
  <p class="lead">Every tool you need to use PDFs, at your fingertips. All are 100% free and run in your browser — merge, split, compress, convert, rotate, unlock and watermark PDFs with just a few clicks.</p>
  <div class="trust"><span>🔒 Most tools run in your browser: your files never leave your device</span>
    <a href="${SOURCE_URL}" rel="noopener">Open source: read every line of the code</a><span>No sign-up, no watermark</span></div>
  <form class="tool-search" role="search"><input type="search" aria-label="Search all tools" placeholder="Search ${TOOLS.filter((t) => !t.variant).length + KIT.length} tools: loan, merge, 50 KB, percentage…" autocomplete="off"></form>
  <div class="search-results" hidden></div>
  <div class="pills"><button class="on" data-f="all">All</button><button data-f="workflows">Workflows</button>${Object.entries(CATS).map(([k, c]) => `<button data-f="${k}">${c.label}</button>`).join('')}</div>
  <div class="grid">${HOME_ORDER.map(byId).concat(TOOLS.filter((t) => !HOME_ORDER.includes(t.id) && !t.variant)).map(card).join('')}${workflowCard()}</div>
  <section class="home-more">
    <h2>More free tools</h2><div class="grid sections">${Object.entries(SECTIONS).map(([k, s]) => sectionCard(k, s)).join('')}</div>
    <h2>Compress a PDF to a specific size</h2><div class="chips">${SIZE_PAGES.map(([, slug]) => link(`compress-pdf-to-${slug}`)).join('')}</div>
    <h2>Convert PDF to images</h2><div class="chips">${['pdf-to-jpg', 'pdf-to-png', 'extract-images-from-pdf'].map(link).join('')}</div>
    <h2>Compress an image to a specific size</h2><div class="chips">${IMAGE_SIZE_PAGES.map((kb) => link(`compress-image-to-${kb}kb`)).join('')}</div>
    <h2>Convert image formats</h2><div class="chips">${IMAGE_CONVERT_PAGES.map(([a, b]) => link(`${a}-to-${b}`)).join('')}</div>
    <h2>Compress a PDF for an exam form</h2><div class="chips">${EXAM_PAGES.map(([slug]) => link(`compress-pdf-for-${slug}`)).join('')}</div>
  </section>
</main>`;

// ---------- "type in, get the result" tools (kit/*) ----------
export const kitLink = (t) => `<a href="/${t.id}"><span class="mini" style="--c:${kitColor(t)}">${t.glyph}</span>${esc(t.name)}</a>`;
export const kitCard = (t) => `<a class="card" href="/${t.id}" data-cat="${t.sec}">
  <span class="ico" style="--c:${kitColor(t)}">${t.glyph}</span>
  <h2>${esc(t.name)}</h2><p>${esc(t.desc)}</p></a>`;
const sectionCard = (k, s) => `<a class="card" href="/${s.path}"><span class="ico" style="--c:${s.color}">${KIT.find((x) => x.sec === k).glyph}</span>
  <h2>${esc(s.label)}</h2><p>${KIT.filter((x) => x.sec === k).length} tools. ${esc(s.lead)}</p></a>`;
export const kitHeadHTML = (t) => `<h1>${esc(t.name)}</h1><p class="lead">${esc(t.desc)}</p>`;
// How-to steps, explanation and related tools under a kit tool. c = the tool's content from kit/<section>.js.
export function kitInfoHTML(t, c) {
  if (!c) return '';
  const s = SECTIONS[t.sec], related = KIT.filter((x) => x.sec === t.sec && x.id !== t.id).slice(0, 10);
  // "Loan calculator" -> "the loan calculator", but "BMI calculator" keeps its capitals.
  const the = `the ${/^.[a-z]/.test(t.name) ? t.name[0].toLowerCase() + t.name.slice(1) : t.name}`;
  return `<section class="tool-info">
  <h2>${esc(c.howTo || `How to use ${the}`)}</h2><ol>${c.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
  <h2>${esc(c.aboutTitle || `About ${the}`)}</h2>${c.about.map((p) => `<p>${esc(p)}</p>`).join('')}
  <p>Everything is worked out in your browser: nothing you type is sent to a server.</p>
  <h2>More ${esc(s.label.toLowerCase())}</h2><div class="chips">${related.map(kitLink).join('')}<a href="/${s.path}">See all ${KIT.filter((x) => x.sec === t.sec).length}</a></div>
</section>`;
}
export const sectionMainHTML = (k) => { const s = SECTIONS[k]; return `<main class="home section-page"><h1>${esc(s.label)}</h1><p class="lead">${esc(s.lead)}</p>
  <div class="grid">${KIT.filter((x) => x.sec === k).map(kitCard).join('')}</div></main>`; };
// Everything the home search can find: PDF and image tools (size and format pages too) and kit tools.
export const searchIndex = () => [
  ...TOOLS.map((t) => ({ href: `/${t.id}`, name: t.name, desc: t.desc, keys: '', glyph: t.glyph, color: color(t), variant: !!t.variant })),
  ...KIT.map((t) => ({ href: `/${t.id}`, name: t.name, desc: t.desc, keys: t.keys, glyph: t.glyph, color: kitColor(t), variant: false })),
];

// "How to merge PDF", "How to convert PDF to Word", "How to use AI Summarizer".
const howTo = (t) => (/^(AI |PDF Forms)/.test(t.name) ? `How to use ${t.name}`
  : t.cat === 'convert' ? `How to convert ${t.name.replace(/^(\w+) to/, '$1 to')}`
    : `How to ${t.name[0].toLowerCase()}${t.name.slice(1)}`);

// "Tested" section of a size page: measured results from seo-audit/size-tests/measure.mjs.
const kb = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} MB` : `${Math.round(n / 1000)} KB`);
const DID = { unchanged: () => 'Already under the limit: returned unchanged', lossless: () => 'Rebuilt without any quality loss',
  text: (r) => `Compressed with Ghostscript${r.dpi ? `, images kept at up to ${r.dpi} DPI` : ''}; any text stays selectable`,
  images: (r) => `Last resort: pages redrawn as images at ${r.dpi} DPI`,
  'images-gray': (r) => `Last resort: pages redrawn as grayscale images at ${r.dpi} DPI` };
const tableHTML = (head, rows, cls = '') => `<div class="results-wrap"><table class="results${cls}"><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>
  ${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

// "How many pages fit" on a size page: a 1 to 20 page scan compressed to this limit (measure-tools.mjs).
// The wording per resolution comes from looking at the results: 17 px print in a 200 DPI scan is the "small print".
const LOOK = (r) => (!r.fits ? 'Does not fit' : r.method === 'unchanged' ? 'Unchanged: already fits' : r.dpi >= 96 ? 'Sharp, small print included' : r.dpi >= 84 ? 'Clear, small print just readable'
  : r.dpi >= 56 ? 'Main text clear, small print blurred' : r.dpi >= 40 ? 'Hard to read' : 'Not readable');
function pagesFitHTML(t) {
  const size = SIZE_PAGES.find(([, slug]) => t.id === `compress-pdf-to-${slug}`);
  if (!size) return '';
  const rows = PAGES_FIT.filter((r) => r.kb === +size[0]);
  return `<h2>How many scanned pages fit in ${esc(size[2].replace(/(\d)([KM]B)/, '$1 $2'))}?</h2>${tableHTML(['Pages', 'Before', 'After', 'Resolution', 'How it looks'], rows.map((r) => [r.n, kb(r.original), kb(r.size), r.dpi ? `${r.dpi} DPI${r.method === 'images-gray' ? ', grayscale' : ''}` : r.fits ? '200 DPI' : 'None', LOOK(r)]))}`;
}
function testedHTML(t, c) {
  const slug = t.id.replace('compress-pdf-to-', ''), rows = SIZE_RESULTS[slug];
  if (!rows || !c.tested) return '';
  const label = t.name.replace('Compress PDF to ', '');
  return `<h2>Tested: what fits in ${esc(label)}</h2><p>${esc(c.tested)}</p>
  <div class="results-wrap"><table class="results"><thead><tr><th>Sample document</th><th>Original</th><th>Result</th><th>What PDFturtle did</th></tr></thead><tbody>
  ${rows.map((r) => `<tr><td>${esc(r.sample)}</td><td>${kb(r.original)}</td><td>${r.fits ? '' : 'Too big: '}${kb(r.size)}</td><td>${esc((DID[r.method] || DID.text)(r))}</td></tr>`).join('')}
  </tbody></table></div>
  <figure class="results-fig"><img src="/results/${slug}.jpg" width="1240" height="393" loading="lazy" alt="A scanned mark sheet before and after compressing to ${esc(label)}: the original on the left, PDFturtle's result on the right">
  <figcaption>Part of page 1 of the three-page mark sheet sample: original on the left, after compressing to ${esc(label)} on the right.</figcaption></figure>
  <p class="results-note">Fictional samples, colour scans at 200 DPI. Sizes on the live site can differ a little. <a href="${SOURCE_URL}/tree/main/seo-audit/size-tests" rel="noopener">Samples and test script</a>.</p>`;
}

// How-to steps, explanation and related tools under the tool's file picker.
export function toolInfoHTML(t) {
  const c = TOOL_CONTENT[t.id];
  if (!c) return '';
  const related = TOOLS.filter((x) => x.cat === t.cat && x.id !== t.id && !x.unavailable && !x.variant).slice(0, 6);
  // Compress pages link every size page (and each size page its siblings).
  const sizes = t.id.startsWith('compress-pdf') ? SIZE_PAGES.map(([, slug]) => `compress-pdf-to-${slug}`).filter((id) => id !== t.id) : [];
  const exams = t.id.startsWith('compress-pdf') ? EXAM_PAGES.map(([slug]) => `compress-pdf-for-${slug}`).filter((id) => id !== t.id) : [];
  const L = c.limits;
  return `<section class="tool-info">
  <h2>${esc(howTo(t))}</h2><ol>${c.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
  <h2>About ${esc(t.name)}</h2>${c.about.map((p) => `<p>${esc(p)}</p>`).join('')}
  ${L ? `<h2>${esc(L.title)}</h2>
  <div class="results-wrap"><table class="results"><thead><tr><th>Document</th><th>Format</th><th>Size</th></tr></thead><tbody>
  ${L.rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}
  </tbody></table></div>
  <p class="results-note">Source: <a href="${esc(L.source[1])}" rel="noopener nofollow">${esc(L.source[0])}</a>, checked on ${esc(L.checked)}. ${esc(L.note)}</p>` : ''}
  ${c.table ? `<h2>${esc(c.table.title)}</h2>${tableHTML(c.table.head, c.table.rows, ' prose')}<p class="results-note">${esc(c.table.note)}</p>` : ''}
  ${pagesFitHTML(t)}${testedHTML(t, c)}
  ${c.tips ? `<h2>${esc(c.tipsTitle || 'Tips')}</h2><ul>${c.tips.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
  ${c.faq ? `<h2>Questions</h2>${c.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}` : ''}
  ${sizes.length ? `<h2>Compress a PDF to a specific size</h2><div class="chips">${sizes.map(link).join('')}</div>` : ''}
  ${exams.length ? `<h2>Compress a PDF for an exam form</h2><div class="chips">${exams.map(link).join('')}</div>` : ''}
  ${related.length ? `<h2>Related tools</h2><div class="chips">${related.map((x) => link(x.id)).join('')}</div>` : ''}
</section>`;
}

const pickLabel = (t) => {
  const kind = t.accept.includes('pdf') ? 'PDF' : t.accept.includes('image') ? 'images' : 'files';
  return t.pick || `Select ${kind === 'PDF' ? (t.multi ? 'PDF files' : 'PDF file') : kind}`;
};
export const toolHeadHTML = (t) => `<h1>${esc(t.name)}</h1><p class="lead">${esc(t.desc)}</p>`;
export { pickLabel };

// Static <main> for a path, for the server to prerender (the browser replaces it on load).
// kitContent(id) gives a kit tool's page text; the server passes it (the browser loads it with the tool).
export function mainHTML(pathname, kitContent = () => null) {
  let id;
  try { id = decodeURIComponent(pathname).replace(/^\/+|\/+$/g, ''); } catch { return null; }
  if (!id) return homeMainHTML();
  const t = byId(id);
  const k = !t && kitById(id);
  if (k) return `<main class="pick kit">${kitHeadHTML(k)}${kitInfoHTML(k, kitContent(k.id))}</main>`;
  const sec = sectionByPath(id);
  if (sec) return sectionMainHTML(sec[0]);
  if (t) return `<main class="pick">${toolHeadHTML(t)}<span class="bigbtn">${esc(pickLabel(t))}</span>${toolInfoHTML(t)}</main>`;
  if (id.startsWith('page/')) return pageHTML(id.slice(5));
  if (id === 'workflows') return '<main class="pick"><h1>Workflows</h1><p class="lead">Chain your favourite PDF tools into a workflow, save it, and run it on any files in one click.</p></main>';
  if (id === 'login' || id === 'signup') return `<main class="pick"><h1>${id === 'login' ? 'Log in' : 'Create an account'}</h1></main>`;
  return null;
}
