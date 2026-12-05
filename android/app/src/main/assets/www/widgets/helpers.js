import { $, LOCALE, cfg, h, ringSvg, safeFetch, sizeCanvas, store } from '../main.js';

// ---------------------------------------------------------------- more widgets: helpers
export const inflight = {};
/** fetch() + JSON with a localStorage cache; returns stale data when offline. */
export function cached(key, url, maxAgeMs) {
  const c = store.get('nc:' + key, null);
  if (c && Date.now() - c.at < maxAgeMs) return Promise.resolve(c.data);
  if (inflight[key]) return inflight[key];
  const ctl = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => { ctl.abort(); reject(new Error('timeout')); }, 10_000);
  });
  const request = safeFetch(url, { signal: ctl.signal })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  inflight[key] = Promise.race([request, deadline])
    .then((data) => { store.set('nc:' + key, { at: Date.now(), data }); return data; })
    .catch((e) => { if (c) return c.data; throw e; })
    .finally(() => { clearTimeout(timer); delete inflight[key]; });
  return inflight[key];
}

/** Calls load() now and then every intervalMs while the widget is on a visible page. */
export function every(intervalMs, load, retryMs = 60_000) {
  let next = 0;
  return () => {
    if (Date.now() < next) return;
    next = Date.now() + intervalMs;
    // a load that returns false failed (offline, service down): try again soon, not after the whole interval
    Promise.resolve(load()).then((ok) => { if (ok === false) next = Math.min(next, Date.now() + retryMs); }, () => {});
  };
}

export function sparkLine(canvas, data, col) {
  if (!canvas.clientWidth || !data || data.length < 2) return;
  const [g, w, hh, dpr] = sizeCanvas(canvas);
  g.clearRect(0, 0, w, hh);
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1;
  g.beginPath();
  data.forEach((v, i) => { const x = (i / (data.length - 1)) * w, y = hh - 2 * dpr - ((v - min) / span) * (hh - 4 * dpr); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = col; g.lineWidth = 1.5 * dpr; g.lineJoin = 'round'; g.stroke();
}

export const fmtNum = (v) => (v == null ? '—' : v >= 1000 ? v.toLocaleString(LOCALE, { maximumFractionDigits: 0 }) : v >= 10 ? v.toFixed(2) : v.toPrecision(4));
export const pctSpan = (p) => { const e = h('span', 'chg ' + (p >= 0 ? 'up' : 'down'), `${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(2)}%`); return e; };
export const lines = (v, d) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : d).map((x) => String(x).trim()).filter(Boolean);

/** Gauge-style dial used by several widgets. */
export function dialEl() {
  const dial = h('div', 'g-dial'), val = h('div', 'g-val');
  dial.append(val);
  let svg = null;
  dial.set = (pct, text, unit, elapsed) => {
    if (svg) svg.remove();
    dial.insertAdjacentHTML('afterbegin', ringSvg(pct, elapsed)); // numbers only
    svg = dial.firstElementChild;
    val.replaceChildren(String(text), unit ? h('small', null, unit) : '');
  };
  return dial;
}

// custom: the analog watch face shared by the clock's dial style and the analog widget (style.css "custom: watch face").
// 60 minute ticks, 12 hour bars, numerals at 12/3/6/9 (a date window takes the 3), baton hands with an accent tip.
// The hands turn with a short CSS transform transition; each angle only steps forward by the shortest way, so 59 → 0 goes on.
let faceN = 0;
export function watchFace(el, { numerals = true, date = false } = {}) {
  const id = 'wf' + ++faceN;
  const at = (r, i, n) => [(50 + r * Math.sin((i * 2 * Math.PI) / n)).toFixed(2), (50 - r * Math.cos((i * 2 * Math.PI) / n)).toFixed(2)];
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const [x1, y1] = at(i % 5 ? 44.6 : 40.6, i, 60), [x2, y2] = at(46.4, i, 60);
    return `<line class="${i % 5 ? 'tk' : 'ix'}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');
  const nums = numerals ? [12, 3, 6, 9].filter((n) => !(date && n === 3)).map((n) => {
    const [x, y] = at(31.5, n % 12, 12);
    return `<text class="nu" x="${x}" y="${y}">${n}</text>`;
  }).join('') : '';
  el.innerHTML = `<svg class="wf" viewBox="0 0 100 100"><defs>` +
    `<radialGradient id="${id}f" cx="50%" cy="36%" r="64%"><stop offset="0" class="f0"/><stop offset="1" class="f1"/></radialGradient>` +
    `<radialGradient id="${id}v"><stop offset=".84" class="v0"/><stop offset="1" class="v1"/></radialGradient>` +
    `<linearGradient id="${id}r" x2="0" y2="1"><stop offset="0" class="r0"/><stop offset="1" class="r1"/></linearGradient>` +
    `<filter id="${id}s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy=".7" stdDeviation=".7" flood-color="#000" flood-opacity=".55"/></filter></defs>` +
    `<circle cx="50" cy="50" r="48.6" fill="url(#${id}f)"/><circle cx="50" cy="50" r="48.6" fill="url(#${id}v)"/>` +
    `<circle class="rim" cx="50" cy="50" r="48.6" stroke="url(#${id}r)"/>${ticks}${nums}` +
    (date ? '<g class="win"><rect x="76" y="45.8" width="10" height="8.4" rx="1.5"/><text x="81" y="50.1"></text></g>' : '') +
    `<g filter="url(#${id}s)">` +
    '<g class="hand hh"><rect x="49.35" y="40" width="1.3" height="10"/><rect x="48.2" y="24.5" width="3.6" height="18" rx="1.8"/></g>' +
    '<g class="hand mh"><rect x="49.4" y="40" width="1.2" height="10"/><rect x="48.7" y="6.6" width="2.6" height="36" rx="1.3"/>' +
    '<rect class="lume" x="48.7" y="6.6" width="2.6" height="7.5" rx="1.3"/></g><circle class="cap" cx="50" cy="50" r="2.9"/></g>' +
    '<g class="hand ds"><line x1="50" y1="50" x2="50" y2="4.2"/><line class="tail" x1="50" y1="50" x2="50" y2="59.5"/><circle cx="50" cy="50" r="1.8"/></g>' +
    '<circle class="pin" cx="50" cy="50" r=".75"/></svg>';
  const svg = el.firstElementChild, win = svg.querySelector('.win text'), deg = {}, hands = {};
  for (const k of ['hh', 'mh', 'ds']) hands[k] = svg.querySelector('.' + k);
  const turn = (k, a) => {
    const was = deg[k] ?? a;
    let d = (((a - was) % 360) + 360) % 360;
    if (d > 180) d -= 360; // a clock set back turns back; anything else goes forward
    deg[k] = was + d;
    hands[k].style.transform = `rotate(${deg[k].toFixed(2)}deg)`;
  };
  let started = false;
  // S = null hides the seconds hand; the first call places the hands without a sweep
  return {
    svg,
    set(H, M, S = null, day) {
      svg.classList.toggle('live', started);
      started = true;
      turn('hh', (H % 12) * 30 + M * 0.5);
      turn('mh', M * 6); // once a minute even with seconds on: a hand creeping every second would keep the face repainting
      hands.ds.classList.toggle('off', S == null);
      if (S != null) turn('ds', S * 6);
      if (win && day != null) win.textContent = day;
    },
  };
}

export function canKillAnywhere() {
  return (cfg.pages || []).some((p) => p.enabled !== false && (p.widgets || []).some((w) => w.type === 'processes' && w.options?.allowKill !== false));
}
