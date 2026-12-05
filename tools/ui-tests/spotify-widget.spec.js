// custom: spotify widget. The Spotify card at the sizes it is placed at, in each state: playing, paused, nothing playing,
// another player only, Spotify's session behind another player, and with the Spotify Web API connected or not. Nothing may
// stick out of a card, and every tap must send the right command (all answered here: nothing reaches a computer).
// SPOTIFY_SHOTS=<dir> also saves a screenshot of each case there, and a contact sheet all.png.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'it-IT' });
const SHOTS = process.env.SPOTIFY_SHOTS;

const SONG = { app: 'Spotify', title: 'Midnight Circuit', artist: 'Neon Harbor', album: 'Low Tide Lights', playing: true,
  posMs: 83000, durMs: 214000, canSeek: true, artId: 7, ageMs: 0 };
const LONG = { ...SONG, title: 'A Very Long Song Title That Keeps Going (Extended Club Remix) feat. Somebody Else Entirely', artist: 'An Artist With A Remarkably Long Name, And Friends' };
const CHROME = { app: 'Chrome', title: 'Some video', artist: 'A channel', playing: true, posMs: 1000, durMs: 60000, canSeek: true, artId: 3, ageMs: 0 };
const deckPlayer = (id, name, title, playing, extra = {}) => ({ id, name, title, playing, position: 61000, duration: 214000,
  canSeek: true, canShuffle: true, canRepeat: true, shuffle: false, repeat: 'None', ...extra });
const SPOTIFY_DECK = deckPlayer('Spotify.exe', 'Spotify', 'Midnight Circuit', true);
const CHROME_DECK = deckPlayer('Chrome', 'Chrome', 'Some video', true, { canShuffle: false, canRepeat: false });
const track = (n, name, artist) => ({ id: 'spotify:track:' + String(n).padStart(22, '0'), name, artist, image: 'https://i.scdn.co/image/demo' + n });
const API_ON = { connected: true, playing: true, current: track(1, 'Midnight Circuit', 'Neon Harbor'),
  queue: [track(2, 'Glass Rooftops', 'Velvet Static'), track(3, 'Slow Satellites', 'Mono Lake')] };
const API_LONG = { ...API_ON, current: track(1, LONG.title, LONG.artist),
  queue: [track(2, 'Another Extraordinarily Long Upcoming Track Name (Live at the Very Large Arena)', 'Someone With A Long Name Too')] };
const API_OFF = { connected: false, error: 'Connect Spotify in desktop settings' };

// two layouts: every size the card is placed at
const LAYOUTS = {
  home: [[0, 0, 5, 6], [5, 0, 6, 4], [5, 4, 4, 3], [0, 6, 5, 2]],   // w5 h6, w6 h4, w4 h3, w5 h2
  wide: [[0, 0, 12, 4], [0, 4, 4, 2], [4, 4, 4, 3], [8, 4, 4, 4]],  // w12 h4, w4 h2, w4 h3, w4 h4
};

/** Opens the panel with one page of Spotify cards and the agent's answers given by [mock]; POSTs are recorded, not sent. */
async function open(page, layout, mock, options = {}) {
  await page.addInitScript(([cfg, m]) => {
    localStorage.setItem('cfg', cfg);
    localStorage.setItem('pb-demo-config', cfg);
    sessionStorage.setItem('pb-wv-dismissed', '1');
    window.__mock = m; window.__calls = [];
    // stays the outermost fetch: the demo's own (assigned later by demo.js) answers everything not mocked here
    let demo = null;
    const json = (b) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });
    const mine = async (input, init = {}) => {
      const url = new URL(typeof input === 'string' ? input : input.url, location.href);
      const i = url.pathname.indexOf('/api/'), p = i < 0 ? '' : url.pathname.slice(i), method = (init.method || 'GET').toUpperCase();
      if (method === 'POST' && /^\/api\/(media\/|controls\/command\/|controls\/spotify\/action\/)/.test(p)) { window.__calls.push(p + url.search); return json({ ok: true }); }
      if (p === '/api/controls/state') return json({ media: window.__mock.deck });
      if (p === '/api/controls/spotify/state') return json(window.__mock.spotify);
      if (p === '/api/media') return json({ media: window.__mock.media });
      return (i >= 0 && demo ? demo : window.__realFetch)(input, init); // the demo calls this one back for anything else
    };
    window.__realFetch = window.fetch.bind(window);
    Object.defineProperty(window, 'fetch', { configurable: true, get: () => mine, set: (v) => { demo = v; } });
  }, [JSON.stringify({
    night: { enabled: false }, rules: [], shortcuts: [], display: { tabletRows: true, accent: '#2dd4bf', artTint: true },
    pages: [{ id: layout, title: layout, widgets: LAYOUTS[layout].map(([x, y, w, h], i) => ({ id: 'w' + i, type: 'spotify', x, y, w, h, options })) }],
  }), mock]);
  await page.goto('/panel/');
  await expect(page.locator('.w-spotify').first()).toBeVisible();
  await page.evaluate(() => {
    window.onAppPause(true); // the demo's own player would replace the song
    document.querySelector('.pb-hello')?.remove();
    document.body.classList.remove('pb-intro', 'pb-intro-go');
  });
  await page.evaluate(async (m) => {
    const main = await import('/panel/main.js');
    main.applyState({ ts: 9e12, evSeq: 0, media: m });
  }, mock.media);
  await page.waitForTimeout(1600); // a tick or two: the deck list and the Web API answer arrive
}

/** Elements of a Spotify card that reach outside it, by more than a pixel. */
const overflow = (page) => page.locator('.w-spotify').evaluateAll((cards) => cards.flatMap((card, i) => {
  const c = card.getBoundingClientRect();
  return [...card.querySelectorAll('*')].filter((el) => {
    if (el.closest('.sp-bg')) return false; // the backdrop is scaled past the edges on purpose
    // a box that clips (an ellipsis line) is measured itself; what it cuts off doesn't show
    for (let p = el.parentElement; p && p !== card; p = p.parentElement) if (getComputedStyle(p).overflowX === 'hidden') return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden' || s.display === 'none') return false;
    return r.left < c.left - 1 || r.top < c.top - 1 || r.right > c.right + 1 || r.bottom > c.bottom + 1;
  }).map((el) => `card ${i}: ${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className}`);
}));
/** Text cut by its own box sideways (ellipsis is fine: only content wider than the card counts). */
const shot = async (page, name) => {
  await page.waitForTimeout(600); // the cover fades in
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); }
};
const calls = (page) => page.evaluate(() => window.__calls);

const CASES = {
  playing: { media: SONG, deck: [SPOTIFY_DECK], spotify: API_ON },
  paused: { media: { ...SONG, playing: false }, deck: [{ ...SPOTIFY_DECK, playing: false, shuffle: true, repeat: 'Track' }], spotify: { ...API_ON, playing: false } },
  'no-api': { media: SONG, deck: [SPOTIFY_DECK], spotify: API_OFF },
  long: { media: LONG, deck: [{ ...SPOTIFY_DECK, title: LONG.title }], spotify: API_LONG },
  nothing: { media: null, deck: [], spotify: API_OFF },
  'other-player': { media: CHROME, deck: [CHROME_DECK], spotify: API_OFF },
  behind: { media: CHROME, deck: [CHROME_DECK, { ...SPOTIFY_DECK, playing: false }], spotify: API_ON },
};

for (const layout of Object.keys(LAYOUTS)) {
  for (const [name, mock] of Object.entries(CASES)) {
    test(`${layout}: ${name} fits every card`, async ({ page }) => {
      await open(page, layout, mock);
      const cards = page.locator('.w-spotify');
      await expect(cards).toHaveCount(4);
      const idle = name === 'nothing' || name === 'other-player';
      for (let i = 0; i < 4; i++) {
        const card = cards.nth(i);
        if (idle) {
          await expect(card).toHaveClass(/sp-idle/);
          await expect(card.locator('.sp-title')).toHaveText('Nessuna riproduzione');
          await expect(card.locator('.sp-artist')).toHaveText('Avvia un brano su Spotify');
          await expect(card.locator('.sp-ctl')).toBeHidden();
        } else {
          await expect(card).not.toHaveClass(/sp-idle/);
          await expect(card.locator('.sp-title')).toHaveText(mock.media?.app === 'Spotify' ? mock.media.title : 'Midnight Circuit');
        }
        if (name === 'playing' || name === 'no-api' || name === 'long') await expect(card).toHaveClass(/sp-playing/);
        if (name === 'paused' || name === 'behind') await expect(card).not.toHaveClass(/sp-playing/);
      }
      // the Web API extras: there while connected (on cards with room for them), never an error otherwise
      const connected = mock.spotify.connected && !idle;
      await expect(cards.first().locator('.sp-heart')).toBeVisible({ visible: connected });
      await expect(cards.first().locator('.sp-next')).toBeVisible({ visible: connected });
      if (connected) await expect(cards.first().locator('.sp-next-v b')).toHaveText(mock.spotify.queue[0].name);
      await expect(page.locator('.w-spotify .deck-empty, .w-spotify .err')).toHaveCount(0);
      if (name === 'paused') {
        await expect(cards.first().locator('.sp-shuffle')).toHaveClass(/\bon\b/);
        await expect(cards.first().locator('.sp-repeat')).toHaveClass(/\bone\b/);
      }
      await shot(page, `${layout}-${name}`);
      expect(await overflow(page)).toEqual([]);
    });
  }
}

test('the cover glow and the bar: the elapsed part moves by transform, not by width', async ({ page }) => {
  await open(page, 'home', CASES.playing);
  const fill = page.locator('.w-spotify .sp-fill').first();
  await expect(fill).not.toHaveAttribute('style', /width/);
  const share = () => fill.evaluate((el) => el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width);
  await expect.poll(share).toBeGreaterThan(0.3);
  expect(await share()).toBeLessThan(0.5);
  await expect(page.locator('.w-spotify .sp-bg.on').first()).toBeAttached();
  await expect(page.locator('.w-spotify .sp-pos').first()).toHaveText(/^1:2\d$/);
  await expect(page.locator('.w-spotify .sp-rem').first()).toHaveText(/^−2:1\d$/);
});

test('the equalizer only moves while the song plays', async ({ page }) => {
  await open(page, 'home', CASES.paused);
  const anim = () => page.locator('.w-spotify .sp-eq i').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(await anim()).toBe('none');
  await page.evaluate(async (m) => (await import('/panel/main.js')).applyState({ ts: 9e12 + 1, evSeq: 0, media: m }), SONG);
  await expect.poll(anim).toBe('sp-eq');
});

test('the buttons send the right commands (Spotify holds the media session)', async ({ page }) => {
  await open(page, 'home', CASES.playing);
  const card = page.locator('.w-spotify').first();
  await card.locator('[data-op="playpause"]').click();
  await expect(card).not.toHaveClass(/sp-playing/); // at once, before the computer answers
  await card.locator('[data-op="next"]').click();
  await card.locator('[data-op="prev"]').click();
  await card.locator('.sp-shuffle').click();
  await card.locator('.sp-repeat').click();
  await card.locator('.sp-heart').click();
  await expect(card.locator('.sp-heart')).toHaveClass(/\bon\b/);
  await card.locator('.sp-next').click();
  const bar = await card.locator('.sp-bar').boundingBox();
  await page.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await expect.poll(() => calls(page)).toHaveLength(8);
  const sent = await calls(page);
  expect(sent.slice(0, 7)).toEqual([
    '/api/media/playpause', '/api/media/next', '/api/media/prev',
    '/api/controls/command/media?id=Spotify.exe&op=shuffle&value=1',
    '/api/controls/command/media?id=Spotify.exe&op=repeat&value=2',
    '/api/controls/spotify/action/favorite',
    '/api/controls/spotify/action/play-queued?id=' + encodeURIComponent(API_ON.queue[0].id),
  ]);
  expect(Math.abs(Number(sent[7].match(/^\/api\/media\/seek\?ms=(\d+)$/)?.[1]) - 107000)).toBeLessThan(1500); // the middle of the bar
});

test('Spotify behind another player: the buttons go to its own session, not the one in front', async ({ page }) => {
  await open(page, 'home', CASES.behind);
  const card = page.locator('.w-spotify').first();
  await expect(card.locator('.sp-title')).toHaveText('Midnight Circuit');
  await expect(card.locator('.sp-artist')).toHaveText('Neon Harbor'); // named by the Web API
  await card.locator('[data-op="playpause"]').click();
  await card.locator('[data-op="next"]').click();
  await expect.poll(() => calls(page)).toEqual([
    '/api/controls/command/media?id=Spotify.exe&op=playpause', '/api/controls/command/media?id=Spotify.exe&op=next']);
});

test('without buttons: a tap on the cover plays or pauses, a swipe changes the song', async ({ page }) => {
  await open(page, 'home', CASES.playing, { controls: false });
  const card = page.locator('.w-spotify').first();
  await expect(card.locator('.sp-ctl')).toBeHidden();
  const art = await card.locator('.sp-art').boundingBox();
  const cx = art.x + art.width / 2, cy = art.y + art.height / 2;
  await page.mouse.click(cx, cy);
  await page.mouse.move(cx + 60, cy); await page.mouse.down(); await page.mouse.move(cx - 60, cy, { steps: 4 }); await page.mouse.up();
  await expect.poll(() => calls(page)).toEqual(['/api/media/playpause', '/api/media/next']);
  await shot(page, 'home-no-buttons');
});

test('the options turn the extras off, and a colour of its own replaces the green', async ({ page }) => {
  await open(page, 'home', CASES.playing, { next: false, heart: false, accent: '#ff5a5f' });
  const card = page.locator('.w-spotify').first();
  await expect(card.locator('.sp-heart')).toBeHidden();
  await expect(card.locator('.sp-next')).toBeHidden();
  expect(await card.locator('.sp-fill').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 90, 95)');
});

test('the edit-mode note appears only in edit mode, and only without the Web API', async ({ page }) => {
  await open(page, 'home', CASES['no-api']);
  const hint = page.locator('.w-spotify .sp-hint').first();
  await expect(hint).toBeHidden();
  await page.evaluate(() => document.body.classList.add('pb-editing'));
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText(/Collega Spotify/);
});

test('contact sheet', async ({ page }) => {
  test.skip(!SHOTS, 'SPOTIFY_SHOTS not set');
  const files = fs.readdirSync(SHOTS).filter((f) => f.endsWith('.png') && f !== 'all.png').sort();
  const tiles = files.map((f) => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(SHOTS, f)).toString('base64')}"><figcaption>${f.replace('.png', '')}</figcaption></figure>`).join('');
  await page.setViewportSize({ width: 2400, height: 1200 });
  await page.setContent(`<style>body{margin:0;background:#000;color:#aaa;font:16px system-ui;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px}
    figure{margin:0}img{width:100%;display:block;border-radius:6px}figcaption{padding:4px 2px}</style>${tiles}`);
  await page.screenshot({ path: path.join(SHOTS, 'all.png'), fullPage: true });
});
