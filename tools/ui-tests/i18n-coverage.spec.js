// The checks below are the ones whose absence let a partly-English settings page and an incomplete widget
// catalog pass review twice. They look at what reaches the screen, not at what the dictionary contains: a string that
// was never wrapped in t() has no key, so a key-coverage check cannot see it.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test('widget and template catalog entries are available in every interface language', async ({ page }) => {
  await page.goto('/panel/');
  const out = await page.evaluate(async () => {
    const I18n = window.PhoneBoxI18n;
    const cat = await (await fetch('/widgets.json', { cache: 'no-store' })).json();
    const tpl = await (await fetch('/templates.json', { cache: 'no-store' })).json();
    const widgets = Array.isArray(cat) ? cat : (cat.widgets || []);
    const templates = Array.isArray(tpl) ? tpl : (tpl.templates || []);

    const wanted = new Set();
    for (const w of widgets) {
      for (const f of ['name', 'desc', 'category']) if (w[f]) wanted.add(w[f]);
      for (const o of w.options || []) {
        if (o.label) wanted.add(o.label);
        if (o.labelWhen?.label) wanted.add(o.labelWhen.label);
        for (const c of o.choices || []) if (c[1]) wanted.add(c[1]);
      }
    }
    for (const t of templates) {
      for (const f of ['title', 'desc']) if (t[f]) wanted.add(t[f]);
    }
    // A choice whose label is a plain number ("1", "2", "3" for the feeds line count) is the value itself, not text.
    const isValue = (s) => /^[\d.,%\-/+ ]+$/.test(s);
    // TRY is the Turkish lira code, used as a currency label: translating it would turn the code into a word.
    const NOT_TRANSLATED = new Set(['TRY']);
    const missing = I18n.LANGUAGES.filter(({ code }) => code !== 'en').flatMap(({ code }) => {
      const dict = I18n.CATALOG[code] || {};
      return [...wanted].filter((s) => !dict[s]?.trim() && !NOT_TRANSLATED.has(s) && !isValue(s))
        .map((s) => `${code}: ${s}`);
    });
    return { widgets: widgets.length, missing };
  });

  expect(out.widgets).toBeGreaterThan(0);
  expect(out.missing, `catalog entries missing for:\n${out.missing.join('\n')}`).toEqual([]);
});

test('settings.html keeps no English literal in a position that reaches the screen', async () => {
  const file = path.join(__dirname, '..', '..', 'agent', 'PhoneBox.Agent', 'settings.html');
  const src = fs.readFileSync(file, 'utf8');
  const marker = src.indexOf('<script>');
  const script = marker === -1 ? '' : src.slice(marker);

  // Positions that put a string straight into the DOM: h('tag', {...}, 'text'), btn('text'), text('key', 'label'),
  // label: 'text', field('label'), and the template-literal form h('tag', {...}, `text`).
  const PATTERNS = [
    /h\('[a-z0-9]+',\s*\{[^{}]*\},\s*'((?:[^'\\]|\\.){4,300})'/g,
    /\bbtn\(\s*'((?:[^'\\]|\\.){4,300})'/g,
    /\btext\('[^']*',\s*'((?:[^'\\]|\\.){4,300})'/g,
    /label:\s*'((?:[^'\\]|\\.){4,300})'/g,
    /\bfield\('((?:[^'\\]|\\.){4,300})'/g,
    /h\('[a-z0-9]+',\s*\{[^{}]*\},\s*`([^`]{4,300})`/g,
  ];

  const hits = [];
  for (const re of PATTERNS) {
    for (const m of script.matchAll(re)) {
      const s = m[1];
      if (/[\u00c0-\u1ef9]/i.test(s)) continue;                // already Vietnamese
      if (!/[A-Za-z]{3,}/.test(s)) continue;
      if (/(=>|\$\{|document\.|querySelector|addEventListener)/.test(s)) continue;
      if (/^[\w.\-+#/:%=]+$/.test(s)) continue;                 // ids and codes
      hits.push(s);
    }
  }

  // The trigger, action and preset tables are looked up through tc()/tl(), so their English text is correct here: it is
  // the key. Everything else must go through t().
  const LOOKED_UP_BY_TEXT = new Set([
    'an AI session needs me', 'an AI session is working', 'music or video plays', 'an app is running',
    'an app is in front', 'the microphone is in use', 'the camera is in use', 'a calendar event is on', 'a calendar event starts in',
    'OBS is recording or streaming', 'the CPU is busy', 'the CPU temperature is above',
    'the phone battery temperature is above', 'I am away from the PC', 'it is between',
    'a pushed value', 'an AI quota is above', 'a GitHub review is requested', 'CI fails on my pull request',
    'a device battery is below', 'the network is slow', 'always (use the days and hours below)',
    'show the page', 'show a notification', 'push a value', 'run a shortcut',
    'Control Deck',
  ]);
  const left = [...new Set(hits)].filter((s) => !LOOKED_UP_BY_TEXT.has(s));

  expect(left, `English literals that reach the screen in settings.html:\n${left.join('\n')}`).toEqual([]);
});
