const { test, expect } = require('@playwright/test');

// custom: claude console. The sessions come from the work frames, the conversation from /work/conversation and the
// requests from the panel's approvals list; all three are stubbed here with made-up projects, and the answers go to the
// demo's own in-page agent (never a real one). CC_SHOTS=<folder> also saves screenshots of each state.
const SHOTS = process.env.CC_SHOTS || '';
const now = Date.now();
const SESSIONS = [
  { id: 'claude:a1', tool: 'claude', name: 'orbit-api', project: 'orbit-api', status: 'busy', since: now - 40e3, startedAt: now - 3600e3 },
  { id: 'claude:b2', tool: 'claude', name: 'lantern-web', project: 'lantern-web', status: 'idle', since: now - 25 * 60e3, startedAt: now - 7200e3 },
  { id: 'claude:c3', tool: 'claude', name: 'tidepool', project: 'tidepool', status: 'idle', since: now - 2 * 3600e3, startedAt: now - 9000e3 },
  { id: 'codex:x9', tool: 'codex', name: 'other', project: 'other', status: 'busy', since: now - 10e3, startedAt: now - 600e3 },
];
const CONV = {
  enabled: true,
  messages: [
    { role: 'user', text: 'The upload retries never give up on a 401. Can you fix it and add a test?', at: now - 9 * 60e3 },
    { role: 'assistant', text: 'Found it: `retryUpload` treats every error as retryable.\n\n**Plan**\n- stop on 401 and 403\n- keep the backoff for 5xx\n- add a test for each case', at: now - 8 * 60e3 },
    { role: 'assistant', text: 'Here is the change:\n\n```ts\nif (err.status === 401 || err.status === 403) throw err;\nawait sleep(backoff(attempt));\n```\nRunning the tests now.', at: now - 5 * 60e3 },
  ],
  steps: [
    { tool: 'Read', detail: 'upload.ts', at: now - 8.5 * 60e3, running: false },
    { tool: 'Edit', detail: 'upload.ts', at: now - 6 * 60e3, running: false, output: 'Applied 1 edit to src/upload.ts\n  + if (err.status === 401 || err.status === 403) throw err;' },
    { tool: 'Bash', detail: 'npm', at: now - 4 * 60e3, running: true },
  ],
};

async function open(page, { lang = 'en', sessions = SESSIONS, conv = CONV, viewport = { width: 1440, height: 900 } } = {}) {
  await page.setViewportSize(viewport);
  await page.goto('/panel/style.css');
  await page.evaluate(({ lang }) => {
    localStorage.clear();
    localStorage.setItem('pb-lang', lang);
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { language: lang },
      pages: [{ id: 'cc', title: 'Claude', enabled: true, widgets: [{ id: 'cc', type: 'claude-console', x: 0, y: 0, w: 12, h: 6, options: {} }] }] }));
  }, { lang });
  await page.goto('/panel/');
  await expect(page.locator('.w-claude-console')).toBeVisible();
  await page.evaluate(async ({ sessions, conv }) => {
    window.__cc = { sessions, conv, posted: [] };
    const real = window.fetch;
    const json = (body) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
    window.fetch = (url, init) => {
      const u = new URL(String(url), location.href);
      if (u.pathname.endsWith('/work/conversation')) return Promise.resolve(json(window.__cc.conv));
      if (u.pathname.endsWith('/api/work')) return Promise.resolve(json({ sessions: window.__cc.sessions, github: { user: null, notifications: 0, reviewRequests: [], myPrs: [], error: null } }));
      if (u.pathname.includes('/approvals/') && init?.method === 'POST') window.__cc.posted.push(u.searchParams.toString());
      return real(url, init);
    };
    const { D, emit } = await import('/panel/main.js');
    D.work = { sessions, github: { user: null, notifications: 0, reviewRequests: [], myPrs: [], error: null } };
    emit('work');
  }, { sessions, conv });
}
const ask = (page, card) => page.evaluate((c) => window.PhoneBoxDemo.ask(c), { session: 'a1', project: 'orbit-api', ...card });
const posted = (page) => page.evaluate(() => window.__cc.posted);
const shot = async (page, name) => {
  if (!SHOTS) return;
  // the opening greeting covers the panel for its first seconds
  await expect(page.locator('.pb-hello')).toHaveCount(0, { timeout: 15000 });
  await expect(page.locator('body')).not.toHaveClass(/pb-intro/, { timeout: 5000 });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const PERMISSION = { kind: 'permission', tool: 'Run a command', detail: 'npm test -- --run src/upload.test.ts', description: 'Run the upload tests' };
const QUESTION = { kind: 'question', tool: 'Claude asks', detail: 'Should a 429 response be retried as well?',
  options: [{ value: 'yes', label: 'Yes, with backoff', description: 'Treat it like a 5xx' }, { value: 'no', label: 'No, fail at once', description: 'The caller decides' },
    { value: 'header', label: 'Follow Retry-After', description: 'Wait as long as the server asks' }] };
const REPLY = { kind: 'question', reply: true, custom: true, tool: 'Claude finished: reply', detail: 'All 14 tests pass. Anything else?' };

test('lists the Claude Code sessions and renders the conversation like a calm log', async ({ page }) => {
  await open(page);
  const cc = page.locator('.w-claude-console');
  await expect(cc.locator('.cc-sess')).toHaveCount(3); // the Codex row is not a Claude Code session
  await expect(cc.locator('.cc-sess').first()).toContainText('orbit-api');
  await expect(cc.locator('.cc-sess').first()).toHaveClass(/st-busy/);
  await expect(cc.locator('.cc-user')).toContainText('never give up on a 401');
  await expect(cc.locator('.cc-claude code').first()).toHaveText('retryUpload');
  await expect(cc.locator('.cc-claude b', { hasText: 'Plan' })).toBeVisible();
  await expect(cc.locator('.cc-claude li')).toHaveCount(3);
  await expect(cc.locator('.cc-code')).toContainText('throw err;');
  await expect(cc.locator('.cc-step')).toHaveCount(3);
  await expect(cc.locator('.cc-step.run')).toContainText('Bash');
  await expect(cc.locator('.cc-step.run')).toContainText('npm');
  // a step with output opens on a tap
  const edit = cc.locator('button.cc-step', { hasText: 'Edit' });
  await expect(cc.locator('.cc-step-o')).toBeHidden();
  await edit.click();
  await expect(cc.locator('.cc-step-o')).toBeVisible();
  await expect(cc.locator('.cc-dock')).toContainText('No requests');
  await shot(page, '1-working');
  await cc.locator('.cc-sess', { hasText: 'lantern-web' }).click();
  await expect(cc.locator('.cc-name')).toHaveText('lantern-web');
});

test('a permission request is answered from the dock, and the full-screen card steps aside', async ({ page }) => {
  await open(page);
  await ask(page, PERMISSION);
  const cc = page.locator('.w-claude-console');
  const dock = cc.locator('.cc-dock');
  await expect(dock).toContainText('Run a command');
  await expect(dock.locator('.cc-detail')).toHaveText(PERMISSION.detail);
  await expect(cc.locator('.cc-sess').first()).toHaveClass(/st-ask/);
  await expect(page.locator('#approval')).toBeHidden();
  await dock.getByRole('button', { name: 'Approve' }).click();
  await expect(dock).toContainText('No requests');
  expect(await posted(page)).toEqual(['decision=allow']);
});

test('a high-risk request needs a second tap, and Deny goes at once', async ({ page }) => {
  await open(page);
  await ask(page, { ...PERMISSION, highRisk: true });
  const dock = page.locator('.w-claude-console .cc-dock');
  await expect(dock.locator('.cc-risk')).toBeVisible();
  await dock.getByRole('button', { name: 'Approve' }).click();
  await expect(dock.locator('.cc-btn.armed')).toHaveText('Tap again to confirm');
  expect(await posted(page)).toEqual([]);
  await dock.getByRole('button', { name: 'Deny' }).click();
  await expect(dock).toContainText('No requests');
  expect(await posted(page)).toEqual(['decision=deny']);
});

test('a question shows its choices as large buttons', async ({ page }) => {
  await open(page);
  await ask(page, QUESTION);
  const dock = page.locator('.w-claude-console .cc-dock');
  await expect(dock.locator('.cc-btn.option')).toHaveCount(3);
  await expect(page.locator('#approval')).toBeHidden();
  await dock.locator('.cc-btn.option', { hasText: 'Follow Retry-After' }).click();
  await expect(dock).toContainText('No requests');
  expect(await posted(page)).toEqual(['decision=answer&value=header']);
  // a long question folds to its first lines, and a typed answer goes as it was written
  await ask(page, { ...QUESTION, custom: true, detail: 'Which of these should the client retry?\n'.repeat(8) });
  await expect(dock.getByRole('button', { name: 'Show more' })).toBeVisible();
  await expect(dock).not.toContainText('null');
  await dock.locator('.cc-input').fill('only idempotent requests');
  await dock.getByRole('button', { name: 'Send' }).click();
  await expect(dock).toContainText('No requests');
  expect(await posted(page)).toEqual(['decision=answer&value=header', 'decision=answer&value=only+idempotent+requests']);
});

test('a finished turn takes a quick reply or a typed one', async ({ page }) => {
  await open(page);
  await ask(page, REPLY);
  const dock = page.locator('.w-claude-console .cc-dock');
  await dock.getByRole('button', { name: 'continue' }).click();
  await expect(dock).toContainText('No requests');
  await ask(page, REPLY);
  await dock.locator('.cc-input').fill('now update the changelog');
  await dock.locator('.cc-input').press('Enter');
  await expect(dock).toContainText('No requests');
  expect(await posted(page)).toEqual(['decision=answer&value=continue', 'decision=answer&value=now+update+the+changelog']);
});

test('a request of another agent keeps the panel card', async ({ page }) => {
  await open(page);
  await ask(page, { ...PERMISSION, source: 'Codex', session: 'x9' });
  await expect(page.locator('#approval')).toBeVisible();
  await expect(page.locator('.w-claude-console .cc-dock')).toContainText('No requests');
});

test('says what to turn on: conversation sharing off, a session waiting in the terminal, no sessions', async ({ page }) => {
  await open(page, { conv: { enabled: false }, sessions: [{ ...SESSIONS[0], status: 'waiting' }, SESSIONS[1]] });
  const cc = page.locator('.w-claude-console');
  await expect(cc.locator('.cc-note')).toContainText('The conversation is not shared');
  await expect(cc.locator('.cc-note')).toContainText('Show the conversation on the phone');
  await expect(cc.locator('.cc-dock.terminal')).toContainText('Ask on the phone');
  await page.evaluate(async () => {
    const { D, emit } = await import('/panel/main.js');
    window.__cc.sessions = [];
    D.work = { sessions: [], github: {} };
    emit('work');
  });
  await expect(cc.locator('.cc-empty')).toContainText('No Claude Code sessions');
});

test('scrolled up, new messages show a pill that goes back to the end', async ({ page }) => {
  await open(page, { viewport: { width: 1440, height: 600 } });
  const log = page.locator('.w-claude-console .cc-log');
  await expect(log.locator('.cc-msg')).toHaveCount(3);
  await log.evaluate((el) => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
  await page.evaluate((at) => {
    const c = window.__cc.conv;
    window.__cc.conv = { ...c, messages: [...c.messages, { role: 'assistant', text: 'All tests pass.\n'.repeat(12), at }] };
  }, now);
  await expect(page.locator('.cc-pill')).toBeVisible({ timeout: 8000 });
  await page.locator('.cc-pill').click();
  await expect(page.locator('.cc-pill')).toBeHidden();
  expect(await log.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(40);
});

// Screenshots of each state in Italian at the tablet's size (only with CC_SHOTS).
test('screenshots', async ({ page }) => {
  test.skip(!SHOTS, 'set CC_SHOTS to a folder');
  test.setTimeout(120_000);
  await open(page, { lang: 'it' });
  await shot(page, 'it-1-working');
  const card = (c) => ask(page, c);
  const clear = () => page.evaluate(async () => {
    const { api, approvals, loadApprovals } = await import('/panel/main.js');
    for (const a of [...approvals]) await api(`/approvals/${a.id}?decision=deny`, 'POST').catch(() => {});
    await loadApprovals();
  });
  await card(PERMISSION);
  await expect(page.locator('.cc-dock.ask')).toBeVisible();
  await shot(page, 'it-2-permission');
  await clear();
  await card(QUESTION);
  await expect(page.locator('.cc-dock.question')).toBeVisible();
  await shot(page, 'it-3-question');
  await clear();
  await card(REPLY);
  await expect(page.locator('.cc-dock.reply')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 520 });
  await page.locator('.cc-input').click();
  await page.locator('.cc-input').fill('aggiorna anche il changelog');
  await page.waitForTimeout(400);
  await shot(page, 'it-4-reply-keyboard');
  await clear();
  await open(page, { lang: 'it', conv: { enabled: false }, sessions: [{ ...SESSIONS[0], status: 'waiting' }, SESSIONS[1], SESSIONS[2]] });
  await expect(page.locator('.cc-dock.terminal')).toBeVisible();
  await shot(page, 'it-5-not-configured');
  await open(page, { lang: 'it', sessions: [] });
  await expect(page.locator('.cc-empty .cc-note')).toBeVisible();
  await shot(page, 'it-6-no-sessions');
});
