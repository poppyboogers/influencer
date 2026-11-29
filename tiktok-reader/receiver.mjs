// Receives what the Chrome extension reads from a TikTok LIVE page and prints it here.
//   node receiver.mjs            (or double-click start.bat)
//   node receiver.mjs --all      also print unclassified "room" lines and every join
// Everything is also written, in full, to a log file beside this script (logs/tiktok-<date>.jsonl).
// Stop with Ctrl+C: a summary is printed, including the longest silence from the page.
// Listens on this computer only (127.0.0.1) and accepts only the extension and its own test page.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8787;
const ALL = process.argv.includes('--all');
const HEARTBEAT_MS = 5000; // what the extension aims for
const LATE_MS = 12000; // a heartbeat gap longer than this is reported
const SLOW_MS = 3000; // a line that took longer than this to arrive is marked
const here = path.dirname(fileURLToPath(import.meta.url));
fs.mkdirSync(path.join(here, 'logs'), { recursive: true });
const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().replace(/[:T]/g, '-').slice(0, 19); // local time
const logFile = path.join(here, 'logs', `tiktok-${stamp}.jsonl`);
const log = fs.createWriteStream(logFile, { flags: 'a' });

const clock = (ms = Date.now()) => new Date(ms).toLocaleTimeString('en-GB');
const say = (text) => console.log(`${clock()}  ${text}`);

const stats = {
  started: Date.now(),
  kinds: {},
  lines: 0,
  heartbeats: 0,
  hiddenHeartbeats: 0,
  linesWhileHidden: 0,
  lastHeartbeat: 0,
  longestGap: 0,
  longestGapAt: 0,
  gapsOverLate: 0,
  slow: 0,
  slowest: 0,
  slowBrowser: 0, // late lines held up inside Chrome (page -> extension)
  slowHere: 0, // late lines held up between the extension and this window
  lastWord: 0,
  silentWarned: 0,
  lastState: '',
  lastStatus: 0,
  hiddenSince: 0,
  hiddenMs: 0,
};
let joins = []; // names waiting to be printed as one line

function printJoins() {
  if (!joins.length) return;
  say(`joined  ${joins.length} viewer${joins.length === 1 ? '' : 's'}: ${joins.slice(0, 6).join(', ')}${joins.length > 6 ? ', ...' : ''}`);
  joins = [];
}
setInterval(printJoins, 10000);

function show(event, delay, hops) {
  const notes = [];
  if (event.hidden) notes.push('tab hidden');
  // Where a late line waited: inside Chrome, or between Chrome and this window.
  const held = !hops ? '' : hops.here >= hops.browser ? ', held at this window' : ', held in the browser';
  if (delay > SLOW_MS) notes.push(`arrived ${(delay / 1000).toFixed(0)} s late${held}`);
  const note = notes.length ? `  (${notes.join(', ')})` : '';
  switch (event.kind) {
    case 'start':
      return say(`== reading ${event.text}`);
    case 'stop':
      return say('== left the live page');
    case 'visibility':
      if (event.text === 'hidden') stats.hiddenSince = event.t;
      else if (stats.hiddenSince) {
        stats.hiddenMs += event.t - stats.hiddenSince;
        say(`-- tab is visible again after ${((event.t - stats.hiddenSince) / 1000).toFixed(0)} s hidden`);
        stats.hiddenSince = 0;
        return;
      }
      return say(`-- tab is now ${event.text}${event.text === 'hidden' ? ': TikTok stops showing new chat until it is visible again' : ''}`);
    case 'labels':
      return; // log file only
    case 'viewers':
      stats.viewers = event.text; // shown on the status line
      return;
    case 'notice':
      return; // TikTok's own notices: log file only
    case 'gift-prices':
      return say(`-- gift prices read from the page: ${event.gifts.length} gifts (${event.gifts.slice(0, 8).map((g) => `${g.name} ${g.coins}`).join(', ')}${event.gifts.length > 8 ? ', ...' : ''})`);
    case 'ranking':
      return say(`ranking ${event.entries.map((e, i) => `${i + 1}. ${e.user} ${e.score}`).join('   ')}${note}`);
    case 'heartbeat': {
      const now = Date.now();
      if (stats.lastHeartbeat) {
        const gap = now - stats.lastHeartbeat;
        if (gap > stats.longestGap) [stats.longestGap, stats.longestGapAt] = [gap, now];
        if (gap > LATE_MS) {
          stats.gapsOverLate++;
          say(`!! the page was silent for ${(gap / 1000).toFixed(0)} s (expected every ${HEARTBEAT_MS / 1000} s): the tab or the PC was held up`);
        }
      }
      stats.lastHeartbeat = now;
      stats.heartbeats++;
      if (event.visibility !== 'visible') stats.hiddenHeartbeats++;
      const state = `${event.visibility}, video ${event.video}`;
      // One status line when something changes, otherwise every 60 s.
      if (state !== stats.lastState || now - stats.lastStatus >= 60000) {
        stats.lastState = state;
        stats.lastStatus = now;
        say(`.. alive: tab ${state}; ${stats.viewers ? `${stats.viewers} viewers; ` : ''}${stats.lines} lines so far${event.failed ? `; ${event.failed} lines were lost while this window was not running` : ''}`);
      }
      return;
    }
    default: {
      stats.lines++;
      stats.kinds[event.kind] = (stats.kinds[event.kind] || 0) + 1;
      if (event.hidden) stats.linesWhileHidden++;
      if (delay > SLOW_MS) {
        stats.slow++;
        stats.slowest = Math.max(stats.slowest, delay);
        if (hops) stats[hops.here >= hops.browser ? 'slowHere' : 'slowBrowser']++;
      }
      if (event.kind === 'gift') {
        const coins = event.coins === undefined || event.coins === null ? 'price not known yet' : `${event.coins} coin${event.coins === 1 ? '' : 's'}`;
        return say(`${`gift${event.update ? '+' : ''}`.padEnd(7)} ${event.user} sent ${event.gift} x${event.count} (${coins})  [${event.source === 'banner' ? 'banner over the video' : 'chat row'}]${note}`);
      }
      if (event.kind === 'join' && !ALL) return void joins.push(event.user || '?');
      if (event.kind === 'room' && !ALL) return; // unclassified: log file only
      const who = event.user ? `${event.user}: ` : '';
      const pictures = event.images && event.kind !== 'chat' ? `  [${event.images.map((i) => i.alt || i.src).join(', ')}]` : '';
      const tag = `${event.kind}${event.update ? '+' : ''}`.padEnd(7);
      say(`${tag} ${who}${event.text}${pictures}${note}`);
    }
  }
}

const TEST_PAGE = `<!doctype html><meta charset="utf-8"><title>Reader self-test</title>
<body style="font:16px system-ui;margin:2em">
<h3>Reader self-test</h3>
<p>If the extension is working, the lines appearing below also appear in the receiver's window. This page is not TikTok.</p>
<div id="rank"><span>1</span> <span>mei</span> <span id="s1">12</span> <span>2</span> <span>kofi</span> <span>8</span> <span>3</span> <span>asha</span> <span>3</span></div>
<div data-e2e="gift-container"><div data-e2e="gift-item"><img alt="Rose" width="16" height="16"> Rose <b>1</b></div><div data-e2e="gift-item"><img alt="Galaxy" width="16" height="16"> Galaxy <b>1,000</b></div></div>
<div data-e2e="live-room-content"><div id="banners"></div><div data-e2e="live-chat-container" id="room"></div></div>
<script>
  const names = ['asha', 'tomasz', 'mei', 'kofi'];
  const said = ['hello', 'nice ship', 'where are you flying?', 'o7'];
  let n = 0;
  setInterval(() => {
    n++;
    const row = document.createElement('div');
    const who = names[n % names.length];
    if (n % 5 === 0) {
      // A gift as TikTok shows it: a banner over the video counting up, then a row in the chat.
      row.innerHTML = '<div><div><img width="40" height="40"></div><div><div>' + who + '</div><div>sent Rose</div></div><div><img width="40" height="40"></div></div><div><div><span>x</span><span>1</span></div></div>';
      let k = 1;
      const up = setInterval(() => {
        row.querySelector('span + span').textContent = String(++k);
        if (k < 3) return;
        clearInterval(up);
        setTimeout(() => row.remove(), 300);
        const line = document.createElement('div');
        line.setAttribute('data-index', String(n));
        line.innerHTML = '<div><div data-e2e="message-owner-name" title="' + who + '">' + who + '</div> sent <span>Rose</span><span><img width="20" height="20"></span> × ' + k + '</div>';
        document.getElementById('room').append(line);
      }, 600);
      document.getElementById('banners').append(row);
      document.getElementById('s1').textContent = String(Number(document.getElementById('s1').textContent) + 3);
      return;
    }
    if (n % 7 === 0) {
      row.setAttribute('data-e2e', 'enter-message');
      row.innerHTML = '<span data-e2e="message-owner-name" title="' + who + '">' + who + '</span> <span>joined</span>';
    } else {
      row.setAttribute('data-e2e', 'chat-message');
      row.innerHTML = '<span>13</span> <span data-e2e="message-owner-name" title="' + who + '">' + who + '</span> <span>No. 2</span> <span>' + said[n % said.length] + ' ' + n + '</span>';
    }
    document.getElementById('room').append(row);
    if (room.children.length > 30) room.firstChild.remove();
  }, 1500);
</script>`;

// ---- the gift list: every gift seen in a gift tray, kept between runs ---------------------------
// gifts.json beside this script: name -> coin price and the address of TikTok's picture of it.
// The avatar page's test panel reads it from /gifts.
const giftsFile = path.join(here, 'gifts.json');
let giftList = {};
try {
  giftList = JSON.parse(fs.readFileSync(giftsFile, 'utf8'));
} catch {
  /* none yet */
}
function learnGifts(gifts) {
  let changed = false;
  for (const { name, coins, icon } of gifts) {
    const known = giftList[name] ?? {};
    const next = { coins: coins ?? known.coins, icon: icon || known.icon };
    if (next.coins !== known.coins || next.icon !== known.icon) changed = true;
    giftList[name] = next;
  }
  if (changed) fs.writeFileSync(giftsFile, JSON.stringify(giftList, null, 1));
}

// ---- the feed: every line read, repeated to the avatar page so gifts can drive it -------------
// The page (app/src/gifts.ts) connects to /feed and stays connected. Only pages on this computer
// may listen, plus any address given with --allow (the hosted site: --allow https://example.com).
const allowed = process.argv.flatMap((arg, i, all) => (arg === '--allow' && all[i + 1] ? [all[i + 1].replace(/\/$/, '')] : []));
const mayListen = (origin) => !origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || allowed.includes(origin);
const listeners = new Set();
function feed(event) {
  if (!listeners.size || ['heartbeat', 'labels', 'notice', 'room'].includes(event.kind)) return;
  const { sample, parent, images, ...line } = event; // the page does not need the page-structure samples
  for (const response of listeners) response.write(`data: ${JSON.stringify(line)}\n\n`);
}
setInterval(() => { for (const response of listeners) response.write(': still here\n\n'); }, 20000);

const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url.startsWith('/feed')) {
    const origin = request.headers.origin || '';
    if (!mayListen(origin)) {
      response.writeHead(403);
      return response.end();
    }
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}) });
    response.write(': connected\n\n');
    listeners.add(response);
    say(`-- an avatar page is listening for gifts${origin ? ` (${origin})` : ''}`);
    request.on('close', () => {
      listeners.delete(response);
      say('-- the avatar page stopped listening');
    });
    return;
  }
  if (request.method === 'GET' && request.url.startsWith('/gifts')) {
    const origin = request.headers.origin || '';
    if (!mayListen(origin)) {
      response.writeHead(403);
      return response.end();
    }
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(origin ? { 'Access-Control-Allow-Origin': origin } : {}) });
    return response.end(JSON.stringify(Object.entries(giftList).map(([name, g]) => ({ name, ...g })).sort((a, b) => (a.coins ?? 0) - (b.coins ?? 0) || a.name.localeCompare(b.name))));
  }
  if (request.method === 'GET' && request.url.startsWith('/test')) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return response.end(TEST_PAGE);
  }
  // Only the extension may post here; an ordinary web page cannot.
  const origin = request.headers.origin || '';
  if (request.method !== 'POST' || request.url !== '/events' || !origin.startsWith('chrome-extension://')) {
    response.writeHead(403);
    return response.end();
  }
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
    if (body.length > 5e6) request.destroy();
  });
  request.on('end', () => {
    let events = [];
    let batch = {};
    try {
      batch = JSON.parse(body);
      events = batch.events || [];
    } catch {
      response.writeHead(400);
      return response.end();
    }
    const received = Date.now();
    stats.lastWord = received;
    stats.silentWarned = 0;
    for (const event of events) {
      log.write(JSON.stringify({ received, q: batch.q, b: batch.b, ...event }) + '\n');
      if (event.kind === 'gift-prices') learnGifts(event.gifts);
      feed(event);
      show(event, received - event.t, batch.b ? { browser: batch.b - event.t, here: received - batch.b } : null);
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end('{"ok":true}');
  });
});

// Say so while nothing at all arrives (the heartbeat should come every few seconds).
setInterval(() => {
  if (!stats.lastWord) return;
  const silent = Date.now() - stats.lastWord;
  const step = silent > 300000 ? 300000 : silent > 60000 ? 60000 : 15000;
  if (silent > step && Math.floor(silent / step) > stats.silentWarned) {
    stats.silentWarned = Math.floor(silent / step);
    say(`!! nothing from the page for ${(silent / 1000).toFixed(0)} s (tab slowed, closed, or the stream ended)`);
  }
}, 5000);

function summary() {
  printJoins();
  const minutes = (Date.now() - stats.started) / 60000;
  const hidden = stats.hiddenMs + (stats.hiddenSince ? Date.now() - stats.hiddenSince : 0);
  console.log('\n---- summary ----');
  console.log(`ran for ${minutes.toFixed(1)} minutes; tab hidden for ${(hidden / 1000).toFixed(0)} s of that`);
  console.log(`lines read: ${stats.lines} (${Object.entries(stats.kinds).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'})`);
  console.log(`lines read while the tab was hidden: ${stats.linesWhileHidden}`);
  console.log(`lines that arrived more than ${SLOW_MS / 1000} s late: ${stats.slow}${stats.slow ? ` (worst ${(stats.slowest / 1000).toFixed(0)} s; ${stats.slowBrowser} held in the browser, ${stats.slowHere} held at this window)` : ''}`);
  console.log(`longest silence between heartbeats: ${(stats.longestGap / 1000).toFixed(1)} s${stats.longestGapAt ? ` at ${clock(stats.longestGapAt)}` : ''} (expected ${HEARTBEAT_MS / 1000} s); silences over ${LATE_MS / 1000} s: ${stats.gapsOverLate}`);
  console.log(`full log: ${logFile}`);
}
process.on('SIGINT', () => {
  summary();
  log.end(() => process.exit(0));
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is already in use: is the receiver already running in another window?` : error.message);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => {
  say(`receiver ready on http://127.0.0.1:${PORT}  (self-test page: http://127.0.0.1:${PORT}/test)`);
  say(`log file: ${logFile}`);
  console.log(`
  What the lines mean:
    chat     a viewer's message                 joined   viewers who came in (grouped every 10 s)
    follow   someone followed the streamer      like     someone liked the stream
    gift     a gift. Each gift shows twice: first the banner over the video, then a chat row
    ranking  the top-three viewers and scores   +        an earlier line updated (a streak counting up)
    ..       still running                      --       something about the tab or the page
    !!       a problem
  Unclassified lines go to the log file only (run with --all to see them here).
  Do not click inside this window: Windows pauses a command window while text is selected in it,
  and everything then arrives late until Enter or Esc is pressed.
`);
  say('waiting for the extension. Open a TikTok LIVE page in Chrome. Ctrl+C to stop and see the summary.');
});
