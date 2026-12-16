// node capture-editor-frame.mjs <url> <out.png> <js-step-to-set-up-the-frame>
// Like stream-shot.mjs but with a 1324x1024 viewport (1024 canvas + 300 sidebar), so the canvas
// renders at its full native size with nothing overlapping it, then saves just the left 1024x1024.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, outPath, jsStep] = process.argv.slice(2);
const port = 9339;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1324,1024',
  `--remote-debugging-port=${port}`, `--user-data-dir=${outPath}-profile`, 'about:blank',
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
  if (data.method === 'Runtime.exceptionThrown') console.log('exception:', data.params.exceptionDetails.exception?.description?.slice(0, 400));
};
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1324, height: 1024, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(4000);
if (jsStep) {
  const out = await send('Runtime.evaluate', { expression: jsStep, returnByValue: true });
  console.log('js:', JSON.stringify(out.result?.result?.value ?? out.result?.exceptionDetails?.text ?? null));
}
await sleep(400);
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024, scale: 1 } });
writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
console.log('saved', outPath);
ws.close();
chrome.kill();
process.exit(0);
