// The page banner (#ptitle): on a page change a small pill at the top centre names the page (its icon on the lit
// ambient circle, the name, "3 / 6"), drops in, and lifts away after ~1.3 s. Quick page changes update it in place.
const { test, expect } = require('@playwright/test');

const SHOTS = process.env.BANNER_SHOTS || '';
const PAGES = [['home', 'Home', '🏠'], ['gaming', 'Gaming', '🎮'], ['pcstats', 'PC', '📊'], ['racing', 'Racing', ''],
  ['ai', 'Claude', '✳️'], ['deck', 'Shortcuts', '🎛️']].map(([id, title, icon], i) => ({ id, title, icon, widgets: [
  { id: 'c' + i, type: i ? 'note' : 'clock', x: 0, y: 0, w: 7, h: 8, options: { text: title } },
  { id: 'n' + i, type: 'note', x: 7, y: 0, w: 5, h: 8, options: { text: title + ' notes' } }] }));

test.use({ viewport: { width: 1176, height: 735 }, deviceScaleFactor: 2.45 }); // Xiaomi Pad 6, landscape

async function show(page, display = {}) {
  await page.goto('/panel/style.css');
  await page.evaluate(({ pages, display }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], pages,
      display: { idleReturnSec: 0, minDwellSec: 0, switchCountdownSec: 0, tabletRows: true, ...display } }));
  }, { pages: PAGES, display });
  await page.goto('/panel/');
  await expect(page.locator('#dots .dot')).toHaveCount(PAGES.length);
  await expect(page.locator('body')).not.toHaveClass(/night/);
  await expect(page.locator('.pb-hello')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('body')).not.toHaveClass(/pb-intro/, { timeout: 5_000 });
}
const banner = (page) => page.locator('#ptitle');
const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
async function snap(page, name, clip) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, ...(clip ? { clip } : {}) });
}

test('a page change shows the page icon, name and place at the top centre, then it goes', async ({ page }) => {
  await show(page);
  await page.locator('#dots .dot').nth(2).click();
  const b = banner(page);
  await expect(b).toHaveClass(/\bon\b/);
  await expect(b).toHaveText('PC');
  await expect(b).toHaveAttribute('data-pos', '3 / 6');
  await expect(b.locator('.pt-ic b svg')).toHaveCount(1); // the dock's line icon for the emoji
  expect(await b.locator('.pt-ic b').evaluate((e) => getComputedStyle(e).filter)).toContain('grayscale(1)');
  expect(await b.evaluate((e) => getComputedStyle(e, '::after').content)).toContain('3 / 6');
  // descenders are not clipped by the name's ellipsis box
  expect(await b.locator('.pt-nm').evaluate((e) => e.scrollHeight <= e.clientHeight)).toBe(true);
  await page.waitForTimeout(300);
  const r = await b.boundingBox();
  expect(Math.abs(r.x + r.width / 2 - 1176 / 2)).toBeLessThan(1.5);
  expect(r.y).toBeGreaterThanOrEqual(22); // clear of the system's top-centre handle
  expect(r.y + r.height).toBeLessThanOrEqual(56); // above the battery reminder
  expect(r.height).toBeLessThanOrEqual(32);
  await snap(page, '1-page-pc');
  await snap(page, '1-zoom', { x: r.x - 60, y: 0, width: r.width + 120, height: 80 });
  // only transform and opacity move
  expect(await b.evaluate((e) => getComputedStyle(e).transitionProperty)).toBe('opacity, transform');

  // a page without an icon keeps the lit dot alone
  await page.locator('#dots .dot').nth(3).click();
  await expect(b).toHaveText('Racing');
  await expect(b.locator('.pt-ic')).toBeEmpty();
  await page.waitForTimeout(300);
  await snap(page, '2-zoom-noicon', { x: 1176 / 2 - 160, y: 0, width: 320, height: 80 });

  await page.waitForTimeout(700);
  await expect(b).toHaveClass(/\bon\b/); // still there ~1 s after the change
  await expect(b).not.toHaveClass(/\bon\b/, { timeout: 1500 });
  await expect.poll(() => b.evaluate((e) => +getComputedStyle(e).opacity)).toBe(0);
});

test('quick page changes update the banner in place: no replay, no stacking, no flicker', async ({ page }) => {
  await show(page);
  await page.evaluate(() => {
    const el = document.getElementById('ptitle');
    window.__log = { min: 1, seen: false, offs: 0 };
    new MutationObserver(() => { if (window.__log.seen && !el.classList.contains('on')) window.__log.offs++; })
      .observe(el, { attributes: true, attributeFilter: ['class'] });
    const tick = () => {
      const o = +getComputedStyle(el).opacity;
      if (o > .99) window.__log.seen = true;
      else if (window.__log.seen && !window.__log.done) window.__log.min = Math.min(window.__log.min, o);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (const i of [1, 2, 3, 4, 5]) {
    await page.locator('#dots .dot').nth(i).click();
    await page.waitForTimeout(i === 1 ? 350 : 180);
  }
  await page.evaluate(() => { window.__log.done = true; });
  const log = await page.evaluate(() => window.__log);
  expect(log.offs).toBe(0); // never hidden between the changes
  expect(log.min).toBe(1); // and never faded
  await expect(page.locator('#ptitle')).toHaveCount(1);
  await expect(page.locator('#ptitle > *')).toHaveCount(2);
  await expect(page.locator('#ptitle')).toHaveText('Shortcuts');
  await expect(page.locator('#ptitle')).toHaveAttribute('data-pos', '6 / 6');
  await expect(page.locator('#ptitle')).not.toHaveClass(/\bon\b/, { timeout: 2500 });
});

test('it takes no touch and covers neither the status line nor the dock', async ({ page }) => {
  await show(page);
  await page.locator('#dots .dot').nth(1).click();
  await page.locator('#dots .dot').nth(0).click(); // home: the clock with its status line
  await expect(banner(page)).toHaveText('Home');
  await page.waitForTimeout(300);
  const r = await banner(page).boundingBox();
  expect(await banner(page).evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('#ptitle') == null, [r.x + r.width / 2, r.y + r.height / 2]);
  expect(hit).toBe(true);
  const status = page.locator('.w-clock .status, [class*="clock"] > .status').first();
  if (await status.count()) {
    const s = await status.boundingBox();
    if (s && s.width && s.height) expect(overlap(r, s)).toBe(false);
  }
  expect(overlap(r, await page.locator('#dots').boundingBox())).toBe(false);
  await snap(page, '3-home');
});

test('with the dock on top the banner sits below it', async ({ page }) => {
  await show(page, { controlsTop: true });
  await expect(page.locator('body')).toHaveClass(/controls-top/);
  await page.locator('#dots .dot').nth(4).click();
  await expect(banner(page)).toHaveClass(/\bon\b/);
  await page.waitForTimeout(300);
  const r = await banner(page).boundingBox();
  const d = await page.locator('#dots').boundingBox();
  expect(r.y).toBeGreaterThanOrEqual(d.y + d.height);
  expect(r.y + r.height).toBeLessThanOrEqual(84); // the battery reminder's place there
  await snap(page, '4-controls-top', { x: 0, y: 0, width: 1176, height: 120 });
});

test('white theme and right-to-left keep the pill readable', async ({ page }) => {
  await show(page);
  await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
  await page.locator('#dots .dot').nth(4).click();
  await page.waitForTimeout(300);
  const r = await banner(page).boundingBox();
  expect(Math.abs(r.x + r.width / 2 - 1176 / 2)).toBeLessThan(1.5);
  await snap(page, '5-rtl-zoom', { x: r.x - 60, y: 0, width: r.width + 120, height: 80 });
  await page.evaluate(() => { document.documentElement.dir = 'ltr'; document.body.dataset.theme = 'white'; });
  await page.locator('#dots .dot').nth(1).click();
  await page.waitForTimeout(300);
  const w = await banner(page).boundingBox();
  expect(await banner(page).evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgba(13, 16, 21, 0.92)');
  await snap(page, '6-white-zoom', { x: w.x - 60, y: 0, width: w.width + 120, height: 80 });
});

test('frame strip of the entrance', async ({ page }) => {
  test.skip(!SHOTS, 'BANNER_SHOTS=<dir> to save the strip');
  await show(page);
  await page.locator('#dots .dot').nth(1).click();
  await expect(banner(page)).not.toHaveClass(/\bon\b/, { timeout: 3000 });
  await expect.poll(() => banner(page).evaluate((e) => +getComputedStyle(e).opacity)).toBe(0);
  // start the entrance, then hold its transitions still and step them by hand
  await page.evaluate(() => {
    const el = document.getElementById('ptitle');
    document.querySelectorAll('#dots .dot')[4].click();
    window.__anims = el.getAnimations();
    window.__anims.forEach((a) => a.pause());
  });
  const frames = [];
  for (const t of [0, 30, 60, 90, 120, 160, 220]) {
    await page.evaluate((t) => window.__anims.forEach((a) => { a.currentTime = t; }), t);
    frames.push((await page.screenshot({ clip: { x: 1176 / 2 - 130, y: 0, width: 260, height: 70 } })).toString('base64'));
  }
  const strip = await page.context().newPage();
  await strip.setContent(`<body style="margin:0;background:#000;display:flex;flex-direction:column;gap:2px">${frames
    .map((f) => `<img style="width:260px" src="data:image/png;base64,${f}">`).join('')}</body>`);
  await strip.setViewportSize({ width: 260, height: frames.length * 72 });
  await strip.screenshot({ path: `${SHOTS}/7-enter-strip.png`, fullPage: true });
});
