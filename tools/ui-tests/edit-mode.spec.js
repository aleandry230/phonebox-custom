const { test, expect } = require('@playwright/test');

// The panel's edit mode: widgets are moved, swapped, resized, added, removed and set up on the tablet itself, pages
// reordered and hidden; nothing is written until Done (one POST /api/layout, here the web demo's), Cancel writes nothing.
test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); // the frames wobble otherwise

const CONFIG = {
  night: { enabled: false }, rules: [],
  shortcuts: [{ id: 'term', label: 'Terminal', icon: '⌨️', cmd: 'demo' }],
  display: { language: 'en', idleReturnSec: 0, tabletRows: true },
  pages: [
    { id: 'home', title: 'Home', enabled: true, widgets: [
      { id: 'label', type: 'label', x: 0, y: 0, w: 6, h: 2, options: { text: 'Hello' } },
      { id: 'b', type: 'button', x: 6, y: 0, w: 2, h: 2, options: { id: 'term' } },
    ] },
    { id: 'ai', title: 'AI', enabled: true, widgets: [
      { id: 'quotas', type: 'quotas', x: 0, y: 0, w: 12, h: 6 },
      { id: 'sessions', type: 'sessions', x: 0, y: 6, w: 12, h: 2 },
    ] },
    { id: 'spare', title: 'Spare', enabled: false, widgets: [{ id: 'clock', type: 'clock', x: 0, y: 0, w: 6, h: 4 }] },
  ],
};

async function setup(page, config = CONFIG) {
  await page.goto('/panel/style.css');
  await page.evaluate((c) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-version', '1');
    localStorage.setItem('pb-demo-config', JSON.stringify(c));
  }, config);
  await page.goto('/panel/');
  await expect(page.locator('.w-label')).toBeVisible();
}

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('pb-demo-config')));
const place = (c, page, id) => { const w = c.pages.find((p) => p.id === page).widgets.find((x) => x.id === id); return w && [w.x, w.y, w.w, w.h]; };

async function longPressEmpty(page) {
  const grid = page.locator('.page[data-id="home"] .grid');
  const r = await grid.boundingBox();
  await page.mouse.move(r.x + r.width * 0.75, r.y + r.height * 0.8);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await expect(page.locator('.pe-bar')).toBeVisible();
}

/** Drags the frame of a widget by whole cells of the 12 × 8 grid. */
async function dragBy(page, id, dx, dy, handle = null) {
  const box = page.locator(`.pe-box[data-id="${id}"]`).first();
  const grid = await box.locator('xpath=..').boundingBox();
  const target = handle ? box.locator(`.pe-h-${handle}`) : box.locator('.pe-name');
  const b = await target.boundingBox();
  const sx = b.x + b.width / 2, sy = b.y + b.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  const steps = 6;
  for (let i = 1; i <= steps; i++) await page.mouse.move(sx + (dx * grid.width / 12) * i / steps, sy + (dy * grid.height / 8) * i / steps);
  await page.mouse.up();
}

test('a long press opens edit mode; widgets take no taps; Cancel writes nothing', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await setup(page);
  const before = await saved(page);
  await longPressEmpty(page);
  await expect(page.locator('body')).toHaveClass(/pb-editing/);
  await expect(page.locator('.page[data-id="home"] .pe-box')).toHaveCount(2);
  // the widget under a tap is the edit frame, never the widget itself
  const b = await page.locator('.page[data-id="home"] .w-button').boundingBox();
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.w') ? 'widget' : 'frame', [b.x + b.width / 2, b.y + b.height / 2]);
  expect(hit).toBe('frame');

  await dragBy(page, 'label', 0, 3);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.pe-bar')).toHaveCount(0);
  await expect(page.locator('.pe-box')).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('move, swap, resize, add with options and remove are saved on Done', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await setup(page);
  await longPressEmpty(page);

  await dragBy(page, 'label', 0, 2);                 // moved down two rows
  await dragBy(page, 'b', 2, 0, 'e');                // pulled two cells wider
  await page.locator('.pe-box[data-id="b"] .pe-x').click(); // ...and then removed
  await expect(page.locator('.page[data-id="home"] .pe-box[data-id="b"]')).toHaveCount(0);

  // a Countdown added from the catalog on the empty cell tapped, then its label set
  const grid = await page.locator('.page[data-id="home"] .grid').boundingBox();
  await page.locator('.page[data-id="home"] .pe-cell').nth(8 + 12 * 4).click();
  await page.locator('.pe-tile', { has: page.locator('b', { hasText: /^Countdown$/ }) }).click(); // by name: descriptions mention it too
  const added = page.locator('.page[data-id="home"] .pe-box.new');
  await expect(added).toHaveCount(1);
  await added.locator('.pe-gear').click();
  const label = page.locator('.pe-field', { hasText: 'Label' }).locator('input');
  await label.fill('Holiday');
  await label.press('Tab');
  await page.getByRole('button', { name: 'Close' }).click();

  // the AI page: dragging the big widget down two rows swaps it with the bar under it
  await page.locator('#dots .dot').nth(1).click();
  await expect(page.locator('.page[data-id="ai"] .pe-box[data-id="quotas"]')).toBeInViewport();
  await dragBy(page, 'quotas', 0, 2);

  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.pe-bar')).toHaveCount(0);
  const c = await saved(page);
  expect(place(c, 'home', 'label')).toEqual([0, 2, 6, 2]);
  expect(place(c, 'home', 'b')).toBeUndefined();
  const cd = c.pages[0].widgets.find((w) => w.type === 'countdown');
  expect(cd.options.label).toBe('Holiday');
  expect([cd.x, cd.y]).toEqual([8, 4]);
  expect(place(c, 'ai', 'quotas')).toEqual([0, 2, 12, 6]);
  expect(place(c, 'ai', 'sessions')).toEqual([0, 0, 12, 2]);
  expect(c.shortcuts).toEqual(CONFIG.shortcuts);
  await expect(page.locator('.w-countdown')).toHaveCount(1);
  expect(grid).toBeTruthy();
  expect(errors).toEqual([]);
});

test('pages are reordered and shown or hidden from the page list', async ({ page }) => {
  await setup(page);
  await longPressEmpty(page);
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await page.locator('.pe-page', { hasText: 'Spare' }).getByRole('button', { name: 'Hidden' }).click();
  await page.locator('.pe-page', { hasText: 'Spare' }).getByRole('button', { name: 'Move up' }).click();
  await page.locator('.pe-page', { hasText: 'Home' }).getByRole('button', { name: 'Shown' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.pe-bar')).toHaveCount(0);
  const c = await saved(page);
  expect(c.pages.map((p) => [p.id, p.enabled])).toEqual([['home', false], ['spare', true], ['ai', true]]);
  expect(c.pages[1].widgets).toEqual(CONFIG.pages[2].widgets);
  await expect(page.locator('.page')).toHaveCount(2);
});

test('the strings follow the panel language (Italian)', async ({ page }) => {
  await setup(page, { ...CONFIG, display: { ...CONFIG.display, language: 'it' } });
  await longPressEmpty(page);
  await expect(page.getByRole('button', { name: 'Fine' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Annulla' })).toBeVisible();
  await page.getByRole('button', { name: 'Annulla' }).click();
  await expect(page.locator('.pe-bar')).toHaveCount(0);
});
