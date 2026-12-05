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
  daily: { time: ['2026-12-05'], weather_code: [2], temperature_2m_max: [15], temperature_2m_min: [5], sunrise: ['2026-12-05T07:48'], sunset: ['2026-12-05T16:40'] },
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
  if (more.options?.weather !== false) await expect(box.locator('.wx-temp')).toHaveText('12°');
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
      // SVG text reports a scrollWidth past its clientWidth though nothing in an SVG scrolls: its box is checked above
      if (!(el instanceof SVGElement) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis' && el.clientWidth)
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

for (const style of STYLES.slice(1)) {
  test(`${style}: 12-hour time, seconds and the status line still fit at 6×4`, async ({ page }) => {
    const box = await open(page, style, { x: 0, y: 0, w: 6, h: 4 }, [], { display: { hour12: true, showSeconds: true }, options: { status: true } });
    await expect(box.locator('.status')).toBeVisible();
    if (style === 'dial') await expect(box.locator('.ds')).toBeVisible();
    else await expect(box.locator('.sec')).toBeVisible();
    expect(await spills(box)).toEqual([]);
    if (SHOTS) await box.screenshot({ path: path.join(SHOTS, `${style}-12h-seconds.png`) });
  });
}

test('editorial: dateline in caps over a serif time, italic minutes in the custom colour', async ({ page }) => {
  const box = await open(page, 'editorial', { x: 0, y: 0, w: 7, h: 8 }, [], { options: { colors: 'custom', hourColor: '#ffffff', minuteColor: '#ff0000' } });
  expect(await box.locator('.clk-dl').innerText()).toMatch(/^SABATO\s+5 DICEMBRE$/);
  const mm = await box.locator('.mm').evaluate((e) => { const s = getComputedStyle(e); return { font: s.fontFamily, italic: s.fontStyle, color: s.color }; });
  expect(mm).toMatchObject({ italic: 'italic', color: 'rgb(255, 0, 0)' });
  expect(mm.font).toMatch(/serif/);
  expect(await spills(box)).toEqual([]);
  for (const [name, options] of [['no-weather', { weather: false }], ['no-date', { date: false }], ['time-only', { weather: false, date: false }]]) {
    const b = await open(page, 'editorial', { x: 0, y: 0, w: 7, h: 8 }, [], { options });
    await expect(b.locator('.clk-dl')).toHaveCount(options.date === false ? 0 : 1);
    await expect(b.locator('.clk-cap')).toHaveCount(options.weather === false ? 0 : 1);
    expect(await spills(b)).toEqual([]);
    if (SHOTS) await b.screenshot({ path: path.join(SHOTS, `editorial-${name}.png`) });
  }
});

// the dial's hands: rotation in degrees from the inline transform the watch face sets
const angles = (box) => box.evaluate((root) => Object.fromEntries(['hh', 'mh', 'ds'].map((k) => {
  const el = root.querySelector('.wf .' + k);
  return [k, getComputedStyle(el).display === 'none' ? null : parseFloat(/rotate\(([-\d.]+)deg\)/.exec(el.style.transform)?.[1])];
})));

test('dial: hands at the right angles, date window, seconds hand only with seconds on', async ({ page }) => {
  const box = await open(page, 'dial', { x: 0, y: 0, w: 7, h: 8 });
  // 10:42 → hour 10×30 + 42×0.5 = 321°, minute 42×6 = 252°
  expect(await angles(box)).toEqual({ hh: 321, mh: 252, ds: null });
  await expect(box.locator('.win text')).toHaveText('5');
  await expect(box.locator('.nu')).toHaveText(['12', '6', '9']);
  const sec = await open(page, 'dial', { x: 0, y: 0, w: 7, h: 8 }, [], { display: { showSeconds: true }, options: { date: false } });
  const a = await angles(sec);
  expect(a.ds).toBeGreaterThan(0);
  expect(a.mh).toBe(252);
  await expect(sec.locator('.win')).toHaveCount(0);
  await expect(sec.locator('.nu')).toHaveText(['12', '3', '6', '9']);
  // the hand moves on a short transform transition, nothing runs forever
  const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.closest?.('.wf'))
    .map((a) => ({ prop: a.transitionProperty, infinite: a.effect.getTiming().iterations === Infinity })));
  for (const x of anims) expect(x).toEqual({ prop: 'transform', infinite: false });
  if (SHOTS) await sec.screenshot({ path: path.join(SHOTS, 'dial-seconds-nodate.png') });
  // my colours: hands in the hours colour, the minute tip, seconds hand and date in the minutes colour
  const own = await open(page, 'dial', { x: 0, y: 0, w: 6, h: 4 }, [], { display: { showSeconds: true }, options: { weather: false, colors: 'custom', hourColor: '#f5e6c8', minuteColor: '#ff6a3d' } });
  expect(await own.locator('.wf .lume').evaluate((e) => getComputedStyle(e).fill)).toBe('rgb(255, 106, 61)');
  expect(await own.locator('.wf .hh rect').first().evaluate((e) => getComputedStyle(e).fill)).toBe('rgb(245, 230, 200)');
  expect(await spills(own)).toEqual([]);
  if (SHOTS) await own.screenshot({ path: path.join(SHOTS, 'dial-custom-colours-noweather.png') });
});

test('dial: at :59 → :00 the hands keep going forward', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-05T10:59:57+01:00') });
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [],
      display: { idleReturnSec: 0, tabletRows: true, showSeconds: true, hour12: false, pageBar: 'dots' },
      pages: [{ id: 'home', title: 'Home', widgets: [{ id: 'clock', type: 'clock', x: 0, y: 0, w: 6, h: 4, options: { status: false, weather: false, style: 'dial' } }] }] }));
  });
  await page.goto('/panel/');
  await page.clock.runFor(1_000);
  const box = page.locator('.w-clock');
  const before = await angles(box);
  expect(before.ds).toBeGreaterThanOrEqual(348);
  expect(before.mh).toBe(354);
  await page.clock.runFor(4_000); // 11:00:01–02
  const after = await angles(box);
  expect(after.ds).toBeGreaterThan(360); // 360 + 6s, not back round to 6
  expect(after.mh).toBe(360);
  expect(after.hh).toBeCloseTo(330, 0);
  await expect(box.locator('.wf')).toHaveClass(/live/);
});

test('analog widget shares the watch face: hands, numerals option, no seconds hand when off', async ({ page }) => {
  await open(page, 'classic', { x: 0, y: 0, w: 6, h: 4 }, [{ id: 'an', type: 'analog', x: 6, y: 0, w: 3, h: 4, options: { numbers: true, seconds: false, label: 'Roma' } }]);
  const an = page.locator('.w-analog');
  expect(await angles(an)).toEqual({ hh: 321, mh: 252, ds: null });
  await expect(an.locator('.nu')).toHaveText(['12', '3', '6', '9']);
  expect(await spills(an)).toEqual([]);
  if (SHOTS) await an.screenshot({ path: path.join(SHOTS, 'analog-3x4.png') });
});

// the clock's running animations: which card (by its digit's class), the leaf texts, the animated properties; pauses them
const flips = (page, pause = true) => page.evaluate((pause) => {
  const list = document.getAnimations().filter((a) => a.effect.target.closest?.('.w-clock'));
  if (pause) list.forEach((a) => a.pause());
  return list.map((a) => {
    const card = a.effect.target.closest('.clk-card');
    return { card: card?.firstElementChild.className, leaves: card && [...card.querySelectorAll('.clk-leaf')].map((l) => l.className.split(' ')[1] + ':' + l.textContent),
      props: a.effect.getKeyframes().flatMap((k) => Object.keys(k)), infinite: a.effect.getTiming().iterations === Infinity, end: a.effect.getComputedTiming().endTime };
  });
}, pause);

test('the flip style: only the changed card flips, split-flap leaves on transform and opacity only, nothing on first draw', async ({ page }) => {
  const box = await open(page, 'flip', { x: 0, y: 0, w: 7, h: 8 });
  await expect(box.locator('.mm')).toHaveText('42');
  expect(await flips(page)).toEqual([]);
  await expect(box.locator('.clk-leaf')).toHaveCount(0);
  await page.clock.runFor(60_000);
  await expect(box.locator('.mm')).toHaveText('43');
  await expect(box.locator('.hh')).toHaveText('10');
  const anims = await flips(page);
  expect(anims.length).toBeGreaterThan(0);
  for (const a of anims) {
    expect(a).toMatchObject({ card: 'mm', leaves: ['top:42', 'bot:42', 'bot:43'], infinite: false });
    expect(a.end).toBeLessThanOrEqual(700);
    expect(a.props.filter((p) => !['offset', 'easing', 'composite', 'computedOffset', 'transform', 'opacity'].includes(p))).toEqual([]);
  }
  // after its half the old top leaf stays folded at the hinge: it must not spring back over the new digit
  expect(await box.locator('.clk-leaf.top').evaluate((e) => { document.getAnimations().forEach((a) => { a.currentTime = 450; }); return getComputedStyle(e).transform; })).not.toBe('none');
  // a frame strip of the flip, paused part way through
  if (SHOTS) {
    const card = box.locator('.clk-card').nth(1), frames = [];
    for (const t of [0, 90, 170, 240, 300, 360, 420, 480, 610]) {
      await page.evaluate((t) => document.getAnimations().forEach((a) => { a.currentTime = t; }), t);
      frames.push(`<figure><img src="data:image/png;base64,${(await card.screenshot({ animations: 'allow' })).toString('base64')}"><figcaption>${t} ms</figcaption></figure>`);
    }
    const strip = await page.context().newPage();
    await strip.setViewportSize({ width: 1800, height: 400 });
    await strip.setContent(`<style>body{margin:0;background:#07080b;font:500 16px system-ui;color:#999;display:flex;gap:10px;padding:12px}
      figure{margin:0;flex:1}img{width:100%;display:block}figcaption{padding:4px 0;text-align:center}</style>${frames.join('')}`);
    await strip.screenshot({ path: path.join(SHOTS, 'flip-strip.png'), fullPage: true });
    await strip.close();
  }
  // the leaves go once the flip ends
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await expect(box.locator('.clk-leaf')).toHaveCount(0);
  // at 10:59 → 11:00 both cards flip
  await page.clock.runFor(17 * 60_000);
  await expect(box.locator('.hh')).toHaveText('11');
  await expect(box.locator('.mm')).toHaveText('00');
  const both = await flips(page);
  expect([...new Set(both.map((a) => a.card))].sort()).toEqual(['hh', 'mm']);
  expect(both.find((a) => a.card === 'hh').leaves).toEqual(['top:10', 'bot:10', 'bot:11']);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  // reduced motion: the digits change in place, nothing moves
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(60_000);
  await expect(box.locator('.mm')).toHaveText('01');
  expect(await flips(page)).toEqual([]);
  await expect(box.locator('.clk-leaf')).toHaveCount(0);
});

test('flip: my colours on the digits, 12-hour time, no weather, and 4×2 with seconds', async ({ page }) => {
  const box = await open(page, 'flip', { x: 0, y: 0, w: 7, h: 8 }, [], { display: { hour12: true }, options: { weather: false, colors: 'custom', hourColor: '#f5e6c8', minuteColor: '#ff6a3d' } });
  await expect(box.locator('.hh')).toHaveText('10');
  expect(await box.locator('.clk-card').evaluateAll((c) => c.map((e) => getComputedStyle(e).color))).toEqual(['rgb(245, 230, 200)', 'rgb(255, 106, 61)']);
  expect(await spills(box)).toEqual([]);
  if (SHOTS) await box.screenshot({ path: path.join(SHOTS, 'flip-custom-12h-noweather.png') });
  const small = await open(page, 'flip', { x: 0, y: 0, w: 4, h: 2 }, [], { display: { hour12: true, showSeconds: true }, options: { date: false } });
  await expect(small.locator('.ap')).toHaveText(/\S/);
  expect(await spills(small)).toEqual([]);
  if (SHOTS) await small.screenshot({ path: path.join(SHOTS, 'flip-4x2-12h-seconds-nodate.png') });
});

// the ring at a given time: the arc's share of the day (pathLength 100: the dash offset's target), the head's angle, the
// mask's --a, and the ring's running transitions
async function ringAt(page, time, options = {}, display = {}) {
  await page.clock.install({ time: new Date(time) });
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: FORECAST }));
  await page.goto('/panel/style.css');
  await page.evaluate(({ options, display }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [],
      weather: { city: 'Milano', lat: 45.46, lon: 9.19, unit: 'celsius', model: '' },
      display: { idleReturnSec: 0, tabletRows: true, showSeconds: false, hour12: false, pageBar: 'dots', ...display },
      pages: [{ id: 'home', title: 'Home', widgets: [{ id: 'clock', type: 'clock', x: 0, y: 0, w: 7, h: 8, options: { status: false, style: 'ring', ...options } }] }] }));
  }, { options, display });
  await page.goto('/panel/');
  await page.clock.runFor(2_000);
  await page.evaluate(() => { document.querySelector('.pb-hello')?.remove(); document.body.classList.remove('pb-intro', 'pb-intro-go'); });
  return page.locator('.w-clock');
}
const ring = (box) => box.evaluate((root) => ({
  pct: +(100 - parseFloat(root.querySelector('.arc').style.strokeDashoffset)).toFixed(2),
  deg: parseFloat(/rotate\(([-\d.]+)deg\)/.exec(root.querySelector('.tip').style.transform)[1]),
  a: root.querySelector('.clk-prog').style.getPropertyValue('--a'),
  moving: document.getAnimations().filter((a) => a.effect.target.closest?.('.clk-arc'))
    .map((a) => ({ prop: a.transitionProperty, infinite: a.effect.getTiming().iterations === Infinity, end: a.effect.getComputedTiming().endTime })),
}));

test('ring: the arc holds the share of the day gone, grows on a short transition, and starts over at midnight', async ({ page }) => {
  // 06:00 → a quarter of the day: 25% of the arc, the head at 90°
  let box = await ringAt(page, '2026-12-05T06:00:00+01:00');
  expect(await ring(box)).toEqual({ pct: 25, deg: 90, a: '90deg', moving: [] }); // the first fill jumps there
  await page.clock.runFor(60_000);
  const next = await ring(box);
  expect(next).toMatchObject({ pct: 25.07, deg: 90.25, a: '90.25deg' });
  expect(next.moving.map((m) => m.prop).sort()).toEqual(['stroke-dashoffset', 'transform']);
  for (const m of next.moving) expect(m.infinite || m.end > 1000).toBe(false);
  // 23:59 → 00:00: back to the top in one step, no sweep back round the ring
  box = await ringAt(page, '2026-12-05T23:59:30+01:00');
  expect((await ring(box)).pct).toBe(99.93);
  await page.clock.runFor(31_000);
  expect(await ring(box)).toEqual({ pct: 0, deg: 0, a: '0deg', moving: [] });
  await page.clock.runFor(60_000); // and grows again from there
  expect(await ring(box)).toMatchObject({ pct: 0.07, deg: 0.25 });
  // reduced motion: straight there
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(60_000);
  expect(await ring(box)).toMatchObject({ pct: 0.14, moving: [] });
});

test('ring: daylight band from the forecast, my colours on the time and arc, the time dead centre without date and weather', async ({ page }) => {
  const box = await ringAt(page, '2026-12-05T10:42:00+01:00', { colors: 'custom', hourColor: '#f5e6c8', minuteColor: '#ff6a3d' });
  await expect(box.locator('.wx-temp')).toHaveText('12°');
  // sunrise 07:48 → 117°, sunset 16:40 → 250°, 8 h 52 min of daylight = 36.94% of the ring from 32.5%
  await expect(box.locator('.clk-arc')).toHaveClass(/lit/);
  expect(await box.locator('.sun').evaluateAll((s) => s.map((e) => e.getAttribute('transform')))).toEqual(['rotate(117 50 50)', 'rotate(250 50 50)']);
  expect(await box.locator('.day').evaluate((e) => [e.getAttribute('stroke-dasharray'), e.getAttribute('stroke-dashoffset')])).toEqual(['36.94 100', '-32.50']);
  expect(await ring(box)).toMatchObject({ pct: 44.58, deg: 160.5 });
  expect(await box.locator('.arc').evaluate((e) => getComputedStyle(e).stroke)).toBe('rgb(255, 106, 61)');
  expect(await box.locator('.hh').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(245, 230, 200)');
  expect(await box.locator('.mm').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(255, 106, 61)');
  await expect(box.locator('.lbl')).toHaveText(['0', '6', '12', '18']);
  expect(await spills(box)).toEqual([]);
  if (SHOTS) await box.screenshot({ path: path.join(SHOTS, 'ring-custom-colours.png') });
  // no date, no weather (so no forecast either): no daylight band, the time centred in the ring
  const bare = await ringAt(page, '2026-12-05T21:15:00+01:00', { date: false, weather: false }, { hour12: true, showSeconds: true });
  await expect(bare.locator('.date, .wx')).toHaveCount(0);
  await expect(bare.locator('.clk-arc')).not.toHaveClass(/lit/);
  await expect(bare.locator('.ap')).toHaveText(/\S/);
  const off = await bare.evaluate((root) => {
    const r = root.querySelector('.clk-ring').getBoundingClientRect(), c = root.querySelector('.clock').getBoundingClientRect();
    return [(c.left + c.width / 2 - r.left - r.width / 2) / r.width, (c.top + c.height / 2 - r.top - r.height / 2) / r.height].map((v) => Math.abs(v) < 0.02);
  });
  expect(off).toEqual([true, true]);
  expect(await spills(bare)).toEqual([]);
  if (SHOTS) await bare.screenshot({ path: path.join(SHOTS, 'ring-time-only-12h-seconds.png') });
});

test('contact sheet', async ({ page }) => {
  test.skip(!SHOTS, 'CLOCK_SHOTS not set');
  const imgs = STYLES.map((s) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(SHOTS, s + '.png')).toString('base64')}"><figcaption>${s}</figcaption></figure>`).join('');
  await page.setViewportSize({ width: 2200, height: 1000 });
  await page.setContent(`<style>body{margin:0;background:#111;font:600 28px system-ui;color:#eee;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:16px}
    figure{margin:0}img{width:100%;display:block;border-radius:8px}figcaption{padding:6px 2px}</style>${imgs}`);
  await page.screenshot({ path: path.join(SHOTS, 'all.png'), fullPage: true });
});
