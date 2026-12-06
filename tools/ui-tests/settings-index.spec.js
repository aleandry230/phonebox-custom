// Settings navigation: a short rail (Home, Pages, Shortcuts, Rules, Integrations, Display, System), the General cards
// opened one at a time — integrations from a searchable gallery with a way back, Display and System through their own
// tabs — and the old section links (`#general`, `#pages`, …) still showing every card they show today.
const { test, expect } = require('@playwright/test');

const card = (page, slug) => page.locator(`#general .card[data-slug="${slug}"]`);
const tab = (page, slug) => page.locator(`#subnav .tabs a[data-slug="${slug}"]`);
const tile = (page, slug) => page.locator(`#galGrid .gal-card[data-slug="${slug}"]`);
// the first read of the settings draws the page again: a test that scrolls or reads values waits for it first
const settled = (page) => page.waitForFunction(() => typeof cfg !== 'undefined' && !!cfg);

test('the rail names the seven places and marks the one that is open', async ({ page }) => {
  await page.goto('/settings/');
  await expect(page.locator('#nav a')).toHaveText(['Home', 'Pages', 'Shortcuts', 'Rules', 'Integrations', 'Display', 'System']);
  // plain /settings/ lands on Home
  await expect(page.locator('section#home')).toBeVisible();
  await expect(page.locator('#nav a.on')).toHaveText('Home');
  // a setting is marked by the place that holds it: an integration under Integrations, a display setting under Display
  for (const [hash, place] of [['#s/connections/mqtt', 'Integrations'], ['#webhooks', 'Integrations'], ['#s/device/night', 'Display'],
    ['#s/system/updates', 'System'], ['#advanced', 'System'], ['#pages', 'Pages']]) {
    await page.goto('/settings/' + hash);
    await expect(page.locator('#nav a.on'), hash).toHaveText(place);
    await expect(page.locator('#nav a[aria-current="page"]'), hash).toHaveCount(1);
  }
});

test('every card declares its area, so a new card cannot drop out of the navigation', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  await settled(page);
  // `layout` is not a card area: its rows are the Pages, Shortcuts and Rules editors, which stay their own sections.
  const areas = ['data', 'connections', 'device', 'ai', 'system'];
  const strays = await page.evaluate((known) => [...document.querySelectorAll('#general .card')]
    .filter((c) => !known.includes(c.dataset.area))
    .map((c) => c.dataset.slug || c.id || c.textContent.trim().slice(0, 24)), areas);
  expect(strays).toEqual([]);
  // and each card is offered somewhere: an integration as a tile in the gallery, the rest as a tab of Display or System
  const all = await page.evaluate(() => [...document.querySelectorAll('#general .card')].map((c) => ({ slug: c.dataset.slug, area: c.dataset.area })));
  await page.goto('/settings/#integrations');
  for (const c of all.filter((x) => ['data', 'connections', 'ai'].includes(x.area))) await expect(tile(page, c.slug), c.slug).toHaveCount(1);
  for (const area of ['device', 'system']) {
    await page.goto(`/settings/#s/${area}`);
    for (const c of all.filter((x) => x.area === area)) await expect(tab(page, c.slug), c.slug).toHaveCount(1);
  }
});

test('choosing a setting opens only that setting, under its tabs', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  await expect(card(page, 'display')).toBeVisible();
  // exactly one card open: a card the page hides per system (phone mic on macOS, device batteries) must not leak back in
  await expect(page.locator('#general .card:visible')).toHaveCount(1);
  await expect(card(page, 'night')).toBeHidden();
  await expect(card(page, 'kiosk')).toBeHidden();
  await expect(page.locator('#subnav h2')).toHaveText('Display');
  await expect(tab(page, 'display')).toHaveClass(/on/);
  // the tab already names the setting, so the card does not repeat its own heading
  await expect(card(page, 'display').locator('h3').first()).toBeHidden();
});

test('a setting opens from its tabs without leaving them', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  await tab(page, 'night').click();
  await expect(page).toHaveURL(/#s\/device\/night$/);
  await expect(card(page, 'night')).toBeVisible();
  await expect(card(page, 'display')).toBeHidden();
  await expect(tab(page, 'display')).toBeVisible();
});

test('the gallery search narrows the integrations and Escape brings them back', async ({ page }) => {
  await page.goto('/settings/#integrations');
  await settled(page);
  const total = await page.locator('#galGrid .gal-card').count();
  expect(total).toBeGreaterThan(20);
  await page.locator('#galSearch').fill('mqtt');
  await expect(tile(page, 'mqtt')).toBeVisible();
  await expect(tile(page, 'stocks')).toHaveCount(0);
  await expect(tile(page, 'discord')).toHaveCount(0);
  await page.locator('#galSearch').press('Escape');
  await expect(page.locator('#galSearch')).toHaveValue('');
  await expect(page.locator('#galGrid .gal-card')).toHaveCount(total);
});

test('a search with no match says so', async ({ page }) => {
  await page.goto('/settings/#integrations');
  await settled(page);
  await page.locator('#galSearch').fill('zzzz');
  await expect(page.locator('#galEmpty')).toBeVisible();
  await expect(page.locator('#galGrid .gal-card')).toHaveCount(0);
  await page.locator('#galSearch').fill('');
  await expect(page.locator('#galEmpty')).toBeHidden();
});

test('the search reads the descriptions as well as the names', async ({ page }) => {
  await page.goto('/settings/#integrations');
  await settled(page);
  await page.locator('#galSearch').fill('printers');
  await expect(tile(page, 'klipper')).toBeVisible();
  await expect(tile(page, 'bambu')).toBeVisible();
  await expect(tile(page, 'mqtt')).toHaveCount(0);
});

test('a tile opens its integration, and the way back returns to the gallery', async ({ page }) => {
  await page.goto('/settings/#integrations');
  await settled(page);
  // the gallery is grouped by area
  await expect(page.locator('#galGrid .gal-group > .eyebrow')).toHaveText(['Widgets & data', 'Connections', 'AI agents']);
  await tile(page, 'mqtt').click();
  await expect(page).toHaveURL(/#s\/connections\/mqtt$/);
  await expect(card(page, 'mqtt')).toBeVisible();
  await expect(page.locator('#general .card:visible')).toHaveCount(1);
  await expect(page.locator('#subnav .detail-head h2')).toHaveText('MQTT');
  await page.locator('#subnav a.back').click();
  await expect(page).toHaveURL(/#integrations$/);
  await expect(page.locator('section#integrations')).toBeVisible();
  // Webhooks is one of the tiles and opens its own section
  await tile(page, 'webhooks').click();
  await expect(page.locator('section#webhooks')).toBeVisible();
  await expect(page.locator('#subnav a.back')).toBeVisible();
});

test('the old section links still show every card of the section', async ({ page }) => {
  for (const id of ['pages', 'shortcuts', 'rules', 'webhooks', 'advanced']) {
    await page.goto('/settings/#' + id);
    await expect(page.locator('#' + id)).toHaveClass(/on/);
    // a section route opens every card of its own section and none of General's
    await expect(page.locator('#general .card:visible')).toHaveCount(0);
  }
  await page.goto('/settings/#general');
  await expect(page.locator('#subnav')).toBeHidden();
  await expect(page.locator('#mqttCard')).toBeVisible();
  await expect(card(page, 'display')).toBeVisible();
  await expect(card(page, 'night')).toBeVisible();
  // focus mode must not leak into the section route: every card of the section is there, not one. The exact count is
  // platform-dependent (the macOS-only cards stay hidden elsewhere), so it is a floor.
  expect(await page.locator('#general .card:visible').count()).toBeGreaterThan(30);
  await page.goto('/settings/#pages');
  await expect(page.locator('#pages')).toHaveClass(/on/);
});

test('one Save still applies every setting, offered while something is unsaved', async ({ page }) => {
  await page.goto('/settings/#s/device/night');
  await settled(page);
  await expect(page.locator('#save')).toHaveCount(1);
  await expect(page.locator('#saveBar')).toBeHidden();
  await page.locator('.switch:has([data-bind="night.enabled"])').click();
  await expect(page.locator('#saveBar')).toBeVisible();
  await expect(page.locator('#save')).toBeEnabled();
  await page.locator('#revert').click();
  await expect(page.locator('#saveBar')).toBeHidden();
});

test('on a narrow screen the rail sits above the setting instead of beside it', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await page.goto('/settings/#s/device/display');
  const side = await page.locator('#side').boundingBox();
  const main = await page.locator('main').boundingBox();
  expect(side.y + side.height).toBeLessThanOrEqual(main.y + 2);
  await expect(card(page, 'display')).toBeVisible();
});

// A seeded config: night on, LAN off and nothing else, so the navigation has to tell three different states apart.
const seeded = { display: { language: 'en', theme: 'default' }, pages: [], night: { enabled: true }, lan: { enabled: false } };
async function seed(page, cfg) {
  await page.goto('/panel/style.css');
  await page.evaluate((c) => localStorage.setItem('pb-demo-config', JSON.stringify(c)), cfg);
}

test('a closed setting states its own state in its tab and its tile', async ({ page }) => {
  await seed(page, seeded);
  await page.goto('/settings/#s/device/display');
  await expect(tab(page, 'night').locator('.st')).toHaveText('On');
  // a setting with no single value to report shows no label rather than an empty or invented one
  await expect(tab(page, 'kiosk').locator('.st')).toHaveCount(0);
  await page.goto('/settings/#s/system/conn');
  await expect(tab(page, 'wifi').locator('.st')).toHaveText('Off');
  // an integration says whether it is on: the weather has no city here, so it is off
  await page.goto('/settings/#integrations');
  await expect(tile(page, 'weather').locator('.st-pill')).toHaveText('Off');
});

test('a label follows an edit without a reload', async ({ page }) => {
  await seed(page, seeded);
  await page.goto('/settings/#s/device/night');
  await expect(tab(page, 'night').locator('.st')).toHaveText('On');
  await page.locator('.switch:has([data-bind="night.enabled"])').click();
  await expect(tab(page, 'night').locator('.st')).toHaveText('Off');
});

test('a locale that has no translation for the new strings keeps the English ones', async ({ page }) => {
  await seed(page, { ...seeded, display: { language: 'it', theme: 'default' } });
  await page.goto('/settings/#integrations');
  await settled(page);
  // drop two keys at runtime and draw the rail again: the fallback itself is what this checks
  await page.evaluate(() => {
    delete window.PhoneBoxI18n.STRINGS.it['s.nav.rules'];
    delete window.PhoneBoxI18n.STRINGS.it['s.int.search'];
    window.PhoneBoxI18n.applyDom();
    buildNav();
  });
  await expect(page.locator('#nav a[data-nav="rules"]')).toHaveText('Rules');
  await expect(page.locator('#galSearch')).toHaveAttribute('placeholder', 'Search integrations');
  for (const box of ['#nav', '#integrations']) {
    await expect(page.locator(box)).not.toContainText('s.nav.');
    await expect(page.locator(box)).not.toContainText('s.int.');
    await expect(page.locator(box)).not.toContainText('s.area.');
  }
});

test('a status label comes from a control inside its own card', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  const strays = await page.evaluate(() => [...document.querySelectorAll('#general .card[data-status]')]
    .filter((card) => !card.querySelector(`[data-bind="${card.dataset.status}"]`))
    .map((card) => `${card.dataset.slug}: ${card.dataset.status}`));
  expect(strays).toEqual([]);
});

test('at phone width nothing spills past the window', async ({ page }) => {
  await page.setViewportSize({ width: 512, height: 720 });
  for (const route of ['/settings/#webhooks', '/settings/#s/device/display', '/settings/#home', '/settings/#integrations']) {
    await page.goto(route);
    // a vertical scrollbar already shrinks clientWidth, so the honest bound is "never wider", not "exactly equal"
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(spill, route).toBeLessThanOrEqual(0);
  }
});

test('the open setting takes focus and exactly one tab says it is the open one', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  await expect(tab(page, 'display')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#subnav a[aria-current]')).toHaveCount(1);
  await expect(card(page, 'display')).toBeFocused();
  await tab(page, 'night').click();
  await expect(tab(page, 'night')).toHaveAttribute('aria-current', 'page');
  await expect(tab(page, 'display')).not.toHaveAttribute('aria-current', 'page');
  await expect(card(page, 'night')).toBeFocused();
});

test('a setting address works as a bookmark and with Back', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  await tab(page, 'night').click();
  await expect(page).toHaveURL(/#s\/device\/night$/);
  await page.goBack();
  await expect(page).toHaveURL(/#s\/device\/display$/);
  await expect(card(page, 'display')).toBeVisible();
  await expect(card(page, 'night')).toBeHidden();
  await expect(tab(page, 'display')).toHaveAttribute('aria-current', 'page');
});

test('a closed entry never states a secret', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  // A label is the value of the path a card declares in `data-status`, and nothing else. A token, a password, a key, a
  // calendar or webhook address and a command are never such a path, so a card that names one fails here instead of
  // putting its contents in the list.
  const leaks = await page.evaluate(() => {
    const secret = /(token|password|passwd|secret|apikey|key|url|uri|command|cmd|address|user|login|ssid|code)$/i;
    return [...document.querySelectorAll('#general .card[data-status]')]
      .map((c) => c.dataset.status)
      .filter((path) => secret.test(path));
  });
  expect(leaks).toEqual([]);
  // and the gallery search matches names and descriptions only, so typing a token finds nothing
  await page.goto('/settings/#integrations');
  await settled(page);
  await page.locator('#galSearch').fill('xoxp-');
  await expect(page.locator('#galEmpty')).toBeVisible();
  await expect(page.locator('#galGrid .gal-card')).toHaveCount(0);
});

test('the navigation reads in Italian and stays inside the window at phone width', async ({ page }) => {
  await page.goto('/settings/');
  await page.evaluate(async () => {
    const cfg = await (await fetch('/api/settings')).json();
    cfg.display = { ...cfg.display, language: 'it' };
    await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cfg) });
  });
  // a page that only changes its hash keeps the document it already has, so the language needs a full load
  await page.reload();
  await page.setViewportSize({ width: 512, height: 720 });
  await page.goto('/settings/#s/device/display');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  await expect(card(page, 'display')).toBeVisible();
  await expect(page.locator('#subnav h2')).not.toHaveText('');
  for (const box of ['#nav', '#subnav']) {
    await expect(page.locator(box)).not.toContainText('s.area.');
    await expect(page.locator(box)).not.toContainText('s.nav.');
  }
  const spill = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(spill).toBeLessThanOrEqual(0);
});
// the page learns which system it runs on from the agent, and shows those settings only there
async function openOn(page, os, hash) {
  await page.goto('/settings/' + hash);
  await page.evaluate(async (osName) => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const url = String(input);
      const r = await real(input, init);
      if (url.endsWith('/api/info')) {
        const d = await r.json();
        d.os = osName;
        return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } });
      }
      return r;
    };
    await loadInfo();
  }, os);
}
test('a card this system does not have keeps no tab, and its link opens one that is here', async ({ page }) => {
  // loadInfo() hides the cards that only exist on one system: the phone mic and the Corsair reader are Windows only
  await openOn(page, 'linux', '#s/device/display');
  for (const slug of ['phoneMic', 'deviceBatteries']) {
    await expect(page.locator(`#general .card[data-slug="${slug}"]`), slug + ' must be hidden here').toBeHidden();
    await expect(tab(page, slug), slug + ' must not be offered').toBeHidden();
  }
  // a bookmark to a setting this system does not have opens one that exists, never an empty pane
  for (const hash of ['#s/device/phoneMic', '#s/device/not-a-setting']) {
    await page.goto('/settings/' + hash);
    await expect(page.locator('#general .card:visible'), hash + ' must open one setting').toHaveCount(1);
    await expect(page.locator('#general .card[data-slug="phoneMic"]'), hash).toBeHidden();
    await expect(page.locator('#subnav .tabs a.on'), hash + ' must name the setting it opened').not.toHaveText('');
  }
  // an area this build does not have opens the list of pages, not a settings pane with nothing in it
  await page.goto('/settings/#s/not-an-area/phoneMic');
  await expect(page.locator('section#pages')).toBeVisible();
  await expect(page.locator('#general .card:visible')).toHaveCount(0);
});
test('a setting detection takes away does not leave the page on its empty pane', async ({ page }) => {
  // the page opens the address before it knows the system, so a link to the Windows-only battery reader opens, then the
  // reader turns out not to exist here: the page must move to a setting this system has instead of showing nothing
  await openOn(page, 'linux', '#s/device/deviceBatteries');
  await expect(page.locator('#general .card:visible')).toHaveCount(1);
  await expect(page.locator('#general .card[data-slug="deviceBatteries"]')).toBeHidden();
  await expect(page.locator('#subnav .tabs a.on')).not.toHaveText('');
});
test('an integration turned off leaves the Active filter of the gallery', async ({ page }) => {
  await page.goto('/settings/#integrations');
  await settled(page);
  // an integration with an on/off switch that is on in the demo
  const slug = await page.evaluate(() => [...document.querySelectorAll('#galGrid .gal-card')].find((a) => {
    const path = cardBySlug(a.dataset.slug)?.dataset.status;
    return a.querySelector('.st-pill.on') && path && typeof getPath(cfg, path) === 'boolean';
  })?.dataset.slug);
  expect(slug, 'the demo has an integration switched on, or this test says nothing').toBeTruthy();
  await page.locator('#galFilter button[data-f="on"]').click();
  await expect(tile(page, slug)).toBeVisible();
  const offTile = await page.evaluate(() => [...document.querySelectorAll('#galGrid .gal-card')].some((a) => a.querySelector('.st-pill.off')));
  expect(offTile, 'Active lists no integration that is off').toBe(false);
  await tile(page, slug).click();
  const path = await card(page, slug).getAttribute('data-status');
  await expect(page.locator('#subnav .detail-head .st-pill')).toHaveText('Active');
  // the switch hides its input behind a span, so the finger lands on the label, as in the rest of these tests
  await card(page, slug).locator('label.switch', { has: page.locator(`[data-bind="${path}"]`) }).click();
  await expect(page.locator('#subnav .detail-head .st-pill')).toHaveText('Off');
  await page.locator('#subnav a.back').click();
  await expect(tile(page, slug), 'the Active filter must drop the integration that was turned off').toHaveCount(0);
  await page.locator('#galFilter button[data-f=""]').click();
  await expect(tile(page, slug).locator('.st-pill')).toHaveText('Off');
});

test('the rail stays in view while a long setting scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/settings/#general');
  await settled(page);
  await page.evaluate(() => window.scrollTo(0, 2000));
  const box = await page.locator('#side').boundingBox();
  expect(Math.round(box.y), 'the rail sticks to the top of the window').toBe(0);
  await expect(page.locator('#nav a[data-nav="system"]')).toBeInViewport();
});

test('every section keeps the same rail, which folds to its icons only below 1100px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/settings/#home');
  const wide = (await page.locator('#side').boundingBox()).width;
  await page.goto('/settings/#pages');
  expect((await page.locator('#side').boundingBox()).width, 'Pages uses the same frame as the other sections').toBe(wide);
  await page.setViewportSize({ width: 1024, height: 768 });
  const narrow = (await page.locator('#side').boundingBox()).width;
  expect(narrow, 'below 1100px the rail folds').toBeLessThan(wide - 100);
  await expect(page.getByRole('link', { name: 'Integrations' })).toBeVisible();
  await expect(page.locator('#nav a[data-nav="integrations"]')).toHaveAttribute('title', 'Integrations');
});

test('stacked at a narrow width, the setting that opens is on screen', async ({ page }) => {
  for (const [width, height] of [[780, 740], [512, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/settings/#s/device/night');
    const box = await page.locator('#general .card[data-slug="night"]').boundingBox();
    expect(box.y, `at ${width}px the card must start inside the window`).toBeGreaterThanOrEqual(0);
    expect(box.y, `at ${width}px the card must not start a screen away`).toBeLessThan(height);
    // the open tab is on screen too, so the reader sees which setting this is
    await expect(tab(page, 'night')).toBeInViewport();
    await page.evaluate(() => { location.hash = '#s/system/updates'; });
    await expect(tab(page, 'updates')).toHaveClass(/on/);
    await expect(tab(page, 'updates')).toBeInViewport();
  }
});

test('Home shows the tablet, the version, what needs attention and a glance at the rest', async ({ page }) => {
  await page.goto('/settings/#home');
  await settled(page);
  await expect(page.locator('#homeConnTitle')).not.toHaveText('');
  await expect(page.locator('#homeVer')).toContainText('Deskmate');
  await expect(page.locator('#homeUpd')).not.toHaveText('');
  await expect(page.locator('#homeAlerts')).not.toBeEmpty();
  await expect(page.locator('#homeTiles .tile')).toHaveCount(4);
  await page.locator('#homeTiles .tile[href="#rules"]').click();
  await expect(page.locator('section#rules')).toBeVisible();
  await page.goto('/settings/#home');
  // pairing needs the Wi-Fi connection: without it, Pair a device opens that setting and says why
  const lanOn = await page.evaluate(() => !!cfg.lan?.enabled);
  if (!lanOn) {
    await page.locator('#homePair').click();
    await expect(page).toHaveURL(/#s\/system\/wifi$/);
  }
  // the log opens through the agent (the demo answers inside the page, so the call is counted there)
  await page.goto('/settings/#home');
  await settled(page);
  await page.evaluate(() => {
    const read = window.fetch;
    window.logOpens = [];
    window.fetch = (url, options) => { if (String(url) === '/api/log/open') window.logOpens.push(options?.method); return read(url, options); };
  });
  await page.locator('#homeLog').click();
  await expect.poll(() => page.evaluate(() => window.logOpens)).toEqual(['POST']);
  await expect(page.locator('#toast')).not.toHaveClass(/err/);
});

test('a language change keeps the scroll and the field', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/settings/#s/connections/mqtt');
  await settled(page);
  // the field first, then the window: focusing scrolls the field into view, and this test scrolls on purpose
  await page.evaluate(() => { document.querySelector('#general .card[data-slug="mqtt"] input[data-bind="mqtt.host"]').focus(); window.scrollTo(0, 400); });
  const before = await page.evaluate(() => ({ y: window.scrollY, field: document.activeElement?.dataset?.bind }));
  expect(before.y).toBeGreaterThan(0);
  await page.locator('#langSel').selectOption('it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'it');
  const after = await page.evaluate(() => ({ y: window.scrollY, field: document.activeElement?.dataset?.bind }));
  // translated text is a different length, so the browser's scroll anchoring may adjust the number a little: what
  // this test rules out is the jump to the top
  expect(after.y, 'a language change must not send the reader back to the top').toBeGreaterThan(before.y - 60);
  expect(after.field, 'nor take the pointer out of the field being edited').toBe('mqtt.host');
});

test('a save keeps the scroll and the field in one-setting mode', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/settings/#s/connections/mqtt');
  await settled(page);
  const field = page.locator('#general .card[data-slug="mqtt"] input[data-bind="mqtt.host"]');
  await field.fill('broker.local'); // a change, so Save is not disabled
  await page.evaluate(() => { window.scrollTo(0, 400); document.querySelector('#general .card[data-slug="mqtt"] input[data-bind="mqtt.host"]').focus(); });
  const before = await page.evaluate(() => ({ y: window.scrollY, field: document.activeElement?.dataset?.bind }));
  expect(before.y, 'the test says nothing if the page did not scroll').toBeGreaterThan(0);
  expect(before.field).toBe('mqtt.host');
  await expect(page.locator('#save')).toBeEnabled();
  await page.keyboard.press('Control+s');
  // the demo answers the save from localStorage, so there is no request to wait for: the button is disabled again once
  // the page has read the saved settings back, which is the load() and route() this test is about
  await expect(page.locator('#save')).toBeDisabled();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ y: window.scrollY, field: document.activeElement?.dataset?.bind }));
  expect(after.y, 'a save must not send the reader back to the top').toBe(before.y);
  expect(after.field, 'a save must not take the pointer out of the field being edited').toBe('mqtt.host');
});

test('a save keeps the focused tab', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/settings/#s/device/night');
  await settled(page);
  await page.locator('.switch:has([data-bind="night.enabled"])').click();
  const link = tab(page, 'kiosk');
  const href = await link.getAttribute('href');
  await link.focus();
  await page.keyboard.press('Control+s');
  await expect(page.locator('#save')).toBeDisabled();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => document.activeElement?.getAttribute('href'));
  expect(after, 'a save must not drop the focus out of the tabs').toBe(href);
});

test('the tabs print a value only for the paths they allow, and the gallery prints none', async ({ page }) => {
  await page.goto('/settings/#s/device/display');
  await settled(page);
  const allowed = await page.evaluate(() => STATUS_VALUES);
  expect(allowed).toEqual(['weather.city']);
  for (const area of ['device', 'system']) {
    await page.goto(`/settings/#s/${area}`);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#subnav .tabs a[data-slug]')].map((a) => {
      const card = cardBySlug(a.dataset.slug);
      return { slug: a.dataset.slug, path: card?.dataset.status || '', text: a.querySelector('.st')?.textContent || '' };
    }));
    for (const row of rows.filter((r) => r.text && !['On', 'Off', 'Not set'].includes(r.text))) {
      expect(allowed, row.slug + ' prints "' + row.text + '" and its path is not in the list').toContain(row.path);
    }
  }
  // a tile says on, off or error and nothing else, so no field value reaches the gallery
  await page.goto('/settings/#integrations');
  const pills = await page.locator('#galGrid .st-pill').allTextContents();
  expect(pills.length).toBeGreaterThan(0);
  for (const text of pills) expect(['Active', 'Off', 'Error']).toContain(text);
});
