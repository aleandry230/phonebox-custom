import { API, PANEL_HEADERS, curPage, h, pages, t } from '../main.js';
import { W } from '../registry.js';

// ---------------------------------------------------------------- second screen
// The phone as an extra monitor (SecondScreen.cs): the Virtual Display Driver's monitor, one JPEG per request, drawn on a
// canvas, and touches sent back as clicks on it. The agent captures only while this widget asks, so it asks only while it
// is really on screen. Tap = click, drag = drag, hold = right click.
// shortcut: JPEG polling capped at 10 pictures a second, each touch one request; move to a stream (H.264/WebCodecs) and
// the native trackpad socket if the latency matters.
const EVERY_MS = 100;
const HOLD_MS = 600, SLOP_PX = 10;
const STATES = { off: 'w.screen.off', unsupported: 'w.screen.unsupported', 'no-monitor': 'w.screen.noMonitor', 'no-picture': 'w.screen.noPicture' };

W.screen = {
  needs: ['tick'],
  create(box, { page }) {
    box.classList.add('scr');
    const canvas = h('canvas', 'scr-pic no-hold');
    const note = h('div', 'empty scr-note', t('w.screen.starting'));
    box.append(canvas, note);
    const ctx = canvas.getContext('2d');
    let alive = true, running = false, shown = false;

    const visible = () => alive && box.isConnected && !document.hidden && !document.body.classList.contains('night')
      && pages[curPage] === page && !box.closest('.stack-item:not(.active)');
    const say = (text) => { note.textContent = text || ''; note.hidden = !text; };
    const blank = () => { shown = false; ctx.clearRect(0, 0, canvas.width, canvas.height); };

    const one = async () => {
      const ctl = new AbortController();
      const late = setTimeout(() => ctl.abort(), 8000);
      try {
        const r = await fetch(`${API}/screen/frame`, { cache: 'no-store', headers: PANEL_HEADERS, signal: ctl.signal });
        if (r.ok) {
          const pic = await createImageBitmap(await r.blob());
          if (canvas.width !== pic.width || canvas.height !== pic.height) { canvas.width = pic.width; canvas.height = pic.height; }
          ctx.drawImage(pic, 0, 0);
          pic.close();
          shown = true;
          say('');
          return EVERY_MS;
        }
        const body = await r.json().catch(() => ({}));
        blank();
        say(t(STATES[body.state] || 'w.screen.noPicture'));
        return 2000;
      } catch (_) {
        blank();
        say(t('w.offline'));
        return 3000;
      } finally { clearTimeout(late); }
    };

    const loop = async () => {
      if (running) return;
      running = true;
      try {
        while (visible()) {
          const started = Date.now();
          const wait = await one();
          if (!visible()) break;
          await new Promise((done) => setTimeout(done, Math.max(0, wait - (Date.now() - started))));
        }
      } finally {
        running = false;
        if (!visible()) { blank(); say(t('w.screen.starting')); }
      }
    };

    // ---- touches: a fraction of the picture (object-fit: contain leaves bars on two sides), sent one at a time, in order
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      const s = Math.min(r.width / canvas.width, r.height / canvas.height), w = canvas.width * s, hh = canvas.height * s;
      return { x: (e.clientX - r.left - (r.width - w) / 2) / w, y: (e.clientY - r.top - (r.height - hh) / 2) / hh };
    };
    let chain = Promise.resolve(), pendingMove = null;
    const post = (type, p) => fetch(`${API}/screen/input?type=${type}&x=${p.x.toFixed(5)}&y=${p.y.toFixed(5)}`,
      { method: 'POST', cache: 'no-store', headers: PANEL_HEADERS }).catch(() => {});
    const send = (type, p) => { chain = chain.then(() => post(type, p)); };
    // a drag sends only the latest position once the previous request is done
    const move = (p) => {
      if (pendingMove) { pendingMove.p = p; return; }
      pendingMove = { p };
      chain = chain.then(() => { const q = pendingMove.p; pendingMove = null; return post('move', q); });
    };

    let press = null; // { id, x0, y0, start, dragging, done, timer }
    canvas.addEventListener('pointerdown', (e) => {
      if (!shown || press) return;
      canvas.setPointerCapture?.(e.pointerId);
      const start = at(e);
      press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, start, dragging: false, done: false };
      press.timer = setTimeout(() => { if (press && !press.dragging) { press.done = true; send('right', start); } }, HOLD_MS);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id || press.done) return;
      if (!press.dragging) {
        if (Math.hypot(e.clientX - press.x0, e.clientY - press.y0) < SLOP_PX) return;
        clearTimeout(press.timer);
        press.dragging = true;
        send('down', press.start);
      }
      move(at(e));
    });
    const end = (e) => {
      if (!press || e.pointerId !== press.id) return;
      clearTimeout(press.timer);
      const p = at(e);
      if (press.dragging) send('up', p);
      else if (!press.done && e.type === 'pointerup') send('click', p);
      press = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    return {
      update() { if (visible()) loop(); },
      destroy() {
        alive = false;
        if (press?.dragging) send('up', press.start); // never leave the button held down
        press = null;
      },
    };
  },
};
