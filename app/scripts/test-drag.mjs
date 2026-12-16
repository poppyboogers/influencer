// node test-drag.mjs <url> -- opens a new animation, loads walkoff as a keyframe (so ghosting's
// ticking loop is active), selects leftUpperArm, drags a point near it, waits several frames, and
// reports the bone's quaternion before the drag, right after, and ~300ms later (to catch any
// per-frame revert).
import { spawn } from 'node:child_process';
const [url] = process.argv.slice(2);
const port = 9338;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1324,1024',
  `--remote-debugging-port=${port}`, '--user-data-dir=test-drag-profile', 'about:blank',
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
  if (data.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(data.params.type)) console.log('console:', data.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
};
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1324, height: 1024, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(4000);

await send('Runtime.evaluate', { expression: `document.querySelector('#newAnimation').click()` });
await send('Runtime.evaluate', { expression: `(() => { const sel = document.querySelector('#loadPose'); sel.value = 'walkoff'; sel.dispatchEvent(new Event('change')); })()` });
await sleep(300);

const before = await send('Runtime.evaluate', { expression: `JSON.stringify(window.__poseDebug.boneQuat('leftUpperArm'))`, returnByValue: true });
console.log('before drag:', before.result?.result?.value);

await send('Runtime.evaluate', { expression: `window.__poseDebug.select('leftUpperArm')` });
await sleep(200);
const pos = await send('Runtime.evaluate', { expression: `JSON.stringify(window.__poseDebug.markerScreen('leftUpperArm'))`, returnByValue: true });
const { x, y } = JSON.parse(pos.result?.result?.value ?? '{}');
console.log('bone screen pos:', x, y);

// Drag starting a bit away from dead-center (where the actual ring geometry is), moving further.
const sx = x + 60, sy = y;
await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy, button: 'none' });
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', clickCount: 1 });
await sleep(50);
for (let i = 1; i <= 10; i++) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy + i * 8, button: 'left' });
  await sleep(16);
}
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sx, y: sy + 80, button: 'left', clickCount: 1 });
await sleep(50);

const right_after = await send('Runtime.evaluate', { expression: `JSON.stringify(window.__poseDebug.boneQuat('leftUpperArm'))`, returnByValue: true });
console.log('right after drag:', right_after.result?.result?.value);

await sleep(400); // several animation frames, with ghosting ticking every one of them

const later = await send('Runtime.evaluate', { expression: `JSON.stringify(window.__poseDebug.boneQuat('leftUpperArm'))`, returnByValue: true });
console.log('400ms later:', later.result?.result?.value);

ws.close();
chrome.kill();
process.exit(0);
