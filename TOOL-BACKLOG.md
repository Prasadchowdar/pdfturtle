# Tool backlog

Goal (Dec 2026): grow from 34 PDF tools toward a full free toolbox, the way jellykit.site (549 tools, all
in the browser) did. Generic tool ideas only: our own names, copy and code. Every new tool runs in the
browser, so nothing new loads the server.

Rules for every batch
- Each tool gets a real `content.js` entry (meta, steps, about). No stamped template pages: hundreds of
  thin pages can pull down the pages that already rank.
- Ship one batch at a time: `npm run check`, full Playwright suite, `.then(` grep = 0, deploy, IndexNow.

## Batch 1: PDF gaps (done Dec 2026: 34 -> 53 tools, plus PDF to PNG and Extract images pages)

| Status | Tool (our id) | Notes |
|---|---|---|
| done | reverse-pdf | last page first |
| done | duplicate-pages | |
| done | extract-odd-even-pages | |
| done | remove-blank-pages | renders pages, drops near-white ones |
| done | merge-front-back-scans | interleave two scans, back side reversed |
| done | n-up-pdf | 2/4/6/9 pages per sheet, for printing notes |
| done | pdf-booklet | fold-and-staple order |
| done | resize-pdf | fit pages to A4/Letter/A3/A5 |
| done | add-margins-pdf | |
| done | header-footer-pdf | text with {n} {p} {date} |
| done | bates-numbering | prefix + zero-padded number |
| done | flatten-pdf | form fields become fixed text |
| done | pdf-metadata | view and edit title, author, subject, keywords |
| done | remove-pdf-metadata | |
| done | change-pdf-password | |
| done | pdf-to-text | |
| done | pdf-word-counter | words, characters, pages, reading time |
| done | pdf-info | pages, page sizes, version, fonts, file size |
| done | text-to-pdf | |
| done | pdf-to-png | variant of PDF to JPG |
| done | extract-images-from-pdf | variant of PDF to JPG |

Covered already by an existing tool: editor/annotate (Edit PDF), viewer (browser), delete/reorder/rotate
pages (Remove pages, Organize), redact, compare, crop, sign, unlock, protect, Word/PowerPoint/Excel/HTML
to PDF, PDF to JPG.

Later in PDF: markdown-to-pdf, pdf-to-html, pdf-attachments, restrict-permissions (pdf-lib cannot set
permission flags without a user password; check before building), pdf-to-webp.

## Batch 2: images (done Dec 2026: 14 tools + 11 search pages, code in src/images.js, src/imgbytes.js)

Done: compress-image, compress-image-to-size (+ 20/50/100/200 KB pages), resize-image, convert-image
(+ jpg-png, png-jpg, webp-jpg, webp-png, jpg-webp, png-webp, avif-jpg pages), crop-image (ratio
presets incl. passport), rotate-image, grayscale-image, remove-white-background, signature-extractor,
add-text-to-image, add-border-image, circle-crop-image, merge-images, remove-image-metadata (lossless).

Known limits: HEIC opens only in Safari (clear message elsewhere). WebP saving fails in Safari (clear
message). Canvas capped at 16 MP for iOS; pictures over 64 MP are refused.

Next in images: drag-to-crop UI, blur/pixelate area, image to ICO/favicon, image filters (sepia, invert,
sharpen), GIF maker and frame extractor, social size presets, mockup frames, image to Base64.

## All of jellykit.site (user asked 2026-12-14 for all 551)

Mapped slug by slug in a private working file (not in this public repo). 81 have, 238 are a mode of another tool, 13 skip
(each with its reason), 219 new. We use tool names only, never their page text or code. Modes become a setting of one tool; a mode gets its own page only with real search demand
and its own text (no thin pages).

Framework (done, batch 3): "type in, get the result" tools live in src/kit/. registry.js = names for menus,
search, sitemap (eager, small); <section>.js = fields, maths, page text (lazy, one file per section);
all.js = every section for the server prerender and check.mjs. kitview.js draws the page. Each tool:
{ fields, compute(values) -> { items, table?, text?, note?, file? }, content: { steps, about } }; compute
throws InputError for bad input (shown as a message). Field { when: { key: value } } hides fields that don't
apply. Home has a search box over every tool; sections have pages (/calculators, /finance-calculators).

Batch 3 (done 2026-12-14): 25 finance/business + 16 calculators (41 tools, 2 section pages).
Remaining new tools by batch, in order:
Batch 3b (done 2026-12-16): 12 tools. /utilities section (qr-generator, qr-scanner, barcode-generator,
  countdown-timer, pomodoro-timer, random-number, random-picker, random-color, timezone-converter, utm-builder)
  and two finance tools (invoice-generator: invoice/quote/receipt PDF; expense-report: PDF + CSV).
  Libraries: qrcode (MIT), jsqr (Apache-2.0, loaded only when scanning), jsbarcode (MIT).
  Framework additions: def.live({host, signal, values}) -> { update(values, ok, result) } for widgets that
  run (timers, camera); a def with no compute is live-only. Results can carry image (SVG -> PNG/SVG download),
  swatches, again (re-roll button) and files with lazy make(). kit/pdfdoc.js makeDoc() draws business PDFs
  (any script via text.js). leaveKit() aborts timers, sound and camera when the route changes.
- 4 text (12), 5 developer (48) + data (24), 6 security (2 + modes), 7 image gaps (13), 8 design (39),
  social (4), files (5), 9 media (20: ffmpeg.wasm; test COOP/COEP against Google sign-in first).

## Batch 3: text and student calculators (superseded by the plan above) (needs a "form in, result out" view, no file)

Word/character counter, case converter, remove duplicate lines, sort lines, find and replace, text diff,
percentage, CGPA/percentage, average, fraction, age, date difference, unit converters, scientific
calculator, QR code, random picker, pomodoro, stopwatch.

## Batch 4: everything else

Data (CSV/JSON), developer, design/CSS, social image sizes, business (invoice, receipt), security
(password, hash), files (zip). Media last: video and audio need ffmpeg.wasm (heavy).

Before batch 3: the home grid (67 tiles now) cannot list hundreds. Add category pages and search, and load each
category's code only when it is opened (like `engine()` in tools.js).

## Gap vs jellykit.site (counted 2026-12-14 from its category pages; categories overlap, 551 tools total)

| Category | Theirs | Ours |
|---|---|---|
| PDF | 64 | ~55 |
| Images | 100 | 14 (+11 search pages) |
| Developer | 134 | 0 |
| Utilities (calculators, converters, timers) | 91 | 0 |
| Text | 69 | 0 |
| Design | 45 | 0 |
| Media (video/audio) | 41 | 0 |
| Data (CSV/JSON) | 38 | 0 |
| Security | 36 | 0 |
| Social | 33 | 0 |
| Business (invoices, margins, ad metrics) | 32 | 0 |
| Files | 17 | 0 |

Finance/calculator candidates (our own versions): loan/EMI, mortgage, compound interest, simple interest,
SIP/monthly investment, CAGR, inflation, ROI, rule of 72, savings goal, salary/take-home, VAT/sales tax,
discount, tip, split bill, unit price, percentage, percentage change, break-even, profit margin, markup,
commission, freelance rate. Business documents that end in a PDF (fits our brand): invoice, receipt,
quote, purchase order.
