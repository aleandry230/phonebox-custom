const { test, expect } = require('@playwright/test');

// The game library's "showcase" layout (option layout: 'showcase'): the running game, or else the one played last, as a
// big landscape hero; the other games as Steam header tiles beside it. Against the web demo's made-up library
// (tools/pages/demo.js: Harbor Lights 900010 running, Starfall Tactics 900020 played 26 h ago, Moss Garden 900030
// updating, Deep Circuit 900040, ..., Iron Meadow 900100 never played). Steam's CDN is answered here: a drawn picture,
// or a 404 for the missing-art case. SHOTS=<folder> also saves screenshots with real Steam games and art (needs internet).

// real app ids and names, put in place of the demo's (same order) for the screenshots
const REAL = [['1091500', 'Cyberpunk 2077'], ['1245620', 'ELDEN RING'], ['730', 'Counter-Strike 2'], ['570', 'Dota 2'],
  ['2358720', 'Black Myth: Wukong'], ['1086940', "Baldur's Gate 3"], ['292030', 'The Witcher 3: Wild Hunt'],
  ['1174180', 'Red Dead Redemption 2'], ['814380', 'Sekiro: Shadows Die Twice'], ['413150', 'Stardew Valley']];

async function show(page, options, { running = '900010', playedMin = 72, real = false, noCover = [], art = 'drawn', lang = 'en' } = {}) {
  await page.addInitScript(({ running, playedMin, real, noCover, REAL }) => {
    const wrap = (f) => async (input, init) => {
      const r = await f(input, init);
      if (!String(input?.url || input).includes('/api/steam/library')) return r;
      const j = await r.clone().json();
      j.games.forEach((g, i) => {
        if (g.id === j.running) g.lastPlayed = Math.floor(Date.now() / 1000) - playedMin * 60;
        if (noCover.includes(g.id)) g.cover = false;
        if (real && REAL[i]) [g.id, g.name] = REAL[i];
      });
      j.running = running && real ? REAL[0][0] : running;
      return new Response(JSON.stringify(j), { status: r.status, headers: { 'content-type': 'application/json' } });
    };
    let f = wrap(window.fetch.bind(window));
    Object.defineProperty(window, 'fetch', { configurable: true, get: () => f, set: (v) => { f = wrap(v); } });
  }, { running, playedMin, real, noCover, REAL });
  if (art !== 'real') await page.route('https://shared.steamstatic.com/**', (route) => {
    if (art === 'missing') return route.fulfill({ status: 404, body: '' });
    const [, id, file] = route.request().url().match(/apps\/(\d+)\/(.+)$/);
    const [w, hgt] = file.startsWith('library_hero') ? [3840, 1240] : [460, 215];
    return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}">`
      + `<rect width="100%" height="100%" fill="hsl(${+id % 360} 60% 35%)"/><text x="20" y="60" font-size="40" fill="#fff">${file}</text></svg>` });
  });
  await page.goto('/panel/');
  await page.evaluate(({ options, lang }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], display: { language: lang },
      pages: [{ id: 'gaming', title: 'Gaming', enabled: true, widgets: [{ id: 'lib', type: 'steam-library', x: 0, y: 0, w: 12, h: 4, options }] }] }));
  }, { options, lang });
  await page.reload();
}
// the panel's greeting (main.js .pb-hello) covers it for a few seconds after opening
const settle = async (page) => { await page.waitForSelector('.pb-hello', { state: 'detached', timeout: 10_000 }); await page.waitForTimeout(1400); };
const watch = (page) => { const errors = []; page.on('pageerror', (e) => errors.push(String(e))); return errors; };
const SHOTS = process.env.SHOTS;
const FAV4 = ['900010', '900020', '900040', '900060'];
const opts = (favorites, extra = {}) => ({ layout: 'showcase', title: 'Giochi', allowLaunch: true, onlyFavorites: true, favorites, ...extra });

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 900 }); });

test('showcase: the running game is the hero, the other favorites fill the width beside it', async ({ page }) => {
  const errors = watch(page);
  await show(page, opts(FAV4));
  const box = page.locator('.w-steam-library.sl-show');
  const hero = box.locator('.sl-tile.sl-hero');
  await expect(hero.locator('.sl-name')).toHaveText('Harbor Lights');
  await expect(hero.locator('.sl-kicker')).toHaveText('Playing now');
  await expect(hero.locator('.sl-status')).toHaveText('1 h 12 min');
  await expect(hero.locator('.sl-play')).toHaveCount(0);
  await expect(hero.locator('img')).toHaveAttribute('src', /\/apps\/900010\/library_hero\.jpg$/);
  await expect(hero.locator('.sl-cover')).toHaveClass(/has-art/);
  await expect(box.locator('.w-title')).toBeHidden();
  const side = box.locator('.sl-tile:not(.sl-hero)');
  await expect(side).toHaveCount(3);
  await expect(side.first().locator('img')).toHaveAttribute('src', /\/header\.jpg$/);
  await expect(side.first().locator('.sl-name')).toBeHidden(); // the header art carries the name
  // no dead margins: the hero starts at the left edge, the tiles end at the right edge; the hero dominates
  const b = await box.boundingBox(), hb = await hero.boundingBox();
  const tiles = await side.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(hb.x - b.x).toBeLessThan(14);
  expect(b.x + b.width - Math.max(...tiles.map((r) => r.right))).toBeLessThan(14);
  expect(new Set(tiles.map((r) => Math.round(r.x))).size).toBe(1); // one column of three
  expect(hb.width).toBeGreaterThan(tiles[0].width * 2);
  expect(tiles[0].width / tiles[0].height).toBeGreaterThan(2); // header proportions, not cropped to a square
  await hero.click();
  await expect(page.locator('#toast').filter({ hasText: 'Harbor Lights is already running' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('showcase with nothing running: the favorite played last is the hero, with Play; tap arms, tap again starts', async ({ page }) => {
  const errors = watch(page);
  await show(page, opts(['900040', '900020', '900060']), { running: null });
  const hero = page.locator('.sl-tile.sl-hero');
  await expect(hero.locator('.sl-name')).toHaveText('Starfall Tactics');
  await expect(hero.locator('.sl-kicker')).toHaveText('Last played');
  await expect(hero.locator('.sl-status')).toHaveText('1d ago');
  await expect(hero.locator('.sl-play')).toHaveText('Play');
  await expect(page.locator('.sl-tile:not(.sl-hero) .sl-name')).toHaveText(['Deep Circuit', 'Lantern Keep']); // the favorites' order
  await hero.click();
  await expect(hero).toHaveClass(/armed/);
  await expect(hero.locator('.sl-play')).toHaveText('Tap again to play');
  await hero.click();
  await expect(page.locator('#toast').filter({ hasText: 'Starting Starfall Tactics' })).toBeVisible();
  // a side tile arms too, its status as a pill
  const tile = page.locator('.sl-tile:not(.sl-hero)').first();
  await tile.click();
  await expect(tile.locator('.sl-status')).toHaveText('Tap again to play');
  expect(errors).toEqual([]);
});

test('showcase: the running game is the hero even when it is not a favorite', async ({ page }) => {
  await show(page, opts(['900040', '900020']));
  await expect(page.locator('.sl-tile.sl-hero .sl-name')).toHaveText('Harbor Lights');
  await expect(page.locator('.sl-tile:not(.sl-hero)')).toHaveCount(2);
});

for (const [n, rows, cols] of [[1, 0, 0], [2, 1, 1], [4, 3, 1], [5, 4, 1], [6, 3, 2], [7, 3, 2], [8, 4, 2], [10, 5, 2]]) {
  test(`showcase with ${n} favorites: ${n - 1} tiles in ${rows} x ${cols}, everything inside the card`, async ({ page }) => {
    const ids = ['900010', '900020', '900030', '900040', '900050', '900060', '900070', '900080', '900090', '900100'].slice(0, n);
    await show(page, opts(ids, { limit: 10 }));
    const box = page.locator('.w-steam-library.sl-show');
    await expect(box.locator('.sl-tile')).toHaveCount(n);
    await expect(box.locator('.sl-grid')).toHaveClass(n === 1 ? /sl-solo/ : /^(?!.*sl-solo)/);
    // an odd number in two columns: the last one spans both, with the wide art and its name, so no cell is empty
    const wide = n > 5 && (n - 1) % 2 === 1;
    await expect(box.locator('.sl-tile.sl-wide')).toHaveCount(wide ? 1 : 0);
    if (wide) {
      await expect(box.locator('.sl-wide img')).toHaveAttribute('src', /library_hero\.jpg$/);
      await expect(box.locator('.sl-wide .sl-name')).toBeVisible();
    }
    const b = await box.boundingBox();
    const rects = await box.locator('.sl-tile:not(.sl-hero)').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    expect(new Set(rects.map((r) => Math.round(r.y))).size).toBe(rows);
    expect(new Set(rects.map((r) => Math.round(r.x))).size).toBe(cols);
    for (const r of [...rects, (await box.locator('.sl-hero').boundingBox())]) {
      const right = r.right ?? r.x + r.width, bottom = r.bottom ?? r.y + r.height;
      expect(r.x).toBeGreaterThanOrEqual(b.x); expect(right).toBeLessThanOrEqual(b.x + b.width + 0.5);
      expect(r.y).toBeGreaterThanOrEqual(b.y); expect(bottom).toBeLessThanOrEqual(b.y + b.height + 0.5);
    }
    const hero = await box.locator('.sl-hero').boundingBox();
    expect(hero.width).toBeGreaterThanOrEqual(b.width * 0.45); // the hero always has at least half the card
    // the side tiles keep close to Steam's header proportions (460 x 215), so the art is not cut much
    for (const r of rects.slice(0, wide ? -1 : undefined)) expect(r.width / r.height).toBeGreaterThan(n === 2 ? 1.1 : 1.8);
    if (SHOTS) { await settle(page); await box.screenshot({ path: `${SHOTS}/drawn-fav${n}.png` }); }
  });
}

test('showcase without Steam art: the cover the agent has, whole over a blurred copy; without one, the initials and name', async ({ page }) => {
  const errors = watch(page);
  await show(page, opts(FAV4), { art: 'missing', noCover: ['900040'] });
  const hero = page.locator('.sl-tile.sl-hero');
  await expect(hero.locator('.sl-cover')).toHaveClass(/sl-portrait/); // library_hero, header, then the local cover
  await expect(hero.locator('.sl-name')).toHaveText('Harbor Lights');
  const bare = page.locator('.sl-tile[data-id="900040"]');
  await expect(bare.locator('img')).toHaveCount(0);
  await expect(bare.locator('.sl-initials')).toHaveText('DC');
  await expect(bare.locator('.sl-name')).toBeVisible();
  if (SHOTS) { await settle(page); await page.locator('.w-steam-library').screenshot({ path: `${SHOTS}/missing-art.png` }); }
  expect(errors).toEqual([]);
});

test('without the layout option the library keeps its grid of covers and asks nothing of Steam', async ({ page }) => {
  const cdn = [];
  page.on('request', (r) => { if (r.url().includes('steamstatic.com')) cdn.push(r.url()); });
  await show(page, { favorites: FAV4, onlyFavorites: true });
  await expect(page.locator('.w-steam-library .sl-tile')).toHaveCount(4);
  await expect(page.locator('.w-steam-library.sl-show, .sl-hero')).toHaveCount(0);
  await expect(page.locator('.w-steam-library .w-title')).toBeVisible();
  expect(cdn).toEqual([]);
});

// screenshots with real games and Steam's own art, in Italian like the tablet: SHOTS=<folder>, needs internet
for (const [name, favs, extra] of [['running-4', 4, {}], ['idle-4', 4, { running: null }], ['running-2', 2, {}], ['running-8', 8, {}], ['idle-6', 6, { running: null }], ['running-10', 10, { limit: 10 }]]) {
  test(`screenshot ${name}`, async ({ page }) => {
    test.skip(!SHOTS, 'SHOTS=<folder> saves screenshots');
    const { limit, ...more } = extra;
    await show(page, opts(REAL.slice(0, favs).map(([id]) => id), limit ? { limit } : {}), { real: true, art: 'real', lang: 'it', ...more });
    const box = page.locator('.w-steam-library');
    await expect(box.locator('.sl-hero .sl-cover')).toHaveClass(/has-art/, { timeout: 15_000 });
    await page.waitForFunction(() => [...document.querySelectorAll('.sl-cover img')].every((i) => i.complete), null, { timeout: 15_000 });
    await settle(page);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
    await box.screenshot({ path: `${SHOTS}/${name}-widget.png` });
  });
}
