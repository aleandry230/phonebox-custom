// custom: claude console. A full-page console for the Claude Code sessions on the PC (style.css "custom: claude console"):
// the sessions on the left, the chosen one's conversation as a calm log, and a dock to answer what it waits for.
// Everything comes from what the panel already has: the sessions from the "work" frames, the conversation from
// /work/conversation (as the sessions widget's details panel reads it), and the requests from main.js's approvals list.
import { W } from '../registry.js';
import { $, D, api, ago, approvals, h, haptic, icon, loadApprovals, t, toast, tp } from '../main.js';

const STATE_ORDER = { ask: 0, waiting: 1, busy: 2, idle: 3 };
// the draft and its focus outlive a layout rebuild (a keyboard that changes the grid's rows rebuilds every widget)
let draft = { id: null, text: '' }, refocus = false;

const isClaude = (a) => /claude/i.test(a?.source || '');
const toolName = (n) => (n || '').startsWith('mcp__') ? n.slice(5).replace(/__/g, ' › ') : n || '';

/** Claude's text with the little markdown it uses: ``` code blocks, `code`, **bold**, lists and # headings. */
function inline(text) {
  return String(text).split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/).filter(Boolean).map((p) =>
    p.startsWith('`') && p.endsWith('`') && p.length > 2 ? h('code', null, p.slice(1, -1))
      : p.startsWith('**') && p.endsWith('**') && p.length > 4 ? h('b', null, p.slice(2, -2)) : p);
}
export function md(text) {
  const out = [];
  String(text || '').split(/```[^\n]*\n?/).forEach((part, i) => {
    if (i % 2) { out.push(h('pre', 'cc-code', part.replace(/\n$/, ''))); return; } // an unclosed fence stays code to the end
    let para = null, list = null;
    for (const line of part.split('\n')) {
      const item = line.match(/^\s*([-*•]|\d+[.)])\s+(.*)$/);
      if (item) {
        const ordered = /\d/.test(item[1]);
        if (!list || list.ordered !== ordered) { list = h(ordered ? 'ol' : 'ul', 'cc-list'); list.ordered = ordered; out.push(list); }
        list.append(h('li', null, inline(item[2])));
        para = null;
      } else if (!line.trim()) { para = list = null; }
      else if (/^#{1,6}\s/.test(line)) { out.push(h('p', 'cc-h', inline(line.replace(/^#+\s*/, '')))); para = list = null; }
      else {
        list = null;
        if (para) para.append(h('br'), ...inline(line));
        else { para = h('p', null, inline(line)); out.push(para); }
      }
    }
  });
  return out;
}

W['claude-console'] = {
  needs: ['work', 'tick'],
  create(box, { o }) {
    const showSteps = o.steps !== false;
    const quick = (Array.isArray(o.quick) ? o.quick : []).map((s) => String(s).trim()).filter(Boolean);
    const quickReplies = quick.length ? quick : [tp('continue'), tp('yes'), tp('no')];

    const railList = h('div', 'cc-rail-list');
    const railCount = h('span', 'cc-rail-n');
    const rail = h('nav', 'cc-rail', h('div', 'cc-rail-head', h('span', 'cc-mark', '✳'), h('span', null, 'Claude Code'), railCount), railList);
    const headName = h('b', 'cc-name'), headState = h('span', 'cc-state'), headSub = h('span', 'cc-sub');
    const head = h('header', 'cc-head', headName, headState, headSub);
    const log = h('div', 'cc-log');
    const pill = h('button', 'cc-pill', icon('chevron-down'), tp('New messages'));
    pill.type = 'button';
    pill.hidden = true;
    const dock = h('div', 'cc-dock');
    const main = h('section', 'cc-main', head, h('div', 'cc-logwrap', log, pill), dock);
    const empty = h('div', 'cc-empty');
    box.append(h('div', 'cc-in', rail, main), empty);

    let sel = null;            // the chosen session's id
    let sessions = [];         // Claude Code rows, sorted, the one needing you first
    let conv = null, convFor = null, convKey = '', asked = 0, applied = 0, nextLoad = 0, loading = false;
    let atEnd = true, dockKey = '', visible = true, gone = false;
    const expanded = new Set(); // tool rows opened by a tap (tool + time)
    const busy = new Set(), done = new Set(), seen = new Set();
    let armed = null, armTimer = 0, armedAt = 0; // a high-risk Approve waits for a second tap
    let detailOpen = false;

    const pendingFor = (id) => approvals.find((a) => isClaude(a) && 'claude:' + a.session === id && !done.has(a.id)) || null;
    const stateOf = (s) => pendingFor(s.id) ? 'ask' : s.status === 'waiting' ? 'waiting' : s.status === 'busy' || s.status === 'shell' ? 'busy' : 'idle';
    const stateText = (st) => st === 'ask' || st === 'waiting' ? tp('Needs you') : st === 'busy' ? t('sess.working') : t('sess.idle');
    const nameOf = (s) => s.project || s.name || '—';

    // The panel's own permission card covers the whole screen. While this console shows on the page and the card on
    // top is a request of one of its sessions, the console's dock answers it instead (style.css hides the card); a
    // request it cannot place (another agent, an unknown session) keeps the card.
    const owns = () => {
      const a = approvals[0];
      return !!a && isClaude(a) && sessions.some((s) => s.id === 'claude:' + a.session);
    };
    const syncCard = () => document.body.classList.toggle('cc-owns-card', !gone && visible && owns());

    // ---------------------------------------------------------------- the rail
    let railKey = '';
    const renderRail = () => {
      // rebuilt only when something on it changes: a button swapped under a finger loses the tap
      const key = JSON.stringify([sel, sessions.map((s) => [s.id, stateOf(s), nameOf(s), s.since ? ago(s.since) : ''])]);
      if (key === railKey) return;
      railKey = key;
      railCount.textContent = sessions.length ? String(sessions.length) : '';
      railList.replaceChildren(...sessions.map((s) => {
        const st = stateOf(s);
        const b = h('button', `cc-sess st-${st}${s.id === sel ? ' on' : ''}`,
          h('span', 'cc-dot'),
          h('span', 'cc-sess-t', h('b', null, nameOf(s)), h('small', null, stateText(st), s.since ? ' · ' + ago(s.since) : '')));
        b.type = 'button';
        b.setAttribute('aria-pressed', String(s.id === sel));
        b.addEventListener('click', () => { if (sel !== s.id) { haptic(); choose(s.id); } });
        return b;
      }));
    };

    const choose = (id) => {
      sel = id; conv = null; convFor = null; convKey = ''; atEnd = true; expanded.clear(); detailOpen = false;
      nextLoad = 0; dockKey = '';
      render();
      if (visible) loadConv();
    };

    // ---------------------------------------------------------------- the log
    const scrollEnd = () => { log.scrollTop = log.scrollHeight; atEnd = true; pill.hidden = true; };
    // a finger on the log, or one that just let go (its fling still running): new rows never pull the log to the end then
    let touching = false, touchedAt = 0;
    const following = () => atEnd && !touching && Date.now() - touchedAt > 1200;
    const touch = (on) => () => { touching = on; touchedAt = Date.now(); };
    log.addEventListener('touchstart', touch(true), { passive: true });
    log.addEventListener('touchmove', touch(true), { passive: true });
    log.addEventListener('touchend', touch(false), { passive: true });
    log.addEventListener('touchcancel', touch(false), { passive: true });
    log.addEventListener('wheel', touch(false), { passive: true });
    log.addEventListener('scroll', () => {
      atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      if (atEnd) pill.hidden = true;
    }, { passive: true });
    pill.addEventListener('click', () => { haptic(); scrollEnd(); });
    // the dock growing (a request, the keyboard) shrinks the log: one that was read to its end stays there
    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { if (following()) log.scrollTop = log.scrollHeight; }) : null;
    ro?.observe(log);

    const note = (title, hint, ico = 'message-square') => h('div', 'cc-note', icon(ico), h('b', null, title), hint ? h('span', null, hint) : null);

    const stepRow = (st) => {
      const key = st.tool + '@' + st.at;
      const output = typeof st.output === 'string' && st.output.trim() ? st.output : '';
      const row = h(output ? 'button' : 'div', `cc-step${st.running ? ' run' : ''}${expanded.has(key) ? ' open' : ''}`,
        h('span', 'cc-step-dot'), h('span', 'cc-step-t', toolName(st.tool)),
        st.detail ? h('span', 'cc-step-d', '· ' + st.detail) : null,
        st.running ? h('span', 'cc-step-a', tp('running')) : null,
        output ? icon('chevron-right', 'cc-step-x') : null);
      if (!output) return row;
      // the tool's output, when the agent sends it: shown on a tap, cut to its first lines
      row.type = 'button';
      const out = h('pre', 'cc-step-o', output.length > 1500 ? output.slice(0, 1500) + '…' : output);
      out.hidden = !expanded.has(key);
      row.addEventListener('click', () => {
        haptic();
        if (expanded.has(key)) expanded.delete(key); else expanded.add(key);
        row.classList.toggle('open', expanded.has(key));
        out.hidden = !expanded.has(key);
      });
      return [row, out];
    };

    const renderLog = () => {
      const s = sessions.find((x) => x.id === sel);
      if (!s) { log.replaceChildren(); return; }
      if (!conv) { log.replaceChildren(h('div', 'cc-wait', t('sess.waitingData'))); return; }
      if (conv.failed) { log.replaceChildren(note(tp('Could not read the conversation.'), '')); return; }
      if (!conv.enabled) {
        log.replaceChildren(note(tp('The conversation is not shared'),
          tp('On the PC: Settings › Claude Code › turn on “Show the conversation on the phone”.'), 'settings'));
        return;
      }
      const items = [...(conv.messages || []).map((m) => ({ m, at: m.at || 0 })),
        ...(showSteps ? conv.steps || [] : []).map((st) => ({ st, at: st.at || 0 }))].sort((a, b) => a.at - b.at);
      if (!items.length) { log.replaceChildren(note(tp('No messages yet.'), '')); return; }
      const wasEnd = following(), top = log.scrollTop;
      log.replaceChildren(...items.flatMap((it) => it.st ? stepRow(it.st)
        : it.m.role === 'user' ? h('div', 'cc-msg cc-user', h('span', 'cc-prompt', '❯'), h('div', 'cc-text', it.m.text))
        : h('div', 'cc-msg cc-claude', h('span', 'cc-prompt', '✳'), h('div', 'cc-text', md(it.m.text)))));
      // a scroll offset set while the user scrolls would stop the fling: only touched when it moved
      if (wasEnd) scrollEnd(); else { if (log.scrollTop !== top) log.scrollTop = top; pill.hidden = false; }
    };

    const loadConv = async () => {
      if (!sel || loading) return;
      const id = sel, mine = ++asked;
      loading = true;
      try {
        const d = await api('/work/conversation?id=' + encodeURIComponent(id), 'GET', 5000);
        // a slower earlier answer, or one for the session chosen before, must not replace the newer one
        if (gone || mine < applied || id !== sel) return;
        applied = mine;
        const key = JSON.stringify(d);
        if (key !== convKey || convFor !== id) { conv = d || {}; convKey = key; convFor = id; renderLog(); }
      } catch (_) {
        if (!gone && id === sel && !conv) { conv = { failed: true }; renderLog(); }
      } finally { loading = false; }
    };

    // ---------------------------------------------------------------- the dock
    const btn = (cls, label, onClick) => {
      const b = h('button', 'cc-btn ' + cls, label);
      b.type = 'button';
      b.addEventListener('click', onClick);
      return b;
    };

    const send = async (a, decision, value, label) => {
      if (busy.has(a.id)) return;
      haptic();
      busy.add(a.id);
      dock.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
      let ok = false;
      try {
        // the same call the panel's card makes: an answer carries its value, the rest are plain decisions
        const q = value === undefined ? `decision=${decision}` : `decision=answer&value=${encodeURIComponent(value)}`;
        await api(`/approvals/${encodeURIComponent(a.id)}?${q}`, 'POST', 4000);
        ok = true;
        if (decision === 'answer') toast(t('panel.answered', { answer: label || value }), 'ok');
        else if (decision !== 'skip') toast(t(decision === 'allow' ? 'panel.allowedTool' : decision === 'always' ? 'panel.allowedAlways' : 'panel.deniedTool', { tool: a.tool }), decision === 'deny' ? 'err' : 'ok');
      } catch (_) { toast(t('panel.alreadyAnswered'), 'warn'); }
      finally { busy.delete(a.id); }
      if (ok) {
        done.add(a.id);
        if (draft.id === a.id) draft = { id: null, text: '' };
      }
      dockKey = '';
      render();
      loadApprovals();
    };

    const disarm = () => { clearTimeout(armTimer); armed = null; };
    const approve = (a, decision, b) => {
      // like the panel's card: a high-risk write needs a second tap, and a double-tap does not count as one
      if (a.highRisk && armed !== decision) {
        disarm();
        armed = decision; armedAt = Date.now();
        b.textContent = t('panel.confirmAllow');
        b.classList.add('armed');
        armTimer = setTimeout(() => { armed = null; dockKey = ''; renderDock(); }, 5000);
        return;
      }
      if (a.highRisk && Date.now() - armedAt < 400) return;
      disarm();
      send(a, decision);
    };

    const textField = (a, placeholder, sendLabel) => {
      const input = h('input', 'cc-input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.enterKeyHint = 'send';
      input.placeholder = placeholder;
      input.value = draft.id === a.id ? draft.text : '';
      const go = () => { const v = input.value.trim(); if (v) send(a, 'answer', v); };
      input.addEventListener('input', () => { draft = { id: a.id, text: input.value }; });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      // the field stays in view above the on-screen keyboard: the log gives up its room while you type
      input.addEventListener('focus', () => box.classList.add('cc-typing'));
      input.addEventListener('blur', () => box.classList.remove('cc-typing'));
      return h('div', 'cc-field', input, btn('primary cc-send', sendLabel, go));
    };

    const detail = (text, mono) => {
      if (!text) return null;
      const long = text.length > 240 || text.split('\n').length > 3;
      const el = h(mono ? 'pre' : 'div', `cc-detail${mono ? ' mono' : ''}${long && !detailOpen ? ' clamp' : ''}`, text);
      if (!long) return el;
      const more = btn('link', detailOpen ? t('panel.showLess') : t('panel.showMore'), () => { haptic(); detailOpen = !detailOpen; dockKey = ''; renderDock(); });
      return [el, more];
    };

    const renderDock = () => {
      const s = sessions.find((x) => x.id === sel);
      const a = s ? pendingFor(s.id) : null;
      const st = s ? stateOf(s) : 'idle';
      const key = [s?.id, a?.id, st, detailOpen, armed].join('|');
      if (key === dockKey) return;
      // rebuilt only when what it asks changes, so a typed draft and the focus survive the ticks
      const typing = dock.contains(document.activeElement);
      dockKey = key;
      dock.className = 'cc-dock';
      if (a && (!a.kind || a.kind === 'permission')) {
        dock.classList.add('ask');
        const actions = h('div', 'cc-actions',
          btn('ghost', t('panel.deny'), () => { disarm(); send(a, 'deny'); }),
          a.always ? btn('ghost', tp('Always'), (e) => approve(a, 'always', e.currentTarget)) : null,
          btn('primary', tp('Approve'), (e) => approve(a, 'allow', e.currentTarget)));
        dock.replaceChildren(h('div', 'cc-ask',
          h('div', 'cc-kicker', tp('Claude asks to use'), a.highRisk ? h('span', 'cc-risk', t('panel.highRisk')) : null),
          h('div', 'cc-tool', a.tool || ''),
          a.description ? h('div', 'cc-desc', a.description) : null,
          detail(a.detail, true)), actions);
        if (armed) {
          const b = actions.querySelectorAll('.cc-btn')[armed === 'always' ? 1 : actions.children.length - 1];
          if (b) { b.textContent = t('panel.confirmAllow'); b.classList.add('armed'); }
        }
      } else if (a && a.reply) {
        dock.classList.add('reply');
        const chips = h('div', 'cc-chips', ...quickReplies.map((r) => btn('chip', r, () => send(a, 'answer', r))),
          btn('chip done', t('panel.done'), () => send(a, 'skip')));
        dock.replaceChildren(h('div', 'cc-kicker', tp('Claude finished · reply')), chips, textField(a, tp('Type a reply…'), t('panel.answerSend')));
      } else if (a) {
        dock.classList.add('question');
        const options = Array.isArray(a.options) ? a.options : [];
        const kids = [h('div', 'cc-kicker', tp('Claude asks')), detail(a.detail, false)];
        if (options.length) kids.push(h('div', 'cc-options', ...options.map((op) =>
          btn('option', [h('b', null, op.label || op.value || ''), op.description ? h('small', null, op.description) : null],
            () => send(a, 'answer', op.value, op.label)))));
        if (a.custom) kids.push(textField(a, t('panel.answerCustom'), t('panel.answerSend')));
        if (!options.length && !a.custom) kids.push(h('div', 'cc-row', h('span', 'cc-hint', t('panel.answerInTerminal')), btn('ghost', t('panel.gotIt'), () => send(a, 'skip'))));
        dock.replaceChildren(...kids.flat().filter(Boolean));
      } else if (s && st === 'waiting') {
        // the session waits in the terminal and nothing reached the panel: the hook or its switches are off
        dock.classList.add('idle', 'terminal');
        dock.replaceChildren(h('div', 'cc-none', icon('laptop'), h('b', null, tp('Claude is waiting for you in the terminal on the PC')),
          h('span', null, tp('To answer from here: on the PC, Settings › Claude Code › Install hook and turn on “Ask on the phone”, “Answer Claude Code’s questions on the phone” and “Reply from the phone”.'))));
      } else {
        dock.classList.add('idle');
        const first = localStorage.getItem('cc-seen-ask') !== '1';
        dock.replaceChildren(h('div', 'cc-none', icon('circle-check'), h('b', null, tp('No requests')),
          first ? h('span', null, tp('Requests from Claude show up here once the Claude Code hook is installed on the PC (Settings › Claude Code › Install hook, Ask on the phone).')) : null));
      }
      if (a) { try { localStorage.setItem('cc-seen-ask', '1'); } catch (_) {} }
      if (busy.has(a?.id)) dock.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
      const input = dock.querySelector('.cc-input');
      if (input && (typing || (refocus && draft.id === a?.id))) { refocus = false; input.focus(); }
    };

    // ---------------------------------------------------------------- putting it together
    const render = () => {
      const all = D.work?.sessions;
      sessions = (all || []).filter((s) => s.tool === 'claude')
        .sort((a, b) => STATE_ORDER[stateOf(a)] - STATE_ORDER[stateOf(b)] || (b.since || 0) - (a.since || 0));
      // a new request of another session moves the console there, unless the one on screen has its own
      for (const s of sessions) {
        const a = pendingFor(s.id);
        if (a && !seen.has(a.id)) { seen.add(a.id); if (!sel || !pendingFor(sel)) sel = s.id; }
      }
      if (!sessions.some((s) => s.id === sel)) { sel = sessions[0]?.id || null; conv = null; convKey = ''; convFor = null; nextLoad = 0; }
      box.classList.toggle('cc-blank', !sessions.length);
      if (!sessions.length) {
        empty.replaceChildren(!all ? h('div', 'cc-wait', t('sess.waitingData'))
          : note(tp('No Claude Code sessions open on the PC'), tp('Start Claude Code in a terminal: its sessions show up here.'), 'asterisk'));
        syncCard();
        return;
      }
      renderRail();
      const s = sessions.find((x) => x.id === sel);
      const st = stateOf(s);
      headName.textContent = nameOf(s);
      headState.className = 'cc-state st-' + st;
      headState.textContent = stateText(st);
      headSub.textContent = [s.title, s.since ? ago(s.since) : ''].filter(Boolean).join(' · ');
      if (convFor !== sel && conv === null) renderLog();
      renderDock();
      syncCard();
    };

    // only while the console is on screen: the page it sits on, and a panel that is not in the background
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
      visible = es[es.length - 1].intersectionRatio >= 0.5;
      if (visible) nextLoad = 0;
      syncCard();
    }, { threshold: [0, 0.5, 1] }) : null;
    io?.observe(box);
    // the card on top changes the moment a request comes or goes: follow it without waiting for the next tick
    const mo = new MutationObserver(() => { if (!gone) render(); });
    const card = $('approval');
    if (card) mo.observe(card, { attributes: true, childList: true, subtree: true, characterData: true });

    render();
    return {
      update() {
        render();
        if (visible && !document.hidden && Date.now() >= nextLoad && sel) {
          // a working session moves fast; an idle one is read less often
          const s = sessions.find((x) => x.id === sel);
          nextLoad = Date.now() + (s && s.status === 'busy' ? 2500 : 5000);
          loadConv();
        }
      },
      destroy() {
        gone = true;
        refocus = dock.contains(document.activeElement);
        disarm();
        io?.disconnect();
        ro?.disconnect();
        mo.disconnect();
        document.body.classList.remove('cc-owns-card');
      },
    };
  },
};
