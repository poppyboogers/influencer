// Runs inside a TikTok LIVE page. Watches the page for new chat lines, joins, follows and gifts,
// and reports each one (through background.js) to the receiver on this computer. Logging only.
//
// What the first real log (27 November 2026) showed about TikTok's page:
//   - chat lines are   [data-e2e="chat-message"]    with the name in [data-e2e="message-owner-name"]
//   - joins are        [data-e2e="enter-message"]
//   - follows etc. are [data-e2e="social-message"]
//   - the gift tray    [data-e2e="gift-item"]       shows each gift's name and coin price
//   - a top-three gifter ranking shows names with scores that rise when they send gifts
//   - gifts themselves were NOT found as lines, so this version also reports anything else that
//     appears inside the stream area ("room" lines) and infers gifts from the ranking's scores.
// Second log, same day: the chat is a list of [data-index] rows inside [data-e2e="live-chat-container"];
// rows without a label there are system notices and "X liked the LIVE". A 1-coin gift raised a
// ranking score but added no row, so where a gift shows is still unknown.
// Third log (the user sent a Rose): a gift shows twice. First a banner over the video, unlabelled,
// inside [data-e2e="live-room-content"]: "NAME sent Rose x 1". About 3 s later a [data-index] row in
// the chat with the name in message-owner-name: "sent Rose × 1". The ranking score is not a
// reliable sign of a gift and is only reported.
(() => {
  const SETTINGS = {
    batchMs: 400, // how often found lines are sent on
    heartbeatMs: 5000, // "still alive" report; the receiver uses the gaps to see the tab being slowed
    maxText: 300, // longer than this is not a line
    repeatMs: 3000, // the same unclassified text within this time is reported once
    samplesPerShape: 6, // page-structure samples sent per kind of line
    sampleChars: 3000,
  };

  const MESSAGE = '[data-e2e$="-message"]';
  // The stream area: the video, the chat and whatever is drawn over them.
  const ROOM = '[data-e2e="live-room-content"], [data-e2e="live-content-container"], [data-e2e="live-chat-container"], [data-e2e="public-screen-container"]';
  // Parts of the page that change all the time and are not viewer activity.
  const IGNORE =
    '[data-e2e^="live-side-nav"], [data-e2e^="discover"], [data-e2e^="room-recommend"], [data-e2e^="nav-"], ' +
    '[data-e2e="gift-container"], [data-e2e="gift-horizontal-list"], [data-e2e="gift-item"], ' +
    '[data-e2e^="room-chat"], [data-e2e="live-chat-input-container"], [data-e2e^="control"], [data-e2e^="volume"], ' +
    '[data-e2e="player-settings"], [data-e2e="person-count"], [data-e2e="room-header-like-count"], ' +
    '[data-e2e="live-header-container"], [data-e2e="live-second-screen-container"], video';
  // Containers that hold lines; never a line themselves.
  const CONTAINER = '[data-e2e^="public-screen"], [data-e2e="live-chat-container"]';
  const CLOCK = /^\d+:\d\d(:\d\d)?$/; // the video player's running time
  const VIEWERS = /^(?:Viewers\s*)?·\s*([\d.,]+[KM]?)$/i;
  // "Eli sent Rose x 1" (banner over the video) and "sent Rose × 1" (row in the chat, after the name).
  const GIFT = /(?:^|\s)sent (.+?) [x×] ?([\d,]+)$/;
  // "1 Chris 12 2 zadther 8 3 Tre 4": the top-three ranking.
  const RANKING = /^1 (.+?) ([\d.,]+[KM]?) 2 (.+?) ([\d.,]+[KM]?)(?: 3 (.+?) ([\d.,]+[KM]?))?$/;

  // A streamer's own live page (/@name/live), not the LIVE discovery page (/live).
  const isLivePage = () => /^\/@[^/]+\/live/.test(location.pathname) || location.pathname.startsWith('/test');
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const textOf = (el) => clean(el.innerText || el.textContent);
  const number = (s) => {
    const n = parseFloat(String(s).replace(/,/g, ''));
    return /K$/i.test(s) ? n * 1e3 : /M$/i.test(s) ? n * 1e6 : n;
  };

  let queue = [];
  let sent = 0;
  let failed = 0;
  let offline = false;
  let mutations = 0;
  let lastMutation = Date.now();
  let observer = null;
  const seen = new WeakMap(); // reported element -> last text reported
  const samples = new Map(); // shape -> samples sent
  const labels = new Map(); // data-e2e value -> times seen
  let labelsSent = 0;
  const pending = new Set(); // reported elements whose text changed (streaks count up in place)
  const pendingRoom = new Set(); // other elements in the stream area whose text changed
  const recent = new Map(); // unclassified text -> when last reported
  let rankingText = '';
  const coinsOf = new Map(); // gift name -> coin price, collected from the gift tray as it changes
  const iconOf = new Map(); // gift name -> address of its picture
  let prices = '';

  function push(event) {
    queue.push({ t: Date.now(), hidden: document.hidden, ...event });
  }

  function flush() {
    if (!queue.length) return;
    const events = queue;
    queue = [];
    const lost = () => {
      failed += events.length;
      offline = true;
    };
    try {
      // "q" = when this batch left the page; background.js adds "b" when it gets it. With the
      // receiver's own clock that shows where a late line was held up.
      chrome.runtime.sendMessage({ events, q: Date.now() }, (reply) => {
        if (chrome.runtime.lastError || !reply || !reply.ok) return lost();
        sent += events.length;
        if (offline) {
          // The receiver was not listening and is now: say hello again and resend what it missed.
          offline = false;
          samples.clear();
          labelsSent = 0;
          prices = '';
          rankingText = '';
          push({ kind: 'start', text: location.href, full: document.title });
        }
      });
    } catch {
      lost(); // the extension was reloaded; this page needs a refresh
    }
  }

  const describe = (el) => {
    if (!el) return '';
    const label = el.getAttribute('data-e2e');
    const cls = typeof el.className === 'string' ? el.className : '';
    return `${el.tagName.toLowerCase()}${label ? `[data-e2e=${label}]` : ''}.${clean(cls).split(' ').slice(0, 3).join('.')}`;
  };
  // The chain of labelled ancestors: says where on the page something was found.
  const place = (el) => {
    const out = [];
    for (let p = el.parentElement; p && out.length < 5; p = p.parentElement) if (p.getAttribute('data-e2e')) out.push(p.getAttribute('data-e2e'));
    return out.join(' < ');
  };

  // ---- reading one line ----------------------------------------------------------------------

  function guessKind(label, text, images) {
    const l = label.toLowerCase();
    const t = text.toLowerCase();
    if (l === 'chat-message') return 'chat';
    if (l === 'enter-message') return 'join';
    if (GIFT.test(text)) return 'gift';
    if (/\bfollowed\b/.test(t)) return 'follow';
    if (/\bshared\b/.test(t)) return 'share';
    if (/\bjoined\b/.test(t)) return 'join';
    if (/\bliked\b/.test(t)) return 'like';
    if (/\bsubscrib/.test(t)) return 'sub';
    if (/^(welcome to tiktok live|some comments in this live|loading|no online viewers|viewers loading)/.test(t)) return 'notice';
    if (!/[\p{L}\p{N}]/u.test(t)) return 'notice'; // the row of quick-reaction emoji
    if (/^(-|\d+) \S/.test(t) && !label) return 'notice'; // one row of the viewer ranking ("3 name 12", "- name")
    if (/^[\d.,]+[KM]?$/.test(t)) return 'notice'; // a bare counter
    return l.includes('social') ? 'social' : 'room';
  }

  function read(el, how) {
    const label = el.getAttribute('data-e2e') || '';
    const full = textOf(el);
    const imgs = [...el.querySelectorAll('img')];
    if (!full && !imgs.length) return null;
    const nameEl = el.querySelector('[data-e2e="message-owner-name"]');
    const user = clean(nameEl && (nameEl.getAttribute('title') || nameEl.textContent));
    const images = imgs.slice(0, 6).map((img) => ({
      alt: clean(img.alt),
      src: (img.currentSrc || img.src || '').split('?')[0].split('/').slice(-2).join('/'),
      size: `${img.width}x${img.height}`,
    }));
    // "13 Chris No. 1 hello": level badge, name, top-gifter badge, then what they wrote.
    let text = full;
    let level;
    let rank;
    const at = user ? full.indexOf(user) : -1;
    if (at >= 0) {
      const before = clean(full.slice(0, at));
      if (/^\d+$/.test(before)) level = Number(before);
      text = clean(full.slice(at + user.length));
      const badge = text.match(/^No\. ?(\d+)\s*/);
      if (badge) {
        rank = Number(badge[1]);
        text = text.slice(badge[0].length);
      }
    }
    const kind = guessKind(label, full, images);
    // A gift shows twice: first as a banner over the video (it counts up during a streak), then,
    // a few seconds later, as a row in the chat.
    let gift;
    if (kind === 'gift') {
      const m = full.match(GIFT);
      const count = Number(m[2].replace(/,/g, ''));
      const price = coinsOf.get(m[1]);
      gift = { gift: m[1], count, coins: price === undefined ? undefined : price * count, source: nameEl ? 'chat' : 'banner' };
      if (!nameEl) gift.user = clean(full.slice(0, full.length - m[0].length));
      if (images.length) gift.icon = images[images.length - 1].src.split('/').pop().split('~')[0];
    }
    const event = {
      kind,
      how, // "label" = one of TikTok's labelled lines, "room" = something else that appeared in the stream area
      label,
      user,
      text,
      full,
      level,
      rank,
      ...gift,
      images: images.length ? images : undefined,
      where: how === 'room' ? place(el) : undefined,
    };
    // A few samples of each shape of line, so the parsing can be written from the real structure.
    const shape = `${how}|${label}|${event.kind}|${how === 'room' ? describe(el.parentElement) : ''}`;
    const had = samples.get(shape) || 0;
    if (had < SETTINGS.samplesPerShape) {
      samples.set(shape, had + 1);
      event.sample = el.outerHTML.slice(0, SETTINGS.sampleChars);
      event.parent = describe(el.parentElement);
    }
    return event;
  }

  function report(el, how, update) {
    const event = read(el, how);
    if (!event) return;
    if (seen.get(el) === event.full) return; // nothing new to say about this line
    if (how === 'room') {
      // Not viewer activity: page furniture, a container of lines, or outside the stream area.
      if (el.matches(CONTAINER) || el.closest(IGNORE) || el.querySelector(IGNORE) || (document.querySelector(ROOM) && !el.closest(ROOM))) return;
      const last = recent.get(event.full);
      if (last && Date.now() - last < SETTINGS.repeatMs) return;
      recent.set(event.full, Date.now());
      if (recent.size > 400) recent.clear();
    }
    seen.set(el, event.full);
    if (update) event.update = true;
    push(event);
  }

  // ---- the ranking and the gift tray ---------------------------------------------------------

  function ranking(text, el) {
    if (text === rankingText) return;
    const m = text.match(RANKING);
    if (!m) return;
    const first = !rankingText;
    rankingText = text;
    const entries = [[m[1], m[2]], [m[3], m[4]], [m[5], m[6]]].filter((e) => e[0]).map(([user, score]) => ({ user, score: number(score) }));
    const event = { kind: 'ranking', text, entries };
    if (first && el) {
      event.sample = el.outerHTML.slice(0, SETTINGS.sampleChars);
      event.where = place(el);
    }
    push(event); // gifts are read directly now, so nothing is inferred from the scores
  }

  let viewerCount = '';
  function viewers(text) {
    const count = text.match(VIEWERS)[1];
    if (count === viewerCount) return;
    viewerCount = count;
    push({ kind: 'viewers', text: count, count: number(count) });
  }

  function readPrices() {
    // The tray shows a few gifts at a time and changes, so prices are collected as they appear.
    for (const el of document.querySelectorAll('[data-e2e="gift-item"]')) {
      const text = textOf(el);
      const name = clean((el.querySelector('img') || {}).alt);
      const coins = (text.match(/[\d,]+$/) || [])[0];
      const img = el.querySelector('img');
      if (name && img && (img.currentSrc || img.src)) iconOf.set(name, img.currentSrc || img.src); // the gift's picture, for the app's test panel
      if (name && coins && !/send/i.test(text)) coinsOf.set(name, Number(coins.replace(/,/g, ''))); // a hovered gift shows "1 Send" instead
    }
    const signature = [...coinsOf].map(([name, coins]) => `${name}=${coins}`).join(',');
    if (!coinsOf.size || signature === prices) return;
    prices = signature;
    push({ kind: 'gift-prices', gifts: [...coinsOf].map(([name, coins]) => ({ name, coins, icon: iconOf.get(name) })) });
  }

  // ---- finding lines -------------------------------------------------------------------------

  function noteLabels(root) {
    const own = root.hasAttribute && root.hasAttribute('data-e2e') ? [root] : [];
    for (const el of [...own, ...root.querySelectorAll('[data-e2e]')]) {
      const v = el.getAttribute('data-e2e');
      labels.set(v, (labels.get(v) || 0) + 1);
    }
  }

  function added(node) {
    if (node.nodeType !== 1) return;
    noteLabels(node);

    // 1. TikTok's own labelled lines. The outermost labelled element is the line.
    const lines = [];
    if (node.matches(MESSAGE)) lines.push(node);
    else for (const el of node.querySelectorAll(MESSAGE)) if (!el.parentElement.closest(MESSAGE)) lines.push(el);
    for (const el of lines) if (!seen.has(el)) report(el, 'label');
    if (lines.length || node.closest(MESSAGE)) return;

    // 2. Anything else short that appears: the ranking, or something in the stream area (gift banners).
    const text = textOf(node);
    if (text.length > SETTINGS.maxText) return;
    if (RANKING.test(text)) return ranking(text, node);
    if (VIEWERS.test(text)) return viewers(text);
    if (CLOCK.test(text) || (!text && !node.querySelector('img'))) return;
    if (node.matches(CONTAINER) || node.closest(IGNORE) || node.querySelector('video')) return;
    if (document.querySelector(ROOM) && !node.closest(ROOM)) return;
    report(node, 'room');
  }

  function changed(target) {
    let el = target.nodeType === 1 ? target : target.parentElement;
    let block = null;
    for (let depth = 0; el && depth < 10; depth++, el = el.parentElement) {
      if (seen.has(el)) return pending.add(el); // text changed inside something already reported
      if (el.matches(ROOM) || el.matches(CONTAINER) || el.querySelector(MESSAGE + ', [data-index]')) break; // a container of lines, not a line
      const text = textOf(el);
      if (text.length > SETTINGS.maxText) break;
      if (RANKING.test(text)) return ranking(text, el);
      if (VIEWERS.test(text)) return viewers(text);
      if (CLOCK.test(text)) return;
      if (text) block = el; // the largest short block around the change
    }
    if (block && !block.closest(IGNORE) && !block.closest(MESSAGE) && (!document.querySelector(ROOM) || block.closest(ROOM))) pendingRoom.add(block);
  }

  function start() {
    if (observer) return;
    observer = new MutationObserver((records) => {
      mutations += records.length;
      lastMutation = Date.now();
      for (const record of records) {
        if (record.type === 'childList') {
          for (const node of record.addedNodes) added(node);
          // New text put straight into an existing element (a counter being rewritten).
          if ([...record.addedNodes].some((node) => node.nodeType === 3)) changed(record.target);
        } else changed(record.target);
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    noteLabels(document.documentElement);
    push({ kind: 'start', text: location.href, full: document.title });
  }

  function stop() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
    push({ kind: 'stop', text: location.href });
  }

  // ---- timers --------------------------------------------------------------------------------

  setInterval(() => {
    for (const el of pending) if (el.isConnected) report(el, el.matches(MESSAGE) ? 'label' : 'room', true);
    pending.clear();
    for (const el of pendingRoom) if (el.isConnected) report(el, 'room', seen.has(el));
    pendingRoom.clear();
    flush();
  }, SETTINGS.batchMs);

  function heartbeat() {
    if (isLivePage()) start();
    else stop();
    if (!observer) return;
    const video = document.querySelector('video');
    push({
      kind: 'heartbeat',
      visibility: document.visibilityState,
      focused: document.hasFocus(),
      sent,
      failed,
      mutations,
      quietMs: Date.now() - lastMutation,
      video: video ? (video.paused ? 'paused' : video.muted || video.volume === 0 ? 'playing, muted' : 'playing, sound on') : 'none',
    });
    mutations = 0;
    readPrices();
    // The page's own labels, whenever new ones have appeared: the vocabulary for exact parsing later.
    if (labels.size !== labelsSent) {
      labelsSent = labels.size;
      push({ kind: 'labels', labels: Object.fromEntries([...labels].sort((a, b) => b[1] - a[1]).slice(0, 200)) });
    }
  }
  setInterval(heartbeat, SETTINGS.heartbeatMs);
  document.addEventListener('visibilitychange', () => observer && push({ kind: 'visibility', text: document.visibilityState }));
  heartbeat();
})();
