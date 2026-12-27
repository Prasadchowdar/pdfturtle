// Search-engine view: each tool is its own URL with its own title in the server HTML; sitemap; 404s.
import { test, expect } from '@playwright/test';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'chromium', 'one browser is enough'));

test('server HTML has per-page title, description and robots', async ({ request }) => {
  const merge = await (await request.get('/merge-pdf')).text();
  expect(merge).toContain('<title>Merge PDF files online: combine PDFs into one, free · PDFturtle</title>');
  expect(merge).toMatch(/<meta name="description" content="Merge PDF files into one document[^"]{60,}">/);
  expect(merge).toContain('content="index,follow"');
  // Prerendered content for crawlers that don't run JavaScript (most AI crawlers).
  expect(merge).toContain('<h1>Merge PDF</h1>');
  expect(merge).toContain('How to merge PDF');
  expect(merge).toContain('<link rel="canonical" href="http://localhost:5181/merge-pdf">');
  expect(merge).toContain('property="og:image" content="http://localhost:5181/og.png"');
  const ld = JSON.parse(merge.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  expect(ld['@graph'].map((x) => x['@type'])).toEqual(['WebSite', 'WebApplication', 'BreadcrumbList']);
  expect((await request.get('/og.png')).headers()['content-type']).toBe('image/png');
  expect((await request.get('/', { headers: { 'X-Forwarded-Proto': 'https' } })).headers()['strict-transport-security']).toContain('max-age=');
  expect(await (await request.get('/login')).text()).toContain('content="noindex"');
  const missing = await request.get('/no-such-tool');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('noindex');
  expect((await request.get('/%E0%A4%A')).status()).toBe(400);
});

test('exam pages: own title, official limits table with source, in the sitemap, linked from Compress PDF', async ({ request }) => {
  const neet = await (await request.get('/compress-pdf-for-neet')).text();
  expect(neet).toContain('<title>Compress PDF for NEET UG: certificates between 50 KB and 300 KB · PDFturtle</title>');
  expect(neet).toContain('<h2>What the NEET (UG) form asks for</h2>');
  expect(neet).toContain('<td>Category certificate (if applicable)</td><td>PDF</td><td>50 kb to 300 kb</td>');
  expect(neet).toContain('href="https://cdnbbsr.s3waas.gov.in/');
  const sm = await (await request.get('/sitemap.xml')).text();
  for (const slug of ['neet', 'jee-main', 'cuet']) expect(sm).toContain(`/compress-pdf-for-${slug}</loc>`);
  expect(await (await request.get('/compress-pdf')).text()).toContain('href="/compress-pdf-for-jee-main"');
  for (const kb of [200, 500]) expect(await (await request.get(`/compress-pdf-to-${kb}kb`)).text()).toContain(`<title>Compress PDF to ${kb}KB: extreme compression, free · PDFturtle</title>`);
  // 100/300 KB: titled with the words people search ("size reducer", "converter"), from Search Console.
  for (const kb of [100, 300]) {
    const html = await (await request.get(`/compress-pdf-to-${kb}kb`)).text();
    expect(html).toContain(`<title>Compress PDF to ${kb}KB: free online PDF size reducer · PDFturtle</title>`);
  }
  // The home page links every size and exam page, so they don't depend only on the Compress pages.
  const home = await (await request.get('/')).text();
  for (const slug of ['50kb', '100kb', '200kb', '300kb', '500kb', '1mb']) expect(home).toContain(`href="/compress-pdf-to-${slug}"`);
  for (const slug of ['neet', 'jee-main', 'cuet']) expect(home).toContain(`href="/compress-pdf-for-${slug}"`);
});

test('IndexNow key file is served as plain text; other .txt names are not', async ({ request }) => {
  const r = await request.get('/e2eindexnowkey0123456789abcdef.txt');
  expect(r.status()).toBe(200);
  expect(r.headers()['content-type']).toContain('text/plain');
  expect(await r.text()).toBe('e2eindexnowkey0123456789abcdef');
  expect((await request.get('/wrongkey0123456789abcdef0000.txt')).status()).toBe(404);
});

test('the strongest pages answer the search in the server HTML: tables, measured results and questions', async ({ request }) => {
  const rotate = await (await request.get('/rotate-pdf')).text();
  expect(rotate).toContain('<title>Rotate PDF online and save it permanently, free · PDFturtle</title>');
  expect(rotate).toContain('<td>The page is upside down</td><td>Upside down (180°)</td><td>Upright</td>');
  expect(rotate).toContain('<h3>How do I make the rotation permanent?</h3>');
  const kb300 = await (await request.get('/compress-pdf-to-300kb')).text();
  expect(kb300).toContain('How many scanned pages fit in 300 KB?');
  expect(kb300).toContain('<td>5</td><td>1.21 MB</td><td>297 KB</td><td>100 DPI</td><td>Sharp, small print included</td>');
  expect(await (await request.get('/ocr-pdf')).text()).toContain('How accurate is it? Our test results');
});

test('sitemap and robots', async ({ request }) => {
  const sm = await (await request.get('/sitemap.xml')).text();
  expect(sm).toContain('<loc>http://localhost:5181/compress-pdf</loc>');
  expect(sm).toContain('/page/pricing</loc>');
  expect(sm).not.toContain('/login');
  // Near-copies and pages with hardly any text work, but are kept out of search and out of the sitemap.
  for (const p of ['/compress-image-to-50kb', '/png-to-jpg', '/workflows', '/page/contact']) {
    const r = await request.get(p);
    expect(r.status()).toBe(200);
    expect(await r.text()).toContain('content="noindex"');
    expect(sm).not.toContain(`${p}</loc>`);
  }
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: http://localhost:5181/sitemap.xml');
});

test('links navigate without reloading; back works; old #/ links redirect', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { window.__noReload = true; });
  await page.locator('a.card[href="/split-pdf"]').click();
  await expect(page).toHaveURL(/\/split-pdf$/);
  await expect(page).toHaveTitle('Split PDF online: cut it by pages or ranges, free · PDFturtle');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://localhost:5181/split-pdf');
  expect(await page.evaluate(() => window.__noReload)).toBe(true);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('a.card[href="/split-pdf"]')).toBeVisible();
  await page.goto('/#/rotate-pdf');
  await expect(page).toHaveURL(/\/rotate-pdf$/);
  await expect(page.locator('.side h2, main h1').first()).toContainText('Rotate PDF');
});
