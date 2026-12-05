// The Shortcuts page: a launcher grid of large touch tiles (Shortcuts widget) next to the Clipboard history. The tiles
// fill the card in an even grid, toggles show their state, a tap runs the key on the computer (the demo answers in the
// page, so the runs are recorded around its fetch), and the clipboard rows hint at what they hold.
const { test, expect } = require('@playwright/test');

const SHOTS = process.env.DECK_SHOTS || '';
const KEYS = [
  ['warp', 'Warp', '⌨️', '#4b5563'], ['cursor', 'Cursor', '📝', '#2f80ed'], ['claude', 'Claude', '✳️', '#d97757'],
  ['firefox', 'Firefox', '🦊', '#ff7139'], ['steam', 'Steam', '🎮', '#1b2838'], ['discord', 'Discord', '💬', '#5865f2'],
  ['spotify', 'Spotify', '🎧', '#1db954'], ['lock', 'Lock', '🔒', '#ef4444'],
].map(([id, label, icon, color]) => ({ id, label, icon, color, cmd: 'builtin:keys', toggle: false }));
KEYS.push({ id: 'dnd', label: 'Non disturbare', icon: '🌙', color: '#6366f1', cmd: 'builtin:keys', toggle: true });
const EXTRA = [['obs', 'OBS Studio', '🎬', '#a855f7'], ['term', 'Terminale di sviluppo remoto', '💻', '#0ea5e9'],
  ['mute', 'Muto', '🔇', '#f59e0b']].map(([id, label, icon, color]) => ({ id, label, icon, color, cmd: 'builtin:keys', toggle: id === 'mute' }));
const ALL = [...KEYS, ...EXTRA];
const IDS = KEYS.map((k) => k.id);

const DECK = { id: 'deck', title: 'Shortcuts', icon: '🎛️', widgets: [
  { id: 'shortcuts', type: 'shortcuts', x: 0, y: 0, w: 8, h: 8, options: { columns: 4, ids: IDS } },
  { id: 'clipboard', type: 'clipboard', x: 8, y: 0, w: 4, h: 8, options: { title: 'Appunti', record: true, paste: false } }] };

const CLIPS = (n) => [
  { id: 6, text: 'https://example.com/docs/getting-started', at: n - 25e3 },
  { id: 5, text: 'git commit -m "Aggiorna la griglia"', at: n - 3 * 60e3 },
  { id: 4, text: 'La riunione è spostata alle 15:30, stessa sala.', at: n - 14 * 60e3 },
  { id: 3, text: 'const total = items.reduce((a, b) => a + b.price, 0);', at: n - 40 * 60e3 },
  { id: 2, text: 'Lista della spesa: latte, pane, uova, caffè, mele e qualcosa per la cena di sabato sera con gli amici', at: n - 2 * 3600e3 },
  { id: 1, text: 'www.example.org/blog/post-42', at: n - 5 * 3600e3 }];

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

/** Opens the panel on one page; `clips` replaces the demo's clipboard (null: the demo's own). */
async function open(page, pages, { clips = null, shortcuts = ALL } = {}) {
  await page.goto('/panel/style.css');
  await page.evaluate(({ pages, shortcuts }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts, pages,
      display: { idleReturnSec: 0, minDwellSec: 0, switchCountdownSec: 0, tabletRows: true, language: 'it' } }));
  }, { pages, shortcuts });
  await page.goto('/panel/');
  await expect(page.locator('body')).not.toHaveClass(/night/);
  await expect(page.locator('.pb-hello')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('body')).not.toHaveClass(/pb-intro/, { timeout: 5_000 });
  await page.evaluate((clips) => {
    const original = window.fetch; window.__runs = []; window.__copies = [];
    window.fetch = (input, init) => {
      const u = new URL(String(input.url || input), location.href);
      if (u.pathname.includes('/api/run/')) window.__runs.push(decodeURIComponent(u.pathname.split('/').pop()) + u.search);
      if (/\/api\/clipboard\/\d+$/.test(u.pathname)) window.__copies.push(+u.pathname.split('/').pop());
      if (clips && u.pathname.endsWith('/api/clipboard')) {
        const n = Date.now(), items = clips === 'empty' ? [] : clips.map((c) => ({ ...c, at: n - c.age }));
        return Promise.resolve(new Response(JSON.stringify({ recording: true, windows: true, items }), { headers: { 'Content-Type': 'application/json' } }));
      }
      if (clips && /\/api\/clipboard\/\d+$/.test(u.pathname)) return Promise.resolve(new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } }));
      return original(input, init);
    };
  }, clips && clips !== 'empty' ? clips.map((c) => ({ id: c.id, text: c.text, age: Date.now() - c.at })) : clips);
}
const snap = (page, name, el) => SHOTS ? (el || page).screenshot({ path: `${SHOTS}/${name}.png` }) : null;
const runs = (page) => page.evaluate(() => window.__runs);

/** Every key sits inside its widget, nothing in a key is clipped, and the keys are at least `min` CSS px. */
async function checkKeys(widget, n, min = 96) {
  const keys = widget.locator('.key');
  await expect(keys).toHaveCount(n);
  const r = await widget.evaluate((w, min) => {
    const box = w.getBoundingClientRect(), bad = [];
    for (const k of w.querySelectorAll('.key')) {
      const b = k.getBoundingClientRect();
      if (b.left < box.left - 0.5 || b.right > box.right + 0.5 || b.top < box.top - 0.5 || b.bottom > box.bottom + 0.5) bad.push('out ' + k.dataset.id);
      if (Math.min(b.width, b.height) < min) bad.push(`small ${k.dataset.id} ${Math.round(b.width)}x${Math.round(b.height)}`);
      for (const c of k.querySelectorAll('.k-icon, .k-label, .k-state')) {
        const e = c.getBoundingClientRect();
        if (!e.width || getComputedStyle(c).display === 'none') continue;
        if (e.left < b.left - 0.5 || e.right > b.right + 0.5 || e.top < b.top - 0.5 || e.bottom > b.bottom + 0.5) bad.push('clipped ' + k.dataset.id + ' ' + c.className);
      }
    }
    // the icons of the keys in one row line up, with or without a state label under the name
    const rows = new Map();
    for (const k of w.querySelectorAll('.key')) {
      const top = Math.round(k.getBoundingClientRect().top), ic = k.querySelector('.k-icon').getBoundingClientRect().top;
      if (rows.has(top) && Math.abs(rows.get(top) - ic) > 1) bad.push('misaligned ' + k.dataset.id);
      rows.set(top, ic);
    }
    return { bad, overflow: w.scrollHeight > w.clientHeight + 1 || w.scrollWidth > w.clientWidth + 1 };
  }, min);
  expect(r.bad).toEqual([]);
  expect(r.overflow).toBe(false);
}

test('the deck page: nine keys in an even 3 x 3 grid of large tiles, and the clipboard beside it', async ({ page }) => {
  await open(page, [DECK], { clips: CLIPS(Date.now()) });
  const sc = page.locator('.w-shortcuts');
  await checkKeys(sc, 9, 150);
  // 3 x 3: three distinct columns and rows, no empty cell
  const pos = await sc.locator('.key').evaluateAll((ks) => ks.map((k) => { const b = k.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top)]; }));
  expect(new Set(pos.map((p) => p[0])).size).toBe(3);
  expect(new Set(pos.map((p) => p[1])).size).toBe(3);
  await expect(page.locator('.w-clipboard .cb-row')).toHaveCount(6);
  await page.waitForTimeout(400);
  await snap(page, 'deck-after');
});

test('a tap runs the key on the computer, and the key gives way under the finger', async ({ page }) => {
  await open(page, [DECK]);
  const key = page.locator('.w-shortcuts .key[data-id="spotify"]');
  await key.click();
  await key.locator('xpath=..').locator('[data-id="warp"]').click();
  await expect.poll(() => runs(page)).toEqual(['spotify', 'warp']);
  // pressed: it scales to .96 (transform only, no layout change)
  const b = await key.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await expect.poll(() => key.evaluate((e) => getComputedStyle(e).transform)).toMatch(/matrix\(0\.96/);
  await page.waitForTimeout(150);
  await snap(page, 'press', key.locator('xpath=..'));
  await page.mouse.up();
  await expect.poll(() => key.evaluate((e) => getComputedStyle(e).transform)).toBe('none');
});

test('a toggle key shows whether it is on: a lit ring in its colour and an "on" label', async ({ page }) => {
  await open(page, [DECK]);
  const dnd = page.locator('.w-shortcuts .key[data-id="dnd"]');
  await expect(dnd).not.toHaveClass(/\bon\b/);
  const off = await dnd.locator('.k-state').textContent();
  await dnd.click();
  await expect.poll(() => runs(page)).toEqual(['dnd']);
  await expect(dnd).toHaveClass(/\bon\b/);
  const on = await dnd.locator('.k-state').textContent();
  expect(on).not.toBe(off);
  expect(on.trim().length).toBeGreaterThan(0);
  // the ring is the key's own colour (#6366f1)
  expect(await dnd.evaluate((e) => getComputedStyle(e).boxShadow)).toContain('99, 102, 241');
  await page.waitForTimeout(1100); // after the run's ok flash
  await snap(page, 'toggle-on', page.locator('.w-shortcuts'));
  await dnd.click();
  await expect(dnd).not.toHaveClass(/\bon\b/);
  await expect(dnd.locator('.k-state')).toHaveText(off);
});

test('a long press still runs the long-press shortcut', async ({ page }) => {
  const keys = [{ ...KEYS[0], longPress: 'lock' }, ...KEYS.slice(1)];
  await open(page, [DECK], { shortcuts: keys });
  const key = page.locator('.w-shortcuts .key[data-id="warp"]');
  const b = await key.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect.poll(() => runs(page)).toEqual(['warp?hold=true']);
});

for (const [w, h] of [[6, 4], [12, 3], [4, 4]]) {
  for (const n of [4, 6, 9, 12]) {
    test(`shortcuts at w${w} h${h} with ${n} keys fit without overflow`, async ({ page }) => {
      const ids = ALL.slice(0, n).map((k) => k.id);
      await open(page, [{ id: 'p', title: 'Keys', widgets: [{ id: 's', type: 'shortcuts', x: 0, y: 0, w, h, options: { columns: 4, ids } }] }]);
      const sc = page.locator('.w-shortcuts');
      // small widgets with many keys cannot hold 96 px tiles; they still fit and stay finger-sized
      const area = await sc.evaluate((e) => e.clientWidth * e.clientHeight);
      await checkKeys(sc, n, area / n > 140 * 140 ? 96 : 56);
      if (n === 12 || (w === 4 && n === 4)) await snap(page, `grid-w${w}h${h}-n${n}`, sc);
    });
  }
}

test('the clipboard: type hints, copy on tap with feedback, and a clean empty state', async ({ page }) => {
  await open(page, [DECK], { clips: CLIPS(Date.now()) });
  const rows = page.locator('.w-clipboard .cb-row');
  await expect(rows).toHaveCount(6);
  expect(await rows.evaluateAll((rs) => rs.map((r) => r.dataset.kind))).toEqual(['link', 'code', 'text', 'code', 'text', 'link']);
  // no row is wider than the card
  expect(await page.locator('.w-clipboard').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  await rows.nth(1).click();
  await expect.poll(() => page.evaluate(() => window.__copies)).toEqual([5]);
  await expect(rows.nth(1)).toHaveClass(/\bdone\b/);
  await page.waitForTimeout(400);
  await snap(page, 'clipboard-full', page.locator('.w-clipboard'));
  await expect(rows.nth(1)).not.toHaveClass(/\bdone\b/, { timeout: 3000 });
});

test('the clipboard when nothing was copied yet', async ({ page }) => {
  await open(page, [DECK], { clips: 'empty' });
  const empty = page.locator('.w-clipboard .cb-empty');
  await expect(empty).toBeVisible({ timeout: 5000 });
  await expect(empty).toContainText(/\S/);
  await page.waitForTimeout(300);
  await snap(page, 'clipboard-empty', page.locator('.w-clipboard'));
  await snap(page, 'deck-empty-clipboard');
});
