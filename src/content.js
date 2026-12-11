// Search-facing copy: per-tool meta description, how-to steps and an explanation, plus titles and
// descriptions for the site pages. Every claim here matches what the code does (see tools.js / server.mjs).

// Size pages: how compress-to-size escalates (render.js compressTo), for people searching "extreme" compression.
const extreme = (kb) => `There is no extreme setting to choose. If gentle compression is not enough, PDFturtle goes as far as needed by itself: lower image resolution, then pages saved as images, then grayscale. It stops at the first step that fits under ${kb} KB, and tells you if it had to save pages as images.`;

// Size pages: the words people search with (Search Console, Dec 2026: "converter", "reducer", "below/under").
const reducer = (kb, smaller) => `Looking for a ${kb} KB PDF converter or a PDF size reducer? This is that tool: it resizes your PDF to below ${kb} KB and it stays a PDF, so the portal accepts it. If the form asks for less, pick a smaller limit, such as ${smaller} KB, from the size menu.`;

// Compress PDF and Compress to size: the "Compress on this device" option (render.js deviceGs).
const ON_DEVICE = 'To keep a file on your device, tick Compress on this device: the same Ghostscript engine then runs in your browser and nothing is uploaded. It is slower, and the first time it downloads an 11 MB engine, which your browser keeps for next time.';

export const TOOL_CONTENT = {
  'merge-pdf': {
    meta: 'Merge PDF files into one document in seconds. Drag to set the order, combine as many PDFs as you need. Free, no sign-up, and files stay on your device.',
    steps: ['Select or drop the PDF files you want to combine.', 'Drag the file cards into the order you want the pages to appear.', 'Press Merge PDF and download the single combined document.'],
    about: [
      'PDFturtle joins whole documents end to end: every page of the first file, then every page of the second, and so on. Page sizes, links inside each document, fonts and images are copied as they are, so nothing is re-rendered or blurred.',
      'Merging happens inside your browser. The files are read from your disk, combined in memory and saved straight back, so contracts, bank statements and ID scans never travel to a server. Need only some pages from each file? Run Extract pages first, or use Organize PDF after merging to drop the pages you do not need.',
    ],
  },
  'split-pdf': {
    meta: 'Split a PDF into separate files by page ranges or every few pages. Extract chapters, invoices or single pages free in your browser, with no upload needed.',
    steps: ['Choose the PDF you want to split.', 'Type the page ranges to keep (for example 1-3, 4-8) or pick a fixed number of pages per file.', 'Press Split PDF and download the parts, bundled as a ZIP when there is more than one.'],
    about: [
      'Splitting is useful when a scanner saved a whole stack of documents as one file, or when you need to send a single chapter of a long report. Ranges can be listed in any order, and you can ask for all ranges to be merged into one new file instead of separate ones.',
      'Each part is a real PDF with the original page content, not a picture of it, so text stays searchable and selectable. The work runs locally in your browser, which also makes it fast for large files: there is nothing to upload and nothing to wait for on a server.',
    ],
  },
  'remove-pages': {
    meta: 'Delete pages from a PDF by number or range: blank pages, ads, cover sheets. Free online and private, because the file is edited in your own browser.',
    steps: ['Select the PDF that has pages you want gone.', 'Enter the pages to delete, such as 2, 5-7.', 'Press Remove pages and download the shorter PDF.'],
    about: [
      'Use Remove pages to drop blank scans, duplicated sheets or pages you are not allowed to share. Everything you keep is copied unchanged, including text, images and page size.',
      'If you would rather pick pages by looking at them, Organize PDF shows thumbnails and lets you delete pages with a click. Remove pages is quicker when you already know the page numbers, especially in long documents.',
    ],
  },
  'extract-pages': {
    meta: 'Extract selected pages from a PDF into a new file. Pick pages by number or range and keep the originals untouched. Free, fast and processed on your device.',
    steps: ['Choose the source PDF.', 'List the pages to extract, for example 1, 4, 10-12.', 'Press Extract pages to download a new PDF with just those pages.'],
    about: [
      'Extract pages is the opposite of Remove pages: instead of saying what to throw away, you say what to keep. The new file contains the chosen pages in the order you typed them, so you can also use it to reorder a short selection.',
      'It is handy for sending one signed page of a contract, a single payslip from a yearly bundle, or the figures from a report. The original file on your computer is never changed.',
    ],
  },
  'organize-pdf': {
    meta: 'Reorder, rotate, delete and insert blank pages in a PDF with drag and drop. See every page as a thumbnail and save the new order. Free and private.',
    steps: ['Open the PDF to see every page as a thumbnail.', 'Drag pages into a new order; use each page’s buttons to rotate it, delete it or add a blank page after it.', 'Press Organize and download the rearranged PDF.'],
    about: [
      'Organize PDF is for documents that came out of the scanner in the wrong order or upside down. You see the actual pages, so there is no guessing which number is which.',
      'Rotation is stored as page rotation, not by redrawing the page, so quality is unchanged. Blank pages match the size of the page before them, which keeps double-sided printing aligned.',
    ],
  },
  'scan-to-pdf': {
    meta: 'Turn phone camera photos of paper documents into a single PDF. Snap pages, keep their order and save one file. Free, with nothing uploaded anywhere.',
    steps: ['On your phone, press Take photos and capture each page.', 'Check the order of the pages and add more if needed.', 'Press Create PDF to save all photos as one document.'],
    about: [
      'Scan to PDF uses your phone’s own camera through the browser, so there is no app to install. Each photo becomes one page, scaled to fit the page size.',
      'Photos stay on the phone while the PDF is built. To make the scanned text searchable and copyable afterwards, run the result through OCR PDF.',
    ],
  },
  'compress-pdf': {
    meta: 'Compress PDF files to a smaller size while keeping text sharp and selectable. Choose extreme, recommended or light compression. Free, no account needed.',
    steps: ['Select one or more PDFs.', 'Pick a level: extreme for the smallest file, recommended for a balance, or less compression for print quality.', 'Press Compress PDF and see how much smaller each file became.'],
    about: [
      'Most of a PDF’s size is usually images. PDFturtle resamples and recompresses them to the resolution the chosen level needs, removes duplicate copies of the same image, and rewrites the file structure more compactly. Text and vector graphics stay as they are, so the result is still searchable.',
      'This full-quality compression runs on the PDFturtle server with Ghostscript, and files are deleted as soon as the result is sent back. If the server is unavailable, a fallback compresses in your browser by turning pages into optimised images. If a file cannot get any smaller, you get the original back rather than a bigger one.',
      ON_DEVICE,
    ],
  },
  'compress-pdf-to-size': {
    meta: 'Compress a PDF to an exact size limit: 50 KB, 100 KB, 200 KB, 500 KB or 1 MB. Made for online forms and portals. Free and private, in your browser.',
    steps: ['Select or drop your PDF files.', 'Choose the maximum size the form or portal allows.', 'Press Compress to size and download files that are under the limit.'],
    about: [
      'Online application forms, exam and job portals, and visa and scholarship sites often refuse uploads above a fixed size. Ordinary compressors make a file smaller by some amount, so you end up trying again and again. PDFturtle takes the limit itself and finds the best quality that still fits under it.',
      'It changes as little as possible. First it tries rebuilding the file without losing anything, then compression that keeps text selectable, searching for the highest image resolution and quality that still fits. Pages are redrawn as images only when that cannot fit, or, for scans with no text to keep, when redrawing gives a sharper result at the same size; grayscale is the very last step. The result tells you what was done, so you know whether the text can still be selected.',
      'Sizes count 1 KB as 1,000 bytes. Portals count either 1,000 or 1,024, so a file under our limit passes both ways.',
      ON_DEVICE,
    ],
  },
  'compress-pdf-to-50kb': {
    meta: 'Compress a PDF to under 50 KB for strict upload limits on application forms. Finds the best quality that fits. Free, private, no sign-up needed.',
    steps: ['Select your PDF (one or two pages works best at this size).', 'Keep 50 KB selected.', 'Press Compress to size and check the result is readable before uploading.'],
    about: [
      '50 KB is one of the strictest limits you will meet, often used for a single certificate, ID card or caste or income certificate. It is enough for one or two typed pages with their text kept, but a scanned page usually has to be saved as a lower-resolution image, and sometimes in grayscale, to fit.',
      'PDFturtle tries the gentlest methods first and only lowers quality as far as needed. If even the smallest version is above 50 KB, it tells you so instead of handing back a file that will be rejected.',
    ],
    tested: 'All four samples fit under 50 KB. The three scans had their pages redrawn as new images: 96 DPI for the one-page certificate, 72 DPI for the two phone photos and 56 DPI for the three-page mark sheet. As the image below shows, the marks and subject names stay readable at 56 DPI, but the tiny note at the bottom became too blurry to read. The typed report kept its selectable text at 49 KB. Check small print before you upload at this size.',
    tipsTitle: 'Getting a scan under 50 KB',
    tips: ['Scan or photograph only the document, cropping away the table and margins.', 'One page per file: split multi-page certificates if the portal allows separate uploads.', 'A clean scan of black text on white compresses far smaller than a shadowed phone photo.', 'If the form accepts JPG instead of PDF, a single image is often smaller still.'],
  },
  'compress-pdf-to-100kb': {
    title: 'Compress PDF to 100KB: free online PDF size reducer',
    meta: 'Compress or resize a PDF to under 100 KB for application forms and portals. A free PDF size reducer that keeps text where it can. No sign-up, no watermark.',
    steps: ['Select or drop your PDF.', '100 KB is already selected.', 'Press Compress to size and download the file that fits.'],
    about: [
      '100 KB is a very common limit for documents such as mark sheets, certificates and proof of address on online forms. Typed documents of several pages usually fit while keeping selectable text. A one- to three-page scan usually fits as page images at readable quality.',
      'PDFturtle aims under 100,000 bytes, so the file is accepted whether the portal counts a kilobyte as 1,000 or 1,024 bytes. Everything happens on your device unless compression that keeps text needs the PDFturtle server, which deletes the file straight after.',
      reducer(100, 50),
    ],
    tested: 'At 100 KB the certificate kept 120 DPI with Ghostscript (98 KB). For the three-page mark sheet and the phone photos, redrawing the pages gave more resolution than Ghostscript could at this size, 84 and 110 DPI, so PDFturtle used that: the table in the image below is sharp and even the small print is just about readable. The typed report was already small enough to come back unchanged.',
    tipsTitle: 'If it will not fit in 100 KB',
    tips: ['Remove pages the form does not ask for, such as instruction sheets or blank backs, with Remove pages.', 'Rescan at 150 to 200 DPI; 300 DPI or higher wastes space for on-screen reading.', 'Colour photos of documents are large; grayscale is usually acceptable for certificates.'],
  },
  'compress-pdf-to-200kb': {
    title: 'Compress PDF to 200KB: extreme compression, free',
    meta: 'Compress a PDF to under 200 KB for forms and portals with a 200 KB upload limit. Extreme compression only when needed, text kept when possible. Free and private.',
    steps: ['Select or drop your PDF.', '200 KB is already selected.', 'Press Compress to size and download the result.'],
    about: [
      'With 200 KB there is room for a few scanned pages in colour, or a longer typed document with its text intact. It is a common limit for degree certificates, experience letters and multi-page ID proofs.',
      'PDFturtle first tries methods that keep the text selectable. Only if those are not enough does it save pages as images, picking the highest resolution and quality that still lands under 200 KB.',
      extreme(200),
    ],
    tested: 'With 200 KB to work with, every sample fit with Ghostscript alone, without redrawing pages: the mark sheet at 179 KB with images kept at up to 100 DPI, the certificate at 166 KB (150 DPI) and the phone photos at 154 KB (120 DPI). PDFturtle searches for the highest quality that still fits, so a larger limit gives a sharper file.',
    tipsTitle: 'Getting the best quality at 200 KB',
    tips: ['Merge only the pages asked for, then compress the merged file once rather than compressing each page separately.', 'Photograph documents in even daylight; shadows and gradients take up a lot of space.', 'Check small print, like roll numbers and dates, is still legible after compressing.'],
  },
  'compress-pdf-to-300kb': {
    title: 'Compress PDF to 300KB: free online PDF size reducer',
    meta: 'Compress or resize a PDF to under 300 KB for job, exam and admission portals. A free PDF size reducer that keeps the most quality that fits. No sign-up needed.',
    steps: ['Select or drop your PDF.', '300 KB is already selected.', 'Press Compress to size and download.'],
    about: [
      '300 KB comfortably fits a handful of scanned pages at good readability, or a long typed document without any loss. It suits combined uploads, such as several semester mark sheets in one file.',
      'If your file is already under 300 KB, PDFturtle gives it back unchanged rather than lowering the quality for nothing.',
      reducer(300, 100),
      extreme(300),
    ],
    tested: 'The 275 KB certificate scan was already under 300 KB, so it came back exactly as it was, with no quality lost. The mark sheet (728 KB) was compressed to 270 KB with images kept at up to 120 DPI, and the phone photos (about 2 MB) to 272 KB at up to 150 DPI, both with Ghostscript, keeping any text in them selectable.',
    tipsTitle: 'Combining documents for one upload',
    tips: ['Use Merge PDF to join the documents in the order the form lists them, then compress the merged file.', 'Rotate sideways pages first with Organize PDF; reviewers notice.', 'Name the file clearly, for example with your application number, if the portal shows file names.'],
  },
  'compress-pdf-to-500kb': {
    title: 'Compress PDF to 500KB: extreme compression, free',
    meta: 'Compress a PDF to under 500 KB for portals and email systems with a 500 KB limit. Extreme compression only when the file needs it, so scans stay readable. Free and private.',
    steps: ['Select or drop your PDF.', '500 KB is already selected.', 'Press Compress to size and download.'],
    about: [
      'At 500 KB, multi-page scanned documents such as a full set of mark sheets, a rent agreement or bank statements usually fit at good readability, and most typed documents need no compression at all.',
      'PDFturtle searches for the highest quality that still fits, so a 500 KB limit gives sharper pages than a 100 KB one from the same file.',
      extreme(500),
    ],
    tested: 'At 500 KB the mark sheet came out at 460 KB with images kept at up to 150 DPI, and in the image below it looks almost identical to the original; with a 100 KB limit the same file had to drop to 84 DPI. The phone photos landed at 272 KB, the same as with a 300 KB limit, because the next quality step up would not have fit.',
    tipsTitle: 'Large scans',
    tips: ['If a long scan still does not fit, split it with Split PDF and upload the parts the form asks for.', 'Run OCR PDF after compressing if you want the scanned text to be searchable.', 'Bank statements downloaded as PDFs are usually small already; scans are what make files large.'],
  },
  'compress-pdf-to-1mb': {
    meta: 'Compress a PDF to under 1 MB for uploads, email attachments and portals with a 1 MB limit. High quality kept where possible. Free and private.',
    steps: ['Select or drop your PDF.', '1 MB is already selected.', 'Press Compress to size and download.'],
    about: [
      'A 1 MB limit is generous for most documents: long reports, application bundles and scanned files of a dozen pages or more usually fit with little visible change. It is a common limit on government portals and some email systems.',
      'For larger files, such as presentations exported to PDF with many photos, PDFturtle first tries compression that keeps text and vector graphics sharp before falling back to page images.',
    ],
    tested: 'Three of the four samples were already under 1 MB and came back untouched, including the three-page mark sheet scan (728 KB). Only the phone photos (about 2 MB) needed compressing, and they landed at 869 KB with images kept at up to 200 DPI, using most of the allowed size for quality. The image below shows the mark sheet unchanged at this limit.',
    tipsTitle: 'Very large PDFs',
    tips: ['If a file is several times larger than 1 MB, check for oversized photos and consider removing pages you do not need first.', 'For email, sharing a link from cloud storage avoids size limits altogether.', 'Keep the original: compressing an already compressed file again loses more quality.'],
  },
  // Exam pages: every limit below is copied from the official bulletin linked in `limits.source`.
  'compress-pdf-for-neet': {
    title: 'Compress PDF for NEET UG: certificates between 50 KB and 300 KB',
    meta: 'Get NEET UG certificate PDFs between 50 KB and 300 KB, as the NTA form requires. Shrinks large scans and pads files that are too small. Free and private.',
    steps: ['Select the scanned certificate PDF (category, Class 10, address proof or other).', '300 KB maximum and 50 KB minimum are already selected.', 'Press Compress to size, check the result is clearly legible, and upload it.'],
    about: [
      'The NEET (UG) application on the NTA website accepts certificates only as PDF files between 50 KB and 300 KB, and asks for them to be clearly legible. A phone scan is often several megabytes, so it is rejected as too large; a small typed certificate downloaded as a PDF can be under 50 KB, and is rejected as too small.',
      'PDFturtle handles both. A large file is compressed to the best quality that still fits under 300 KB. A file under 50 KB gets empty padding added inside the PDF until it passes the minimum; its pages are not changed at all. Your photograph, signature and finger impressions are JPG files, not PDFs, so they are not handled here.',
    ],
    limits: { title: 'What the NEET (UG) form asks for', checked: '4 December 2026', source: ['Information Bulletin NEET (UG) 2026, NTA, page 16', 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/02/202602081576322299.pdf'],
      rows: [['Category certificate (if applicable)', 'PDF', '50 kb to 300 kb'], ['Class 10 or equivalent certificate', 'PDF', '50 kb to 300 kb'], ['Class 10 or equivalent marks sheet', 'PDF', '50 kb to 300 kb'], ['CGPA conversion certificate (if marks are in CGPA)', 'PDF', '50 kb to 300 kb'], ['PwD / PwBD / UDID certificate (if applicable)', 'PDF', '50 kb to 300 kb'], ['Address proof, present and permanent', 'PDF', '50 kb to 300 kb'], ['NRI / OCI / foreigner documentary proof', 'PDF', '50 kb to 300 kb'], ['Scribe qualification certificate, undertaking for own scribe, certificate of physical limitation (wherever applicable)', 'PDF', '50 kb to 300 kb'], ['Photograph', 'JPG / JPEG', '10 kb to 200 kb'], ['Signature', 'JPG / JPEG', '10 kb to 100 kb']],
      note: 'These are the NEET (UG) 2026 rules. NTA publishes a new bulletin each year, so check the current one on neet.nta.nic.in before you apply.' },
    tipsTitle: 'Avoiding a rejected upload',
    tips: ['Scan each certificate on its own: the form has a separate upload for each document.', 'Check that the roll number, name and dates are still readable after compressing; the bulletin asks for every document to be clearly legible.', 'NTA does not allow corrections to uploaded photographs and signatures later, so check those carefully before submitting.'],
  },
  'compress-pdf-for-jee-main': {
    title: 'Compress PDF for JEE Main: certificates between 50 KB and 300 KB',
    meta: 'Get your JEE Main Class 10 certificate and other PDFs between 50 KB and 300 KB, as the NTA form requires. Shrinks big scans, pads small files. Free.',
    steps: ['Select the scanned PDF, such as your Class 10 certificate or marks sheet.', '300 KB maximum and 50 KB minimum are already selected.', 'Press Compress to size, check the result is legible, and upload it to the JEE Main form.'],
    about: [
      'The JEE (Main) 2027 bulletin asks for the Class 10 certificate or marks sheet, and where applicable a disability certificate, a certificate of physical limitation to write, or a non-Indian passport, each as a PDF between 50 kB and 300 kB. Files outside that range are not accepted.',
      'PDFturtle shrinks a large scan to the highest quality that fits under 300 KB, and adds empty padding to a file under 50 KB without changing its pages. The photograph and signature are JPG files, so they are not handled by this tool.',
    ],
    limits: { title: 'What the JEE (Main) 2027 form asks for', checked: '4 December 2026', source: ['Information Bulletin JEE (Main) 2027, NTA, pages 8 and 9', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf'],
      rows: [['Class 10 or equivalent certificate / marks sheet', 'PDF', '50 kB to 300 kB'], ['Disability / UDID certificate (if applicable)', 'PDF', '50 kB to 300 kB'], ['Certificate regarding physical limitation to write (if applicable)', 'PDF', '50 kB to 300 kB'], ['Non-Indian passport (foreign nationals, including OCI)', 'PDF', '50 kB to 300 kB'], ['Photograph', 'JPG / JPEG', '10 kB to 200 kB'], ['Signature', 'JPG / JPEG', '10 kB to 100 kB']],
      note: 'The 2027 bulletin does not list a category certificate upload. Check the bulletin on jeemain.nta.nic.in for each session before you apply.' },
    tipsTitle: 'Before you upload',
    tips: ['If your certificate and marks sheet are separate scans and the form has one upload, join them first with Merge PDF, then compress the merged file.', 'Rotate sideways pages first with Organize PDF.', 'Keep the original scan: compress from it again rather than compressing an already compressed file.'],
  },
  'compress-pdf-for-cuet': {
    title: 'Compress PDF for CUET UG: disability certificate 50 KB to 300 KB',
    meta: 'Get your CUET UG disability or UDID certificate PDF between 50 KB and 300 KB, as the NTA form requires. Shrinks big scans, pads small files. Free.',
    steps: ['Select the scanned certificate PDF.', '300 KB maximum and 50 KB minimum are already selected.', 'Press Compress to size, check it is legible, and upload it to the CUET form.'],
    about: [
      'In the CUET (UG) form, the document uploaded as a PDF is the disability or UDID certificate, which must be between 50 kb and 300 kb. The photograph, signature and, for candidates not verified through Aadhaar or DigiLocker, the identity proof are JPG files.',
      'PDFturtle compresses a large certificate scan to the best quality that fits under 300 KB, or pads a certificate under 50 KB so the form accepts it, without changing its pages.',
    ],
    limits: { title: 'What the CUET (UG) form asks for', checked: '4 December 2026', source: ['Information Bulletin CUET (UG) 2026, NTA', 'https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf'],
      rows: [['Disability / UDID certificate (if applicable)', 'PDF', '50 kb to 300 kb'], ['Photograph', 'JPG / JPEG', '10 kb to 200 kb'], ['Signature', 'JPG / JPEG', '10 kb to 50 kb'], ['Identity proof (only if not verified through Aadhaar or DigiLocker)', 'JPG / JPEG', '10 kb to 200 kb']],
      note: 'These are the CUET (UG) 2026 rules. Check the current bulletin on cuet.nta.nic.in before you apply.' },
    tipsTitle: 'Before you upload',
    tips: ['Scan the certificate flat and in good light so it stays legible after compressing.', 'Note that the CUET signature limit (up to 50 kb) is lower than NEET and JEE Main (up to 100 kb).', 'Check the name on the certificate matches the name in your application.'],
  },
  'repair-pdf': {
    meta: 'Repair damaged or corrupt PDF files that will not open or print. Rebuild the file structure and recover readable pages. Free, and runs in your browser.',
    steps: ['Select the damaged PDF files.', 'Press Repair PDF.', 'Download the rebuilt files and open them as usual.'],
    about: [
      'PDFs get damaged by interrupted downloads, broken email attachments or buggy software. PDFturtle first rebuilds the file’s internal tables and page tree, which keeps the text and quality intact.',
      'If that is not possible, it re-reads the file with a more forgiving reader and saves each page it can display as an image. You lose selectable text, but you get the content back. Repair works on several files at once and runs in your browser.',
    ],
  },
  'ocr-pdf': {
    meta: 'Make scanned PDFs searchable with OCR. Recognises text in 33 languages, including Hindi, Tamil, Telugu and Bengali. Free, private, runs in your browser.',
    steps: ['Select a scanned PDF.', 'Choose the document’s language, and a second one if the text is mixed.', 'Press OCR PDF and download a PDF you can search, select and copy from.'],
    about: [
      'OCR (optical character recognition) reads the letters in a scanned image. PDFturtle keeps your page exactly as it looks and adds an invisible text layer on top, placed over the words it recognised, so search and copy work while the page appears unchanged.',
      'Recognition runs on your own device with the Tesseract engine; only the language data is downloaded. That means confidential scans are never uploaded, and it works for 33 languages, including Indian scripts such as Devanagari, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati and Gurmukhi.',
    ],
  },
  'jpg-to-pdf': {
    meta: 'Convert JPG, PNG and other images to PDF. Set page size, orientation and margins, and combine many photos into one file. Free and fully in your browser.',
    steps: ['Select or drop your images.', 'Choose the page size, orientation and margin.', 'Press Convert to PDF to get one PDF with an image per page.'],
    about: [
      'Images to PDF is the quickest way to send receipts, handwritten notes or photographed forms as one tidy document. Pages can match each image’s own size, or use A4 or Letter with the image fitted inside.',
      'You can put all images in one PDF or make a separate PDF for each. Nothing leaves your device during the conversion.',
    ],
  },
  'word-to-pdf': {
    meta: 'Convert Word documents (DOC, DOCX, ODT, RTF, TXT) to PDF with layout, fonts, tables and images intact. Free online conversion, no sign-up required.',
    steps: ['Select your Word files.', 'Press Convert to PDF.', 'Download a PDF that looks the same on every device.'],
    about: [
      'Word files can look different depending on the computer and fonts used to open them. A PDF fixes the layout, so headers, tables, page breaks and images stay where you put them.',
      'Conversion uses LibreOffice on the PDFturtle server, the same engine office suites use for printing. Files are processed in a temporary folder that is deleted as soon as your PDF is returned. Without the server, a basic in-browser conversion keeps the text and headings only.',
    ],
  },
  'powerpoint-to-pdf': {
    meta: 'Convert PowerPoint presentations (PPT, PPTX, ODP) to PDF, one slide per page. Share decks that open anywhere without PowerPoint. Free and quick.',
    steps: ['Select your presentation files.', 'Press Convert to PDF.', 'Download the PDF, with each slide as a page.'],
    about: [
      'A PDF of your slides opens on any phone or laptop, cannot be accidentally edited, and keeps your fonts and layout. It is the safest format for sending a deck to a client or uploading it to a portal.',
      'Slides are converted on the PDFturtle server with LibreOffice and the temporary copy is deleted immediately. Animations and embedded video do not carry over, as with any PDF export.',
    ],
  },
  'excel-to-pdf': {
    meta: 'Convert Excel spreadsheets (XLSX, XLS, CSV, ODS) to PDF with columns, borders and number formats preserved. Share tables that print correctly. Free.',
    steps: ['Select your spreadsheet files.', 'Press Convert to PDF.', 'Download a PDF with each sheet laid out for printing.'],
    about: [
      'Spreadsheets are hard to share as they are: column widths change, formulas show up and page breaks fall in odd places. Converting to PDF freezes the numbers exactly as they appear.',
      'Full-fidelity conversion runs with LibreOffice on the PDFturtle server. If the server is not available, PDFturtle still turns each sheet into a clean table in your browser.',
    ],
  },
  'html-to-pdf': {
    meta: 'Convert a web page or HTML file to PDF. Paste a URL or upload HTML, then pick page size, orientation, margins and screen width. Free HTML to PDF tool.',
    steps: ['Paste a web address or select HTML files.', 'Choose the page size (A4, Letter, A3 or Legal), orientation, margin and the screen width to lay the page out for.', 'Press Convert to PDF and download the result.'],
    about: [
      'Saving a web page as PDF is useful for receipts, articles you want to read offline, and records of what a page said on a given day. PDFturtle prints the page with a real Chrome browser on the server, so modern layouts, web fonts and images come out as you see them.',
      'Only public web addresses can be converted; private and local network addresses are refused. Scripts in uploaded HTML files are not run.',
    ],
  },
  'pdf-to-jpg': {
    meta: 'Convert PDF pages to JPG images, or extract every image embedded in a PDF. High-quality output, downloaded as a ZIP. Free and processed in your browser.',
    steps: ['Select the PDF.', 'Choose whether to turn each page into a JPG or to extract the images inside the PDF.', 'Press Convert to JPG and download the images.'],
    about: [
      'Page to JPG renders each page at high resolution, ready for slides, social posts or apps that only accept images. Extract images instead pulls out the original pictures embedded in the document, at their own resolution.',
      'Rendering uses the same PDF engine as Firefox, inside your browser, so even large documents are converted without an upload.',
    ],
  },
  'pdf-to-word': {
    meta: 'Convert PDF to an editable Word document (DOCX). Paragraphs, headings and tables are rebuilt so you can edit, not retype. Free and private in your browser.',
    steps: ['Select your PDFs.', 'Press Convert to WORD.', 'Open the DOCX in Word, Google Docs or LibreOffice and edit.'],
    about: [
      'A PDF stores text as positioned lines, not paragraphs. PDFturtle groups lines back into paragraphs, recognises headings by their size and weight, and detects tables from aligned columns, turning them into real Word tables rather than tab-separated text.',
      'Conversion happens on your device. Text in Indian and right-to-left scripts is put back in reading order. Scanned PDFs have no text to convert, so run OCR PDF on them first.',
    ],
  },
  'pdf-to-powerpoint': {
    meta: 'Convert PDF to PowerPoint (PPTX), with each page as a slide you can present or edit. Turn reports and handouts into decks. Free, no account needed.',
    steps: ['Select your PDFs.', 'Press Convert to PPTX.', 'Open the presentation in PowerPoint, Keynote or Google Slides.'],
    about: [
      'Converting a PDF to slides saves rebuilding a deck by hand when all you have is the exported handout. Each PDF page becomes one slide at the same proportions.',
      'With the PDFturtle server, text and shapes are imported as editable objects using LibreOffice. Without it, each page is placed on its slide as a sharp image, which presents perfectly but cannot be edited.',
    ],
  },
  'pdf-to-excel': {
    meta: 'Convert PDF tables to Excel (XLSX). Columns are detected and numbers stay numbers, ready for formulas and charts. Free PDF to Excel converter.',
    steps: ['Select PDFs that contain tables.', 'Press Convert to EXCEL.', 'Open the XLSX and work with the data.'],
    about: [
      'Copying a table out of a PDF usually gives you one long column of text. PDFturtle finds the columns from how the text is aligned on the page, puts each value in its own cell, and converts amounts like 1,250.00 into real numbers you can sum.',
      'Each page becomes its own sheet. The conversion runs entirely in your browser, which matters for bank statements and financial reports.',
    ],
  },
  'pdf-to-markdown': {
    meta: 'Convert PDF to Markdown with headings, lists and paragraphs kept. Clean text for notes, documentation, static sites and AI tools. Free, in your browser.',
    steps: ['Select your PDFs.', 'Press Convert to Markdown.', 'Download the .md files or paste the text where you need it.'],
    about: [
      'Markdown is plain text with light formatting, the format used by note apps, wikis, GitHub and static site generators. It is also the cleanest way to give a document to an AI assistant.',
      'PDFturtle rebuilds the reading order, marks headings by level and keeps lists as lists, without the page numbers and line breaks that make copied PDF text messy.',
    ],
  },
  'pdf-to-pdfa': {
    meta: 'Convert PDF to PDF/A (1b, 2b or 3b) for long-term archiving and e-filing portals. Fonts embedded and colours defined, as standards require. Free.',
    steps: ['Select your PDFs.', 'Choose the PDF/A level; 2b suits most portals.', 'Press Convert to PDF/A and download the archive-ready files.'],
    about: [
      'PDF/A is the ISO standard for documents that must still open correctly decades from now. Courts, tax and company registries often require it. It embeds every font, fixes the colour space and forbids features such as encryption and external content.',
      'Conversion runs with Ghostscript on the PDFturtle server, and the output was checked with the veraPDF validator during testing. PDF/A-1b forbids transparency, so for files that use it PDFturtle asks you to choose 2b instead.',
    ],
  },
  'rotate-pdf': {
    meta: 'Rotate PDF pages 90, 180 or 270 degrees, for all files at once or one by one. Fix sideways and upside-down scans for free, with no upload needed.',
    steps: ['Select one or more PDFs.', 'Rotate all of them together, or use the button on each file to rotate just that one.', 'Press Rotate PDF and download.'],
    about: [
      'Rotation is saved as a page setting, the way PDF readers expect, so the page content is not redrawn and quality is not touched.',
      'To rotate only some pages of a document, use Organize PDF, which lets you turn individual pages.',
    ],
  },
  'add-page-numbers': {
    meta: 'Add page numbers to a PDF. Choose the position, a format like “Page 1 of 10”, the first number and which pages to number. Free and done in your browser.',
    steps: ['Select your PDFs.', 'Choose where the number goes and how it reads.', 'Press Add page numbers and download.'],
    about: [
      'Numbered pages make long documents, legal bundles and printed reports easy to refer to. Formats can include the total page count, numbering can start from any number and skip a cover page, and facing pages can mirror left and right for printed books.',
      'Numbers are added as real text, not images, so they stay sharp and searchable, with your choice of size, colour and margin.',
    ],
  },
  'add-watermark': {
    meta: 'Add a text or image watermark to PDF pages. Set position, transparency, rotation, a repeating mosaic and which pages to mark. Free and on your device.',
    steps: ['Select your PDFs.', 'Type the watermark text or choose an image, then set position, size, transparency and rotation.', 'Press Add watermark and download.'],
    about: [
      'Watermarks mark a document as a draft, as confidential, or as yours. PDFturtle can place one mark per page or repeat it as a mosaic, on every page or only a range, either over the content or behind it.',
      'Text watermarks work in any language, including Hindi, Tamil, Arabic and Chinese, because PDFturtle embeds the right font for each script.',
    ],
  },
  'crop-pdf': {
    meta: 'Crop PDF pages to remove margins or keep just one area. Draw the crop box on the page and apply it to one page or all. Free crop tool, nothing uploaded.',
    steps: ['Open the PDF.', 'Drag a box over the area you want to keep.', 'Press Crop PDF and download.'],
    about: [
      'Cropping trims wide margins for easier reading on phones, or cuts a page down to a single figure or table.',
      'PDFturtle sets the page’s visible area rather than deleting content, which is how PDF cropping is defined. To make content truly unrecoverable, use Redact PDF instead.',
    ],
  },
  'edit-pdf': {
    meta: 'Edit PDF online: add text, images, shapes, lines, freehand drawing, highlights and white-out boxes, then save. Free PDF editor that runs in your browser.',
    steps: ['Open the PDF.', 'Pick a tool (text, image, rectangle, ellipse, line, draw, highlight or white-out) and drag on the page; move and resize anything you add.', 'Press Save changes and download.'],
    about: [
      'Use Edit PDF to fill in a form that has no fields, annotate a drawing, cover a mistake with white-out, or add a logo.',
      'Text you add can be in any script, including Indian languages and right-to-left text, and stays selectable in the saved PDF. All editing happens on your device.',
    ],
  },
  'pdf-forms': {
    meta: 'Fill in PDF forms online, or add new text fields and checkboxes to any PDF. Flatten answers when done. Free, supports Indian scripts, no upload.',
    steps: ['Open the PDF form.', 'Type into the listed fields, or drag on the page to add new text fields and checkboxes.', 'Press Save form; tick Flatten to make the answers permanent.'],
    about: [
      'PDFturtle lists every fillable field in the document so nothing is missed, including dropdowns and option lists. Answers in Hindi, Tamil and other scripts display correctly because the right font is embedded for each field.',
      'Flattening turns answers into regular page content, so the form can no longer be changed. Leave it unticked if someone else still needs to fill in their part.',
    ],
  },
  'unlock-pdf': {
    meta: 'Remove the password and restrictions from a PDF you are allowed to open, so it can be printed, copied and edited freely. Free, and done in your browser.',
    steps: ['Select the protected PDFs.', 'Enter the password if the file asks for one when opening.', 'Press Unlock PDF and download the unrestricted copy.'],
    about: [
      'Some PDFs open without a password but block printing or copying; others need a password to open at all. Unlock PDF removes both kinds of protection, provided you know the password for files that need one. It does not crack passwords.',
      'Because unlocking runs locally, the password and the document are never sent anywhere.',
    ],
  },
  'protect-pdf': {
    meta: 'Password-protect a PDF with encryption so only people with the password can open it. Secure documents before emailing them. Free, private, in your browser.',
    steps: ['Select your PDFs.', 'Type a password and repeat it.', 'Press Protect PDF and download the encrypted files.'],
    about: [
      'An encrypted PDF cannot be opened, even partly, without its password. That makes it safer to email payslips, medical reports or identity documents.',
      'Encryption is done on your device, so the password is never transmitted. Share the password through a different channel than the file, and keep a copy: it cannot be recovered if lost.',
    ],
  },
  'sign-pdf': {
    meta: 'Sign a PDF yourself: draw or type your signature, add initials, your name and the date, and place them anywhere on the page. Free e-signature in your browser.',
    steps: ['Open the PDF.', 'Draw or type your signature, or choose initials, name or date.', 'Drag a box on the page where it should go, then press Sign.'],
    about: [
      'This is the electronic equivalent of signing a printed page: your signature is added to the document as a visible mark. It suits most everyday agreements, forms and approvals.',
      'It is not a certificate-based digital signature of the kind some government filings require, which also proves the file was not changed after signing. Everything stays on your device.',
    ],
  },
  'redact-pdf': {
    meta: 'Redact PDFs permanently: black out areas or search for words like names and account numbers. Redacted pages are flattened so nothing stays hidden underneath.',
    steps: ['Open the PDF.', 'Drag boxes over what to remove, or type words to find and redact everywhere.', 'Press Redact and download the cleaned file.'],
    about: [
      'Drawing a black rectangle in an ordinary editor leaves the text underneath, where anyone can copy it out. PDFturtle flattens every redacted page into an image after blacking out the areas, so the hidden text and images are really gone.',
      'Search-and-redact finds every occurrence of a word or phrase across the document, which is useful for names, phone numbers, PAN or Aadhaar numbers. Pages without redactions are left unchanged.',
    ],
  },
  'compare-pdf': {
    meta: 'Compare two PDFs and see what changed: a text comparison of added and removed lines, or a visual overlay that highlights differences page by page. Free.',
    steps: ['Add the original PDF, then the new version.', 'Choose text comparison or visual overlay.', 'Press Compare and review the highlighted changes.'],
    about: [
      'Text comparison lines up both documents and marks what was added or removed, ignoring layout shifts, which is ideal for contracts and policies. Visual overlay compares the rendered pages pixel by pixel and shows changes in colour, which catches edits to images, signatures and layout.',
      'Both documents stay on your device during the comparison.',
    ],
  },
  'summarize-pdf': {
    meta: 'Summarise a PDF into clear key points: short, medium or long. Understand reports, papers and contracts in seconds. Free AI PDF summariser.',
    steps: ['Select a PDF with text.', 'Choose how long the summary should be.', 'Press Summarize and read or download the key points.'],
    about: [
      'When the PDFturtle server is set up with AI, the document text is summarised by Claude; PDFturtle does not store it. Otherwise PDFturtle picks the most representative sentences on your own device, which works offline and never sends the text anywhere.',
      'Scanned PDFs need OCR PDF first so there is text to summarise.',
    ],
  },
  'translate-pdf': {
    meta: 'Translate PDF documents into Hindi, Tamil, Telugu, Bengali, English and 15 more languages. Headings and lists are kept, output as Word. Free.',
    steps: ['Select a PDF.', 'Choose the language to translate into.', 'Press Translate and download the translated Word document.'],
    about: [
      'PDFturtle extracts the document’s headings, paragraphs and lists, translates them, and builds a Word file with the same structure. Word is used so that every script displays correctly and the translation can be corrected easily.',
      'Translation uses Claude on the PDFturtle server when it is set up, or the translator built into Chrome on your device.',
    ],
  },
  'reverse-pdf': {
    title: 'Reverse PDF page order online, free',
    meta: 'Reverse the page order of a PDF so the last page comes first. Fix scans fed in backwards. Free, private, and done in your browser with no upload.',
    steps: ['Select one or more PDFs.', 'Press Reverse pages.', 'Download the PDF with its pages in reverse order.'],
    about: [
      'A stack of paper fed into a scanner face up often comes out last page first. Reversing puts it back in reading order in one step, with the pages copied as they are, so text, links and quality are unchanged.',
      'To move only some pages, use Organize PDF and drag them where you want.',
    ],
  },
  'duplicate-pages': {
    title: 'Duplicate PDF pages online, free',
    meta: 'Repeat pages in a PDF: copy one page or every page two or more times, in place. Handy for forms and handouts you need to print several times. Free.',
    steps: ['Select a PDF.', 'Type the pages to repeat, or leave it blank for every page, and choose how many copies.', 'Press Duplicate pages and download.'],
    about: [
      'Each copy is placed right after the original, so page 2 repeated three times reads 1, 2, 2, 2, 3. That keeps copies of a form or a ticket together when you print the file.',
      'Pages are copied exactly, so quality and any selectable text stay the same.',
    ],
  },
  'extract-odd-even-pages': {
    title: 'Extract odd or even pages from a PDF, free',
    meta: 'Save only the odd pages or only the even pages of a PDF. Use it to print double-sided on a printer that only prints one side. Free and private.',
    steps: ['Select a PDF.', 'Choose odd pages or even pages.', 'Press Extract pages and download.'],
    about: [
      'To print double-sided by hand: print the odd pages, put the printed stack back into the tray, then print the even pages. Depending on your printer you may need Reverse PDF on the even pages first.',
      'To pull out any other set of pages, use Extract pages with a range such as 1-3, 7.',
    ],
  },
  'remove-blank-pages': {
    title: 'Remove blank pages from a PDF online, free',
    meta: 'Find and delete blank pages in a PDF automatically, such as the empty backs of a double-sided scan. Free, private, and nothing is uploaded.',
    steps: ['Select a PDF.', 'Choose fully blank pages only, or also nearly blank scanned pages.', 'Press Remove blank pages and download.'],
    about: [
      'Every page is drawn on your device and checked for ink. A page with nothing on it is removed; pages with even a page number are kept unless you choose the setting for scans.',
      'Scanned blank pages are rarely pure white: they show specks, shadows or the paper edge. The "nearly blank" setting removes pages where almost nothing is printed. Check the result before you delete the original.',
      'The result tells you how many pages were removed and how many were kept.',
    ],
  },
  'merge-front-back-scans': {
    title: 'Merge front and back scans into one PDF, free',
    meta: 'Scanned the front sides, then the back sides? Combine both PDFs into one with the pages in the right order: 1, 2, 3, 4. Free and private.',
    steps: ['Add the scan of the front sides first, then the scan of the back sides.', 'Leave "scanned last page first" ticked if you turned the stack over to scan the backs.', 'Press Merge scans and download.'],
    about: [
      'A scanner that only reads one side gives you two files: all the fronts, then all the backs. This tool takes one page from each in turn so the final PDF reads like the original paper document.',
      'When you turn the stack over to scan the backs, they come out last page first, so they are reversed by default. If the last sheet was one-sided, the back scan can have one page fewer.',
      'To drop empty backs afterwards, run Remove blank pages on the result.',
    ],
  },
  'n-up-pdf': {
    title: 'N-up PDF: print 2, 4 or more pages per sheet, free',
    meta: 'Put 2, 4, 6, 9 or 16 PDF pages on one sheet to print lecture slides and notes on less paper. Free, private, and done in your browser.',
    steps: ['Select your PDFs.', 'Choose how many pages go on each sheet and the paper size.', 'Press Make N-up PDF and download a file ready to print.'],
    about: [
      'Six slides per page is the classic handout for revising lecture notes; four or nine work well for textbooks and past papers. Pages keep their shape and are centred in their space, so nothing is stretched.',
      'Two pages per sheet uses landscape paper; the other layouts use portrait. Pages that are turned sideways in the original are shown the right way up.',
      'Filled form answers are kept. Comments and links on the original pages are not carried over.',
    ],
  },
  'pdf-booklet': {
    title: 'Make a PDF booklet for printing, free',
    meta: 'Turn a PDF into a booklet: pages are arranged so you can print double-sided, fold the stack and staple it. A4 sheets make an A5 booklet. Free.',
    steps: ['Select a PDF.', 'Choose the sheet size.', 'Press Make booklet, then print double-sided with "flip on short edge", fold and staple.'],
    about: [
      'Each sheet holds four pages, two on each side, in the order a folded booklet needs. If the page count is not a multiple of four, blank pages are added at the end.',
      'An A4 sheet folds into an A5 booklet; an A3 sheet folds into an A4 booklet.',
    ],
  },
  'resize-pdf': {
    title: 'Resize PDF pages to A4, Letter or A3, free',
    meta: 'Change the page size of a PDF to A4, US Letter, Legal, A3 or A5. Content is scaled to fit without stretching. Free, private, no upload.',
    steps: ['Select your PDFs.', 'Choose the new page size and orientation.', 'Press Resize pages and download.'],
    about: [
      'Useful when a form or portal asks for A4 and your file is Letter, or when pages of different sizes should print the same. Each page is scaled to fit the new size and centred; the shape of the content is never stretched.',
      '"Same as each page" keeps landscape pages landscape and portrait pages portrait.',
      'To change only the file size, not the page size, use Compress PDF.',
    ],
  },
  'add-margins-pdf': {
    title: 'Add margins to a PDF online, free',
    meta: 'Add white space around every page of a PDF for binding, hole punching or handwritten notes. Choose the margin in millimetres. Free and private.',
    steps: ['Select your PDFs.', 'Type the margin to add on each side, in millimetres.', 'Press Add margins and download.'],
    about: [
      'The page grows and the content stays the same size, so nothing gets smaller. 10 mm is enough for a hole punch; 20 mm leaves room for notes.',
      'To make every page a standard size afterwards, run Resize PDF pages.',
    ],
  },
  'header-footer-pdf': {
    title: 'Add a header and footer to a PDF, free',
    meta: 'Add a header and footer to every PDF page: a title, today’s date, the file name or "Page 1 of 10". Works with every language. Free and private.',
    steps: ['Select your PDFs.', 'Type the header and footer. Use {n}, {p}, {date} and {file} for page number, page count, date and file name.', 'Press Add header & footer and download.'],
    about: [
      'Headers and footers are drawn as real text, so they can be selected and searched. Hindi, Tamil, Arabic, Chinese and other scripts are supported.',
      'For page numbers alone, with more placement options, use Page numbers. For legal numbering across several files, use Bates numbering.',
    ],
  },
  'bates-numbering': {
    title: 'Bates numbering for PDF online, free',
    meta: 'Add Bates numbers like ABC000001 to every page of one or many PDFs, continuing across files. Choose the prefix, digits and position. Free.',
    steps: ['Select your PDFs in the order they should be numbered.', 'Set the prefix, first number, number of digits and position.', 'Press Add Bates numbers and download.'],
    about: [
      'Bates numbers give every page of a set of legal or business documents a unique reference. Numbering carries on from one file to the next, so the second file starts where the first ended.',
      'Your files are numbered on your device and are not uploaded.',
    ],
  },
  'flatten-pdf': {
    title: 'Flatten PDF forms online, free',
    meta: 'Flatten a filled PDF form so the answers become part of the page and cannot be edited. Many portals ask for this before upload. Free and private.',
    steps: ['Select your filled PDFs.', 'Press Flatten PDF.', 'Download PDFs whose answers can no longer be changed.'],
    about: [
      'Flattening turns each form field into ordinary page content showing its current value. The answers look the same but can no longer be typed over, and the file prints the same everywhere.',
      'To fill the form first, use PDF Forms, which can also flatten as it saves.',
    ],
  },
  'pdf-metadata': {
    title: 'Edit PDF metadata: title, author, keywords, free',
    meta: 'Change the title, author, subject and keywords saved inside a PDF. The title is what browsers and search engines show. Free and done in your browser.',
    steps: ['Select a PDF.', 'Type the values to change; empty fields keep their current value.', 'Press Save metadata and download.'],
    about: [
      'A PDF carries a title and author separate from its file name. Browsers show that title in the tab, and search engines may show it in results, so it is worth setting before you publish a document.',
      'To see every stored detail first, use PDF info. To remove them all, use Remove PDF metadata.',
    ],
  },
  'remove-pdf-metadata': {
    title: 'Remove PDF metadata online, free and private',
    meta: 'Strip the author name, software, creation dates and other hidden details from a PDF before you share it. Nothing is uploaded. Free.',
    steps: ['Select your PDFs.', 'Press Remove metadata.', 'Download clean copies.'],
    about: [
      'PDFs often record who wrote them, on which computer program and when. Both copies of that information are removed: the document properties and the XMP metadata block.',
      'The pages themselves are not changed. Text on the pages, such as a name in a footer, stays; use Redact PDF to remove that.',
    ],
  },
  'change-pdf-password': {
    title: 'Change a PDF password online, free',
    meta: 'Replace the password of a protected PDF with a new one. You need the current password. Free, and the file is changed on your device.',
    steps: ['Select the protected PDF.', 'Type the current password and the new one twice.', 'Press Change password and download.'],
    about: [
      'The PDF is opened with the current password and saved again with the new one. Without the current password it cannot be changed; PDFturtle does not crack passwords.',
      'To remove the password completely, use Unlock PDF.',
    ],
  },
  'pdf-to-text': {
    title: 'PDF to Text: extract text from PDF, free',
    meta: 'Convert PDF to a plain text (.txt) file. Paragraphs are kept, and every language is supported. Free, private, and nothing is uploaded.',
    steps: ['Select your PDFs.', 'Press Convert to Text.', 'Download a .txt file for each PDF.'],
    about: [
      'Text is read in reading order, with paragraphs separated by a blank line, so it pastes cleanly into notes, emails or an AI chat.',
      'Scanned pages are pictures with no text inside. Run OCR PDF on them first. For headings and lists kept as formatting, use PDF to Markdown or PDF to Word.',
    ],
  },
  'text-to-pdf': {
    title: 'Text to PDF: convert TXT to PDF online, free',
    meta: 'Convert plain .txt files to clean A4 PDFs with wrapped lines. Hindi, Tamil, Arabic, Chinese and other scripts display correctly. Free.',
    steps: ['Select your .txt files.', 'Choose the font size.', 'Press Convert to PDF and download.'],
    about: [
      'Long lines are wrapped to the page and blank lines start a new paragraph. Fonts for each script are chosen automatically, so mixed-language text displays correctly.',
      'For Word documents, use Word to PDF.',
    ],
  },
  'pdf-word-counter': {
    title: 'PDF word counter: count words in a PDF, free',
    meta: 'Count the words, characters and pages in a PDF, and see the reading and speaking time. Useful for essays and assignments. Free and private.',
    steps: ['Select a PDF.', 'Press Count words.', 'Read the word, character and page counts.'],
    about: [
      'The count uses the text in the PDF, the same text you can select. Scanned pages have none, so run OCR PDF first.',
      'Reading time assumes about 230 words a minute; speaking time, about 130.',
    ],
  },
  'pdf-info': {
    title: 'PDF info: check pages, size, version and author, free',
    meta: 'See what is inside a PDF: page count, page size in mm, PDF version, form fields, author, software and dates. Tells you if it is a scan. Free.',
    steps: ['Select a PDF.', 'Press Show info.', 'Read the details.'],
    about: [
      'Handy before uploading to a portal that asks for A4 pages, a page limit or a searchable PDF. If no text is found, the PDF is probably a scan; OCR PDF makes it searchable.',
      'Nothing is uploaded: the file is read on your device.',
    ],
  },
  'pdf-to-png': {
    title: 'PDF to PNG: convert PDF pages to PNG, free',
    meta: 'Convert every PDF page to a sharp PNG image, at normal, high or very high quality. Free, private, and done in your browser.',
    steps: ['Select a PDF.', 'Choose the image quality.', 'Press Convert to PNG and download the images.'],
    about: [
      'PNG keeps text and lines crisp and supports exact colours, which suits slides, diagrams and screenshots. For photos and smaller files, choose JPG instead.',
      'Several pages are downloaded together as a ZIP file.',
    ],
  },
  'extract-images-from-pdf': {
    title: 'Extract images from PDF online, free',
    meta: 'Save every photo and picture inside a PDF as a separate image file at its original quality. Free, private, and nothing is uploaded.',
    steps: ['Select a PDF.', 'Choose JPG or PNG.', 'Press Extract images and download them.'],
    about: [
      'The pictures are taken out of the PDF as they were stored, not redrawn as screenshots, so they keep their original resolution.',
      'To turn whole pages into images instead, use PDF to JPG or PDF to PNG.',
    ],
  },
  'compress-image': {
    title: 'Compress image online: JPG, PNG, WebP, free',
    meta: 'Compress JPG, PNG and WebP images to make them smaller for email, websites and forms. Choose the quality. Free, and nothing is uploaded.',
    steps: ['Select one or more pictures.', 'Choose the quality, and the format to save in.', 'Press Compress images and download.'],
    about: [
      'Pictures are re-saved on your device at the quality you choose. Recommended quality cuts most phone photos to a fraction of their size with no visible difference.',
      'If a picture is already as small as it can be in its own format, you get the original back, never a bigger file.',
      'Need an exact limit, like under 50 KB? Use Compress image to size, which finds the best quality that fits.',
    ],
  },
  'compress-image-to-size': {
    title: 'Compress image to KB: 20KB, 50KB, 100KB, free',
    meta: 'Reduce a photo or signature to an exact size, such as under 20 KB, 50 KB or 100 KB, for online application forms. Free, and done on your device.',
    steps: ['Select your photo or signature.', 'Choose the maximum size the form allows, and a minimum if it has one.', 'Press Compress to size and download the JPG.'],
    about: [
      'Application forms often accept a photo of 20-50 KB and a signature of 10-20 KB. PDFturtle lowers the JPG quality step by step and stops at the best quality that fits. Only if that is not enough does it make the picture smaller, and it tells you the final size in pixels.',
      'The maximum counts 1 KB as 1,000 bytes and the minimum as 1,024, so the file passes portals that count either way. If the picture is under the minimum, empty padding is added to the file; the picture itself does not change.',
      'If a form also asks for exact pixel dimensions, use Resize image first, then this tool.',
    ],
  },
  'resize-image': {
    title: 'Resize image online in pixels or percent, free',
    meta: 'Resize images to an exact width and height in pixels, or by percentage. Keeps the shape when you give only one side. Free, private, no upload.',
    steps: ['Select your pictures.', 'Type the width, the height or both, or choose a percentage.', 'Press Resize images and download.'],
    about: [
      'Give only the width or only the height and the other side follows, so the picture is not stretched. Give both to get exactly that size, for forms that ask for something like 200 × 230 pixels.',
      'Pictures are scaled down in steps, which keeps edges smooth instead of jagged.',
    ],
  },
  'convert-image': {
    title: 'Convert images: JPG, PNG and WebP, free',
    meta: 'Convert images between JPG, PNG and WebP online. Opens AVIF, GIF and BMP too. Free, private, and nothing leaves your device.',
    steps: ['Select your pictures.', 'Choose JPG, PNG or WebP.', 'Press Convert images and download.'],
    about: [
      'JPG suits photos and is accepted everywhere. PNG keeps sharp text and transparency. WebP is the smallest of the three and works in all modern browsers.',
      'Transparent areas become white when saved as JPG, since JPG has no transparency.',
      'Some browsers cannot save WebP. If yours cannot, you will see a message; JPG and PNG always work.',
    ],
  },
  'crop-image': {
    title: 'Crop image to square, passport or 16:9, free',
    meta: 'Crop pictures to a square, passport photo (35 × 45 mm), 4:3, 16:9 or story shape. The centre is kept. Free, and done in your browser.',
    steps: ['Select your pictures.', 'Choose the shape.', 'Press Crop images and download.'],
    about: [
      'The largest area of the chosen shape is cut from the middle of each picture, so a centred face stays centred. Many pictures can be cropped to the same shape at once.',
      'Passport photo crops to the 35 × 45 mm shape; check your form for the exact pixel size and use Resize image after.',
    ],
  },
  'rotate-image': {
    title: 'Rotate or flip an image online, free',
    meta: 'Rotate pictures 90° right or left, turn them upside down, or flip them like a mirror. Many at once. Free, private, no upload.',
    steps: ['Select your pictures.', 'Choose how to turn and whether to flip.', 'Press Rotate images and download.'],
    about: [
      'Phone photos that show sideways usually carry a rotation tag that some websites ignore. Rotating here redraws the picture itself, so it shows the right way up everywhere.',
      'A mirror flip fixes selfies where text reads backwards.',
    ],
  },
  'grayscale-image': {
    title: 'Black and white image converter, free',
    meta: 'Convert colour photos to black and white (grayscale) online. Keeps the format and the transparency. Free, private, and nothing is uploaded.',
    steps: ['Select your pictures.', 'Press Make black and white.', 'Download.'],
    about: [
      'Each colour is turned into the gray that matches how bright it looks to the eye, so faces and text keep their contrast.',
      'Some forms ask for a black and white scan of a document; this gives you one from a colour photo.',
    ],
  },
  'remove-white-background': {
    title: 'Remove white background from image, free',
    meta: 'Make the white background of a logo, product photo or drawing transparent and save it as PNG. Adjustable, free, and done on your device.',
    steps: ['Select your pictures.', 'Set how much off-white to remove; raise it if a pale edge is left.', 'Press Remove background and download the PNG.'],
    about: [
      'Pixels close to white become transparent, with a soft edge so outlines stay smooth. This works best on logos, drawings and products shot on white.',
      'White inside the picture, such as the white of an eye, is removed too. For a signature photo, Signature extractor gives a cleaner result.',
    ],
  },
  'signature-extractor': {
    title: 'Signature extractor: clean signature from photo, free',
    meta: 'Turn a phone photo of your signature into clean ink on a transparent or white background, cropped to fit. For forms and documents. Free.',
    steps: ['Sign on white paper and take a photo.', 'Select the photo and choose the strength, ink colour and background.', 'Press Extract signature and download.'],
    about: [
      'The paper colour is measured from the photo itself, so shadows and an off-white sheet are removed and only the ink stays. The result is cropped to the signature with a small margin.',
      'Choose a white background and JPG for exam and job application forms; choose transparent PNG to place the signature on a PDF with Sign PDF or Edit PDF.',
      'If the form has a size limit, run Compress image to size on the result.',
    ],
  },
  'add-text-to-image': {
    title: 'Add text to image online, free',
    meta: 'Write a name, date, caption or watermark on your pictures. Choose position, size, colour and transparency. Works in every language. Free.',
    steps: ['Select your pictures.', 'Type the text and choose where it goes.', 'Press Add text and download.'],
    about: [
      'Text size is a share of the picture, so the same setting looks right on small and large pictures. A soft shadow keeps it readable on any background.',
      'Some exam forms ask for a photo with your name and the date on it; type both on two lines.',
    ],
  },
  'add-border-image': {
    title: 'Add a border to an image online, free',
    meta: 'Add a plain border of any colour and width around your pictures. Many at once. Free, private, and done in your browser.',
    steps: ['Select your pictures.', 'Choose the border width and colour.', 'Press Add border and download.'],
    about: [
      'The border is added around the picture, so nothing is covered. A white border is a quick way to give a photo a printed look or fit a square frame.',
    ],
  },
  'circle-crop-image': {
    title: 'Circle crop image for profile pictures, free',
    meta: 'Crop a picture into a circle with a transparent background, ready for profile pictures and logos. Saved as PNG. Free and private.',
    steps: ['Select your pictures.', 'Press Crop to circle.', 'Download the round PNG.'],
    about: [
      'The largest circle that fits is cut from the centre of the picture. The corners become transparent, so the circle sits cleanly on any background.',
    ],
  },
  'merge-images': {
    title: 'Merge images into one picture, free',
    meta: 'Join two or more pictures into one, one under another or side by side, with optional space between. Free, private, no upload.',
    steps: ['Select two or more pictures and drag them into order.', 'Choose the layout, spacing and background.', 'Press Merge images and download.'],
    about: [
      'In a column every picture gets the same width; in a row, the same height. That keeps them lined up without stretching.',
      'Useful for putting the front and back of an ID card on one page, or several screenshots into one picture. To combine pictures into a PDF instead, use JPG to PDF.',
    ],
  },
  'remove-image-metadata': {
    title: 'Remove EXIF and GPS data from photos, free',
    meta: 'Strip GPS location, camera model, date and other hidden EXIF details from photos before you share them. Lossless for JPG, PNG and WebP. Free.',
    steps: ['Select your photos.', 'Press Remove metadata.', 'Download clean copies.'],
    about: [
      'Phone photos can record where they were taken. For JPG, PNG and WebP only the hidden details are cut out; the picture data is copied byte for byte, so quality does not change.',
      'A photo that relies on a rotation tag is redrawn upright first, so it does not show sideways once the tag is gone. Colour profiles are kept so colours look the same.',
    ],
  },
};

// Image size and format pages (tools.js IMAGE_SIZE_PAGES, IMAGE_CONVERT_PAGES). check.mjs fails if a page
// in tools.js has no entry here.
const IMG_USE = { 20: 'signatures and small photos on exam and job forms', 50: 'passport-size photos on most application forms', 100: 'photos on visa, ID card and university forms', 200: 'scanned documents and photos on upload portals and email' };
for (const kb of [20, 50, 100, 200]) {
  TOOL_CONTENT[`compress-image-to-${kb}kb`] = {
    title: `Compress image to ${kb}KB online, free`,
    meta: `Reduce a photo or signature to under ${kb} KB as a JPG, for ${IMG_USE[kb]}. Best quality that fits, free, and nothing is uploaded.`,
    steps: ['Select your photo or signature.', `Keep ${kb} KB as the maximum, and set a minimum if the form has one.`, 'Press Compress to size and download the JPG.'],
    about: [
      `A ${kb} KB limit is common for ${IMG_USE[kb]}. PDFturtle lowers the JPG quality step by step and keeps the best one under ${kb} KB; only if that is not enough is the picture made smaller, and the result tells you its final size in pixels.`,
      'The maximum counts 1 KB as 1,000 bytes, so the file passes portals that count either way. If your form also has a minimum, choose it and a file that comes out too small is padded up to it without changing the picture.',
    ],
  };
}
const IMG_FMT = {
  jpg: 'JPG is the photo format every website, app and form accepts. It has no transparency.',
  png: 'PNG keeps text, lines and transparency perfectly sharp, but photos make big PNG files.',
  webp: 'WebP gives smaller files than JPG or PNG at the same look, and every modern browser shows it.',
  avif: 'AVIF is a newer, very small format used by some phones and websites; many apps and forms do not accept it yet.',
};
for (const [a, b] of [['jpg', 'png'], ['png', 'jpg'], ['webp', 'jpg'], ['webp', 'png'], ['jpg', 'webp'], ['png', 'webp'], ['avif', 'jpg']]) {
  const A = a.toUpperCase(), B = b.toUpperCase();
  TOOL_CONTENT[`${a}-to-${b}`] = {
    title: `${A} to ${B} converter online, free`,
    meta: `Convert ${A} images to ${B} in your browser, many at once. Free, private, and your pictures are never uploaded.`,
    steps: [`Select your ${A} pictures.`, `Press Convert to ${B}.`, `Download the ${B} files.`],
    about: [
      `${IMG_FMT[a]} ${IMG_FMT[b]}`,
      b === 'jpg' ? 'Transparent areas become white in the JPG, since JPG cannot store transparency.' : b === 'png' ? 'Converting to PNG never loses more quality, so it is a safe choice for editing later.' : 'If your browser cannot save WebP, you will see a message; Chrome, Edge and Firefox can.',
      'For other formats, use Convert image.',
    ],
  };
}

// Site pages: <title> (30–60 chars) and description (120–160 chars).
export const PAGE_META = {
  workflows: ['PDF workflows: chain tools into one click · PDFturtle', 'Save a sequence of PDF tools, like merge, add page numbers and compress, with your settings, then run it on any files in one click. Free.'],
  features: ['Features: free, private PDF tools · PDFturtle', 'See what PDFturtle does: 50+ PDF tools that run in your browser, support Indian scripts, keep files private and need no account or installation.'],
  pricing: ['Pricing: every PDF tool free · PDFturtle', 'PDFturtle is free: all PDF tools, workflows and batch processing with no sign-up or watermark. See what is included and what a future plan may add.'],
  tools: ['All PDF tools in one place · PDFturtle', 'The full list of PDFturtle tools to organise, optimise, convert, edit, sign and secure PDFs, grouped by task. Every tool is free and runs in your browser.'],
  faq: ['PDF tools FAQ: privacy, limits, formats · PDFturtle', 'Answers about PDFturtle: are files uploaded, which tools use a server, file size limits, supported languages and formats, and how to run it yourself.'],
  developers: ['Developers and self-hosting · PDFturtle', 'Run PDFturtle on your own server with Docker or Node, configure its engines and API, and keep every document inside your own network.'],
  business: ['PDF tools for business teams · PDFturtle', 'Private PDF tools for teams: merge, convert, sign and redact documents without uploading client files to a third party. Self-hosting is available.'],
  education: ['Free PDF tools for students and teachers · PDFturtle', 'Merge notes, convert assignments, compress uploads and make scans searchable, free and without accounts. Works on school computers and phones.'],
  security: ['Security: how PDFturtle keeps files safe · PDFturtle', 'How PDFturtle protects your documents: in-browser processing, deleted temporary files for server conversions, strict browser security and no tracking.'],
  privacy: ['Privacy policy · PDFturtle free PDF tools', 'What PDFturtle collects and why: most files never leave your device, server conversions are deleted at once, and accounts store only your name, email and workflows.'],
  terms: ['Terms and conditions · PDFturtle PDF tools', 'The terms for using PDFturtle’s free PDF tools: acceptable use, your content, availability, limits of liability and how these terms may change.'],
  cookies: ['Cookie policy: sign-in cookies only · PDFturtle', 'PDFturtle sets cookies only when you sign in: one to keep you signed in, and a short-lived one during Google sign-in. No advertising or tracking cookies.'],
  about: ['About PDFturtle: who makes it and why', 'Who builds PDFturtle and why it is safe for sensitive files: most tools never upload anything, there is no tracking, and all the code is open source.'],
  contact: ['Contact PDFturtle: support and feedback', 'Get in touch with PDFturtle for support, feedback, bug reports or questions about using or self-hosting the free PDF tools.'],
};
