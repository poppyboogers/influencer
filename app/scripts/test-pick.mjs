// node test-pick.mjs <url> <x1,y1> <x2,y2> ... -- real CDP mouse clicks (not synthetic DOM events)
// at each canvas-relative coordinate, reporting #selected and #status after each.
import { spawn } from 'node:child_process';
const [url, ...coordArgs] = process.argv.slice(2);
const port = 9335;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1324,1024',
  `--remote-debugging-port=${port}`, '--user-data-dir=test-pick-profile', 'about:blank',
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
await send('Emulation.setDeviceMetricsOverride', { width: 1324, height: 1024, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(4000);

for (const coord of coordArgs) {
  let x, y;
  if (coord.includes(',')) [x, y] = coord.split(',').map(Number);
  else {
    const out = await send('Runtime.evaluate', { expression: `JSON.stringify(window.__poseDebug.markerScreen('${coord}'))`, returnByValue: true });
    const pos = JSON.parse(out.result?.result?.value ?? 'null');
    if (!pos) { console.log(`bone "${coord}": no marker/position found`); continue; }
    x = pos.x; y = pos.y;
    console.log(`bone "${coord}" projects to (${x},${y})`);
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(100);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(300);
  const out = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ selected: document.querySelector('#selected').textContent, status: document.querySelector('#status').textContent })`,
    returnByValue: true,
  });
  console.log(`click (${x},${y}) ->`, out.result?.result?.value);
}

ws.close();
chrome.kill();
process.exit(0);
