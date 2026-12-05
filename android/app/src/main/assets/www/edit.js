// The panel's edit mode: move, resize, add and remove widgets, set their options, reorder and hide pages, right on the
// phone or tablet. Widgets get no taps while it is on (a tap would run its action on the computer). Nothing is sent until
// Done; then one write, POST /api/layout, which the agent checks (LayoutEdit.cs) before it saves. The rules for moving,
// resizing and swapping are the settings page's editor's (settings.html startDrag).
import { $, API, PANEL_HEADERS, PREVIEW, cfg, cfgVersion, curPage, h, haptic, I18n, isPortrait, localWriteStored, loadConfig, mounted, pager, rebuildLayout, rich, setEditLock, t, toast, WIDGET_ICONS, emo } from './main.js';
import { designGrid } from './grid.js';
import { W } from './registry.js';

// The agent's rules (LayoutEdit.cs), so the phone offers only what it may save; the agent checks them again.
const PHONE_TYPES = new Set(['bool', 'number', 'select', 'multi', 'color', 'text', 'textarea', 'lines', 'shortcut', 'shortcuts']);
const LOCKED_KEYS = new Set(['control', 'allowKill', 'allowLaunch', 'allowLaunchOthers', 'record', 'paste', 'open', 'enter', 'lookup', 'storeCovers', 'workBuddyApprovals']);
const LOCKED_TYPE_KEYS = new Set(['command/command', 'command/commandUnix', 'command/interval', 'html/html', 'html/url', 'image/url', 'hadash/address', 'mqtt/actions', 'github/notifications', 'discord-pings/text', 'slack/text']);
const NOT_ADDABLE = new Set(['command', 'html', 'stack']);
// the picker's category order (widgets.json names); a category not listed follows, in catalog order
const CAT_ORDER = ['Computer', 'Time', 'Personal', 'Weather & sky', 'AI & code', 'Web & data', 'Control Deck', 'Layout'];
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const SWATCHES =['#2dd4bf', '#60a5fa', '#a78bfa', '#f472b6', '#f59e0b', '#ef4444', '#22c55e', '#eef2f6'];

let catalog = null; // { widgets: [...] } from /api/catalog, names translated
let ed = null;      // the session: { pages, dirty, order, rows, cols }

export const editing = () => !!ed;
const def = (type) => catalog?.widgets.find((d) => d.type === type);
const editable = (type, o) => PHONE_TYPES.has(o.type) && !LOCKED_KEYS.has(o.key) && !LOCKED_TYPE_KEYS.has(`${type}/${o.key}`);
const hits = (q, x, y, w, hh) => x < q.x + q.w && q.x < x + w && y < q.y + q.h && q.y < y + hh;
const placed = (p) => p.widgets.filter((w) => !w.landscapeHidden);

async function loadCatalog() {
  if (catalog) return catalog;
  const r = await fetch(`${API}/catalog`, { headers: PANEL_HEADERS, cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const c = await r.json();
  const tc = (s) => (I18n?.tc ? I18n.tc(s) : s);
  for (const d of c.widgets) {
    // what the picker's search looks in: the English and the translated text, and the type
    d.find = fold([d.name, tc(d.name), d.desc, tc(d.desc), d.category, tc(d.category), d.type].join(' '));
    d.name = tc(d.name);
    d.desc = tc(d.desc);
    for (const o of d.options || []) {
      o.label = tc(o.label);
      for (const ch of o.choices || []) if (ch[1]) ch[1] = tc(ch[1]);
    }
  }
  return (catalog = c);
}

/** Opens edit mode on the page that is showing (landscape only: upright packs the page by itself). */
export async function enterEdit() {
  if (ed || PREVIEW) return;
  if (isPortrait()) { toast(t('edit.rotate'), 'warn'); return; }
  try { await loadCatalog(); } catch (_) { toast(t('edit.noCatalog'), 'err'); return; }
  if (ed) return;
  haptic();
  const g = designGrid(window.innerWidth, window.innerHeight, { tabletRows: cfg.display?.tabletRows === true });
  ed = {
    // the version the draft starts from: a change made on the computer meanwhile makes Done fail instead of undoing it
    cols: g.cols, rows: g.rows, dirty: new Set(), order: false, version: cfgVersion,
    // a copy of every page this device shows, hidden ones too; widgets carry what the phone may change
    pages: (cfg.pages || []).map((p) => ({ id: p.id, title: p.title, icon: p.icon, enabled: p.enabled !== false,
      widgets: (p.widgets || []).map((w) => ({ id: w.id, type: w.type, x: w.x, y: w.y, w: w.w, h: w.h, landscapeHidden: w.landscapeHidden === true,
        options: { ...(w.options || {}) }, set: new Set(), isNew: false })) })),
  };
  setEditLock(true);
  document.body.classList.add('pb-editing');
  document.body.append(toolbar());
  renderAll();
}

function toolbar() {
  const btn = (cls, text, fn) => { const b = h('button', 'pe-btn ' + cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); return b; };
  return h('div', 'pe-bar', btn('pe-cancel', t('edit.cancel'), () => exitEdit()),
    btn('pe-add', '＋ ' + t('edit.add'), () => openPicker(null)),
    btn('pe-pages', t('edit.pages'), openPages),
    h('span', 'pe-hint', t('edit.hint')),
    btn('pe-done primary', t('edit.done'), save));
}

const pageOfSection = (sec) => ed.pages.find((p) => p.id === sec.dataset.id);
const realBoxes = (pageId) => mounted.filter((m) => m.ctx.page.id === pageId);

/** Draws the edit layer on every page in the pager: a cell grid that takes the taps, and a frame per widget. */
function renderAll() {
  pager.querySelectorAll(':scope > .page').forEach((sec) => renderPage(sec));
}

function renderPage(sec) {
  const p = pageOfSection(sec), grid = sec.querySelector('.grid');
  if (!p || !grid) return;
  grid.querySelectorAll('.pe-layer, .pe-box').forEach((n) => n.remove());
  const ids = new Set(p.widgets.map((w) => w.id));
  // the real widgets follow the draft: moved, resized, or out of sight once removed
  for (const m of realBoxes(p.id)) {
    const w = p.widgets.find((x) => x.id === m.ctx.w.id);
    m.ctx.box.style.display = ids.has(m.ctx.w.id) ? '' : 'none';
    if (w) m.ctx.box.style.gridArea = area(w);
  }
  const layer = h('div', 'pe-layer');
  for (let y = 0; y < ed.rows; y++) for (let x = 0; x < ed.cols; x++) {
    const c = h('div', 'pe-cell');
    c.addEventListener('click', (e) => { e.stopPropagation(); openPicker({ sec, page: p, x, y }); });
    layer.append(c);
  }
  grid.append(layer);
  for (const w of placed(p)) if (w.x < ed.cols && w.y < ed.rows) grid.append(frame(sec, p, w));
}

const area = (w) => `${w.y + 1} / ${w.x + 1} / span ${Math.max(1, w.h)} / span ${Math.max(1, w.w)}`;
const shownArea = (w) => `${w.y + 1} / ${w.x + 1} / span ${Math.max(1, Math.min(w.h, ed.rows - w.y))} / span ${Math.max(1, Math.min(w.w, ed.cols - w.x))}`;

function frame(sec, p, w) {
  const d = def(w.type);
  const box = h('div', 'pe-box' + (w.isNew ? ' new' : ''), h('span', 'pe-name', emo(WIDGET_ICONS[w.type] || d?.icon || '◻', 'm'), ' ', rich(d?.name || w.type)));
  box.dataset.id = w.id;
  box.style.gridArea = shownArea(w);
  const small = (cls, text, label, fn) => {
    const b = h('button', 'pe-mini ' + cls, text);
    b.type = 'button'; b.setAttribute('aria-label', label); b.title = label;
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); haptic(); fn(); });
    return b;
  };
  box.append(small('pe-x', '✕', t('edit.remove'), () => {
    p.widgets.splice(p.widgets.indexOf(w), 1);
    ed.dirty.add(p.id);
    renderPage(sec);
  }));
  if ((d?.options || []).some((o) => editable(w.type, o))) box.append(small('pe-gear', '⚙', t('edit.options'), () => openOptions(p, w)));
  for (const dir of ['n', 's', 'e', 'w', 'se']) {
    const hd = h('span', 'pe-h pe-h-' + dir);
    hd.addEventListener('pointerdown', (e) => drag(e, sec, p, w, dir));
    box.append(hd);
  }
  box.addEventListener('pointerdown', (e) => drag(e, sec, p, w, ''));
  return box;
}

/** Moves (dir '') or resizes a widget by whole cells; dropped onto one other widget, that one takes its starting corner. */
function drag(e, sec, p, w, dir) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  const grid = sec.querySelector('.grid'), r = grid.getBoundingClientRect();
  const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
  const cw = (r.width + gap) / ed.cols, ch = (r.height + gap) / ed.rows;
  const d = def(w.type) || { minW: 1, minH: 1 };
  const minW = Math.min(d.minW, ed.cols), minH = Math.min(d.minH, ed.rows);
  const s = { x: w.x, y: w.y, w: w.w, h: w.h }, sx = e.clientX, sy = e.clientY;
  const clipped = s.y + s.h > ed.rows; // runs onto rows this screen lacks: it keeps its rows (as in the settings page)
  const el = e.currentTarget.closest('.pe-box');
  el.classList.add('drag');
  try { el.setPointerCapture(e.pointerId); } catch (_) {}
  let swap = null, moved = false;
  const paint = (o) => {
    grid.querySelector(`.pe-box[data-id="${CSS.escape(o.id)}"]`)?.style.setProperty('grid-area', shownArea(o));
    const m = realBoxes(p.id).find((x) => x.ctx.w.id === o.id);
    if (m) m.ctx.box.style.gridArea = area(o);
  };
  const others = (x, y, ww, hh) => placed(p).filter((o) => o !== w && hits(o, x, y, ww, hh));
  const swapFor = (x, y, ww, hh) => {
    const list = others(x, y, ww, hh);
    if (list.length !== 1) return null;
    const o = list[0], to = { x: s.x, y: s.y };
    if (o.y + o.h > ed.rows || to.x + o.w > ed.cols || to.y + o.h > ed.rows || hits({ ...to, w: o.w, h: o.h }, x, y, ww, hh)) return null;
    if (placed(p).some((q) => q !== w && q !== o && hits(q, to.x, to.y, o.w, o.h))) return null;
    return { o, home: { x: o.x, y: o.y }, to };
  };
  const onMove = (ev) => {
    const dx = Math.round((ev.clientX - sx) / cw), dy = Math.round((ev.clientY - sy) / ch);
    let { x, y, w: ww, h: hh } = s;
    if (!dir) {
      x = Math.max(0, Math.min(ed.cols - ww, s.x + dx));
      if (!clipped) y = Math.max(0, Math.min(ed.rows - hh, s.y + dy));
    } else {
      if (dir.includes('e')) ww = Math.max(minW, Math.min(ed.cols - s.x, s.w + dx));
      if (dir.includes('w')) { x = Math.min(s.x + s.w - minW, Math.max(0, s.x + dx)); ww = s.w + s.x - x; }
      if (!clipped && dir.includes('s')) hh = Math.max(minH, Math.min(ed.rows - s.y, s.h + dy));
      if (!clipped && dir.includes('n')) { y = Math.min(s.y + s.h - minH, Math.max(0, s.y + dy)); hh = s.h + s.y - y; }
    }
    if (x === w.x && y === w.y && ww === w.w && hh === w.h) return;
    // a widget swapped out of the way goes back home once the dragged one moves on
    const back = swap;
    if (back) { Object.assign(back.o, back.home); swap = null; }
    if (others(x, y, ww, hh).length && (dir || !(swap = swapFor(x, y, ww, hh)))) {
      if (back) { Object.assign(back.o, back.to); swap = back; } // blocked: keep the swap as it was
      return;
    }
    if (back) { paint(back.o); grid.querySelector('.pe-box.swap')?.classList.remove('swap'); }
    Object.assign(w, { x, y, w: ww, h: hh });
    paint(w);
    if (swap) { Object.assign(swap.o, swap.to); paint(swap.o); grid.querySelector(`.pe-box[data-id="${CSS.escape(swap.o.id)}"]`)?.classList.add('swap'); }
    if (!moved) haptic();
    moved = true;
  };
  const onUp = () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    el.classList.remove('drag');
    grid.querySelector('.pe-box.swap')?.classList.remove('swap');
    if (moved) ed.dirty.add(p.id);
  };
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
}

/** First free spot for a ww × hh widget, near (x, y) when given, shrinking it to its minimum if the page is too full. */
function freeSpot(p, ww, hh, minW, minH, at) {
  ww = Math.min(ww, ed.cols); hh = Math.min(hh, ed.rows);
  const free = (x, y, a, b) => x + a <= ed.cols && y + b <= ed.rows && !placed(p).some((o) => hits(o, x, y, a, b));
  for (let h2 = hh; h2 >= Math.min(minH, hh); h2--)
    for (let w2 = ww; w2 >= Math.min(minW, ww); w2--) {
      if (at && free(at.x, at.y, w2, h2)) return { x: at.x, y: at.y, w: w2, h: h2 };
      for (let y = 0; y + h2 <= ed.rows; y++) for (let x = 0; x + w2 <= ed.cols; x++) if (free(x, y, w2, h2)) return { x, y, w: w2, h: h2 };
    }
  return null;
}

function currentPage() {
  const sec = pager.querySelectorAll(':scope > .page')[curPage];
  return sec ? { sec, p: pageOfSection(sec) } : null;
}

// ---- sheets: the widget picker, a widget's options, the page list
function sheet(title, ...body) {
  closeSheet();
  const close = h('button', 'pe-btn primary', t('edit.close'));
  close.type = 'button';
  close.addEventListener('click', closeSheet);
  const s = h('div', 'pe-sheet', h('div', 'pe-sheet-card', h('div', 'pe-sheet-head', h('b', null, rich(title)), close), h('div', 'pe-sheet-body', ...body)));
  s.addEventListener('click', (e) => { if (e.target === s) closeSheet(); });
  s.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.append(s);
  return s;
}
function closeSheet() { document.querySelectorAll('.pe-sheet').forEach((n) => n.remove()); }

function openPicker(cell) {
  const cur = cell ? { sec: cell.sec, p: cell.page } : currentPage();
  if (!cur?.p) return;
  const tc = (s) => (I18n?.tc ? I18n.tc(s) : s);
  const list = catalog.widgets.filter((d) => !NOT_ADDABLE.has(d.type) && W[d.type]); // the panel cannot draw a type it does not know
  const rank = (c) => { const i = CAT_ORDER.indexOf(c); return i < 0 ? CAT_ORDER.length : i; };
  const cats = [...new Set(list.map((d) => d.category))].sort((a, b) => rank(a) - rank(b));
  const used = new Set(cur.p.widgets.map((w) => w.type));
  let cat = '', q = '';
  const btn = (cls, ...kids) => { const b = h('button', cls, ...kids); b.type = 'button'; return b; };
  const tile = (d) => {
    const b = btn('pe-tile', h('span', 'pe-tile-ico', emo(WIDGET_ICONS[d.type] || d.icon, 'm')),
      h('span', 'pe-tile-txt', h('b', null, rich(d.name)), h('small', null, d.desc || '')),
      h('span', 'pe-tile-meta', h('span', 'pe-tile-size', `${d.w}×${d.h}`), used.has(d.type) ? h('span', 'pe-tile-used', t('edit.onPage')) : ''));
    b.addEventListener('click', () => { addWidget(cur.sec, cur.p, d, cell); closeSheet(); });
    return b;
  };
  const results = h('div', 'pe-results');
  const draw = () => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const shown = list.filter((d) => (!cat || d.category === cat) && words.every((w) => d.find.includes(w)));
    results.replaceChildren(...(shown.length ? cats.map((c) => {
      const g = shown.filter((d) => d.category === c);
      return g.length ? h('div', 'pe-group', cat ? '' : h('div', 'pe-cat', tc(c)), h('div', 'pe-tiles', g.map(tile))) : '';
    }) : [h('p', 'pe-empty', t('edit.noResults'))]));
  };
  const input = h('input', 'pe-search-in');
  Object.assign(input, { type: 'text', placeholder: t('edit.search'), autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
  input.setAttribute('aria-label', t('edit.search'));
  input.setAttribute('autocapitalize', 'off');
  const clear = btn('pe-search-x', '✕');
  clear.setAttribute('aria-label', t('edit.clear'));
  clear.hidden = true;
  const setQ = (v) => { q = v; clear.hidden = !q; draw(); s.querySelector('.pe-sheet-body').scrollTop = 0; };
  input.addEventListener('input', () => setQ(input.value));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); }); // Search on the keyboard: hide it, show the results
  clear.addEventListener('pointerdown', (e) => e.preventDefault()); // keeps the keyboard as it is
  clear.addEventListener('click', () => { input.value = ''; setQ(''); });
  const chips = h('div', 'pe-catbar', ['', ...cats].map((c) => {
    const n = c ? list.filter((d) => d.category === c).length : list.length;
    const b = btn('pe-chip' + (c === cat ? ' on' : ''), c ? tc(c) : t('edit.all'), h('small', null, String(n)));
    b.addEventListener('click', () => { cat = c; chips.querySelectorAll('.pe-chip').forEach((x) => x.classList.toggle('on', x === b)); setQ(q); });
    return b;
  }));
  draw();
  // no autofocus: the keyboard opens only when the field is tapped
  const s = sheet(t('edit.pickWidget'), h('div', 'pe-pick-top', h('div', 'pe-search', h('span', 'pe-search-ico', '⌕'), input, clear), chips), results);
  s.classList.add('pe-picker');
  // the keyboard: where the WebView only shrinks the visual viewport, the sheet shrinks with it so the results stay above
  const vv = window.visualViewport;
  if (vv) {
    const fit = () => {
      if (!s.isConnected) { vv.removeEventListener('resize', fit); return; }
      Object.assign(s.style, { top: `${vv.offsetTop}px`, height: `${vv.height}px` });
    };
    vv.addEventListener('resize', fit);
  }
}

function addWidget(sec, p, d, cell) {
  const spot = freeSpot(p, d.w, d.h, d.minW, d.minH, cell);
  if (!spot) { toast(t('edit.full'), 'warn'); return; }
  const base = d.type.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'w';
  let id = base;
  for (let i = 2; p.widgets.some((w) => w.id === id); i++) id = `${base}-${i}`;
  // the catalog's defaults, written out as the settings page does, so the agent and the panel see the same values
  const options = {};
  for (const o of d.options || []) if (editable(d.type, o) && o.default !== undefined) options[o.key] = Array.isArray(o.default) ? [...o.default] : o.default;
  p.widgets.push({ id, type: d.type, ...spot, landscapeHidden: false, options, set: new Set(Object.keys(options)), isNew: true });
  ed.dirty.add(p.id);
  haptic();
  renderPage(sec);
}

function openOptions(p, w) {
  const d = def(w.type);
  const val = (o) => (o.key in w.options ? w.options[o.key] : o.default);
  const setv = (o, v) => { w.options[o.key] = v; w.set.add(o.key); ed.dirty.add(p.id); };
  const rows = [];
  let hidden = false;
  const draw = () => {
    rows.length = 0; hidden = false;
    for (const o of d.options || []) {
      if (!editable(w.type, o)) { hidden = true; continue; }
      if (o.showWhen && val(d.options.find((x) => x.key === o.showWhen.key) || {}) === o.showWhen.not) continue;
      rows.push(field(o, val(o), (v) => { setv(o, v); if (d.options.some((x) => x.showWhen?.key === o.key)) refresh(); }));
    }
    if (!rows.length) rows.push(h('p', 'pe-note', t('edit.noOptions')));
    if (hidden) rows.push(h('p', 'pe-note', t('edit.onPc')));
  };
  const refresh = () => { draw(); s.querySelector('.pe-sheet-body').replaceChildren(...rows); };
  draw();
  const s = sheet(`${d.icon || ''} ${d.name}`, ...rows);
}

/** One touch-sized field for an option of the catalog (widgets.json); onChange gets the new value. */
function field(o, v, onChange) {
  const row = (...kids) => h('div', 'pe-field', h('label', null, o.label), ...kids);
  const input = (type, value, on) => { const i = h('input'); i.type = type; i.value = value ?? ''; i.addEventListener('change', () => on(i.value)); return i; };
  switch (o.type) {
    case 'bool': {
      const b = h('button', 'pe-toggle' + (v !== false ? ' on' : ''), h('i'));
      b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(v !== false));
      b.addEventListener('click', () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); onChange(on); });
      return h('div', 'pe-field pe-inline', h('label', null, o.label), b);
    }
    case 'number': {
      const step = o.step || 1, clamp = (n) => Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, n));
      const i = input('number', v, (x) => { const n = x === '' ? o.default : clamp(Number(x)); i.value = n; onChange(n); });
      i.inputMode = 'decimal';
      const bump = (k) => { const b = h('button', 'pe-step', k > 0 ? '+' : '−'); b.type = 'button'; b.addEventListener('click', () => { const n = clamp((Number(i.value) || 0) + k * step); i.value = n; onChange(n); }); return b; };
      return row(h('div', 'pe-num', bump(-1), i, bump(1)));
    }
    case 'select': {
      const sel = h('select');
      const list = [...(o.choices || [])];
      if (v != null && !list.some((c) => c[0] === v)) list.push([v, String(v)]);
      for (const [k, l] of list) { const op = h('option', null, l); op.value = k; op.selected = k === v; sel.append(op); }
      sel.addEventListener('change', () => onChange(sel.value));
      return row(sel);
    }
    case 'multi': case 'shortcuts': {
      const choices = o.type === 'shortcuts' ? (cfg.shortcuts || []).map((s) => [s.id, `${s.icon || ''} ${s.label || s.id}`]) : (o.choices || []);
      let cur = Array.isArray(v) ? [...v] : [];
      return row(h('div', 'pe-chips', choices.map(([k, l]) => {
        const c = h('button', 'pe-chip' + (cur.includes(k) ? ' on' : ''), rich(l));
        c.type = 'button';
        c.addEventListener('click', () => {
          cur = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
          c.classList.toggle('on', cur.includes(k));
          onChange(choices.map((x) => x[0]).filter((x) => cur.includes(x)).concat(cur.filter((x) => !choices.some((c2) => c2[0] === x))));
        });
        return c;
      })));
    }
    case 'shortcut': {
      const sel = h('select');
      for (const [k, l] of [['', '—'], ...(cfg.shortcuts || []).map((s) => [s.id, `${s.icon || ''} ${s.label || s.id}`])]) { const op = h('option', null, l); op.value = k; op.selected = k === (v || ''); sel.append(op); }
      sel.addEventListener('change', () => onChange(sel.value));
      return row(sel);
    }
    case 'color': {
      const pick = input('color', /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#fbbf24', (x) => onChange(x));
      return row(h('div', 'pe-swatches', SWATCHES.map((c) => { const b = h('button', 'pe-swatch'); b.type = 'button'; b.style.background = c; b.addEventListener('click', () => { pick.value = c; onChange(c); }); return b; }), pick));
    }
    case 'textarea': case 'lines': {
      const ta = h('textarea');
      ta.rows = 4; ta.value = o.type === 'lines' ? (Array.isArray(v) ? v.join('\n') : String(v ?? '')) : String(v ?? '');
      ta.addEventListener('change', () => onChange(o.type === 'lines' ? ta.value.split('\n').map((x) => x.trim()).filter(Boolean) : ta.value));
      return row(ta);
    }
    default: // text
      return row(input('text', v, (x) => onChange(x)));
  }
}

function openPages() {
  const list = h('div', 'pe-pagelist');
  const draw = () => list.replaceChildren(...ed.pages.map((p, i) => {
    const b = (text, label, fn, off) => { const x = h('button', 'pe-step', text); x.type = 'button'; x.disabled = off; x.setAttribute('aria-label', label); x.title = label; x.addEventListener('click', () => { haptic(); fn(); draw(); }); return x; };
    const move = (k) => { const [q] = ed.pages.splice(i, 1); ed.pages.splice(i + k, 0, q); ed.order = true; };
    const vis = h('button', 'pe-chip' + (p.enabled ? ' on' : ''), p.enabled ? t('edit.shown') : t('edit.hidden'));
    vis.type = 'button';
    vis.addEventListener('click', () => {
      // at least one page stays shown
      if (p.enabled && ed.pages.filter((x) => x.enabled).length < 2) return;
      p.enabled = !p.enabled; ed.order = true; haptic(); draw();
    });
    return h('div', 'pe-page' + (p.enabled ? '' : ' off'), h('span', 'pe-page-name', rich(`${p.icon || ''} ${p.title || p.id}`)),
      b('▲', t('edit.up'), () => move(-1), i === 0), b('▼', t('edit.down'), () => move(1), i === ed.pages.length - 1), vis);
  }));
  draw();
  sheet(t('edit.pages'), list, h('p', 'pe-note', t('edit.pagesHint')));
}

// ---- Done and Cancel
function payload() {
  return {
    pages: ed.pages.map((p) => {
      const e = { id: p.id, enabled: p.enabled };
      if (ed.dirty.has(p.id)) e.widgets = p.widgets.map((w) => {
        const o = { id: w.id, type: w.type, x: w.x, y: w.y, w: w.w, h: w.h };
        // only what was changed here: the agent keeps the rest of the widget as saved
        if (w.set.size) o.options = Object.fromEntries([...w.set].filter((k) => k in w.options).map((k) => [k, w.options[k]]));
        return o;
      });
      return e;
    }),
  };
}

let saving = false;
async function save() {
  if (!ed || saving) return;
  if (!ed.dirty.size && !ed.order) { exitEdit(); return; }
  saving = true;
  toast(t('edit.saving'));
  try {
    const url = `${API}/layout?layout=${encodeURIComponent(JSON.stringify(payload()))}&version=${encodeURIComponent(ed.version ?? '')}`;
    const r = await fetch(url, { method: 'POST', headers: { ...PANEL_HEADERS, 'X-PhoneBox-Timeout': '10000' }, cache: 'no-store' });
    const body = await r.json().catch(() => ({}));
    if (r.status === 409) { toast(t('edit.conflict'), 'err', '', 5); exitEdit(); loadConfig(); return; }
    if (r.status === 413 || r.status === 414 || r.status === 431) { toast(t('edit.tooBig'), 'err', '', 5); return; }
    if (!r.ok) { toast(t('edit.failed', { error: body.error || 'HTTP ' + r.status }), 'err', '', 6); return; }
    localWriteStored(body.version);
    exitEdit(false);
    await loadConfig();
    rebuildLayout();
    toast(t('edit.saved'), 'ok');
  } catch (e) {
    toast(t('edit.failed', { error: e.message }), 'err', '', 6);
  } finally { saving = false; }
}

/** Leaves edit mode; the page is drawn again from the saved settings (rebuild false: the caller does it). */
export function exitEdit(rebuild = true) {
  if (!ed) return;
  ed = null;
  closeSheet();
  document.querySelector('.pe-bar')?.remove();
  document.body.classList.remove('pb-editing');
  setEditLock(false);
  if (rebuild) rebuildLayout();
}
