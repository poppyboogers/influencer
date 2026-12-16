// node seed-poses.mjs <character> <baseUrl>  -- captures every LEADS entry's held pose (?scene=<name>)
// as a full bone-transform snapshot, and merges each in under its own name into
// characters/<character>/<character>.poses.json, with role: "start" (these are the lead-in
// starting poses already used by the 1,000+ coin gifts).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const [character = 'vanduude', baseUrl = 'http://localhost:5183'] = process.argv.slice(2);
const LEADS = {
  recoil: { title: 'Yanked back in the seat, mouth open, arms flung up' },
  brace: { title: 'Pressed back, shoulders up, teeth gritted, eyes shut' },
  drift: { title: 'Head tilted, puzzled, arms drifting up and out' },
  walkoff: { title: 'Stands up, turns his back and steps away, reaching out with his left hand', camera: { distance: 2.8, lookBelow: 0.95 } },
};
const port = 9334;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1024,1024',
  `--remote-debugging-port=${port}`, '--user-data-dir=seed-poses-profile', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => {
  const data = JSON.parse(m.data);
  if (data.id && waiting.has(data.id)) waiting.get(data.id)(data);
};
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
await send('Page.enable');

const file = `characters/${character}/${character}.poses.json`;
mkdirSync(`characters/${character}`, { recursive: true });
const poses = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};

for (const [name, { title, camera }] of Object.entries(LEADS)) {
  await send('Page.navigate', { url: `${baseUrl}/?character=${character}&demo&scene=${name}` });
  await sleep(2500);
  const out = await send('Runtime.evaluate', {
    expression: `JSON.stringify((() => {
      const a = window.__avatar;
      if (!a) return null;
      const bones = {};
      for (const n of a.boneNames()) {
        const b = a.bone(n);
        if (!b) continue;
        bones[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
      }
      return { bones };
    })())`,
    returnByValue: true,
  });
  const value = out.result?.result?.value;
  const parsed = value ? JSON.parse(value) : null;
  if (!parsed) {
    console.log(`skip ${name}: window.__avatar not found (did the page load?)`);
    continue;
  }
  poses[name] = { title, role: 'start', boneOverrides: parsed.bones, ...(camera ? { camera } : {}) };
  console.log(`captured ${name}: ${Object.keys(parsed.bones).length} bones`);
}

writeFileSync(file, JSON.stringify(poses, null, 2));
console.log('wrote', file);
ws.close();
chrome.kill();
process.exit(0);
