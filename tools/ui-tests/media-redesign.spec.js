// The Now playing card's look at the sizes it is used at (the home page's big cover without buttons, the music page's
// player) and at small sizes: with a song and with nothing playing, nothing may stick out of the card.
// MEDIA_SHOTS=<dir> also saves a screenshot of each case there.
const { test, expect } = require('@playwright/test');
const path = require('path');

test.use({ viewport: { width: 1440, height: 900 }, locale: 'it-IT' });

const SONG = { app: 'Spotify', title: 'Midnight Circuit', artist: 'Neon Harbor', album: 'Low Tide Lights', playing: true,
  posMs: 83000, durMs: 214000, canSeek: true, artId: 7, ageMs: 0 };
const LONG = { ...SONG, title: 'A Very Long Song Title That Keeps Going (Extended Club Remix) feat. Somebody Else', artist: 'An Artist With A Long Name', album: 'And An Even Longer Album Name, Deluxe Edition' };

const PAGES = {
  home: [{ type: 'clock', x: 0, y: 0, w: 7, h: 8, options: { status: false, weather: true } },
    { type: 'media', x: 7, y: 0, w: 5, h: 6, options: { controls: false } }, { type: 'pcswitch', x: 7, y: 6, w: 5, h: 2, options: { title: 'Computers' } }],
  music: [{ type: 'media', x: 0, y: 0, w: 6, h: 5 }, { type: 'lyrics', x: 6, y: 0, w: 6, h: 8, options: { lookup: true } },
    { type: 'spectrum', x: 0, y: 5, w: 6, h: 3 }],
  small: [{ type: 'media', x: 0, y: 0, w: 4, h: 3 }, { type: 'media', x: 4, y: 0, w: 3, h: 2 },
    { type: 'media', x: 7, y: 0, w: 4, h: 3, options: { controls: false } }, { type: 'media', x: 0, y: 3, w: 6, h: 5, options: { align: 'center' } },
    { type: 'media', x: 6, y: 3, w: 3, h: 2, options: { controls: false } }],
};

async function open(page, id) {
  await page.addInitScript((cfg) => {
    localStorage.setItem('cfg', cfg);
    localStorage.setItem('pb-demo-config', cfg);
    sessionStorage.setItem('pb-wv-dismissed', '1');
  }, JSON.stringify({
    night: { enabled: false }, rules: [], shortcuts: [], display: { tabletRows: true, accent: '#2dd4bf', artTint: true },
    pages: [{ id, title: id, widgets: PAGES[id].map((w, i) => ({ id: 'w' + i, ...w })) }],
  }));
  await page.goto('/panel/');
  await expect(page.locator('.w-media').first()).toBeVisible();
  await page.evaluate(() => {
    window.onAppPause(true); // the demo's own player would replace the song
    document.querySelector('.pb-hello')?.remove(); // the greeting when the app opens
    document.body.classList.remove('pb-intro', 'pb-intro-go');
  });
}

const apply = (page, media) => page.evaluate(async (m) => {
  const main = await import('/panel/main.js');
  main.applyState({ ts: 9e12 + (window.__n = (window.__n || 0) + 1), evSeq: 0, media: m });
}, media);

/** Elements of a media card that reach outside it, by more than a pixel. */
const overflow = (page) => page.locator('.w-media').evaluateAll((cards) => cards.flatMap((card, i) => {
  const c = card.getBoundingClientRect();
  return [...card.querySelectorAll('*')].filter((el) => {
    if (el.closest('.scrub-tip, .offline-msg, .m-bg')) return false; // a bubble above the bar, a cover over the card, the backdrop
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden') return false;
    return r.left < c.left - 1 || r.top < c.top - 1 || r.right > c.right + 1 || r.bottom > c.bottom + 1;
  }).map((el) => `card ${i}: ${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className}`);
}));

async function shot(page, name) {
  await page.waitForTimeout(700); // the cover fades in
  if (process.env.MEDIA_SHOTS) await page.screenshot({ path: path.join(process.env.MEDIA_SHOTS, name + '.png') });
}

for (const id of Object.keys(PAGES)) {
  test(`${id}: a song fits the card`, async ({ page }) => {
    await open(page, id);
    await apply(page, SONG);
    await expect(page.locator('.w-media .m-title').first()).toHaveText(SONG.title);
    await expect(page.locator('.w-media .art.on').first()).toBeAttached();
    await shot(page, id + '-playing');
    expect(await overflow(page)).toEqual([]);
  });

  test(`${id}: a long title fits the card`, async ({ page }) => {
    await open(page, id);
    await apply(page, LONG);
    await shot(page, id + '-long');
    expect(await overflow(page)).toEqual([]);
  });

  test(`${id}: nothing playing fits the card`, async ({ page }) => {
    await open(page, id);
    await apply(page, null);
    await expect(page.locator('.w-media').first()).toHaveClass(/idle/);
    await shot(page, id + '-idle');
    expect(await overflow(page)).toEqual([]);
  });
}

test('the position bar moves by transform, not by width', async ({ page }) => {
  await open(page, 'music');
  await apply(page, SONG);
  const fill = page.locator('.w-media .fill');
  await expect(fill).not.toHaveAttribute('style', /width/);
  // the fill eases to the position between the 250 ms ticks
  const share = () => fill.evaluate((el) => el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width);
  await expect.poll(share).toBeGreaterThan(0.2);
  expect(await share()).toBeLessThan(0.5);
});
