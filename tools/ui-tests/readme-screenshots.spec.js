// Regenerates the README screenshots in docs/screenshots/*.webp from the web demo (made-up data only).
// Skipped in normal runs; from tools/ui-tests:   SHOTS=1 npx playwright test readme-screenshots.spec.js
// Each page is shown at 1440x900 CSS px, 2x, in Italian; the PNGs land in a temp folder and Pillow converts them to WebP.
// Set SHOTS=name1,name2 to make only some (home, gaming, pcstats, ai, claude, deck, screen).
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const OUT = path.resolve(__dirname, '..', '..', 'docs', 'screenshots');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-shots-'));
const WANT = process.env.SHOTS && process.env.SHOTS !== '1' ? process.env.SHOTS.split(',') : null;

test.skip(!process.env.SHOTS, 'README screenshot generator: run with SHOTS=1');
test.use({ locale: 'it-IT', timezoneId: 'Europe/Rome', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2,
  // headless Chromium has no GPU: the animated backdrops run on SwiftShader, which recent builds keep behind this switch
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });
test.setTimeout(120_000);

const FORECAST = {
  current: { temperature_2m: 14.2, apparent_temperature: 12.8, weather_code: 2, is_day: 1, relative_humidity_2m: 58, wind_speed_10m: 9 },
  hourly: { time: [], temperature_2m: [], weather_code: [], precipitation_probability: [], is_day: [] },
  daily: { time: ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'],
    weather_code: [2, 3, 61, 61, 2, 1, 0], temperature_2m_max: [15, 13, 11, 12, 14, 16, 17], temperature_2m_min: [6, 7, 6, 5, 4, 5, 7],
    precipitation_probability_max: [5, 20, 70, 65, 10, 0, 0], sunrise: ['2026-12-05T07:42'], sunset: ['2026-12-05T16:41'] },
};

// ---- made-up art: Steam covers are landscape SVGs (no text: the panel prints the game name itself)
const ART_HUE = { 900010: 12, 900020: 215, 900030: 120, 900040: 265, 900050: 190, 900060: 285, 900070: 330, 900080: 165, 900090: 45, 900100: 95 };
const NAMES = { 900010: 'Harbor Lights', 900020: 'Starfall Tactics', 900040: 'Deep Circuit', 900060: 'Lantern Keep', 900080: 'Tidal Forge' };
function art(id, file) {
  const hue = ART_HUE[id] ?? +id % 360, [w, h] = file.startsWith('library_hero') ? [3840, 1240] : [460, 215];
  const s = h / 215, r = (a, b) => ((id * 9301 + a * 49297) % 233280) / 233280 * b; // stable pseudo-random per game
  const peaks = (y, c, o) => `<path d="M0 ${h} L0 ${y * s} ` + Array.from({ length: 9 }, (_, i) => `L${(i + 1) * w / 9} ${(y + (r(i + o, 60) - 30)) * s}`).join(' ') + ` L${w} ${h} Z" fill="${c}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>`
    + `<linearGradient id="g" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="hsl(${hue + 30} 75% 58%)"/><stop offset="0.55" stop-color="hsl(${hue} 65% 34%)"/><stop offset="1" stop-color="hsl(${hue - 20} 60% 12%)"/></linearGradient>`
    + `<radialGradient id="s" cx="0.7" cy="0.35" r="0.35"><stop offset="0" stop-color="hsl(${hue + 50} 100% 85%)" stop-opacity="0.95"/><stop offset="1" stop-color="hsl(${hue + 50} 100% 70%)" stop-opacity="0"/></radialGradient></defs>`
    + `<rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="url(#s)"/>`
    + `<circle cx="${w * 0.7}" cy="${h * 0.34}" r="${h * 0.1}" fill="hsl(${hue + 50} 100% 90%)" opacity="0.9"/>`
    + peaks(120, `hsl(${hue} 50% 22%)`, 1) + peaks(150, `hsl(${hue - 10} 55% 14%)`, 7) + peaks(180, `hsl(${hue - 20} 60% 8%)`, 13)
    + (file.startsWith('header') ? `<rect width="${w}" height="${h}" fill="#000" opacity="0.25"/><text x="24" y="${h - 28}" font-family="Segoe UI,system-ui,sans-serif" font-size="34" font-weight="800" fill="#fff">${NAMES[id]}</text>` : '') + '</svg>';
}

// ---- the second screen: a made-up code editor, drawn as HTML and screenshot to a JPEG
const EDITOR = `<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box;margin:0}body{width:1600px;height:900px;background:#1e1f26;font:15px 'Segoe UI',system-ui,sans-serif;color:#cdd3de;display:grid;grid-template-rows:34px 1fr 28px;overflow:hidden}
.top{background:#181920;display:flex;align-items:center;gap:22px;padding:0 14px;font-size:13px;color:#8b93a5}.top b{color:#cdd3de;font-weight:600;margin-left:auto;margin-right:auto}
.dot{width:12px;height:12px;border-radius:50%;display:inline-block;margin-right:7px}
.main{display:grid;grid-template-columns:52px 250px 1fr}.act{background:#181920;display:flex;flex-direction:column;align-items:center;gap:22px;padding-top:16px}.act i{width:22px;height:22px;border:2px solid #4a5163;border-radius:5px}.act i:first-child{border-color:#8fb4ff}
.side{background:#1a1b22;padding:12px 0;font-size:13px;border-right:1px solid #14151a}.side h6{font-size:11px;letter-spacing:.1em;color:#7d8597;padding:0 16px 10px}.side div{padding:4px 16px}.side .sel{background:#2a2d3a;color:#fff}.side .in{padding-left:34px}
.ed{display:grid;grid-template-rows:36px 1fr 230px;min-width:0}.tabs{background:#181920;display:flex;font-size:13px}.tabs span{padding:9px 20px;color:#7d8597;border-right:1px solid #14151a}.tabs .on{background:#1e1f26;color:#fff;border-top:2px solid #6ea0ff}
.code{padding:14px 0;font:15.5px/24px Consolas,'Cascadia Mono',monospace;display:grid;grid-template-columns:56px 1fr;overflow:hidden}.ln{color:#4a5163;text-align:right;padding-right:18px;white-space:pre}.src{white-space:pre}
.k{color:#c792ea}.f{color:#82aaff}.s{color:#c3e88d}.c{color:#5c6578;font-style:italic}.n{color:#f78c6c}.t{color:#ffcb6b}.hl{background:#2a2e3d;display:inline-block;width:100%}
.term{background:#16171d;border-top:1px solid #14151a;padding:10px 18px;font:14px/22px Consolas,monospace;color:#9aa3b5}.term h6{font:600 11px 'Segoe UI';letter-spacing:.1em;color:#7d8597;margin-bottom:8px}.g{color:#7ee787}.y{color:#e5c07b}
.bar{background:#3b6fd4;color:#fff;font-size:12px;display:flex;gap:22px;align-items:center;padding:0 14px}
</style><div class=top><span><i class=dot style=background:#ff5f57></i><i class=dot style=background:#febc2e></i><i class=dot style=background:#28c840></i></span><span>File</span><span>Modifica</span><span>Visualizza</span><span>Vai</span><b>router.ts - harbor-api</b></div>
<div class=main><div class=act><i></i><i></i><i></i><i></i></div><div class=side><h6>ESPLORA RISORSE</h6><div>v harbor-api</div><div class=in>v src</div><div class=in style=padding-left:52px>auth.ts</div><div class="in sel" style=padding-left:52px>router.ts</div><div class=in style=padding-left:52px>queue.ts</div><div class=in style=padding-left:52px>metrics.ts</div><div class=in>v test</div><div class=in style=padding-left:52px>router.test.ts</div><div class=in>package.json</div><div class=in>tsconfig.json</div></div>
<div class=ed><div class=tabs><span>auth.ts</span><span class=on>router.ts</span><span>queue.ts</span></div>
<div class=code><div class=ln>${Array.from({ length: 24 }, (_, i) => 12 + i).join('\n')}</div><div class=src><span class=k>import</span> { <span class=t>Hono</span> } <span class=k>from</span> <span class=s>'hono'</span>;
<span class=k>import</span> { <span class=f>verify</span> } <span class=k>from</span> <span class=s>'./auth'</span>;
<span class=k>import</span> { <span class=f>enqueue</span> } <span class=k>from</span> <span class=s>'./queue'</span>;

<span class=k>export const</span> <span class=f>app</span> = <span class=k>new</span> <span class=t>Hono</span>();

<span class=c>// every request must carry a valid token</span>
app.<span class=f>use</span>(<span class=s>'*'</span>, <span class=k>async</span> (c, next) => {
  <span class=k>const</span> token = c.req.<span class=f>header</span>(<span class=s>'authorization'</span>);
  <span class=k>if</span> (!token || !<span class=f>verify</span>(token)) <span class=k>return</span> c.<span class=f>json</span>({ error: <span class=s>'unauthorized'</span> }, <span class=n>401</span>);
  <span class=k>await</span> <span class=f>next</span>();
});

<span class=hl>app.<span class=f>post</span>(<span class=s>'/jobs'</span>, <span class=k>async</span> (c) => {</span>
  <span class=k>const</span> body = <span class=k>await</span> c.req.<span class=f>json</span>();
  <span class=k>const</span> id = <span class=k>await</span> <span class=f>enqueue</span>(body.kind, body.payload);
  <span class=k>return</span> c.<span class=f>json</span>({ id, status: <span class=s>'queued'</span> }, <span class=n>202</span>);
});

app.<span class=f>get</span>(<span class=s>'/jobs/:id'</span>, (c) => {
  <span class=k>const</span> job = jobs.<span class=f>get</span>(c.req.<span class=f>param</span>(<span class=s>'id'</span>));
  <span class=k>return</span> job ? c.<span class=f>json</span>(job) : c.<span class=f>json</span>({ error: <span class=s>'not found'</span> }, <span class=n>404</span>);
});</div></div>
<div class=term><h6>TERMINALE</h6><span class=g>harbor-api</span> $ npm test<br>&nbsp;<br><span class=g>PASS</span> test/router.test.ts<br>&nbsp; <span class=g>ok</span> rejects a request without a token (4 ms)<br>&nbsp; <span class=g>ok</span> queues a job and answers 202 (11 ms)<br>&nbsp; <span class=g>ok</span> returns 404 for an unknown job (3 ms)<br><br>Test Suites: <span class=g>1 passed</span>, 1 total<span class=y>&nbsp;&nbsp;Time: 1.4 s</span></div></div></div>
<div class=bar><span>main</span><span>0 errori, 0 avvisi</span><span style=margin-left:auto>Ln 23, Col 9</span><span>TypeScript</span><span>UTF-8</span></div>`;

// ---- every page of the demo panel, in dock order
const page = (id, title, icon, widgets, extra = {}) => ({ id, title, icon, enabled: true, widgets, ...extra });
const w = (id, type, x, y, ww, h, options = {}) => ({ id, type, x, y, w: ww, h, options });
const FAV = ['900010', '900020', '900040', '900060', '900080'];
const PAGES = [
  page('home', 'Home', '🏠', [
    w('clock', 'clock', 0, 0, 6, 4, { status: true, weather: true, style: 'editorial' }),
    w('agenda', 'agenda', 0, 4, 6, 4, { days: 2 }),
    w('media', 'media', 6, 0, 6, 5),
    w('g1', 'gauge', 6, 5, 2, 3, { metric: 'cpu' }), w('g2', 'gauge', 8, 5, 2, 3, { metric: 'gpu' }), w('g3', 'gauge', 10, 5, 2, 3, { metric: 'ram' }),
  ], { backdrop: { mode: 'animated', style: 'aurora', colors: ['#5a46e6', '#14a0b4', '#be3ca0'], speed: 30, dim: 45 } }),
  page('gaming', 'Gaming', '🎮', [
    w('lib', 'steam-library', 0, 0, 12, 4, { layout: 'showcase', title: 'Giochi', allowLaunch: true, onlyFavorites: true, favorites: FAV }),
    w('dc', 'discord', 0, 4, 5, 4, { control: true, channels: false, layout: 'stage' }),
    w('mix', 'audio-mixer', 5, 4, 7, 4, { layout: 'faders' }),
  ]),
  page('pc', 'PC', '📊', [
    w('cpu', 'stat', 0, 0, 3, 4, { metric: 'cpu', layout: 'hero' }), w('gpu', 'stat', 3, 0, 3, 4, { metric: 'gpu', layout: 'hero' }),
    w('fps', 'stat', 6, 0, 3, 4, { metric: 'fps', layout: 'hero' }), w('ram', 'stat', 9, 0, 3, 4, { metric: 'ram', layout: 'hero' }),
    w('mt', 'meters', 0, 4, 6, 4), w('t1', 'stat', 6, 4, 3, 2, { metric: 'cputemp' }), w('t2', 'stat', 9, 4, 3, 2, { metric: 'gputemp' }),
    w('t3', 'stat', 6, 6, 3, 2, { metric: 'vram' }), w('t4', 'stat', 9, 6, 3, 2, { metric: 'gpupower' }),
  ]),
  page('ai', 'AI', '✳️', [
    w('q', 'quotas', 0, 0, 12, 4, { providers: ['claude', 'codex', 'grok'], rotate: false, pageSize: 0, sessionDetails: false }),
    w('s', 'sessions', 0, 4, 12, 4),
  ]),
  page('claude', 'Claude', '💬', [w('cc', 'claude-console', 0, 0, 12, 8)]),
  page('deck', 'Deck', '🎛️', [w('sc', 'shortcuts', 0, 0, 12, 5, { columns: 6 }), w('cb', 'clipboard', 0, 5, 6, 3), w('md', 'media', 6, 5, 6, 3)]),
  page('screen', 'Schermo', '🖥️', [w('scr', 'screen', 0, 0, 12, 8)]),
];

const NOW = Date.now(), MIN = 60e3;
const CONV = { enabled: true, messages: [
  { role: 'user', text: 'Le richieste a /jobs senza token rispondono 500 invece di 401. Puoi correggere e aggiungere un test?', at: NOW - 9 * MIN },
  { role: 'assistant', text: 'Trovato: `verify` lancia un errore quando manca l\'header.\n\n**Piano**\n- controllare l\'header prima di chiamare `verify`\n- rispondere 401 con un messaggio chiaro\n- aggiungere il test per il caso senza token', at: NOW - 8 * MIN },
  { role: 'assistant', text: 'Ecco la modifica:\n\n```ts\nconst token = c.req.header(\'authorization\');\nif (!token || !verify(token)) return c.json({ error: \'unauthorized\' }, 401);\n```\nOra lancio i test.', at: NOW - 5 * MIN },
], steps: [
  { tool: 'Read', detail: 'router.ts', at: NOW - 8.5 * MIN, running: false },
  { tool: 'Edit', detail: 'router.ts', at: NOW - 6 * MIN, running: false, output: 'Applied 1 edit to src/router.ts\n  + if (!token || !verify(token)) return c.json({ error: \'unauthorized\' }, 401);' },
  { tool: 'Bash', detail: 'npm', at: NOW - 4 * MIN, running: true },
] };
const APPS = [['spotify', 'Spotify', 65, 0.55], ['discord', 'Discord', 80, 0.4], ['game', 'Harbor Lights', 55, 0.7], ['browser', 'Browser', 30, 0.25], ['obs', 'OBS Studio', 45, 0.1]];

// fetch wrapper, installed before the demo's so every answer of the demo passes through it
async function prepare(page) {
  await page.addInitScript(({ frame, conv, apps }) => {
    const json = (j, r) => new Response(JSON.stringify(j), { status: r?.status || 200, headers: { 'content-type': 'application/json' } });
    const wrap = (f) => async (input, init) => {
      const url = String(input?.url || input), path = url.split('?')[0];
      if (path.endsWith('/screen/frame')) return fetch(frame);
      if (path.endsWith('/work/conversation')) return json(conv);
      if (path.endsWith('/api/steam/library')) {
        const r = await f(input, init), j = await r.clone().json();
        for (const g of j.games) if (g.id === j.running) g.lastPlayed = Math.floor(Date.now() / 1000) - 72 * 60;
        return json(j, r);
      }
      if (/\/api\/state\b/.test(path)) { const r = await f(input, init), j = await r.clone().json(); if (j.pc) j.pc.fps = 144; return json(j, r); }
      if (path.endsWith('/controls/state')) {
        const r = await f(input, init), j = await r.clone().json();
        if (j.audio?.sessions) j.audio.sessions = apps.map(([id, name, volume, peak], i) => ({ id, name, pid: 100 + i, deviceId: 'speaker', volume, muted: false, peak }));
        return json(j, r);
      }
      return f(input, init);
    };
    let f = wrap(window.fetch.bind(window));
    Object.defineProperty(window, 'fetch', { configurable: true, get: () => f, set: (v) => { f = wrap(v); } });
  }, { frame: await frameDataUrl(page), conv: CONV, apps: APPS });
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: FORECAST }));
  await page.route('https://shared.steamstatic.com/**', (route) => {
    const [, id, file] = route.request().url().match(/apps\/(\d+)\/(.+)$/);
    route.fulfill({ contentType: 'image/svg+xml', body: art(+id, file) });
  });
}

async function frameDataUrl(page) {
  const p = await page.context().newPage();
  await p.setViewportSize({ width: 1600, height: 900 });
  await p.setContent(EDITOR);
  const jpg = await p.screenshot({ type: 'jpeg', quality: 90 });
  await p.close();
  return 'data:image/jpeg;base64,' + jpg.toString('base64');
}

async function open(page, id) {
  await prepare(page);
  await page.goto('/panel/style.css');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/panel/'); // the demo writes its default config (shortcuts, rules, ...) on the first load: keep it, replace the layout
  await page.waitForFunction(() => localStorage.getItem('pb-demo-config'));
  await page.evaluate(({ pages }) => {
    const c = JSON.parse(localStorage.getItem('pb-demo-config'));
    Object.assign(c, { night: { enabled: false }, rules: [], weather: { city: 'Milano', lat: 45.46, lon: 9.19, unit: 'celsius', model: '' }, pages });
    Object.assign(c.display, { language: 'it', idleReturnSec: 0, minDwellSec: 0, switchCountdownSec: 0, tabletRows: true, pageBar: 'bar', showSeconds: false, hour12: false });
    localStorage.setItem('pb-lang', 'it');
    localStorage.setItem('pb-demo-config', JSON.stringify(c));
  }, { pages: PAGES });
  await page.reload();
  await page.locator('.pb-hello').waitFor({ state: 'detached', timeout: 20_000 }).catch(() => {});
  const i = PAGES.findIndex((p) => p.id === id);
  await page.evaluate((n) => { for (let k = 0; k < n; k++) window.onAndroidKey('next'); }, i);
  await page.waitForTimeout(3500);
}

const toWebp = (png, name) => execFileSync('python', ['-c', 'import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert("RGB").save(sys.argv[2], "WEBP", quality=85, method=6)', png, path.join(OUT, name + '.webp')]);
async function shot(page, name) {
  const png = path.join(TMP, name + '.png');
  await page.screenshot({ path: png });
  toWebp(png, name);
  console.log('shot', name, png);
}

for (const [name, id, ready] of [
  ['home', 'home', (p) => expect(p.locator('.w-clock')).toBeVisible()],
  ['gaming', 'gaming', (p) => expect(p.locator('.w-audio-mixer .deck-channel')).toHaveCount(5)],
  ['pcstats', 'pc', (p) => expect(p.locator('.w-stat').first()).toBeVisible()],
  ['ai', 'ai', (p) => expect(p.locator('.w-quotas')).toBeVisible()],
  ['claude', 'claude', (p) => expect(p.locator('.cc-msg').first()).toBeVisible()],
  ['deck', 'deck', (p) => expect(p.locator('.w-shortcuts')).toBeVisible()],
  ['screen', 'screen', (p) => expect(p.locator('.scr-pic')).toBeVisible()],
]) {
  test(`README screenshot: ${name}`, async ({ page }) => {
    test.skip(WANT && !WANT.includes(name));
    await open(page, id);
    await ready(page);
    await shot(page, name);
  });
}
