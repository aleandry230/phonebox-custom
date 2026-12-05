// custom: agenda & next up. Both calendar cards at the sizes they are placed at (2x1 to 6x6), in each state: no calendar
// set up, nothing coming, an event later, one starting within five minutes and one running. Nothing may stick out of a
// card, and the countdown, the "now" tint and the empty hints must read right, in Italian. Made-up events only.
// AGENDA_SHOTS=<dir> also saves a screenshot of each case there.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'it-IT', timezoneId: 'Europe/Rome' });
const SHOTS = process.env.AGENDA_SHOTS;
const NOW = Date.parse('2026-12-07T10:00:00+01:00'); // a Monday, 10:00 in Rome
const M = 60e3;

const ev = (title, startMin, mins, calendar, color, location, allDay = false) =>
  ({ title, start: NOW + startMin * M, end: NOW + (startMin + mins) * M, allDay, location, calendar, color });
const WORK = ['Lavoro', '#60a5fa'], HOME = ['Personale', '#f472b6'], GYM = ['Palestra', '#34d399'];
const later = [
  ev('Pranzo di squadra', 150, 60, ...HOME, 'Trattoria Il Portico'),
  ev('Allenamento', 480, 60, ...GYM, 'Palestra Centro'),
  ev('Revisione trimestrale del progetto Aurora con il gruppo prodotto', 1440 + 9 * 60 - 600, 90, ...WORK, 'Sala Orione, secondo piano'),
  ev('Dentista', 1440 + 17 * 60 - 600, 45, ...HOME),
  ev('Ferie', 2 * 1440 - 600, 1440, ...HOME, null, true),
  ev('Workshop di design', 2 * 1440 + 14 * 60 - 600, 120, ...WORK, 'https://teams.microsoft.com/l/meetup-join/demo'),
];
const CASES = {
  unset: { updated: NOW, errors: [], events: [] },
  free: { updated: NOW, errors: [], events: [ev('Ieri', -1440, 60, ...WORK)] },
  upcoming: { updated: NOW, errors: [], events: [ev('Revisione design', 47, 45, ...WORK, 'https://meet.google.com/abc-defg-hij'), ...later] },
  soon: { updated: NOW, errors: [], events: [ev('Standup del team', 3, 15, ...WORK, 'https://zoom.us/j/123'), ...later] },
  running: { updated: NOW, errors: [], events: [ev('Revisione design', -20, 45, ...WORK, 'Sala Aurora'), ev('Chiamata con il fornitore', 40, 30, ...WORK, 'https://meet.google.com/xyz'), ...later] },
};

// every size each card is placed at: [type, x, y, w, h]
const LAYOUTS = {
  a: [['agenda', 0, 0, 6, 6], ['nextup', 6, 0, 4, 4], ['agenda', 10, 0, 2, 1], ['agenda', 10, 1, 2, 3], ['nextup', 6, 4, 3, 2], ['agenda', 9, 4, 3, 2]],
  b: [['nextup', 0, 0, 6, 6], ['agenda', 6, 0, 4, 3], ['agenda', 10, 0, 2, 2], ['nextup', 6, 3, 4, 3], ['agenda', 10, 2, 2, 1], ['agenda', 10, 3, 2, 3]],
  c: [['agenda', 0, 0, 4, 4], ['nextup', 4, 0, 4, 3], ['agenda', 8, 0, 4, 1], ['nextup', 8, 1, 4, 2], ['agenda', 8, 3, 4, 3], ['nextup', 4, 3, 4, 3]],
};

async function open(page, layout, cal) {
  await page.clock.setFixedTime(NOW);
  await page.addInitScript(([cfg, c]) => {
    localStorage.setItem('cfg', cfg);
    localStorage.setItem('pb-demo-config', cfg);
    sessionStorage.setItem('pb-wv-dismissed', '1');
    let demo = null;
    const mine = async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/api/calendar')) return new Response(JSON.stringify(c), { headers: { 'content-type': 'application/json' } });
      return (demo || window.__realFetch)(input, init);
    };
    window.__realFetch = window.fetch.bind(window);
    Object.defineProperty(window, 'fetch', { configurable: true, get: () => mine, set: (v) => { demo = v; } });
  }, [JSON.stringify({
    night: { enabled: false }, rules: [], shortcuts: [], display: { tabletRows: true, language: 'it' },
    pages: [{ id: layout, title: layout, widgets: LAYOUTS[layout].map(([type, x, y, w, h], i) => ({ id: 'w' + i, type, x, y, w, h, options: {} })) }],
  }), cal]);
  await page.goto('/panel/');
  await expect(page.locator('.w-agenda').first()).toBeVisible();
  await page.evaluate(async (c) => {
    document.querySelector('.pb-hello')?.remove();
    document.body.classList.remove('pb-intro', 'pb-intro-go');
    const { D, emit } = await import('/panel/main.js');
    D.calendar = c; // the same answer as /api/calendar, without waiting for the next poll
    emit('calendar');
  }, cal);
  await page.waitForTimeout(400);
}

/** Elements that reach outside their card by more than a pixel (what a clipping box cuts off does not show). */
const overflow = (page) => page.locator('.w-agenda, .w-nextup').evaluateAll((cards) => cards.flatMap((card, i) => {
  const c = card.getBoundingClientRect();
  return [...card.querySelectorAll('*')].filter((el) => {
    for (let p = el.parentElement; p && p !== card; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!r.width || !r.height || s.visibility === 'hidden' || s.display === 'none') return false;
    return r.left < c.left - 1 || r.top < c.top - 1 || r.right > c.right + 1 || r.bottom > c.bottom + 1;
  }).map((el) => `${card.className} #${i}: ${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className}`);
}));

for (const layout of Object.keys(LAYOUTS)) {
  for (const [name, cal] of Object.entries(CASES)) {
    test(`${layout}: ${name} fits every card and reads right`, async ({ page }) => {
      await open(page, layout, cal);
      expect(await overflow(page)).toEqual([]);
      const nu = page.locator('.w-nextup'), ag = page.locator('.w-agenda:not(.small)');
      const big = (await ag.count()) > 0;
      if (name === 'unset' || name === 'free') {
        await expect(nu.locator('.nu-title').first()).toHaveText('Nessun impegno');
        await expect(nu.locator('.nu-sub').first()).toHaveText(name === 'unset' ? 'Aggiungi un calendario in Impostazioni › Generale' : 'Il calendario è libero');
        await expect(page.locator('.w-agenda .ag-void-in b').first()).toHaveText('Nessun impegno');
        if (name === 'free') await expect(page.locator('.w-agenda .ag-void-in span').first()).toHaveText('nei prossimi 7 giorni');
      }
      if (name === 'upcoming') {
        await expect(nu.locator('.nu-when').first()).toHaveText('tra 47 min');
        await expect(nu.first()).not.toHaveClass(/soon|now/);
        await expect(nu.locator('.nu-meta').first()).toContainText('Google Meet'); // the link reads as its service
        if (big) {
          await expect(ag.first().locator('.ag-day').first()).toContainText('Oggi');
          await expect(ag.first().locator('.ag-row.next .ag-title')).toHaveText('Revisione design');
        }
      }
      if (name === 'soon') {
        await expect(nu.first()).toHaveClass(/soon/);
        await expect(nu.locator('.nu-when').first()).toHaveText('tra 3 min');
        await expect(nu.locator('.nu-pill').first()).toHaveText('Tra poco');
      }
      if (name === 'running') {
        await expect(nu.first()).toHaveClass(/now/);
        await expect(nu.locator('.nu-when').first()).toHaveText('ancora 25 min');
        await expect(nu.locator('.nu-track').first()).toBeVisible();
        await expect(nu.locator('.nu-meta').first()).toContainText('poi Chiamata con il fornitore');
        if (big) await expect(ag.first().locator('.ag-row.now .ag-title')).toHaveText('Revisione design');
      }
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${layout}-${name}.png`) }); }
    });
  }
}
