// One-off: load motorcycle_anim in the pose editor, wait for it to actually be ready, seek to its
// end, strip editor-only visuals, and capture the clean 1024x1024 frame.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [url, outPath] = process.argv.slice(2);
const port = 9341;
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

// Poll until __poseDebug exists (main() finished loading the rig).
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

console.log('load animation:', await evalJs(`(() => {
  const sel = document.querySelector('#loadPose');
  sel.value = 'motorcycle_anim';
  sel.dispatchEvent(new Event('change'));
  return { animLabel: document.querySelector('#animLabel').textContent, options: [...sel.options].map(o => o.value) };
})()`));

await sleep(300);

console.log('seek to end:', await evalJs(`(() => {
  const scrub = document.querySelector('#scrub');
  scrub.value = scrub.max;
  scrub.dispatchEvent(new Event('input'));
  window.__poseDebug.hideEditorOverlay();
  document.querySelector('#ghosting').checked = false;
  const hideBg = document.querySelector('#hideBg');
  hideBg.checked = true;
  hideBg.dispatchEvent(new Event('change'));
  return { scrubMax: scrub.max, scrubVal: scrub.value, timeReadout: document.querySelector('#timeReadout').textContent, hideBg: hideBg.checked };
})()`));

await sleep(500);
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024, scale: 1 } });
writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
console.log('saved', outPath);
ws.close();
chrome.kill();
process.exit(0);
