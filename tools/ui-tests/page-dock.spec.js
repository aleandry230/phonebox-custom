// The page dock (Settings › Display › Page navigation = dots, the default): one floating pill with a finger-sized button
// per page (its icon, or a dot), a lit capsule that slides to the current page, and the overview and pause buttons.
const { test, expect } = require('@playwright/test');

const SHOTS = process.env.DOCK_SHOTS || '';
const PAGES = [['home', 'Home', '🏠'], ['gaming', 'Gaming', '🎮'], ['pcstats', 'PC', '📊'], ['racing', 'Racing', '🏎️'],
  ['ai', 'Claude', '✳️'], ['deck', 'Shortcuts', '🎛️']].map(([id, title, icon], i) => ({ id, title, icon, widgets: [
  { id: 'c' + i, type: i ? 'note' : 'clock', x: 0, y: 0, w: 7, h: 8, options: { text: title } },
  { id: 'n' + i, type: 'note', x: 7, y: 0, w: 5, h: 6, options: { text: title + ' notes' } },
  { id: 'm' + i, type: 'note', x: 7, y: 6, w: 5, h: 2, options: { text: 'bottom row' } }] }));

async function show(page, display = {}, clock = false) {
  await page.setViewportSize({ width: 1440, height: 900 });
  if (clock) await page.clock.install();
  await page.goto('/panel/style.css');
  await page.evaluate(({ pages, display }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], pages,
      display: { idleReturnSec: 0, minDwellSec: 0, switchCountdownSec: 0, tabletRows: true, ...display } }));
  }, { pages: PAGES, display });
  await page.goto('/panel/');
  await expect(page.locator('#dots .dot')).toHaveCount(PAGES.length);
  await expect(page.locator('body')).not.toHaveClass(/night/);
}
const activeDot = (page) => page.locator('#dots .dot').evaluateAll((d) => d.findIndex((x) => x.classList.contains('on')));
const centerX = async (loc) => { const b = await loc.boundingBox(); return b.x + b.width / 2; };
/** Whether the lit capsule sits on page i's button (it slides there with a transform). */
const litOn = async (page, i) => Math.abs(await centerX(page.locator('#dots .dock-ind')) - await centerX(page.locator('#dots .dot').nth(i))) < 1.5;
/** With DOCK_SHOTS=<dir>, saves a screenshot once the opening sequence has made way for the panel. */
async function shot(page, name) {
  if (!SHOTS) return;
  await expect(page.locator('.pb-hello')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('body')).not.toHaveClass(/pb-intro/, { timeout: 5_000 });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

test('a floating dock: finger-sized buttons, centred near the bottom, the lit capsule slides to the tapped page', async ({ page }) => {
  await show(page);
  const dock = await page.locator('#dots').boundingBox();
  expect(Math.abs(dock.x + dock.width / 2 - 720)).toBeLessThan(1.5);
  expect(dock.y + dock.height).toBeLessThanOrEqual(900 - 4);
  expect(dock.height).toBeLessThanOrEqual(56); // light, not a toolbar
  for (const sel of ['.dot', '.page-all', '.page-pause']) {
    for (const b of await page.locator(`#dots ${sel}`).all()) {
      const r = await b.boundingBox();
      expect(r.width).toBeGreaterThanOrEqual(44);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
  }
  await expect(page.locator('#dots .dot').first().locator('.dot-ic')).toBeVisible(); // the page's own icon
  await expect.poll(() => litOn(page, 0)).toBe(true);
  await shot(page, '1-first');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-zoom.png`, clip: { x: 470, y: 760, width: 500, height: 140 } });

  await page.locator('#dots .dot').nth(2).click();
  await expect.poll(() => activeDot(page)).toBe(2);
  await expect.poll(() => litOn(page, 2)).toBe(true);
  const t = await page.locator('#dots .dock-ind').evaluate((e) => getComputedStyle(e).transitionProperty);
  expect(t).toBe('transform');
  await page.waitForTimeout(1000); // the page name at the top fades
  await shot(page, '2-third');

  await page.locator('#dots .dot').nth(5).click();
  await expect.poll(() => activeDot(page)).toBe(5);
  await expect.poll(() => litOn(page, 5)).toBe(true);
  await page.waitForTimeout(1000);
  await shot(page, '3-last');
  if (SHOTS) {
    await page.locator('#dots').evaluate((e) => e.classList.add('rest'));
    await page.waitForTimeout(1400);
    await page.screenshot({ path: `${SHOTS}/3-rest-zoom.png`, clip: { x: 470, y: 760, width: 500, height: 140 } });
  }

  // the pages leave the dock its room: it covers no widget
  const grid = await page.locator('.page').nth(5).locator('.grid').boundingBox();
  const now = await page.locator('#dots').boundingBox();
  expect(now.y).toBeGreaterThanOrEqual(grid.y + grid.height);
});

test('the grid button, the current page and the pause button still work from the dock', async ({ page }) => {
  await show(page);
  await page.locator('#dots .page-all').click();
  await expect(page.locator('#overview')).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '4-overview');
  await page.keyboard.press('Escape');
  await expect(page.locator('#overview')).toBeHidden();
  await page.locator('#dots .dot').nth(0).click(); // the current page opens the overview
  await expect(page.locator('#overview')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.locator('#dots .page-pause').click();
  await expect(page.locator('#dots')).toHaveClass(/\bpaused\b/);
  await expect(page.locator('#dots .page-pause')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(2200); // the centred pause sign fades
  await shot(page, '5-paused');
  await page.locator('#dots .page-pause').click();
  await expect(page.locator('#dots')).not.toHaveClass(/\bpaused\b/);
});

test('the dock rests (dimmer) after a few idle seconds, and any touch brings it back', async ({ page }) => {
  await show(page, {}, true);
  await expect(page.locator('#dots')).not.toHaveClass(/\brest\b/);
  await page.clock.fastForward(6000);
  await expect(page.locator('#dots')).toHaveClass(/\brest\b/);
  expect(await page.locator('#dots').evaluate((e) => getComputedStyle(e).transitionProperty)).toBe('opacity');
  await page.mouse.click(300, 300);
  await expect(page.locator('#dots')).not.toHaveClass(/\brest\b/);
  await page.evaluate(() => window.onAndroidKey('next')); // a page change shows it too
  await page.clock.fastForward(6000);
  await expect(page.locator('#dots')).toHaveClass(/\brest\b/);
});

test('bar and hidden modes are unchanged', async ({ page }) => {
  await show(page, { pageBar: 'bar' });
  await expect(page.locator('#dots')).toHaveClass(/\bpagebar\b/);
  await expect(page.locator('#dots .dock-ind')).toBeHidden();
  await expect(page.locator('#dots .dot-nm').nth(4)).toHaveText('Claude');
  await page.locator('#dots .dot').nth(4).click();
  await expect.poll(() => activeDot(page)).toBe(4);
  await shot(page, '6-bar');

  await show(page, { pageBar: 'hidden' });
  await expect(page.locator('#dots')).toBeHidden();
  await page.evaluate(() => window.onAndroidKey('next'));
  await expect.poll(() => activeDot(page)).toBe(1);
});

test('right to left: the capsule still lands on the current page', async ({ page }) => {
  await show(page, { language: 'ar' });
  await page.locator('#dots .dot').nth(3).click();
  await expect.poll(() => activeDot(page)).toBe(3);
  await expect.poll(() => litOn(page, 3)).toBe(true);
});

// The capsule and the current page's icon share one centre, on every page and at every pixel density (the tablet's is
// about 2.45): the line icon's text margin once pushed it about 5 px off.
for (const dpr of [1, 2, 2.45]) {
  test.describe(`at ${dpr}x`, () => {
    test.use({ deviceScaleFactor: dpr });
    test('the lit capsule is centred on the current page\'s icon on every page', async ({ page }) => {
      await show(page);
      const offset = () => page.evaluate(() => {
        const b = document.querySelector('#dots .dot.on'), ic = b.querySelector('.dot-ic'), svg = ic.querySelector('svg');
        let r = svg?.getBoundingClientRect();
        if (!r) { const g = document.createRange(); g.selectNodeContents(ic); r = g.getBoundingClientRect(); } // an emoji
        const d = document.querySelector('#dots .dock-ind').getBoundingClientRect();
        return Math.max(Math.abs(r.x + r.width / 2 - (d.x + d.width / 2)), Math.abs(r.y + r.height / 2 - (d.y + d.height / 2)));
      });
      for (let i = 0; i < PAGES.length; i++) {
        if (i) await page.locator('#dots .dot').nth(i).click();
        await expect.poll(() => activeDot(page)).toBe(i);
        await expect.poll(offset, { message: `page ${i + 1}` }).toBeLessThanOrEqual(1);
      }
    });
  });
}
