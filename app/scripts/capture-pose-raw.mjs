// node capture-pose-raw.mjs <url> <out.png> <poseName>
// Does exactly what the user does by hand: click "Reset all", pick the pose from the load dropdown,
// then screenshot. No scrub seeking, no hideBg/ghosting toggling, no camera or frustum edits, no
// overlay hiding. Whatever the pose file + editor defaults produce is what gets captured.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, outPath, poseName] = process.argv.slice(2);
const port = 9355;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1324,1024',
  `--remote-debugging-port=${port}`, `--user-data-dir=${outPath}-profile`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 80 && !target; i++) {
  await sleep(250);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page' && t.url === 'about:blank'); } catch {}
}
if (!target) { console.log('failed to find chrome target'); process.exit(1); }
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
const evalJs = async (expression, awaitPromise = false) => {
  const out = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
  return out.result?.result?.value ?? out.result?.exceptionDetails?.text;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1324, height: 1024, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(1500);

console.log('waiting for __poseDebug...', await evalJs(`
  new Promise((resolve) => {
    let tries = 0;
    const check = () => {
      if (window.__poseDebug || tries++ > 60) resolve(!!window.__poseDebug);
      else setTimeout(check, 250);
    };
    check();
  })
`, true));

console.log('reset all:', await evalJs(`(() => {
  const btn = document.querySelector('#resetAll');
  if (!btn) return 'no resetAll button found';
  btn.click();
  return 'clicked';
})()`));

await sleep(300);

console.log('load pose:', await evalJs(`(() => {
  const sel = document.querySelector('#loadPose');
  sel.value = ${JSON.stringify(poseName)};
  sel.dispatchEvent(new Event('change'));
  return { matched: sel.value === ${JSON.stringify(poseName)} };
})()`));

await sleep(600);

console.log('hide overlay:', await evalJs(`(() => {
  window.__poseDebug.hideEditorOverlay();
  return 'ok';
})()`));

await sleep(300);

const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024, scale: 1 } });
writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
console.log('saved', outPath);
ws.close();
chrome.kill();
process.exit(0);
