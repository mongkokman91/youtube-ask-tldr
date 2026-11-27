// ==UserScript==
// @name         YouTube Ask TL;DR
// @namespace    local.youtube-ask-tldr
// @version      0.1.1
// @homepageURL  https://github.com/mongkokman91/youtube-ask-tldr
// @updateURL    https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.meta.js
// @downloadURL  https://raw.githubusercontent.com/mongkokman91/youtube-ask-tldr/main/youtube-ask-tldr.user.js
// @description  Save YouTube Ask's own video summary under the video and on its feed card.
// @match        https://www.youtube.com/*
// @noframes
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// ==/UserScript==

(() => {
  'use strict';

  const cards = 'ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,ytd-compact-video-renderer,yt-lockup-view-model';
  const responses = '[data-message-author-role="assistant"],[data-message-role="assistant"],[data-author="assistant"],[aria-label="Assistant response"],[aria-label="AI response"]';
  const controls = 'button,[role="button"],a[role="button"]';
  const prefix = 'youtube-ask-tldr:';
  const marker = 'yt-ask-tldr';
  const views = new Map();
  const seenCards = new WeakMap();
  let job = null;
  let scheduled = false;
  let watch = null;

  function videoId(url) {
    try {
      const u = new URL(url, location.origin);
      const id = u.searchParams.get('v');
      return u.origin === location.origin && u.pathname === '/watch' && /^[\w-]{11}$/.test(id || '') ? id : '';
    } catch { return ''; }
  }
  function currentVideo() { return videoId(location.href); }

  function create(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, run) {
    const el = create('button', text, 'yat-control');
    el.type = 'button';
    el.addEventListener('click', event => {
      event.stopPropagation();
      event.preventDefault();
      // Only the browser user's actual click can start an Ask request.
      if (event.isTrusted) run();
    });
    return el;
  }
  function paint(view) {
    const entry = GM_getValue(prefix + view.id, null);
    const saved = !!(entry && typeof entry.text === 'string' && entry.text);
    view.answer.textContent = saved ? entry.text : '';
    view.answer.hidden = !saved;
    if (view.link) view.link.textContent = saved ? 'Open video' : 'Open video to summarize';
    if (view.clear) view.clear.hidden = !saved;
    if (view.start) view.start.textContent = saved ? 'Refresh with YouTube Ask' : 'Summarize with YouTube Ask';
  }
  function track(view) {
    const id = view.id;
    let record = views.get(id);
    if (!record) {
      record = { nodes: new Set(), listener: GM_addValueChangeListener(prefix + id, () => {
        for (const item of record.nodes) if (item.box.isConnected) paint(item);
      }) };
      views.set(id, record);
    }
    record.nodes.add(view);
    paint(view);
  }
  function prune() {
    for (const [id, record] of views) {
      for (const view of record.nodes) if (!view.box.isConnected) record.nodes.delete(view);
      if (!record.nodes.size) {
        GM_removeValueChangeListener(record.listener);
        views.delete(id);
      }
    }
  }
  function save(id, value) {
    const text = value.trim().slice(0, 6000);
    if (!text || currentVideo() !== id) return false;
    try {
      GM_setValue(prefix + id, { text });
      for (const view of views.get(id)?.nodes || []) paint(view);
      return true;
    } catch { return false; }
  }
  function baseView(id, mode) {
    const box = create('section', '', 'yat-box yat-' + mode);
    box.setAttribute('aria-label', 'Video TL;DR');
    const header = create('div', 'TL;DR · YouTube Ask', 'yat-header');
    const answer = create('div', '', 'yat-answer');
    answer.hidden = true;
    box.append(header, answer);
    return { id, box, answer };
  }
  function watchView(id) {
    const view = baseView(id, 'watch');
    const tools = create('div', '', 'yat-tools');
    const status = create('div', '', 'yat-status');
    status.setAttribute('role', 'status');
    const editor = create('div', '', 'yat-editor');
    editor.hidden = true;
    const field = create('textarea');
    field.rows = 4;
    field.maxLength = 6000;
    field.setAttribute('aria-label', 'Paste the YouTube Ask answer');
    field.placeholder = 'Paste the YouTube Ask answer';
    editor.append(field, button('Save TL;DR', () => {
      if (save(id, field.value)) {
        editor.hidden = true;
        field.value = '';
        status.textContent = 'Saved on this browser.';
      } else { status.textContent = 'Could not save. Check that the answer is not blank.'; }
    }));
    view.start = button('Summarize with YouTube Ask', () => runAsk(view));
    view.clear = button('Clear saved TL;DR', () => {
      GM_deleteValue(prefix + id);
      paint(view);
      status.textContent = 'Saved summary cleared.';
    });
    tools.append(view.start, button('Paste Ask answer manually', () => {
      editor.hidden = !editor.hidden;
      if (!editor.hidden) field.focus();
    }), view.clear);
    if (new URL(location.href).searchParams.has(marker)) {
      status.textContent = 'Click Summarize to use YouTube Ask for this video.';
    }
    view.box.append(tools, status, editor);
    view.status = status;
    return view;
  }
  function feedView(id) {
    const view = baseView(id, 'feed');
    const link = create('a', 'Open video to summarize', 'yat-control');
    const url = new URL('/watch', location.origin);
    url.searchParams.set('v', id);
    url.searchParams.set(marker, '1');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.addEventListener('click', event => event.stopPropagation());
    view.box.append(link);
    view.link = link;
    return view;
  }
  function label(el) {
    return (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function visible(el) {
    return !el.closest('[hidden],[aria-hidden="true"]') && el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility !== 'hidden';
  }
  function exactButton(root, names) {
    return Array.from(root.querySelectorAll(controls)).find(el =>
      names.test(label(el)) && visible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
    );
  }
  function askPanel() {
    // Scope selection to YouTube's visible Ask pane, never to unrelated page text.
    const selector = 'ytd-engagement-panel-section-list-renderer,aside,[role="complementary"],[role="region"],[role="dialog"],[aria-label="Ask about this video"]';
    const nodes = Array.from(document.querySelectorAll(selector));
    return nodes.reverse().find(el => {
      if (!visible(el)) return false;
      if (/^Ask about this video$/i.test(el.getAttribute('aria-label') || '')) return true;
      const heading = Array.from(el.querySelectorAll('h1,h2,h3,[role="heading"],#title,#title-text')).find(
        node => visible(node) && /^Ask about this video$/i.test(label(node))
      );
      return !!heading;
    });
  }
  function completedResponses(panel) {
    if (!panel || panel.getAttribute('aria-busy') === 'true') return [];
    return Array.from(panel.querySelectorAll(responses)).filter(node =>
      visible(node) && !node.closest('[aria-busy="true"],[data-streaming="true"]') &&
      !node.querySelector('[aria-busy="true"],[data-streaming="true"]')
    ).map(node => {
      const body = node.querySelector('[data-message-content],[role="document"]') || node;
      if (body === node && node.querySelector('button,[role="button"]')) return '';
      return (body.innerText || '').trim().slice(0, 6000);
    }).filter(text => text.length >= 25);
  }

  async function runAsk(view) {
    if (job || currentVideo() !== view.id) return;
    const token = {};
    job = token;
    view.start.disabled = true;
    const active = () => job === token && view.box.isConnected && currentVideo() === view.id;
    const set = text => { if (active()) view.status.textContent = text; };
    const waitFor = async (fn, ms) => {
      const end = Date.now() + ms;
      do {
        if (!active()) return null;
        const found = fn();
        if (found) return found;
        await new Promise(resolve => setTimeout(resolve, 200));
      } while (Date.now() < end);
      return null;
    };
    try {
      let panel = askPanel();
      if (!panel) {
        const meta = document.querySelector('ytd-watch-metadata') || document.getElementById('above-the-fold');
        const ask = meta && exactButton(meta, /^(Ask|Ask about this video)$/i);
        if (!ask) {
          set('Could not find Ask for this video. If you see the sparkle button, open it manually, then retry or paste the answer.');
          return;
        }
        set('Opening YouTube Ask…');
        ask.click();
        panel = await waitFor(askPanel, 5000);
      }
      if (!panel || !active()) {
        set('Could not identify the Ask panel. Use YouTube’s own Summarize button, then paste the answer here.');
        return;
      }
      const summarize = exactButton(panel, /^Summarize the video$/i);
      if (!summarize) {
        set('Use the native Ask panel to generate a summary, then paste the answer here.');
        return;
      }
      const previous = new Set(completedResponses(panel));
      set('Waiting for YouTube Ask. You can read its answer in the side panel.');
      summarize.click();
      let candidate = '';
      let since = 0;
      const answer = await waitFor(() => {
        const latest = completedResponses(askPanel()).filter(text => !previous.has(text)).at(-1) || '';
        if (latest !== candidate) {
          candidate = latest;
          since = Date.now();
        }
        return candidate && Date.now() - since >= 2400 ? candidate : null;
      }, 45000);
      if (answer && active() && save(view.id, answer)) {
        set('Saved on this browser.');
      } else {
        set('Could not identify a complete answer to save. Copy the answer from YouTube Ask and use Paste Ask answer manually.');
      }
    } finally {
      if (job === token) job = null;
      view.start.disabled = false;
    }
  }

  function mount() {
    scheduled = false;
    const id = currentVideo();
    if (watch && (watch.id !== id || !watch.box.isConnected)) {
      job = null;
      watch.box.remove();
      watch = null;
    }
    const meta = document.querySelector('ytd-watch-metadata:not([hidden])');
    if (id && !watch && meta && visible(meta)) {
      const nativeId = document.querySelector('ytd-watch-flexy[video-id]')?.getAttribute('video-id');
      if (!nativeId || nativeId === id) {
        watch = watchView(id);
        meta.after(watch.box);
        track(watch);
      }
    }
    for (const card of document.querySelectorAll(cards)) {
      if (card.parentElement?.closest(cards) || !visible(card)) continue;
      const title = card.querySelector('a#video-title-link,a#video-title,a.yt-lockup-metadata-view-model__title') ||
        card.querySelector('a[href*="/watch?v="]');
      const cardId = title && videoId(title.href);
      const old = seenCards.get(card);
      if (old?.id === cardId && card.contains(old.box)) continue;
      old?.box.remove();
      if (!cardId) continue;
      const parent = title.closest('yt-lockup-metadata-view-model,[id="details"],[id="meta"],[id="metadata"]') || card;
      const view = feedView(cardId);
      parent.append(view.box);
      seenCards.set(card, view);
      track(view);
    }
    prune();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(mount, 160);
  }

  const css = create('style');
  css.textContent = '.yat-box{margin:8px 0;padding:8px 10px;border:1px solid var(--yt-spec-10-percent-layer,#888);border-radius:10px;color:var(--yt-spec-text-primary);font:13px/1.4 Roboto,Arial,sans-serif;min-width:0;box-sizing:border-box;width:100%}.yat-box [hidden]{display:none!important}.yat-header{font-weight:700}.yat-answer{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0;max-height:20em;overflow:auto}.yat-feed .yat-answer{max-height:7em}.yat-tools{display:flex;gap:5px;flex-wrap:wrap}.yat-control{display:inline-block;margin:3px 0;padding:3px 8px;border:1px solid currentColor;border-radius:10px;cursor:pointer;background:transparent;color:var(--yt-spec-text-primary);font:inherit;text-decoration:none}.yat-control:disabled{opacity:.6;cursor:wait}.yat-status{margin:4px 0}.yat-editor textarea{box-sizing:border-box;width:100%;padding:5px}';
  document.head.append(css);
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['video-id','href','hidden'] });
  document.addEventListener('yt-navigate-finish', schedule);
  window.addEventListener('focus', schedule);
  schedule();
})();
