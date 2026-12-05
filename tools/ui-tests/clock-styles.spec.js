// The clock widget's styles (option `style`): each one renders the time, the date and the weather inside its cell on a
// landscape tablet (1440×900 CSS px, 12×8 grid) at the home size and at the other common sizes, with nothing spilling out.
// Set CLOCK_SHOTS=<folder> to also save one screenshot per style there and a labelled contact sheet (all.png).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const STYLES = ['classic', 'editorial', 'dial', 'poster', 'flip', 'ring'];
const SHOTS = process.env.CLOCK_SHOTS;
const FORECAST = {
  current: { temperature_2m: 12.4, apparent_temperature: 10.2, weather_code: 2, is_day: 1 },
  hourly: { time: [], temperature_2m: [], weather_code: [], precipitation_probability: [], is_day: [] },
  daily: { time: ['2026-12-05'], weather_code: [2], temperature_2m_max: [15], temperature_2m_min: [5] },
};

test.use({ locale: 'it-IT', timezoneId: 'Europe/Rome', viewport: { width: 1440, height: 900 } });

async function open(page, style, cell, extra = [], more = {}) {
  await page.clock.install({ time: new Date('2026-12-05T10:42:00+01:00') });
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: FORECAST }));
  await page.goto('/panel/style.css');
  await page.evaluate(({ style, cell, extra, more }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({
      night: { enabled: false }, rules: [], shortcuts: [],
      weather: { city: 'Milano', lat: 45.46, lon: 9.19, unit: 'celsius', model: '' },
      display: { idleReturnSec: 0, tabletRows: true, showSeconds: false, hour12: false, pageBar: 'dots', accent: '#2dd4bf', ...more.display },
      pages: [{ id: 'home', title: 'Home', widgets: [
        { id: 'clock', type: 'clock', ...cell, options: { status: false, weather: true, style, ...more.options } }, ...extra] }],
    }));
  }, { style, cell, extra, more });
  await page.goto('/panel/');
  await page.clock.runFor(2_000);
  // the startup greeting covers the panel for a few seconds: these checks are about the panel under it
  await page.evaluate(() => { document.querySelector('.pb-hello')?.remove(); document.body.classList.remove('pb-intro', 'pb-intro-go'); });
  const box = page.locator('.w-clock');
  await expect(box).toBeVisible();
  await expect(box.locator('.wx-temp')).toHaveText('12°');
  return box;
}

// every visible piece of the widget lies inside the widget's own box
async function spills(box) {
  return box.evaluate((root) => {
    // the big digits sit a hair outside on purpose (negative margin for the glyphs' side bearing): allow 1% of the cell
    const r = root.getBoundingClientRect(), out = [], tol = Math.max(1, r.width * 0.01);
    for (const el of root.querySelectorAll('*')) {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') continue;
      if (b.left < r.left - tol || b.top < r.top - 1 || b.right > r.right + tol || b.bottom > r.bottom + 1)
        out.push(`${el.className?.baseVal ?? el.className} ${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}×${Math.round(b.height)} in ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis' && el.clientWidth)
        out.push(`${el.className} scrolls ${el.scrollWidth} > ${el.clientWidth}`);
    }
    return out;
  });
}

const HOME_RIGHT = [
  { id: 'media', type: 'note', x: 7, y: 0, w: 5, h: 6, options: { text: 'Now playing' } },
  { id: 'pc', type: 'note', x: 7, y: 6, w: 5, h: 2, options: { text: 'Computer' } },
];

for (const style of STYLES) {
  test(`${style}: the home clock (7×8) shows time, date and weather inside its cell`, async ({ page }) => {
    const box = await open(page, style, { x: 0, y: 0, w: 7, h: 8 }, HOME_RIGHT);
    await expect(box.locator('.date')).toHaveText(/dic/i);
    expect(await spills(box)).toEqual([]);
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, style + '.png') }); }
  });
  for (const cell of [{ w: 12, h: 8 }, { w: 6, h: 4 }, { w: 4, h: 2 }]) {
    test(`${style}: nothing spills out at ${cell.w}×${cell.h}`, async ({ page }) => {
      const box = await open(page, style, { x: 0, y: 0, ...cell });
      expect(await spills(box)).toEqual([]);
      if (SHOTS) await box.screenshot({ path: path.join(SHOTS, `${style}-${cell.w}x${cell.h}.png`) });
    });
  }
}

for (const style of STYLES.slice(2)) {
  test(`${style}: 12-hour time, seconds and the status line still fit at 6×4`, async ({ page }) => {
    const box = await open(page, style, { x: 0, y: 0, w: 6, h: 4 }, [], { display: { hour12: true, showSeconds: true }, options: { status: true } });
    await expect(box.locator('.status')).toBeVisible();
    if (style === 'dial') await expect(box.locator('.ds')).toBeVisible();
    else await expect(box.locator('.sec')).toBeVisible();
    expect(await spills(box)).toEqual([]);
    if (SHOTS) await box.screenshot({ path: path.join(SHOTS, `${style}-12h-seconds.png`) });
  });
}

test('the flip style animates a changed digit once, with transform and opacity only', async ({ page }) => {
  const box = await open(page, 'flip', { x: 0, y: 0, w: 7, h: 8 });
  await expect(box.locator('.mm')).toHaveText('42');
  await page.clock.runFor(60_000);
  await expect(box.locator('.mm')).toHaveText('43');
  const anims = await page.evaluate(() => document.getAnimations().map((a) => ({
    target: a.effect.target.className, props: a.effect.getKeyframes().flatMap((k) => Object.keys(k)), infinite: a.effect.getTiming().iterations === Infinity })));
  expect(anims.length).toBeGreaterThan(0);
  for (const a of anims) {
    expect(a.infinite).toBe(false);
    expect(a.props.filter((p) => !['offset', 'easing', 'composite', 'computedOffset', 'transform', 'opacity'].includes(p))).toEqual([]);
  }
});

test('contact sheet', async ({ page }) => {
  test.skip(!SHOTS, 'CLOCK_SHOTS not set');
  const imgs = STYLES.map((s) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(SHOTS, s + '.png')).toString('base64')}"><figcaption>${s}</figcaption></figure>`).join('');
  await page.setViewportSize({ width: 2200, height: 1000 });
  await page.setContent(`<style>body{margin:0;background:#111;font:600 28px system-ui;color:#eee;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:16px}
    figure{margin:0}img{width:100%;display:block;border-radius:8px}figcaption{padding:6px 2px}</style>${imgs}`);
  await page.screenshot({ path: path.join(SHOTS, 'all.png'), fullPage: true });
});
