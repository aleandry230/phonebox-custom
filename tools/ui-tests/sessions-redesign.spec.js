// The AI sessions widget at the sizes it is used at: the Claude page's strip under the 5-hour hero (12x2) and a tall
// card on its own (8x8). With 0, 1, 3 and 8 sessions, mixed states and long names nothing may stick out of the card,
// and a session that waits for you comes first and stands out.
// SESSIONS_SHOTS=<dir> also saves a 1440x900 screenshot of each case there.
const { test, expect } = require('@playwright/test');
const path = require('path');

test.use({ viewport: { width: 1440, height: 900 }, locale: 'it-IT' });

const LAYOUTS = {
  ai: [{ type: 'quotas', x: 0, y: 0, w: 12, h: 6, options: { layout: 'hero', providers: ['claude'] } },
    { type: 'sessions', x: 0, y: 6, w: 12, h: 2, options: {} }],
  work: [{ type: 'sessions', x: 0, y: 0, w: 8, h: 8, options: {} }],
  // the List option on the strip, and the catalog's default size next to a small one
  other: [{ type: 'sessions', x: 0, y: 0, w: 12, h: 2, options: { layout: 'list' } },
    { type: 'sessions', x: 0, y: 2, w: 7, h: 6, options: {} }, { type: 'sessions', x: 7, y: 2, w: 3, h: 2, options: {} }],
  // more sizes the widget must adapt to: a wider strip, half a strip and a small square
  sizes: [{ type: 'sessions', x: 0, y: 0, w: 12, h: 3, options: {} },
    { type: 'sessions', x: 0, y: 3, w: 6, h: 2, options: {} }, { type: 'sessions', x: 6, y: 3, w: 4, h: 4, options: {} }],
};

const LONG = 'gestionale-magazzino-ricambi-auto-con-un-nome-di-cartella-davvero-molto-lungo';
const CASES = {
  none: [],
  // the agent's real frame (GET /api/work): one busy Claude Code chat, no title, no last tool, nulls everywhere else
  real: [['claude', 'andri', 'busy', 12, { id: 'claude:b568fa9f', name: 'andri-fc', title: null, heartbeat: null, recent: null, turnStartedAt: null,
    totalTokens: null, inputTokens: null, outputTokens: null, cachedInputTokens: null, reasoningTokens: null, lastInputTokens: null, contextWindow: null }]],
  one: [['claude', 'phonebox-custom', 'waiting', 3, { waitingFor: 'permission to run Bash' }]],
  two: [['claude', 'andri', 'busy', 12], ['claude', 'phonebox-custom', 'waiting', 2, { waitingFor: 'approve a file edit' }]],
  three: [['claude', 'api-gateway', 'busy', 4, { lastTool: 'Edit' }], ['claude', 'phonebox-custom', 'waiting', 2, { waitingFor: 'approve a file edit' }],
    ['codex', 'blog-engine', 'idle', 38]],
  many: [['claude', 'api-gateway', 'busy', 4, { lastTool: 'Bash' }], ['claude', 'docs-site', 'waiting', 2, { waitingFor: 'approve a file edit' }],
    ['codex', LONG, 'busy', 11], ['claude', 'infra', 'shell', 1], ['claude', 'blog-engine', 'idle', 38],
    ['claude', 'design-system', 'idle', 125, { title: 'Rifare il widget delle sessioni con un titolo lunghissimo che non entra' }],
    ['cursor', 'fueltrack', 'waiting', 9, { waitingFor: 'permission' }], ['grok', 'desk-widget', 'completed', 22, { outcome: 'completed' }]],
};

async function open(page, layout) {
  await page.addInitScript((cfg) => {
    localStorage.setItem('cfg', cfg);
    localStorage.setItem('pb-demo-config', cfg);
    sessionStorage.setItem('pb-wv-dismissed', '1');
  }, JSON.stringify({
    night: { enabled: false }, rules: [], shortcuts: [], display: { tabletRows: true, accent: '#2dd4bf', language: 'it', idleReturnSec: 0 },
    pages: [{ id: layout, title: layout, widgets: LAYOUTS[layout].map((w, i) => ({ id: 'w' + i, ...w })) }],
  }));
  await page.goto('/panel/');
  await expect(page.locator('.w-sessions').first()).toBeVisible();
  await page.evaluate(() => {
    window.onAppPause(true); // the demo's own feed stays out of it
    document.querySelector('.pb-hello')?.remove(); // the greeting when the app opens
    document.body.classList.remove('pb-intro', 'pb-intro-go');
  });
}

const feed = (page, rows) => page.evaluate(async (rows) => {
  const { D, emit, agentClock } = await import('/panel/main.js');
  const n = agentClock();
  const reset = n + 2.3 * 3600e3;
  D.quotas = { providers: [{ id: 'claude', name: 'Claude', plan: 'Max 5x', updatedAt: n - 60e3, limits: [
    { label: '5-hour session', percent: 38, resetsAt: reset, windowSec: 18000 },
    { label: 'Weekly', percent: 22, resetsAt: n + 3.1 * 86400e3, windowSec: 604800 },
    { label: 'Weekly (Opus)', percent: 9, resetsAt: n + 3.1 * 86400e3, windowSec: 604800 }] }] };
  emit('quotas');
  D.work = {
    sessions: rows.map(([tool, project, status, mins, extra], i) => ({ id: tool + ':' + i, tool, project, name: project, status, waitingFor: null,
      since: n - mins * 60e3, startedAt: n - (mins + 50) * 60e3, outcome: null, model: null, effort: null, lastTool: null, pid: 100 + i, ...extra })),
    github: { user: null, notifications: 0, reviewRequests: [], myPrs: [], error: null },
  };
  emit('work');
}, rows);

/** Elements of the sessions card that reach outside it, or outside their own tile, by more than a pixel. */
const overflow = (page) => page.locator('.w-sessions').evaluateAll((cards) => cards.flatMap((card) => {
  const c = card.getBoundingClientRect();
  const list = card.querySelector('.s-list').getBoundingClientRect();
  return [...card.querySelectorAll('*')].filter((el) => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden') return false;
    const tile = el.closest('.sess');
    // inside the scrolling list a tile may sit below the fold, but never wider than the list or out of its tile
    const box = tile && tile !== el ? tile.getBoundingClientRect() : el.closest('.s-list') && el !== card.querySelector('.s-list') ? { ...list.toJSON(), top: -1e9, bottom: 1e9 } : c;
    return r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1;
  }).map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
}));

/** Parts of a tile drawn on top of each other: the glyph, the state, the name, the detail lines and the time each need their own place. */
const collisions = (page) => page.locator('button.sess').evaluateAll((tiles) => tiles.flatMap((tile, i) => {
  const parts = [...tile.querySelectorAll('.tl, .st, .sess-word, .nm, .sess-meta, .ds')]
    .map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ el, r }) => r.width && r.height && (el.classList.contains('st') || el.textContent.trim()));
  const out = [];
  for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) {
    const p = parts[a].r, q = parts[b].r;
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`tile ${i}: ${parts[a].el.className} × ${parts[b].el.className}`);
  }
  return out;
}));

for (const layout of Object.keys(LAYOUTS)) {
  for (const [name, rows] of Object.entries(CASES)) {
    test(`${layout}: ${name} fits the card`, async ({ page }) => {
      await open(page, layout);
      await feed(page, rows);
      await expect(page.locator('button.sess')).toHaveCount(rows.length * LAYOUTS[layout].filter((w) => w.type === 'sessions').length);
      if (!rows.length) await expect(page.locator('.w-sessions .empty').first()).toBeVisible();
      await page.waitForTimeout(300);
      if (process.env.SESSIONS_SHOTS) await page.screenshot({ path: path.join(process.env.SESSIONS_SHOTS, `${layout}-${name}.png`) });
      expect(await overflow(page)).toEqual([]);
      expect(await collisions(page)).toEqual([]);
      // nothing pushes the card past its own height: the list scrolls instead
      const grow = await page.locator('.w-sessions').evaluateAll((els) => Math.max(...els.map((e) => e.scrollHeight - e.clientHeight)));
      expect(grow).toBeLessThanOrEqual(1);
      if (rows.some((r) => r[2] === 'waiting')) {
        // a session that needs you is first, and its tile is visibly marked
        await expect(page.locator('button.sess').first()).toHaveClass(/waiting/);
        const bg = await page.locator('button.sess.waiting').first().evaluate((e) => getComputedStyle(e).backgroundColor);
        const idle = (await page.locator('button.sess:not(.waiting)').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor)))[0] ?? null;
        expect(bg).not.toBe(idle);
      }
    });
  }
}

test('a tap on a session still opens its details', async ({ page }) => {
  await open(page, 'ai');
  await feed(page, CASES.three);
  await page.locator('button.sess').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
