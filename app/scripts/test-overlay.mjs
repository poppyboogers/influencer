// node test-overlay.mjs <url> <imagePath> -- expands the Overlay section, sets a real file on the
// file input via DOM.setFileInputFiles (CDP), and reports whether #overlayImg picked it up.
import { spawn } from 'node:child_process';
import path from 'node:path';
const [url, imagePath] = process.argv.slice(2);
const absImage = path.resolve(imagePath);
const port = 9337;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1324,1024',
  `--remote-debugging-port=${port}`, '--user-data-dir=test-overlay-profile', 'about:blank',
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
await send('DOM.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1324, height: 1024, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(4000);

await send('Runtime.evaluate', { expression: `document.querySelector('#overlayFile').closest('section').classList.remove('collapsed')` });

const doc = await send('DOM.getDocument', {});
const found = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#overlayFile' });
console.log('input nodeId:', found.result.nodeId);
const setFiles = await send('DOM.setFileInputFiles', { files: [absImage], nodeId: found.result.nodeId });
console.log('setFileInputFiles result:', JSON.stringify(setFiles.result ?? setFiles.error));
await sleep(500);

const out = await send('Runtime.evaluate', {
  expression: `JSON.stringify({ src: document.querySelector('#overlayImg').src.slice(0,40), display: getComputedStyle(document.querySelector('#overlayImg')).display, opacity: document.querySelector('#overlayImg').style.opacity, naturalWidth: document.querySelector('#overlayImg').naturalWidth })`,
  returnByValue: true,
});
console.log('overlay state:', out.result?.result?.value);

ws.close();
chrome.kill();
process.exit(0);
