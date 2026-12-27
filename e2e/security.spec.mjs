// Server security regressions (API only, run once).
import { test, expect } from '@playwright/test';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'chromium', 'API tests run once'));

// Held-open uploads count as in flight; past the cap the server answers 503 at once instead of buffering more.
test('too many simultaneous uploads are refused, not buffered', async ({ baseURL }) => {
  const http = await import('node:http');
  const { hostname, port } = new URL(baseURL);
  const open = (n) => Array.from({ length: n }, () => {
    const r = http.request({ hostname, port, method: 'POST', path: '/api/compress', headers: { 'Content-Length': 50_000_000, 'Content-Type': 'application/pdf' } });
    r.on('error', () => {}); r.write('%PDF-1.4'); return r;
  });
  const held = open(20); // PDFTURTLE_MAX_INFLIGHT in playwright.config.mjs
  await new Promise((r) => setTimeout(r, 500));
  const status = await new Promise((resolve) => { const [r] = open(1); r.on('response', (res) => { res.resume(); resolve(res.statusCode); }); });
  held.forEach((r) => r.destroy());
  expect(status).toBe(503);
});

const pdfText = async (buf) => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  let t = '';
  for (let i = 1; i <= doc.numPages; i++) t += (await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ');
  return t;
};

test('uploaded HTML cannot read server files or reach internal addresses', async ({ request }) => {
  const probes = {
    'file:///C:/Windows/win.ini': /fonts|extensions/i,
    'file:///etc/passwd': /root:/,
    'http://127.0.0.1:5181/api/health': /soffice/,
    'http://169.254.169.254/latest/meta-data/': /ami-id|instance/,
  };
  for (const [target, leak] of Object.entries(probes)) {
    const res = await request.post('/api/html', { data: `<meta http-equiv="refresh" content="0;url=${target}">probe` });
    if (!res.ok()) continue; // refused outright is fine too
    expect(await pdfText(await res.body()), target).not.toMatch(leak);
  }
});

test('URL mode refuses private and non-http addresses', async ({ request }) => {
  for (const u of ['http://localhost:5181/', 'http://127.0.0.1/', 'http://[::1]/', 'http://10.0.0.1/', 'file:///etc/passwd']) {
    const res = await request.post(`/api/html?url=${encodeURIComponent(u)}`);
    expect(res.status(), u).toBe(400);
  }
});

test('API edge cases', async ({ request }) => {
  expect((await request.post('/api/constructor', { data: 'x' })).status()).toBe(404);
  expect((await request.post('/api/office?ext=exe', { data: 'x' })).status()).toBe(400);
  expect((await request.post('/api/compress', { data: 'not a pdf' })).status()).toBe(422);
  expect((await request.get('/assets/missing.js')).status()).toBe(404);
  const home = await request.get('/');
  expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(home.headers()['x-content-type-options']).toBe('nosniff');
});

test('accounts: CSRF, cookies, throttling', async ({ request, baseURL }) => {
  test.skip(!baseURL.startsWith('http://localhost'), 'signs up, so it runs on the local build only');
  const email = `e2e-${Date.now()}@example.com`;
  expect((await request.post('/api/auth/login', { form: { email, password: 'x' } })).status()).toBe(415);
  const su = await request.post('/api/auth/signup', { data: { name: 'E2E', email, password: 'correct horse battery' } });
  expect(su.status()).toBe(201);
  expect(su.headers()['set-cookie']).toMatch(/HttpOnly.*SameSite=Lax|SameSite=Lax.*HttpOnly/);
  expect(su.headers()['set-cookie']).toContain('Secure'); // NODE_ENV=production
  expect((await request.get('/api/user/workflows', { headers: { Cookie: 'pdfturtle_session=forged' } })).status()).toBe(401);
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await request.post('/api/auth/login', { data: { email, password: `wrongpass${i}` } })).status());
  expect(codes.at(-1)).toBe(429);
  // Account requests are small: a huge body is refused instead of being buffered (memory exhaustion).
  const big = await request.post('/api/auth/login', { data: { email, password: 'x'.repeat(600 * 1024) } });
  expect(big.status()).toBe(413);
});

test('sign in with Google: PKCE redirect, forged or cancelled callbacks rejected', async ({ request }) => {
  expect((await (await request.get('/api/auth/me')).json()).google).toBe(true);
  const start = await request.get('/api/auth/google/start', { maxRedirects: 0 });
  expect(start.status()).toBe(302);
  const to = new URL(start.headers().location);
  expect(`${to.origin}${to.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
  expect(to.searchParams.get('client_id')).toBe('e2e-client.apps.googleusercontent.com');
  expect(to.searchParams.get('redirect_uri')).toBe('http://localhost:5181/api/auth/google/callback');
  expect(to.searchParams.get('scope')).toBe('openid email profile');
  expect(to.searchParams.get('code_challenge_method')).toBe('S256');
  for (const k of ['state', 'nonce', 'code_challenge']) expect(to.searchParams.get(k)?.length).toBeGreaterThan(20);
  const cookie = start.headers()['set-cookie'];
  expect(cookie).toContain('pdfturtle_oauth=');
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('Path=/api/auth/google');
  // A callback whose state doesn't match the cookie never reaches Google and never signs anyone in.
  const forged = await request.get('/api/auth/google/callback?code=x&state=forged', { maxRedirects: 0, headers: { Cookie: 'pdfturtle_oauth=a.b.c' } });
  expect(forged.status()).toBe(302);
  expect(forged.headers().location).toMatch(/^\/login\?error=/);
  expect(forged.headers()['set-cookie']).not.toContain('pdfturtle_session=');
  const cancelled = await request.get('/api/auth/google/callback?error=access_denied', { maxRedirects: 0 });
  expect(decodeURIComponent(cancelled.headers().location)).toContain('cancelled');
});

test('login page offers Google and shows its errors', async ({ page }) => {
  await page.goto('/login?error=Google%20sign-in%20was%20cancelled.');
  await expect(page.locator('.google-btn')).toBeVisible();
  await expect(page.locator('.google-btn')).toHaveAttribute('href', '/api/auth/google/start');
  await expect(page.locator('.auth-form .err')).toHaveText('Google sign-in was cancelled.');
  // Clicking must leave the app for Google (the in-app router used to swallow /api/ links).
  await page.route('https://accounts.google.com/**', (r) => r.fulfill({ body: 'google' }));
  await page.locator('.google-btn').click();
  await page.waitForURL(/^https:\/\/accounts\.google\.com\//);
});
