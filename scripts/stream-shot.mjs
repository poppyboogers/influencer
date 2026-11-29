// node shot.mjs <url> <out-prefix> <step>...   where a step is  wait:ms | js:<expression> | shot:<name>
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, prefix, ...steps] = process.argv.slice(2);
const port = 9333;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1024,1024', '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${port}`, `--user-data-dir=${prefix}-profile`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  } catch {}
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
if (url.includes('key=alpha')) await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 1024, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
for (const step of steps) {
  const [kind, ...rest] = step.split(':');
  const arg = rest.join(':');
  if (kind === 'wait') await sleep(Number(arg));
  else if (kind === 'js') {
    const out = await send('Runtime.evaluate', { expression: arg, returnByValue: true });
    console.log('js:', JSON.stringify(out.result?.result?.value ?? out.result?.exceptionDetails?.text ?? null));
  } else if (kind === 'shot') {
    const out = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${prefix}-${arg}.png`, Buffer.from(out.result.data, 'base64'));
    console.log('saved', `${prefix}-${arg}.png`);
  }
}
ws.close();
chrome.kill();
process.exit(0);
