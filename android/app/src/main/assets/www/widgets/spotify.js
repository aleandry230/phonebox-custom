// custom: spotify widget. A Now playing card for Spotify only (style.css "custom: spotify widget").
// The song comes from the media session the agent already reads (`media`); when another player holds that session, the
// Control Deck's player list (/controls/state) still names Spotify's own session, with its shuffle and repeat. The Spotify
// Web API connection (desktop settings) is optional: with it the card also has a heart (save to library) and "up next".
import { W } from '../registry.js';
import { API, api, averageColor, curPage, fmtTime, h, haptic, media, mediaPosMs, pages, phoneMediaArt, phoneMediaControl, setArtColor, setMediaState, store, t, tp } from '../main.js';
import { deckCommand, deckState } from './controls.js';

const isSpotify = (name) => /spotify/i.test(name || '');
const COVER = /^https:\/\/i\.scdn\.co\/image\/[A-Za-z0-9]+$/; // the only covers the agent passes on
const svg = (body, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const ICON = {
  play: svg('<path d="M8 5.6v12.8a1 1 0 0 0 1.53.85l10.1-6.4a1 1 0 0 0 0-1.7L9.53 4.75A1 1 0 0 0 8 5.6z"/>', 'i-play'),
  pause: svg('<rect x="6.5" y="5" width="3.8" height="14" rx="1.1"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.1"/>', 'i-pause'),
  prev: svg('<rect x="5" y="5.5" width="2.2" height="13" rx="1"/><path d="M19 6.4v11.2a.9.9 0 0 1-1.4.74l-8.1-5.6a.9.9 0 0 1 0-1.48l8.1-5.6a.9.9 0 0 1 1.4.74z"/>'),
  next: svg('<rect x="16.8" y="5.5" width="2.2" height="13" rx="1"/><path d="M5 6.4v11.2a.9.9 0 0 0 1.4.74l8.1-5.6a.9.9 0 0 0 0-1.48l-8.1-5.6A.9.9 0 0 0 5 6.4z"/>'),
  heart: svg('<path d="M12 20.2 4.7 13A4.8 4.8 0 0 1 11.5 6.2l.5.5.5-.5a4.8 4.8 0 0 1 6.8 6.8z"/>'),
  shuffle: svg('<path d="M16 4h4v4M4 19.5 20 4M20 16v4h-4M14.5 14.5 20 20M4 4.5l5 5"/>'),
  repeat: svg('<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13"/><text class="sp-one" x="12" y="14.6" text-anchor="middle">1</text>'),
  disc: svg('<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="2.2"/>'),
};

W.spotify = {
  needs: ['state', 'fast', 'media', 'tick'], // 'media': the agent reads the players every second while this is on screen
  create(box, { o, page }) {
    if (/^#[0-9a-f]{6}$/i.test(o.accent || '')) box.style.setProperty('--sp-accent', o.accent);
    box.classList.toggle('sp-nocontrols', o.controls === false);
    box.innerHTML = `
      <div class="sp-bg"></div><div class="sp-in">
      <div class="sp-art"><img alt="" decoding="async" draggable="false">${ICON.disc}</div>
      <div class="sp-meta">
        <div class="sp-top"><span class="sp-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="sp-src">Spotify</span>
          <button class="sp-heart" type="button" hidden>${ICON.heart}</button></div>
        <div class="sp-title"></div><div class="sp-artist"></div>
      </div>
      <div class="sp-prog"><div class="sp-bar"><div class="sp-fill"></div></div><div class="sp-times"><span class="sp-pos">0:00</span><span class="sp-rem"></span></div></div>
      <div class="sp-ctl">
        <button class="sp-b sp-mode sp-shuffle" type="button" data-op="shuffle" hidden>${ICON.shuffle}</button>
        <button class="sp-b" type="button" data-op="prev">${ICON.prev}</button>
        <button class="sp-b sp-play" type="button" data-op="playpause">${ICON.play}${ICON.pause}</button>
        <button class="sp-b" type="button" data-op="next">${ICON.next}</button>
        <button class="sp-b sp-mode sp-repeat" type="button" data-op="repeat" hidden>${ICON.repeat}</button>
      </div>
      <button class="sp-next" type="button" hidden><span class="sp-next-k"></span><span class="sp-next-v"></span></button>
      </div><div class="sp-hint"></div>`;
    const q = (s) => box.querySelector(s);
    const img = q('.sp-art img'), bg = q('.sp-bg'), fill = q('.sp-fill'), heart = q('.sp-heart'), next = q('.sp-next');
    const label = (el, text) => { el.setAttribute('aria-label', text); el.title = text; };
    label(q('[data-op="prev"]'), tp('Previous track')); label(q('[data-op="next"]'), tp('Next track'));
    label(q('[data-op="playpause"]'), tp('Play or pause')); label(q('.sp-shuffle'), tp('Shuffle')); label(q('.sp-repeat'), tp('Repeat'));
    label(heart, tp('Save to library'));
    q('.sp-next-k').textContent = t('w.upNext');
    q('.sp-hint').textContent = tp('Connect Spotify in desktop settings for likes and up next');

    let deck = null, deckAt = 0, deckDue = 0, deckBusy = false; // Spotify's session in the Control Deck's player list
    let sp = null, spDue = 0, spBusy = false;                  // the Web API's answer, while connected
    let cur = null, artKey = null, shownSec = -1;
    const liked = new Set(store.get('sp-liked', []));

    // the cover drawn once into a tiny blurred canvas and stretched over the card (as the media card does): no CSS filter to repaint
    const paintBackdrop = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 24;
        const g = c.getContext('2d'); g.filter = 'blur(2px) saturate(1.4)';
        g.drawImage(img, -6, -6, 36, 36);
        bg.style.backgroundImage = `url(${c.toDataURL()})`; bg.classList.add('on');
      } catch (_) { bg.classList.remove('on'); } // a cover from another site without CORS: no glow, the cover itself still shows
    };
    const noArt = () => { img.classList.remove('on'); bg.classList.remove('on'); };
    img.addEventListener('load', () => { img.classList.add('on'); paintBackdrop(); if (cur?.src === 'media') setArtColor(averageColor(img)); });
    img.addEventListener('error', noArt);

    /** What the card shows: the session's song when it is Spotify's, else Spotify's own session from the deck list. */
    const pick = () => {
      if (media && isSpotify(media.app)) {
        return { src: 'media', m: media, title: media.title, artist: media.artist,
          art: media.artId ? (media.phone ? phoneMediaArt(media.artId) : `${API}/art?id=${media.artId}`) : '', key: 'm' + media.artId };
      }
      const p = deck?.media?.find((x) => isSpotify(x.name));
      if (!p) return null;
      const same = sp?.current && sp.current.name === p.title ? sp.current : null; // the Web API names the artist and the cover
      const m = { playing: p.playing, posMs: p.position, durMs: p.duration, canSeek: p.canSeek, at: deckAt };
      return { src: 'deck', id: p.id, m, title: p.title, artist: same?.artist || '', art: COVER.test(same?.image || '') ? same.image : '', key: 'd' + (same?.image || p.title) };
    };
    const spotDeck = () => deck?.media?.find((x) => isSpotify(x.name)) || null;

    const paintPos = () => {
      const m = cur?.m;
      if (!m || !(m.durMs > 0)) return;
      const pos = mediaPosMs(m);
      fill.style.transform = `scaleX(${Math.min(1, pos / m.durMs).toFixed(4)})`;
      const sec = Math.floor(pos / 1000);
      if (sec === shownSec) return; // the texts once a second, not every 250 ms
      shownSec = sec;
      q('.sp-pos').textContent = fmtTime(pos);
      q('.sp-rem').textContent = '−' + fmtTime(m.durMs - pos);
    };

    const render = () => {
      cur = pick();
      box.classList.toggle('sp-idle', !cur);
      box.classList.toggle('sp-playing', !!cur?.m.playing);
      const connected = !!sp?.connected;
      box.classList.toggle('sp-noapi', !connected);
      if (!cur) {
        q('.sp-title').textContent = t('w.nothingPlaying');
        q('.sp-artist').textContent = tp('Play something on Spotify');
        heart.hidden = next.hidden = true;
        q('.sp-shuffle').hidden = q('.sp-repeat').hidden = true;
        if (artKey !== null) { artKey = null; noArt(); img.removeAttribute('src'); }
        if (!media) setArtColor(null);
        return;
      }
      q('.sp-title').textContent = cur.title || tp('Unknown track');
      q('.sp-artist').textContent = cur.artist || '';
      box.classList.toggle('sp-nolength', !(cur.m.durMs > 0));
      if (cur.key !== artKey) {
        artKey = cur.key; shownSec = -1;
        if (cur.art) img.src = cur.art; else { noArt(); img.removeAttribute('src'); }
      }
      paintPos();
      // the Web API extras: only while connected, only what the options allow
      const id = connected ? sp.current?.id : null;
      heart.hidden = o.heart === false || !id;
      heart.classList.toggle('on', !!id && liked.has(id));
      heart.setAttribute('aria-pressed', String(!!id && liked.has(id)));
      const up = connected && o.next !== false ? sp.queue?.[0] : null;
      next.hidden = !up;
      if (up) {
        q('.sp-next-v').replaceChildren(h('b', null, up.name || ''), up.artist ? h('span', null, up.artist) : '');
        next.dataset.id = up.id || '';
        label(next, t('w.upNext') + ': ' + (up.name || '') + (up.artist ? ' · ' + up.artist : ''));
      }
      // shuffle and repeat: what Spotify's session offers through the system's media controls
      const d = spotDeck();
      q('.sp-shuffle').hidden = !d?.canShuffle;
      q('.sp-shuffle').classList.toggle('on', !!d?.shuffle);
      q('.sp-shuffle').setAttribute('aria-pressed', String(!!d?.shuffle));
      q('.sp-repeat').hidden = !d?.canRepeat;
      q('.sp-repeat').classList.toggle('on', !!d && d.repeat !== 'None');
      q('.sp-repeat').classList.toggle('one', d?.repeat === 'Track');
    };

    const loadDeck = () => {
      deckBusy = true;
      deckState().then((d) => { deck = d; deckAt = performance.now(); render(); }, () => {}).finally(() => { deckBusy = false; });
    };
    const loadSpotify = () => {
      spBusy = true;
      api('/controls/spotify/state', 'GET', 20000)
        .then((d) => { sp = d?.connected ? d : null; }, () => { sp = null; })
        .finally(() => { spBusy = false; spDue = Date.now() + (sp ? 5000 : 60000); render(); }); // not connected: look again now and then
    };
    const refreshSoon = () => { deckDue = spDue = 0; setTimeout(() => { if (!deckBusy) loadDeck(); if (!spBusy) loadSpotify(); }, 700); };

    const command = async (op) => {
      haptic();
      const c = cur;
      if (!c) return;
      if (op === 'playpause') { // optimistic, as the media card does
        c.m.posMs = mediaPosMs(c.m); c.m.playing = !c.m.playing; c.m.at = performance.now();
        box.classList.toggle('sp-playing', c.m.playing);
      }
      try {
        if (c.src === 'media') {
          if (media?.phone) { phoneMediaControl(op); return; }
          const res = await api('/media/' + op, 'POST');
          if (res && typeof res === 'object' && 'media' in res) setMediaState(res.media);
        } else await deckCommand('media', { id: c.id, op });
      } catch (_) {}
      refreshSoon();
    };
    box.querySelectorAll('.sp-ctl [data-op]').forEach((b) => b.addEventListener('click', () => {
      const op = b.dataset.op, d = spotDeck();
      if (op === 'shuffle' || op === 'repeat') {
        if (!d) return;
        haptic();
        // Spotify's own order: off → all → one → off (the system's modes: 0 none, 1 track, 2 list)
        const value = op === 'shuffle' ? (d.shuffle ? 0 : 1) : d.repeat === 'None' ? 2 : d.repeat === 'List' ? 1 : 0;
        if (op === 'shuffle') d.shuffle = !d.shuffle; else d.repeat = ['None', 'Track', 'List'][value];
        render();
        deckCommand('media', { id: d.id, op, value }).catch(() => {}).finally(refreshSoon);
        return;
      }
      command(op);
    }));
    heart.addEventListener('click', async () => {
      const id = sp?.current?.id;
      if (!id || liked.has(id)) return; // the agent can save, not unsave: a saved song stays lit
      haptic();
      liked.add(id); render();
      try {
        const res = await api('/controls/spotify/action/favorite', 'POST', 20000);
        if (!res?.ok) throw new Error();
        store.set('sp-liked', [...liked].slice(-300));
      } catch (_) { liked.delete(id); render(); }
    });
    next.addEventListener('click', () => {
      if (!next.dataset.id) return;
      haptic();
      api('/controls/spotify/action/play-queued?' + new URLSearchParams({ id: next.dataset.id }), 'POST', 20000).catch(() => {}).finally(refreshSoon);
    });
    // the position bar: a tap moves the song there
    q('.sp-bar').addEventListener('click', (e) => {
      const c = cur;
      if (!c || !(c.m.durMs > 0) || c.m.canSeek === false) return;
      const r = e.currentTarget.getBoundingClientRect();
      const ms = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * c.m.durMs);
      haptic();
      c.m.posMs = ms; c.m.at = performance.now(); shownSec = -1;
      if (c.src === 'media') {
        c.m.hold = performance.now() + 2500; // the agent's next samples still hold the old position
        if (media?.phone) phoneMediaControl('seek', ms); else api('/media/seek?ms=' + ms, 'POST').catch(() => {});
      } else deckCommand('media', { id: c.id, op: 'seek', value: ms }).catch(() => {});
      paintPos();
    });
    // the cover: swipe sideways for the next / previous song; without the buttons a tap plays or pauses
    let x0 = null;
    const art = q('.sp-art');
    art.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    art.addEventListener('pointercancel', () => { x0 = null; });
    art.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) command(dx < 0 ? 'next' : 'prev');
      else if (o.controls === false) command('playpause');
    });

    render();
    return {
      update(kind) {
        if (kind === 'fast') { paintPos(); return; }
        if (kind === 'tick') {
          if (pages[curPage] !== page) return; // the neighbouring pages get ticks too: only the page on screen asks
          const now = Date.now();
          if (!deckBusy && now >= deckDue) { deckDue = now + 5000; loadDeck(); }
          if (!spBusy && now >= spDue && (o.heart !== false || o.next !== false)) { spDue = now + 5000; loadSpotify(); }
          return;
        }
        render();
      },
    };
  },
};
