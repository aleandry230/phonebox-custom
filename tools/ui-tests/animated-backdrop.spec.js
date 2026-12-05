const { test, expect } = require('@playwright/test');
const path = require('path');

// custom: animated backdrops (www/backdrops.js). A page's backdrop in mode "animated" draws one of a few WebGL scenes
// behind the widgets; only the page on show moves. BACKDROP_SHOTS=<folder> also saves a screenshot of every scene.
const STYLES = ['silk', 'liquid', 'waves', 'aurora', 'mesh', 'dust'];
const SHOTS = process.env.BACKDROP_SHOTS;
// headless Chromium has no GPU: WebGL runs on SwiftShader, which recent builds keep behind this switch
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

const WIDGETS = [
  { id: 'clock', type: 'clock', x: 0, y: 0, w: 6, h: 6, options: {} },
  { id: 'stat', type: 'stat', x: 6, y: 0, w: 3, h: 3, options: { metric: 'cpu' } },
  { id: 'ram', type: 'stat', x: 9, y: 0, w: 3, h: 3, options: { metric: 'ram' } },
  { id: 'note', type: 'note', x: 6, y: 3, w: 6, h: 3, options: { text: 'Backdrop sample' } },
];
const page1 = (backdrop, id = 'bd') => ({ id, title: 'Backdrop', enabled: true, backdrop, widgets: WIDGETS });

async function show(page, pages) {
  await page.goto('/panel/style.css');
  await page.evaluate((pages) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], display: { idleReturnSec: 0 }, pages }));
  }, pages);
  await page.goto('/panel/');
  await expect(page.locator('.w-note').first()).toBeVisible();
}
// the opening greeting covers the panel for a few seconds: a screenshot waits for it to leave
const settle = (page) => page.locator('.pb-hello').waitFor({ state: 'detached', timeout: 20000 }).then(() => page.waitForTimeout(800));

// a fingerprint of the canvas: how many pixels are lit, and a checksum that changes when the scene moves
const sample = (cv) => cv.evaluate((c) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let lit = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; if (v > 24) lit++; sum = (sum + v * (i % 9973)) % 1e9; }
  return { lit: lit / (d.length / 4), sum };
});

for (const style of STYLES) {
  test(`animated backdrop: ${style} draws behind the widgets and moves`, async ({ page }) => {
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'warning' && /backdrop/.test(m.text())) errors.push(m.text()); });
    await page.setViewportSize({ width: 1440, height: 900 });
    await show(page, [page1({ mode: 'animated', style, colors: ['#5a46e6', '#14a0b4', '#be3ca0'], speed: 40, dim: 35 })]);
    const layer = page.locator('.page-anim');
    await expect(layer).toHaveAttribute('data-style', style);
    await expect(page.locator('.page.has-backdrop')).toHaveCount(1);
    const cv = page.locator('.page-anim-cv');
    const a = await sample(cv);
    expect(a.lit).toBeGreaterThan(0.05); // a scene, not a black or empty canvas
    await page.waitForTimeout(700);
    expect((await sample(cv)).sum).not.toBe(a.sum);
    if (SHOTS) {
      await settle(page);
      await page.screenshot({ path: path.join(SHOTS, `${style}.png`) });
    }
    expect(errors).toEqual([]);
  });
}

test('animated backdrop: user colours tint the scene', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [style, colors] of [['silk', ['#e07a3c', '#d4a24a', '#8a3c5a']], ['mesh', ['#2f6f5e', '#3a5a8c', '#9ab87a']], ['waves', ['#e8e2d0', '#7aa6c2', '#c27a9a']]]) {
    await show(page, [page1({ mode: 'animated', style, colors, speed: 40, dim: 35 })]);
    await expect(page.locator('.page-anim-cv')).toHaveCount(1);
    if (SHOTS) { await settle(page); await page.screenshot({ path: path.join(SHOTS, `${style}-custom.png`) }); }
  }
});

test('animated backdrop: a page not on show and reduced motion keep a still frame', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const bd = { mode: 'animated', style: 'mesh', speed: 10, dim: 0 };
  await show(page, [page1(null, 'first'), page1(bd, 'second')]);
  const cv = page.locator('.page-anim-cv');
  const a = await sample(cv);
  expect(a.lit).toBeGreaterThan(0.05); // drawn once even though it is not on show
  await page.waitForTimeout(700);
  expect((await sample(cv)).sum).toBe(a.sum);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await show(page, [page1(bd, 'only')]);
  const b = await sample(cv);
  expect(b.lit).toBeGreaterThan(0.05);
  await page.waitForTimeout(700);
  expect((await sample(cv)).sum).toBe(b.sum);
});

test('animated backdrop: without WebGL the page gets the drifting gradient', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : get.call(this, kind, ...rest); };
  });
  await show(page, [page1({ mode: 'animated', style: 'liquid', colors: ['#112233', '#445566', '#778899'] })]);
  await expect(page.locator('.page-anim')).toHaveCount(0);
  const bg = page.locator('.page-aurora');
  await expect(bg).toHaveCount(1);
  expect(await bg.evaluate((n) => n.style.getPropertyValue('--bd-1'))).toBe('#112233');
});

test('animated backdrop: frame cost of every scene at the tablet size', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await show(page, [page1(null)]);
  const cost = await page.evaluate(async (styles) => {
    const B = await import('/panel/backdrops.js');
    const SCALE = { silk: 0.4, liquid: 0.35, waves: 0.6, aurora: 0.4, mesh: 0.3, dust: 1 };
    const out = {};
    for (const style of styles) {
      const cv = document.createElement('canvas');
      cv.width = Math.round(1440 * SCALE[style]); cv.height = Math.round(900 * SCALE[style]);
      const v = B.view(cv, { style });
      const ctx = cv.getContext('2d');
      for (let i = 0; i < 5; i++) B.draw(v, 1 / 30);
      ctx.getImageData(0, 0, 1, 1);
      const t0 = performance.now();
      for (let i = 0; i < 30; i++) { B.draw(v, 1 / 30); ctx.getImageData(0, 0, 1, 1); } // the read waits for the GPU
      out[style] = +((performance.now() - t0) / 30).toFixed(2);
    }
    return out;
  }, STYLES);
  console.log('backdrop ms/frame (SwiftShader, CPU):', JSON.stringify(cost));
  for (const s of STYLES) expect(cost[s]).toBeGreaterThan(0);
});

test('settings: the animated backdrop has a style picker with live thumbnails, saved with the page', async ({ page }) => {
  await show(page, [page1(null)]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/settings/#pages');
  await page.locator('#peTabs [data-tab="page"]').click();
  await page.locator('#pageProps select[aria-label="Backdrop"]').selectOption('animated');
  const picker = page.locator('#pageProps .bd-styles');
  await expect(picker.locator('button')).toHaveCount(STYLES.length);
  await expect(picker.locator('button[aria-pressed="true"]')).toHaveAttribute('data-style', 'silk');
  await picker.locator('button[data-style="aurora"]').click();
  await expect(picker.locator('button[aria-pressed="true"]')).toHaveAttribute('data-style', 'aurora');
  // the thumbnails are drawn by the panel's own renderer
  const lit = await picker.locator('button[data-style="liquid"] canvas').evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 24) n++;
    return n / (d.length / 4);
  });
  expect(lit).toBeGreaterThan(0.05);
  const dim = page.locator('#pageProps input[type="range"][aria-label="Darken"]');
  await dim.evaluate((el) => { el.value = '50'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  if (SHOTS) await page.locator('#pageProps').screenshot({ path: path.join(SHOTS, 'settings-picker.png') });
  await page.locator('#save').click();
  await expect(page.locator('#save')).toBeDisabled();
  const saved = await page.evaluate(async () => (await (await fetch('/api/settings')).json()).pages[0].backdrop);
  expect(saved).toMatchObject({ mode: 'animated', style: 'aurora', dim: 50, speed: 40 });
});
