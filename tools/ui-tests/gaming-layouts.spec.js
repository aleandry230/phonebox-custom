const { test, expect } = require('@playwright/test');

// The Gaming and PC stats options: the application mixer's "faders" layout, the Discord widget's "stage" layout, the
// play time under the running Steam game and the Statistic's "hero" layout. Against the web demo (tools/pages/demo.js).

async function show(page, widgets, { tweak, display } = {}) {
  // a game started 72 minutes ago, or FPS from RTSS: made-up data the demo does not send by itself
  if (tweak) await page.addInitScript(({ tweak }) => {
    const wrap = (f) => async (input, init) => {
      const r = await f(input, init);
      const url = String(input?.url || input);
      const edit = (fn) => r.clone().json().then((j) => { fn(j); return new Response(JSON.stringify(j), { status: r.status, headers: { 'content-type': 'application/json' } }); });
      if (tweak === 'played' && url.includes('/api/steam/library')) return edit((j) => { for (const g of j.games) if (g.id === j.running) g.lastPlayed = Math.floor(Date.now() / 1000) - 72 * 60; });
      if (tweak === 'fps' && /\/api\/state\b/.test(url)) return edit((j) => { if (j.pc) j.pc.fps = 144; });
      // a voice channel with this many people: long names, one speaking, some muted or deafened
      const n = /^members:(\d+)$/.exec(tweak)?.[1];
      if (n && /\/api\/discord$/.test(url.split('?')[0])) return edit((j) => {
        const names = ['aleandry230', 'Tippy', 'Piccione05', '_Gianni_', 'A very long display name indeed', 'Mo', 'xX_SniperWolf_Xx', 'Giulia', 'Ü', 'Lorenzo the Magnificent'];
        if (j.snapshot?.members) j.snapshot.members = names.slice(0, +n).map((name, i) => ({ id: String(i + 1), name, speaking: i === 1, muted: i === 2, deafened: i === 4 }));
      });
      return r;
    };
    let f = wrap(window.fetch.bind(window));
    Object.defineProperty(window, 'fetch', { configurable: true, get: () => f, set: (v) => { f = wrap(v); } });
  }, { tweak });
  await page.goto('/panel/');
  await page.evaluate(({ widgets, display }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], display,
      pages: [{ id: 'g', title: 'Gaming', enabled: true, widgets }] }));
  }, { widgets, display });
  await page.reload();
}
const watch = (page) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); return errors; };
const sessionVolume = (page, id) => page.evaluate(async (id) => (await (await fetch('/agent/api/controls/state')).json()).audio.sessions.find((s) => s.id === id).volume, id);

test('mixer faders: one row per app with its initial, a quick swipe leaves the volume, a held press drags it', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await show(page, [{ id: 'm', type: 'audio-mixer', x: 0, y: 0, w: 6, h: 4, options: { layout: 'faders' } }]);
  const row = page.locator('.deck-faders .deck-channel', { hasText: 'Spotify' });
  await expect(row.locator('.deck-fico')).toHaveText('S');
  const fader = row.getByRole('slider', { name: 'Spotify volume' });
  await expect(fader).toHaveValue('65');
  const guard = row.locator('.deck-guard');
  const box = await guard.boundingBox();
  const y = box.y + box.height / 2;
  const touch = (type, x) => guard.dispatchEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: 0 });
  // a swipe: it moves at once, so the page takes it and the fader stays
  await touch('pointerdown', box.x + box.width * 0.6);
  await touch('pointermove', box.x + box.width * 0.2);
  await touch('pointerup', box.x + box.width * 0.2);
  await page.waitForTimeout(400);
  await expect(fader).toHaveValue('65');
  // held still first: the fader follows the finger and the computer gets the new level when it lifts
  await touch('pointerdown', box.x + box.width * 0.6);
  await page.waitForTimeout(450);
  await touch('pointermove', box.x + 13 + (box.width - 26) * 0.2);
  await touch('pointerup', box.x + 13 + (box.width - 26) * 0.2);
  await expect(fader).toHaveValue('20');
  await expect.poll(() => sessionVolume(page, 'spotify')).toBe(20);
  await row.getByRole('button', { name: 'Mute Spotify' }).click();
  await expect(row).toHaveClass(/deck-muted/);
  expect(errors).toEqual([]);
});

test('the mixer without a layout keeps its stacked channels', async ({ page }) => {
  await show(page, [{ id: 'm', type: 'audio-mixer', x: 0, y: 0, w: 6, h: 4, options: {} }]);
  await expect(page.getByRole('slider', { name: 'Spotify volume' })).toHaveValue('65');
  await expect(page.locator('.deck-faders, .deck-guard, .deck-fico')).toHaveCount(0);
});

test('Discord stage: the call only, big avatars with the speaking ring, mic / sound / leave', async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await show(page, [{ id: 'd', type: 'discord', x: 0, y: 0, w: 6, h: 4, options: { control: true, channels: false, layout: 'stage' } }]);
  const box = page.locator('.w-discord.dcf-stage');
  await expect(box.locator('.dcf-name')).toHaveText('Game night');
  await expect(box.locator('.dcf-chip', { hasText: 'Ada' })).toHaveClass(/speaking/, { timeout: 5000 });
  await expect(box.locator('.dcf-chip', { hasText: 'Linus' })).toHaveClass(/muted/);
  await expect(box.locator('.dcf-right')).toBeHidden();
  for (const kind of ['mute', 'deafen', 'leave']) await expect(box.locator(`.dcf-call.${kind}`)).toBeVisible();
  await expect(box.locator('.dcf-call.chat, .dcf-call.share')).toHaveCount(0);
  const av = await box.locator('.dcf-av').first().boundingBox();
  expect(av.width).toBeGreaterThan(60); // big avatars, not chips
  const mic = box.locator('.dcf-call.mute');
  await mic.click();
  await expect(mic).toHaveClass(/\bon\b/);
  expect(errors).toEqual([]);
});

// The tablet's panel (2880x1800 at density 400, tablet rows) with the widget in the bottom-left half, as on the Gaming page.
// Shots: set PB_SHOTS to a folder.
for (const n of [1, 3, 6, 10]) test(`Discord stage with ${n} in the channel: everyone fits, named, nothing overlaps`, async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1152, height: 720 });
  await show(page, [{ id: 'd', type: 'discord', x: 0, y: 4, w: 6, h: 4, options: { control: true, channels: false, layout: 'stage' } }], { tweak: `members:${n}`, display: { tabletRows: true } });
  const box = page.locator('.w-discord.dcf-stage');
  await expect(box.locator('.dcf-chip')).toHaveCount(n);
  await expect(page.locator('body')).not.toHaveClass(/pb-intro/, { timeout: 12000 }); // the greeting has gone and the panel settled
  await expect(box.locator('.dcf-chip').nth(Math.min(1, n - 1))).toHaveClass(n > 1 ? /speaking/ : /dcf-chip/);
  const r = await box.evaluate((b) => {
    const rect = (el) => el.getBoundingClientRect();
    const out = (a, c) => a.left < c.left - 1 || a.right > c.right + 1 || a.top < c.top - 1 || a.bottom > c.bottom + 1;
    const hit = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
    const chips = [...b.querySelectorAll('.dcf-chip')].map(rect), wb = rect(b);
    const fixed = [...b.querySelectorAll('.dcf-name, .dcf-label, .dcf-calls')].map(rect);
    return {
      av: Math.min(...[...b.querySelectorAll('.dcf-av')].map((a) => rect(a).width)),
      names: [...b.querySelectorAll('.dcf-chip > span:last-child')].map((s) => rect(s).width > 6 && rect(s).height > 8),
      outside: chips.some((c) => out(c, wb)),
      overlap: chips.some((c, i) => chips.some((d, j) => i !== j && hit(c, d)) || fixed.some((f) => hit(c, f))),
    };
  });
  if (process.env.PB_SHOTS) await box.screenshot({ path: require('path').join(process.env.PB_SHOTS, `stage-${n}.png`) });
  expect(r.names.every(Boolean)).toBe(true); // every name shows (cut with an ellipsis when long)
  expect(r.outside).toBe(false);
  expect(r.overlap).toBe(false);
  expect(r.av).toBeGreaterThanOrEqual(n <= 6 ? 70 : 56);
  expect(errors).toEqual([]);
});

test('the running Steam game says how long it has been played', async ({ page }) => {
  await show(page, [{ id: 'lib', type: 'steam-library', x: 0, y: 0, w: 12, h: 4, options: {} }], { tweak: 'played' });
  await expect(page.locator('.sl-tile.running .sl-status')).toHaveText('Playing for 1 h 12 min');
});

test('Statistic hero: FPS shows a quiet dash without RTSS and the number with it', async ({ page }) => {
  const widgets = [{ id: 'f', type: 'stat', x: 0, y: 0, w: 4, h: 4, options: { metric: 'fps', layout: 'hero' } },
    { id: 'c', type: 'stat', x: 4, y: 0, w: 4, h: 4, options: { metric: 'cpu', layout: 'hero' } },
    { id: 'p', type: 'stat', x: 8, y: 0, w: 4, h: 4, options: { metric: 'cpu' } }];
  await show(page, widgets);
  const fps = page.locator('.w-stat.stat-hero').first();
  await expect(fps.locator('.t-val b')).toHaveText('—');
  await expect(fps).toHaveClass(/t-none/);
  await expect(fps.locator('.t-sub')).toHaveText('needs RivaTuner (RTSS)');
  await expect(page.locator('.w-stat:not(.stat-hero)')).toHaveCount(1); // the option is per widget
});

test('Statistic hero with FPS from RTSS', async ({ page }) => {
  await show(page, [{ id: 'f', type: 'stat', x: 0, y: 0, w: 4, h: 4, options: { metric: 'fps', layout: 'hero' } }], { tweak: 'fps' });
  const fps = page.locator('.w-stat.stat-hero');
  await expect(fps.locator('.t-val b')).toHaveText('144');
  await expect(fps).not.toHaveClass(/t-none/);
});
