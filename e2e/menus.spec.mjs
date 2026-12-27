// Header menus, cases M1-M11 in TESTING.md. Phones use real taps (Pixel 7, iPhone 14); desktops use mouse and keyboard.
import { test, expect } from '@playwright/test';

const ALL = '.menu:has(> button:text-is("All PDF tools ▾"))';
const ACCT = '.acct-menu';

let touch;
test.beforeEach(async ({ page }, info) => {
  touch = info.project.name.startsWith('mobile');
  await page.goto('/');
});
const press = (loc) => (touch ? loc.tap() : loc.click());
// x=5: on phones the open tool list covers all but a 16px strip at each side.
const tapOutside = (page) => (touch ? page.touchscreen.tap(5, 500) : page.mouse.click(5, 500));
const signIn = async (page) => {
  // Creates an account: never on the live site, whatever tests were picked on the command line.
  test.skip(new URL(page.url()).hostname !== 'localhost', 'signs up, so it runs on the local build only');
  const r = await page.request.post('/api/auth/signup', { data: { name: 'Menu Tester', email: `menu${Date.now()}${Math.random()}@example.com`, password: 'menu-tester-pass' } });
  expect(r.status()).toBe(201);
  // The cookie is Secure (NODE_ENV=production); WebKit won't keep Secure cookies on http://localhost, so set it plainly.
  const token = /pdfturtle_session=([^;]+)/.exec(r.headers()['set-cookie'])[1];
  await page.context().addCookies([{ name: 'pdfturtle_session', value: token, url: page.url() }]);
  await page.goto('/');
  await expect(page.locator(ACCT)).toBeVisible();
};
const isOpen = async (page, sel, open) => {
  await expect(page.locator(`${sel} .drop`)).toBeVisible({ visible: open });
  await expect(page.locator(`${sel} > button`)).toHaveAttribute('aria-expanded', String(open));
};

test('M1-M3: the button opens and closes the menu; a tap outside closes it', async ({ page }) => {
  const btn = page.locator(`${ALL} > button`);
  await press(btn); await isOpen(page, ALL, true);
  await press(btn); await isOpen(page, ALL, false);
  await press(btn); await isOpen(page, ALL, true);
  await tapOutside(page); await isOpen(page, ALL, false);
});

test('M4: opening another menu closes the first', async ({ page }) => {
  await signIn(page);
  await press(page.locator(`${ALL} > button`)); await isOpen(page, ALL, true);
  await press(page.locator(`${ACCT} > button`));
  await isOpen(page, ACCT, true); await isOpen(page, ALL, false);
  await expect(page.locator('.menu .drop:visible')).toHaveCount(1);
});

test('M5: picking a tool opens it and leaves no menu open', async ({ page }) => {
  await press(page.locator(`${ALL} > button`));
  await press(page.locator(`${ALL} .drop a[href="/merge-pdf"]`));
  await expect(page).toHaveURL(/\/merge-pdf$/);
  await expect(page.locator('.menu .drop:visible')).toHaveCount(0);
});

test('M5b: the last link in the menu opens the full list, calculators included', async ({ page }) => {
  await press(page.locator(`${ALL} > button`));
  await press(page.locator(`${ALL} .drop a.see-all`));
  await expect(page).toHaveURL(/\/page\/tools$/);
  await expect(page.locator('.tool-index a[href="/n-up-pdf"]')).toBeVisible();
  await expect(page.locator('.tool-index a[href="/loan-calculator"]')).toBeVisible();
  await expect(page.locator('.menu .drop:visible')).toHaveCount(0);
});

test('M6-M7: keyboard opens with Enter, Tab goes into the menu, Escape closes and returns focus', async ({ page }, info) => {
  test.skip(touch, 'keyboard: desktop');
  await page.mouse.move(5, 790);
  const btn = page.locator(`${ALL} > button`);
  await btn.focus(); await page.keyboard.press('Enter'); await isOpen(page, ALL, true);
  if (info.project.name !== 'webkit') { // Safari's Tab skips links unless "Press Tab to highlight each item" is on
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement.closest('.drop')))).toBe(true);
  }
  await page.keyboard.press('Escape'); await isOpen(page, ALL, false);
  await expect(btn).toBeFocused();
});

test('M8-M9: account menu links work and close the menu; log out signs out', async ({ page }) => {
  await signIn(page);
  await press(page.locator(`${ACCT} > button`)); await isOpen(page, ACCT, true);
  await press(page.locator(`${ACCT} .drop a[href="/workflows"]`));
  await expect(page).toHaveURL(/\/workflows$/);
  await expect(page.locator('.menu .drop:visible')).toHaveCount(0);
  await press(page.locator(`${ACCT} > button`));
  await press(page.locator(`${ACCT} [data-logout]`));
  await expect(page.locator('.acct-login')).toBeVisible();
});

test('M10: mouse hover opens and leaving closes; a click closes it even under the mouse', async ({ page }) => {
  test.skip(touch, 'hover: desktop');
  const btn = page.locator(`${ALL} > button`);
  await btn.hover(); await expect(page.locator(`${ALL} .drop`)).toBeVisible();
  await page.mouse.move(5, 790); await expect(page.locator(`${ALL} .drop`)).toBeHidden();
  await btn.click(); await isOpen(page, ALL, true);
  await btn.click(); await isOpen(page, ALL, false); // still hovered, but closed
});

test('M11: on a phone the open tool list scrolls and stays on screen', async ({ page }) => {
  test.skip(!touch, 'phones');
  await press(page.locator(`${ALL} > button`));
  const drop = page.locator(`${ALL} .drop`);
  const box = await drop.boundingBox(), vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  expect(await drop.evaluate((d) => { d.scrollTop = 300; return d.scrollTop; })).toBeGreaterThan(0);
  await isOpen(page, ALL, true);
});
