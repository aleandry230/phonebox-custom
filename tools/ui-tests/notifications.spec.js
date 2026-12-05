// The notification system (main.js toast/ntShow, style.css "custom: notifications"): cards at the top centre with the
// source's icon, the newest in front of older ones still within their time (two plates, then "+N"), swipe up to
// dismiss, swipe down or "+N" for the recent list. NOTIF_SHOTS=<dir> also saves screenshots of each state.
const { test, expect } = require('@playwright/test');

const SHOTS = process.env.NOTIF_SHOTS || '';
// a tiny made-up app icon (a rounded violet square with a white dot), not any real product's
const APP_ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#7c5cff"/><circle cx="32" cy="32" r="12" fill="#fff"/></svg>');

test.use({ viewport: { width: 1440, height: 900 } }); // Xiaomi Pad 6, landscape

async function open(page) {
  await page.goto('/panel/');
  await expect(page.locator('.w').first()).toBeVisible();
  await expect(page.locator('.pb-hello')).toHaveCount(0, { timeout: 15_000 });
}
const toast = (page, ...args) => page.evaluate(async (a) => (await import('/panel/main.js')).toast(...a), args);
const snap = async (page, name) => { if (SHOTS) { await page.waitForTimeout(650); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const front = (page) => page.locator('#toast');

test('a toast is a card at the top centre with its icon and age, clear of the dock, and takes no touch once gone', async ({ page }) => {
  await open(page);
  await toast(page, 'Saved', 'ok');
  await expect(front(page)).toHaveClass(/\bon\b/);
  await expect(front(page)).toHaveText('Saved'); // the age is drawn by CSS, the text stays the message
  await expect(front(page).locator('.nt-ic svg')).toBeVisible();
  expect(await front(page).evaluate((e) => getComputedStyle(e, '::after').content)).toMatch(/now/i);
  await snap(page, '1-single-ok');
  await page.waitForTimeout(600);
  const box = await front(page).boundingBox();
  const dock = await page.locator('#dots').boundingBox();
  expect(box.y).toBeLessThan(40);
  expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThan(2);
  expect(box.y + box.height).toBeLessThan(dock.y);
  await expect(front(page)).not.toHaveClass(/\bon\b/, { timeout: 4000 });
  expect(await front(page).evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
});

test('an error, and a notification that brings its own app icon and name', async ({ page }) => {
  await open(page);
  await toast(page, 'The computer did not answer', 'err', 'Lumen Studio', 6);
  await expect(front(page)).toHaveClass(/\berr\b/);
  await snap(page, '2-error');
  await page.evaluate((icon) => window.PhoneBoxDemo.emit('notify', { title: 'Mara Velli', text: 'Are we still on for the review at 4? I pushed the new mockups to the shared folder.', app: 'Pinecast', icon, level: 'info' }), APP_ICON);
  await expect(front(page)).toContainText('Mara Velli');
  await expect(front(page).locator('.nt-ic.pic img')).toHaveAttribute('src', APP_ICON);
  expect(await front(page).evaluate((e) => getComputedStyle(e, '::after').content)).toContain('Pinecast');
  await snap(page, '3-pc-notification-app-icon');
});

test('newer cards stack over older ones: two plates, then +N, and the next comes forward when the front goes', async ({ page }) => {
  await open(page);
  await toast(page, 'Nightly build passed', 'ok', 'Orbit CI', 20);
  await toast(page, 'Disk D: is 92% full', 'warn', 'Storage', 20);
  await toast(page, 'Ivo Brandt mentioned you in #design', '', 'Pinecast', 20, null, { icon: 'message-square', app: 'Pinecast' });
  await toast(page, 'Backup finished in 4 min', 'ok', 'Vault', 20);
  await expect(front(page)).toContainText('Backup finished');
  await expect(page.locator('.nt-plate.on')).toHaveCount(2);
  await expect(page.locator('.nt-more')).toHaveText('+3');
  await snap(page, '4-stack-of-4');
  // swipe the front card up: it goes, and the one before it comes forward
  const b = await front(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 30, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y - 40, { steps: 4 });
  await page.mouse.up();
  await expect(front(page)).toContainText('Ivo Brandt', { timeout: 2000 });
  await expect(page.locator('.nt-more')).toHaveText('+2');
});

test('an older card behind keeps its own time and comes back when the newer one goes', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await toast(page, 'Long one', 'warn', '', 10);
  await toast(page, 'Short one', 'ok', '', 2);
  await expect(front(page)).toHaveText('Short one');
  await page.clock.runFor(2_500);
  await expect(front(page)).toHaveText('Long one');
  await expect(front(page)).toHaveClass(/\bon\b/);
  await page.clock.runFor(8_000);
  await expect(front(page)).not.toHaveClass(/\bon\b/);
});

test('a swipe down opens the recent list, and Clear all empties it', async ({ page }) => {
  await open(page);
  await toast(page, 'Render finished', 'ok', 'Lumen Studio', 20);
  await toast(page, 'Low battery on the keyboard', 'warn', 'Devices', 20);
  await toast(page, 'Deploy to staging failed', 'err', 'Orbit CI', 20);
  const b = await front(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 120, { steps: 6 });
  await page.mouse.up();
  const sheet = page.locator('.nt-sheet');
  await expect(sheet).toHaveClass(/\bon\b/);
  await expect(sheet.locator('.nt-row')).toHaveCount(3);
  await expect(sheet.locator('.nt-row').first()).toContainText('Deploy to staging failed');
  await snap(page, '6-recent-sheet');
  await sheet.locator('.nt-clear').click();
  await expect(sheet).not.toHaveClass(/\bon\b/);
  await expect(front(page)).not.toHaveClass(/\bon\b/);
  expect(await page.evaluate(() => document.querySelectorAll('.nt-plate.on').length)).toBe(0);
});

test('the permission card keeps working in its new look', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.PhoneBoxDemo.ask({ tool: 'Run a command', detail: 'npm run deploy -- --env staging', description: 'Deploy the preview build', project: 'atlas-web', cwd: '/home/demo/atlas-web' }));
  const card = page.locator('#approval');
  await expect(card).toBeVisible();
  await snap(page, '5-approval-card');
  await card.getByRole('button', { name: 'Deny' }).click();
  await expect(card).toBeHidden();
  await expect(front(page)).toContainText('Run a command');
});

test('with reduced motion the cards only fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await toast(page, 'Saved', 'ok');
  expect(await front(page).evaluate((e) => getComputedStyle(e).transitionProperty)).toBe('opacity');
});
