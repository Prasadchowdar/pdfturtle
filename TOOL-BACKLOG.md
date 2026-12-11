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

## Batch 3: text and student calculators (needs a "form in, result out" view, no file)

Word/character counter, case converter, remove duplicate lines, sort lines, find and replace, text diff,
percentage, CGPA/percentage, average, fraction, age, date difference, unit converters, scientific
calculator, QR code, random picker, pomodoro, stopwatch.

## Batch 4: everything else

Data (CSV/JSON), developer, design/CSS, social image sizes, business (invoice, receipt), security
(password, hash), files (zip). Media last: video and audio need ffmpeg.wasm (heavy).

Before batch 3: the home grid (67 tiles now) cannot list hundreds. Add category pages and search, and load each
category's code only when it is opened (like `engine()` in tools.js).
