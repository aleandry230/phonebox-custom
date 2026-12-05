// custom: github widgets. The GitHub card and the GitHub stars card at the sizes they are placed at on the tablet
// (2x1 up to 6x6, and wide strips), in each state: pull requests and notifications, long names, all clear, not signed
// in, waiting for the first answer; stars for many repositories, two, one, none. Nothing may stick out of a card, no
// row may be cut, and the counts must match the data. All names are made up.
// GH_SHOTS=<dir> also saves a 1440x900 screenshot of each case there.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.use({ viewport: { width: 1440, height: 900 }, locale: 'it-IT' });
const SHOTS = process.env.GH_SHOTS;

// every size on one page: 6x6, 4x4, 3x2, 2x2, 2x1 and two wide strips (6x2)
const SIZES = [[0, 0, 6, 6], [6, 0, 4, 4], [10, 0, 2, 1], [10, 1, 2, 2], [6, 4, 3, 2], [9, 4, 3, 2], [0, 6, 6, 2], [6, 6, 6, 2]];

async function open(page, type, options, sizes = SIZES) {
  await page.addInitScript((cfg) => {
    localStorage.setItem('cfg', cfg);
    localStorage.setItem('pb-demo-config', cfg);
    sessionStorage.setItem('pb-wv-dismissed', '1');
  }, JSON.stringify({
    night: { enabled: false }, rules: [], shortcuts: [], display: { tabletRows: true, accent: '#2dd4bf', language: 'it', idleReturnSec: 0 },
    pages: [{ id: 'gh', title: 'GitHub', widgets: sizes.map(([x, y, w, h], i) => ({ id: 'w' + i, type, x, y, w, h, options })) }],
  }));
  await page.goto('/panel/');
  await expect(page.locator('.w-' + type).first()).toBeVisible();
  await page.evaluate(() => {
    window.onAppPause(true); // the demo's own feed stays out of it
    document.querySelector('.pb-hello')?.remove();
    document.body.classList.remove('pb-intro', 'pb-intro-go');
  });
}

const feed = (page, github) => page.evaluate(async (github) => {
  const { D, emit } = await import('/panel/main.js');
  D.work = { sessions: [], ...(github ? { github } : {}) };
  emit('work');
}, github);

/** Elements that reach outside their card, or rows that reach outside their list, by more than a pixel. */
const broken = (page, sel) => page.locator(sel).evaluateAll((cards) => cards.flatMap((card, i) => {
  const c = card.getBoundingClientRect();
  const out = [];
  for (const el of card.querySelectorAll('*')) {
    let clipped = false; // what an ellipsis box cuts off doesn't show
    for (let p = el.parentElement; p && p !== card; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') { clipped = true; break; }
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (clipped || !r.width || !r.height || s.visibility === 'hidden') continue;
    if (r.left < c.left - 1 || r.top < c.top - 1 || r.right > c.right + 1 || r.bottom > c.bottom + 1) out.push(`card ${i}: ${el.tagName.toLowerCase()}.${el.className}`);
  }
  // a row that shows must show whole, inside the box that clips it
  for (const row of card.querySelectorAll('.gh-pr, .gs-row')) {
    const r = row.getBoundingClientRect(), box = row.closest('.gh-body, .gs-list').getBoundingClientRect();
    if (row.offsetParent && r.height && (r.bottom > box.bottom + 1 || r.top < box.top - 1 || r.bottom > c.bottom + 1)) out.push(`card ${i}: cut row ${row.textContent.slice(0, 30)}`);
  }
  return out;
}));

const shot = async (page, name) => {
  await page.waitForTimeout(300);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png') }); }
};

const N = Date.now();
const pr = (repo, number, title, ci, review, draft, author, mins = 30) =>
  ({ repo, number, title, author: author || null, draft: !!draft, review: review || null, ci: ci || null, updated: N - mins * 60e3 });
const FULL = { user: 'lunadev', notifications: 7, error: null, updatedAt: N,
  reviewRequests: [pr('nimbus/tidepool', 412, 'Rate limiter for public endpoints', null, null, false, 'kestrel', 50),
    pr('nimbus/harbor-web', 1288, 'Dark mode for the dashboard', null, null, false, 'marlow', 200)],
  myPrs: [pr('nimbus/tidepool', 409, 'Cache user sessions in Redis', 'SUCCESS', 'APPROVED', false, null, 90),
    pr('nimbus/harbor-web', 1281, 'Faster image uploads', 'PENDING', null, false, null, 12),
    pr('nimbus/cli', 53, 'New "deploy" command', 'FAILURE', 'CHANGES_REQUESTED', false, null, 400),
    pr('nimbus/docs', 210, 'Getting started rewrite', null, null, true, null, 2900)],
  notificationItems: [
    { repo: 'nimbus/harbor-web', title: 'Dark mode for the dashboard', type: 'PullRequest', reason: 'review_requested', number: 1288, updated: N - 4 * 60e3 },
    { repo: 'nimbus/tidepool', title: 'Deploy failed on main', type: 'CheckSuite', reason: 'ci_activity', number: 0, updated: N - 20 * 60e3 },
    { repo: 'nimbus/cli', title: 'Crash when the config file is empty', type: 'Issue', reason: 'mention', number: 61, updated: N - 180 * 60e3 }] };
const LONGNAME = 'an-organisation-with-a-long-name/a-repository-name-that-goes-on-and-on-forever';
const LONG = { ...FULL, user: 'someone-with-a-remarkably-long-github-handle', notifications: 64,
  reviewRequests: [pr(LONGNAME, 98765, 'A pull request title that is far too long to ever fit on one line of any widget, even a wide one', null, null, false, 'a-reviewer-with-a-long-name'),
    ...Array.from({ length: 7 }, (_, i) => pr('nimbus/tidepool', 500 + i, 'Review number ' + (i + 1), null, null, false, 'kestrel', 10 * i))],
  myPrs: Array.from({ length: 8 }, (_, i) => pr('nimbus/harbor-web', 1300 + i, 'My change number ' + (i + 1) + ' with some words', ['SUCCESS', 'PENDING', 'FAILURE', null][i % 4], i % 3 ? null : 'CHANGES_REQUESTED', i === 5)) };
const CASES = {
  full: { data: FULL, options: { notifications: true }, state: 'list' },
  'no-notes': { data: FULL, options: {}, state: 'list' },
  long: { data: LONG, options: { notifications: true }, state: 'list' },
  calm: { data: { user: 'lunadev', notifications: 0, error: null, reviewRequests: [], myPrs: [], notificationItems: [] }, options: {}, state: 'calm' },
  clear: { data: { user: 'lunadev', notifications: 5, error: null, reviewRequests: [], myPrs: [], notificationItems: [] }, options: {}, state: 'clear' },
  setup: { data: { user: null, notifications: 0, error: 'gh: To get started with GitHub CLI, please run: gh auth login', reviewRequests: [], myPrs: [] }, options: {}, state: 'setup' },
  wait: { data: null, options: {}, state: 'wait' },
};

for (const [name, c] of Object.entries(CASES)) {
  test(`github: ${name} fits every size`, async ({ page }) => {
    await open(page, 'github', c.options);
    await feed(page, c.data);
    const cards = page.locator('.w-github');
    await expect(cards).toHaveCount(SIZES.length);
    for (let i = 0; i < SIZES.length; i++) await expect(cards.nth(i)).toHaveClass(new RegExp('gh-st-' + c.state));
    if (c.state === 'list') {
      const big = cards.first();
      await expect(big.locator('.gh-s-rev .gh-n')).toHaveText(String(c.data.reviewRequests.length));
      await expect(big.locator('.gh-s-mine .gh-n')).toHaveText(String(c.data.myPrs.length));
      await expect(big.locator('.gh-s-note .gh-n')).toHaveText(c.data.notifications >= 50 ? '50+' : String(c.data.notifications));
      await expect(big.locator('.gh-s-rev .gh-k')).toHaveText('Da revisionare');
      // the big card and the wide strips show rows, the small ones only the counts
      for (const i of [0, 1, 6]) await expect(cards.nth(i).locator('.gh-pr:visible').first()).toBeVisible();
      for (const i of [2, 3, 4]) await expect(cards.nth(i).locator('.gh-pr:visible')).toHaveCount(0);
      await expect(cards.nth(2).locator('.gh-stat:visible')).toHaveCount(1); // 2x1: the one number
    }
    if (name === 'full') {
      const big = cards.first();
      await expect(big.locator('.gh-pr', { hasText: 'cli#53' }).locator('.rv')).toHaveText('Modifiche richieste');
      await expect(big.locator('.gh-pr', { hasText: 'tidepool#409' }).locator('.ci')).toHaveClass(/SUCCESS/);
      await expect(big.locator('.gh-s-mine')).toHaveClass(/fail/);
    }
    if (c.state === 'calm' || c.state === 'clear') await expect(cards.first().locator('.gh-calm-t')).toHaveText('Tutto in ordine');
    if (c.state === 'setup') {
      await expect(cards.first().locator('.gh-calm-t')).toHaveText('Accedi a GitHub sul computer');
      await expect(cards.first().locator('.gh-cmd')).toHaveText('gh auth login');
      await expect(page.locator('.w-github .gh-err:visible')).toHaveCount(0);
    }
    await shot(page, `github-${name}`);
    expect(await broken(page, '.w-github')).toEqual([]);
  });
}

test('github: a wide 12x3 strip puts each list in a column', async ({ page }) => {
  await open(page, 'github', { notifications: true }, [[0, 0, 12, 3], [0, 3, 12, 2], [0, 5, 4, 3], [4, 5, 5, 3], [9, 5, 3, 3]]);
  await feed(page, FULL);
  const wide = page.locator('.w-github').first();
  await expect(wide.locator('.gh-body')).toHaveClass(/gh-cols/);
  const tops = await wide.locator('.gh-group').evaluateAll((gs) => gs.filter((g) => g.offsetParent).map((g) => Math.round(g.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  await shot(page, 'github-wide');
  expect(await broken(page, '.w-github')).toEqual([]);
});

// stars: the demo makes the counts up from the names (a name with "new" has no earlier count, "missing" is not found)
const STARS = {
  many: ['nimbus/tidepool', 'nimbus/harbor-web', 'lunadev/dotfiles', 'kestrel/fieldnotes', 'marlow/brand-new-thing', 'nimbus/missing-repo'],
  two: ['nimbus/tidepool', 'lunadev/dotfiles'],
  solo: ['nimbus/tidepool'],
  long: [LONGNAME, 'nimbus/tidepool', 'x/' + 'y'.repeat(90)],
  none: [],
};
for (const [name, repos] of Object.entries(STARS)) {
  test(`stars: ${name} fits every size`, async ({ page }) => {
    await open(page, 'github-stars', { repos });
    const cards = page.locator('.w-github-stars');
    await expect(cards).toHaveCount(SIZES.length);
    if (!repos.length) await expect(cards.first().locator('.empty')).toBeVisible();
    else await expect(cards.first().locator('.gs-count').first()).toBeVisible();
    if (name === 'many' || name === 'two') {
      await expect(cards.first().locator('.gs-hero')).toBeVisible();
      await expect(cards.first().locator('.gs-top')).toHaveCount(1);
      await expect(cards.nth(2).locator('.gs-mini')).toBeVisible(); // 2x1: the total in the title line
      const sum = await cards.first().locator('.gs-row .gs-count').allTextContents();
      const total = sum.reduce((a, s) => a + Number(s.replace(/\D/g, '')), 0);
      expect(Number((await cards.first().locator('.gs-total b').textContent()).replace(/\D/g, ''))).toBe(total);
    }
    if (name === 'solo') await expect(cards.first().locator('.gs-solo .gs-count')).toBeVisible();
    await shot(page, `stars-${name}`);
    expect(await broken(page, '.w-github-stars')).toEqual([]);
  });
}
