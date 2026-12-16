// One-off: open stream-preview.html (demo mode), trigger the Motorcycle gift via the real gift
// panel keys (G, 3, R), and screenshot at a few points in the lead-in to check the animated lead
// (scenes.ts motorcycle) actually samples bones/camera/hideSeat over time instead of snapping.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [outDir] = process.argv.slice(2);
const port = 9345;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1100,900',
  `--remote-debugging-port=${port}`, `--user-data-dir=${outDir}-profile`, 'about:blank',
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
  if (data.method === 'Runtime.consoleAPICalled') {
    const args = data.params.args.map((a) => a.value ?? a.description).join(' ');
    if (data.params.type === 'error' || data.params.type === 'warning' || /motorcycle|scene|lead/i.test(args)) console.log(`console[${data.params.type}]:`, args.slice(0, 300));
  }
  if (data.method === 'Runtime.exceptionThrown') console.log('exception:', data.params.exceptionDetails.exception?.description?.slice(0, 400));
};
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://localhost:5183/stream-preview.html?character=vanduude' });
await sleep(4000);

async function shot(name) {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${outDir}-${name}.png`, Buffer.from(s.result.data, 'base64'));
  console.log('saved', `${outDir}-${name}.png`);
}
async function key(k, code) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: k.charCodeAt(0) });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: k.charCodeAt(0) });
}
async function click(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

await shot('0-before');
await key('g', 'KeyG');
await sleep(200);
await click(328, 776); // the "Motorcycle" button, by its on-screen position in the gift test panel
await sleep(150);
await shot('1-just-fired');
await sleep(250); // ~0.4s into the 0.8s lead-in
await shot('2-mid-lead');
await sleep(300); // ~0.7s: near the end of the lead-in
await shot('3-near-end-lead');
await sleep(600); // past the lead-in, clip should be starting
await shot('4-clip-playing');

ws.close();
chrome.kill();
process.exit(0);
