import { API, PANEL_HEADERS, ago, api, cfg, fmtDur, h, haptic, t, toast } from '../main.js';
import { W } from '../registry.js';
import { every } from './helpers.js';

// ---------------------------------------------------------------- Steam library (read from Steam's files by the agent)

/** Up to two letters of a game's name, shown until (or instead of) its cover. */
export const gameInitials = (name) => String(name || '?').split(/[\s:._–-]+/).filter(Boolean).slice(0, 2)
  .map((w) => Array.from(w)[0]).join('').toUpperCase() || '?';

/** A game's cover over its initials: from Steam's library cache, or for one of your own games the picture uploaded
 *  for its shortcut. `art`: pictures tried first, in order (the showcase's landscape art); when only the portrait
 *  cover loads in their place, the cover is marked sl-portrait with the picture in --art for a blurred backdrop. */
export function gameCover(game, art = []) {
  const wrap = h('div', 'sl-cover', h('span', 'sl-initials', gameInitials(game.name)));
  const src = game.shortcut ? `${API}/shortcuts/icon?id=${encodeURIComponent(game.shortcut)}&upload=true`
    : `${API}/steam/cover?id=${encodeURIComponent(game.id)}`;
  const srcs = [...art, ...(game.cover ? [src] : [])];
  if (srcs.length) {
    let i = 0;
    const img = h('img');
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.addEventListener('load', () => {
      wrap.classList.add('has-art');
      if (art.length && srcs[i] === src) { wrap.classList.add('sl-portrait'); wrap.style.setProperty('--art', `url("${img.currentSrc || src}")`); }
    }, { once: true });
    img.addEventListener('error', () => { if (++i < srcs.length) img.src = srcs[i]; else img.remove(); });
    img.src = srcs[0];
    wrap.append(img);
  }
  return wrap;
}

/** Landscape art of a Steam game from Steam's public CDN (the app id is in the address; no account or key), for the
 *  showcase layout. Your own games and the ones found outside Steam have none. */
export const steamArt = (game, files) => (/^\d+$/.test(String(game.id)) && !game.shortcut
  ? files.map((f) => `https://shared.steamstatic.com/store_item_assets/steam/apps/${game.id}/${f}`) : []);

/** What a tile says under the name: playing now, an update and its progress, or nothing. */
export function gameStatus(game, running, playedMs = 0) {
  if (running) return playedMs >= 60_000 ? t('w.steamlib.playingFor', { dur: fmtDur(playedMs) }) : t('w.steamlib.playing');
  const n = game.progress != null ? Math.round(game.progress * 100) : null;
  if (game.state === 'updating') return n != null ? t('w.steamlib.updatingPct', { n }) : t('w.steamlib.updating');
  if (game.state === 'paused') return n != null ? t('w.steamlib.pausedPct', { n }) : t('w.steamlib.paused');
  if (game.state === 'update') return t('w.steamlib.queued');
  return '';
}

/** The agent answers a refused start with a code; the phone says it in the panel language. */
const LAUNCH_ERRORS = {
  off: () => t('w.steamlib.launchOff'),
  othersoff: () => t('w.steamlib.launchOthersOff'),
  nosteam: () => t('w.steamlib.notFound'),
  notinstalled: (game) => t('w.steamlib.notInstalled', { game }),
};

/**
 * The games a widget shows: its favorites first, in the order they were picked, then your own games (picked by hand,
 * so they count as chosen too), then (unless "only favorites" is on) the rest, most recently played first as the agent
 * sends them; at most `limit`. `twins` (foundTwins) maps a found game left out as one of your own games to that game,
 * so a favorite found game is shown first as that game, and only there.
 */
export function pickGames(games, favorites, onlyFavorites, limit, own = [], twins = new Map()) {
  const favs = (Array.isArray(favorites) ? favorites : []).map(String);
  const byId = new Map((games || []).map((g) => [g.id, g]));
  // a favorite found game left out as one of your own games (twins) keeps its place, as that game
  const first = [...new Set(favs.map((id) => byId.get(id) || twins.get(id)).filter(Boolean))];
  const rest = onlyFavorites ? [] : (games || []).filter((g) => !favs.includes(g.id));
  return [...first, ...own.filter((g) => !first.includes(g)), ...rest].slice(0, limit);
}

/**
 * Your own games: the shortcuts ticked in the widget's "Other games" option, in the order of the shortcut list, as
 * tiles next to the Steam ones (a game Steam does not know, a mod, another launcher's game). The id starts with "sc:",
 * which no Steam app id does; a shortcut that was removed is skipped.
 */
export function ownGames(ids, shortcuts) {
  const want = new Set((Array.isArray(ids) ? ids : []).map(String));
  return (Array.isArray(shortcuts) ? shortcuts : []).filter((s) => s && want.has(String(s.id))).map((s) => ({
    id: 'sc:' + s.id, shortcut: String(s.id), name: String(s.label || '').trim() || String(s.id),
    state: 'ready', progress: null, cover: s.iconRev != null && s.iconUpload === true }));
}

/**
 * The games the agent found outside Steam, as tiles: their store art (portrait) or else their program's icon is
 * the cover. One that is already one of this widget's own games (a shortcut ticked in its "Other games" that
 * starts a program in the game's folder, or has the game's name) is left out, so a game is not shown twice.
 */
export function otherGames(found, own = []) {
  return (Array.isArray(found) ? found : []).filter((g) => g && typeof g.id === 'string' && g.id.startsWith('x:') && !twinOf(g, own))
    .map((g) => ({ id: g.id, name: String(g.name || ''), source: String(g.source || ''), state: 'ready', progress: null, cover: g.cover === true, art: g.art === true }));
}

/** The one of your own games that stands for a found game, or undefined: first one whose shortcut the agent names as
 *  starting a program in the game's folder (g.shortcuts), whatever its place among your own games; only without such a
 *  shortcut, one with the game's name. */
const twinOf = (g, own) => {
  const ids = Array.isArray(g.shortcuts) ? g.shortcuts.map(String) : [];
  const name = String(g.name || '').trim().toLowerCase();
  return own.find((o) => ids.includes(String(o.shortcut))) || own.find((o) => o.name.trim().toLowerCase() === name);
};

/** The found games that otherGames leaves out, each with the own game shown in its place: a favorite found game keeps
 *  its position as that game (pickGames). */
export function foundTwins(found, own = []) {
  const twins = new Map();
  for (const g of Array.isArray(found) ? found : []) {
    const twin = g && typeof g.id === 'string' && g.id.startsWith('x:') ? twinOf(g, own) : undefined;
    if (twin) twins.set(g.id, twin);
  }
  return twins;
}

// The installed Steam games: the favorites picked in the widget's options first, then the most recently played, with
// their covers and update progress. Starting a game from
// the phone is off by default and decided per widget (its "Let the phone start games"): the agent checks the option of
// the widget named in the request, not of any other. With it on, a tap starts the game through Steam, and with "ask
// first" on (the default) the first tap only arms the tile. Nothing needs a Steam account key.
W['steam-library'] = {
  needs: ['tick'],
  create(box, { o, page, w }) {
    // this widget's own option; the agent checks it again for this widget when it starts a Steam game or one found
    // outside Steam (your own games are shortcuts: the agent runs them like their keys, without this option)
    const canLaunch = o.allowLaunch === true;
    // the games found outside Steam start a program on the computer, not Steam: an option of their own, off by default,
    // on top of the Steam one (with "Let the phone start games" off, no game starts)
    const canLaunchOthers = canLaunch && o.allowLaunchOthers === true;
    const isFound = (g) => String(g.id).startsWith('x:');
    const wq = 'widget=' + encodeURIComponent(`${page.id}/${w.id}`);
    const confirm = o.confirm !== false;
    // layout 'showcase': the game being played (or else the one played last) big, the others as landscape tiles beside it
    const showcase = o.layout === 'showcase';
    // the showcase keeps each game's art element, so the re-render every minute (the time played) does not reload it
    const covers = new Map();
    const showCover = (g, hero) => {
      const k = [g.id, g.cover, hero].join('|');
      if (!covers.has(k)) covers.set(k, gameCover(g, steamArt(g, hero ? ['library_hero.jpg', 'header.jpg'] : ['header.jpg'])));
      return covers.get(k);
    };
    const limit = Math.max(1, Math.min(60, Math.round(+o.limit || 8)));
    const favorites = new Set((Array.isArray(o.favorites) ? o.favorites : []).map(String));
    let data = null, failed = false, armed = null, armTimer = 0, busy = null, lastKey = '';
    // the tiles marked as favorites: the favorites, and your own game shown in the place of a favorite found game
    let favShown = favorites;
    // When the game being played started: Steam writes its LastPlayed when a game starts, so a LastPlayed from the
    // last 24 hours is the session's start; otherwise the moment this panel first saw it running.
    // shortcut: the panel's own moment resets when the app restarts mid-game; upgrade with a start time from the agent.
    let session = null; // { id, at }
    const playedMs = (g) => {
      if (data?.running !== g.id) return 0;
      const last = (Number(g.lastPlayed) || 0) * 1000;
      if (session?.id !== g.id) session = { id: g.id, at: Date.now() };
      const at = last > Date.now() - 86_400_000 && last <= Date.now() + 60_000 ? Math.min(last, Date.now()) : session.at;
      return Date.now() - at;
    };
    const own = ownGames(o.games, cfg.shortcuts); // the layout is rebuilt when the shortcuts change
    const count = h('span', 'sl-count');
    const grid = h('div', 'sl-grid');
    box.classList.toggle('sl-show', showcase);
    const title = h('div', 'w-title', o.title || t('w.steamlib.title'), count);
    box.append(title, grid);

    const load = async () => {
      try { data = await api('/steam/library', 'GET', 10_000); failed = false; return true; }
      catch (_) { failed = true; return false; }
    };
    const disarm = () => { clearTimeout(armTimer); if (armed) { armed = null; render(true); } };
    const launch = async (g) => {
      haptic();
      busy = g.id; render(true);
      // your own game is its shortcut: the agent runs it like the key would
      if (g.shortcut) {
        try { await api('/run/' + encodeURIComponent(g.shortcut), 'POST', 5000); toast(t('w.steamlib.starting', { game: g.name }), 'ok'); }
        catch (_) { toast(t('w.steamlib.startFailed', { game: g.name }), 'err'); }
        busy = null; render(true);
        return;
      }
      try {
        const r = await fetch(`${API}/steam/launch?id=${encodeURIComponent(g.id)}&${wq}`, { method: 'POST', cache: 'no-store', headers: PANEL_HEADERS });
        const j = await r.json().catch(() => ({}));
        if (r.ok) toast(t('w.steamlib.starting', { game: g.name }), 'ok');
        else toast((LAUNCH_ERRORS[j.code] || (() => t('w.steamlib.startFailed', { game: g.name })))(g.name), 'err');
      } catch (_) { toast(t('w.unavailable'), 'err'); }
      busy = null; render(true);
    };
    const tile = (g, role) => {
      const running = data?.running === g.id;
      const isArmed = armed === g.id;
      let status = isArmed ? t('w.steamlib.tapAgain') : gameStatus(g, running, playedMs(g));
      let kids = [role ? showCover(g, role !== 'side') : gameCover(g), h('span', 'sl-name', g.name), status ? h('span', 'sl-status', status) : null];
      if (role === 'hero') {
        // the showcase's hero: what it is (playing now / played last), the name, how long or how long ago, a Play button
        const ms = playedMs(g), last = (Number(g.lastPlayed) || 0) * 1000;
        const kicker = running ? t('w.steamlib.playing') : last ? t('w.steamlib.lastPlayed') : '';
        const sub = running ? (ms >= 60_000 ? fmtDur(ms) : '') : gameStatus(g, false) || (last ? ago(last) : '');
        const play = canLaunch && !running && (!isFound(g) || canLaunchOthers) ? t(isArmed ? 'w.steamlib.tapAgain' : 'w.steamlib.play') : '';
        kids = [kids[0], kicker ? h('span', 'sl-kicker', kicker) : null, kids[1], sub ? h('span', 'sl-status', sub) : null, play ? h('span', 'sl-play', play) : null];
        status = isArmed ? play : [kicker, sub].filter(Boolean).join(', ');
      }
      const b = h('button', 'sl-tile' + (role === 'hero' ? ' sl-hero' : role === 'wide' ? ' sl-wide' : '') + (running ? ' running' : '') + (favShown.has(g.id) ? ' fav' : '') + (g.shortcut || (g.source && !g.art) ? ' own' : '') + (isArmed ? ' armed' : '') + (busy === g.id ? ' busy' : '')
        + (g.state !== 'ready' ? ' sl-' + g.state : ''), ...kids);
      b.type = 'button';
      b.title = g.name;
      b.dataset.id = g.id;
      b.setAttribute('aria-label', status ? `${g.name}, ${status}` : g.name);
      if (g.progress != null && g.state !== 'ready') {
        const bar = h('i', 'sl-progress');
        bar.style.width = Math.round(g.progress * 100) + '%';
        b.append(bar);
      }
      b.addEventListener('click', () => {
        if (isFound(g) ? !canLaunchOthers : !canLaunch) { toast(t(canLaunch ? 'w.steamlib.launchOthersOff' : 'w.steamlib.launchOff')); return; }
        if (running) { toast(t('w.steamlib.alreadyRunning', { game: g.name })); return; }
        if (!confirm || armed === g.id) { clearTimeout(armTimer); armed = null; launch(g); return; }
        haptic();
        armed = g.id;
        clearTimeout(armTimer);
        armTimer = setTimeout(disarm, 4000);
        render(true);
      });
      return b;
    };
    const message = (text) => grid.replaceChildren(h('div', 'empty', text));
    const render = (force = false) => {
      // without Steam (not installed, not read yet, unreadable) your own games are still shown; the games found on this
      // computer outside Steam (other launchers, the drives) come after Steam's, except one that is already one of yours
      const others = otherGames(data?.others, own);
      const steam = [...(data?.enabled && data?.found ? data.games : []), ...others];
      const twins = foundTwins(data?.others, own);
      let games = pickGames(steam, o.favorites, o.onlyFavorites === true, limit, own, twins);
      if (showcase && games.length) {
        // the hero: the game being played, even one that is not a favorite; else the one played last
        const run = steam.find((g) => g.id === data?.running);
        if (run && !games.includes(run)) games = [run, ...games];
        const hero = games.includes(run) ? run : games.reduce((a, g) => ((Number(g.lastPlayed) || 0) > (Number(a.lastPlayed) || 0) ? g : a));
        // shortcut: at most 9 tiles beside the hero (3 x 3), the rest of a long list is left out; a scrolling strip if asked
        games = [hero, ...games.filter((g) => g !== hero)].slice(0, 10);
      }
      favShown = new Set(favorites);
      for (const [id, twin] of twins) if (favorites.has(id)) favShown.add(twin.id);
      // how many are installed: also when the tiles shown stay the same (a game found beyond the ones shown)
      const n = steam.length + own.length;
      count.textContent = n ? ' ' + n : '';
      // the count is in the key too: the empty message depends on it (no games at all, or none of your favorites)
      // the minutes played change the running tile's line: they count in the key too
      const played = Math.floor(Math.max(0, ...games.map(playedMs)) / 60_000);
      // the showcase's hero says how long ago it was played: once a minute
      const key = JSON.stringify([games, n, [...favShown], data?.running, played, data?.enabled, data?.found, data?.error, failed, armed, busy,
        showcase ? Math.floor(Date.now() / 60_000) : 0]);
      if (!force && key === lastKey) return;
      lastKey = key;
      box.classList.toggle('sl-can-launch', canLaunch);
      if (!own.length && !others.length) {
        if (!data) { message(t(failed ? 'w.unavailable' : 'w.loading')); return; }
        if (!data.enabled) { message(t('w.steamlib.off')); return; }
        if (!data.found) { message(t('w.steamlib.notFound')); return; }
        if (data.error && !games.length) { message(t('w.steamlib.unreadable')); return; }
      }
      // nothing shown although games are installed (Steam's, or only ones found outside it): none of them is a favorite
      if (!games.length) { message(t(n ? 'w.steamlib.noFavorites' : 'w.steamlib.empty')); return; }
      // a tile that had the focus (a keyboard or switch user) keeps it in its new copy, so a second Enter confirms
      const focused = grid.contains(document.activeElement) ? document.activeElement.dataset?.id : null;
      if (showcase) {
        // beside the hero: up to 4 tiles in one column, more in two (sized in the CSS from these counts, near Steam's
        // header proportions); an odd last one spans both columns with the wide art, so no cell is left empty
        const side = games.length - 1, cols = side > 4 ? 2 : 1, rows = Math.ceil(side / cols);
        grid.classList.toggle('sl-solo', !side);
        grid.style.setProperty('--rows', Math.max(rows, 1));
        grid.style.setProperty('--cols', cols);
        grid.replaceChildren(...games.map((g, i) => tile(g, !i ? 'hero' : cols === 2 && side % 2 && i === side ? 'wide' : 'side')));
      } else grid.replaceChildren(...games.map((g) => tile(g)));
      if (focused) grid.querySelector(`.sl-tile[data-id="${CSS.escape(focused)}"]`)?.focus();
    };
    // an update under way is followed every 5 s; otherwise the list changes rarely and is read every 30 s
    let fast = false;
    const tick = every(5000, async () => {
      const ok = await load();
      render();
      fast = !!data?.games?.some((g) => g.state === 'updating');
      return ok;
    }, 5000);
    const slow = every(30_000, () => tick(), 5000);
    return { update: () => { (fast || !data ? tick : slow)(); render(); }, destroy: () => clearTimeout(armTimer) };
  },
};
