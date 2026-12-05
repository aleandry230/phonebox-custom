const { test, expect } = require('@playwright/test');
const path = require('path');

// The add-widget sheet of edit mode on a landscape tablet: a search field (names in both languages, descriptions,
// categories, types; accents and case ignored), category chips, cards grouped under their category, the widgets already
// on the page marked. Adding a widget from it works as before. PICKER_SHOTS=<dir> saves screenshots for a look.
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

const CONFIG = {
  night: { enabled: false }, rules: [], shortcuts: [{ id: 'term', label: 'Terminal', icon: '⌨️', cmd: 'demo' }],
  display: { language: 'it', idleReturnSec: 0, tabletRows: true },
  pages: [{ id: 'home', title: 'Home', enabled: true, widgets: [
    { id: 'label', type: 'label', x: 0, y: 0, w: 6, h: 2, options: { text: 'Ciao' } },
    { id: 'clock', type: 'clock', x: 6, y: 0, w: 4, h: 3 },
  ] }],
};

async function shot(page, name) {
  if (!process.env.PICKER_SHOTS) return;
  await expect(page.locator('.pb-hello')).toHaveCount(0, { timeout: 15_000 }); // the opening sequence is gone
  await page.screenshot({ path: path.join(process.env.PICKER_SHOTS, name + '.png') });
}

async function openPicker(page) {
  await page.goto('/panel/style.css');
  await page.evaluate((c) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-version', '1');
    localStorage.setItem('pb-demo-config', JSON.stringify(c));
  }, CONFIG);
  await page.goto('/panel/');
  await expect(page.locator('.w-label')).toBeVisible();
  const r = await page.locator('.page[data-id="home"] .grid').boundingBox();
  await page.mouse.move(r.x + r.width * 0.75, r.y + r.height * 0.8);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.locator('.pe-add').click();
  await expect(page.locator('.pe-picker')).toBeVisible();
}

const tiles = (page) => page.locator('.pe-picker .pe-tile');
const search = (page) => page.locator('.pe-search-in');

test('categories, search and the empty state; the keyboard does not open by itself', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await openPicker(page);
  expect(await page.evaluate(() => document.activeElement?.className || '')).not.toContain('pe-search-in');
  await expect(search(page)).toHaveAttribute('placeholder', 'Cerca widget');
  // every category under its header, in the picker's order
  const heads = await page.locator('.pe-picker .pe-cat').allTextContents();
  expect(heads.slice(0, 4)).toEqual(['Computer', 'Tempo', 'Personale', 'Meteo & cielo']);
  await expect(page.locator('.pe-catbar .pe-chip').first()).toHaveText(/^Tutti\d+$/);
  // widgets already on the page are marked, with their default size
  const clock = tiles(page).filter({ hasText: 'Orologio' }).first();
  await expect(clock.locator('.pe-tile-used')).toHaveText('Già nella pagina');
  await expect(clock.locator('.pe-tile-size')).toHaveText(/^\d+×\d+$/);
  await shot(page, '1-open');

  await page.locator('.pe-catbar .pe-chip', { hasText: 'Meteo & cielo' }).click();
  await expect(page.locator('.pe-picker .pe-cat')).toHaveCount(0);
  const weather = await tiles(page).count();
  expect(weather).toBeGreaterThan(0);
  expect(weather).toBeLessThan(10);
  await shot(page, '2-category');

  // the search looks in every category, whatever chip is on; accents and case do not matter
  await page.locator('.pe-catbar .pe-chip').first().click();
  await search(page).fill('ORÓLOGIO');
  await expect(tiles(page).filter({ hasText: 'Orologio' }).first()).toBeVisible();
  await search(page).fill('clock'); // the English name
  await expect(tiles(page).filter({ hasText: 'Orologio' }).first()).toBeVisible();
  await search(page).fill('meteo');
  expect(await tiles(page).count()).toBeGreaterThan(1);
  await shot(page, '3-search');

  await search(page).fill('zzqx');
  await expect(tiles(page)).toHaveCount(0);
  await expect(page.locator('.pe-empty')).toHaveText('Nessun widget trovato');
  await shot(page, '4-empty');
  await page.locator('.pe-search-x').click();
  await expect(search(page)).toHaveValue('');
  await expect(page.locator('.pe-search-x')).toBeHidden();
  expect(await tiles(page).count()).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});

test('a widget found by its type is added as before and saved on Done', async ({ page }) => {
  await openPicker(page);
  await search(page).fill('countdown');
  await tiles(page).first().click();
  await expect(page.locator('.pe-picker')).toHaveCount(0);
  await expect(page.locator('.page[data-id="home"] .pe-box.new')).toHaveCount(1);
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.locator('.pe-bar')).toHaveCount(0);
  const c = await page.evaluate(() => JSON.parse(localStorage.getItem('pb-demo-config')));
  expect(c.pages[0].widgets.map((w) => w.type)).toEqual(['label', 'clock', 'countdown']);
});

test('with the keyboard up (a shorter screen) the field and the first results stay in view', async ({ page }) => {
  await openPicker(page);
  await page.setViewportSize({ width: 1440, height: 520 });
  await search(page).click();
  await search(page).pressSequentially('nota');
  await expect(search(page)).toBeInViewport();
  const first = await tiles(page).first().boundingBox();
  expect(first.y + first.height).toBeLessThanOrEqual(520);
  const card = await page.locator('.pe-picker .pe-sheet-card').boundingBox();
  expect(card.y + card.height).toBeLessThanOrEqual(520);
  await shot(page, '5-keyboard');
});
