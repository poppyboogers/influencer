// Renders the first N seconds of the whale's saved "swim-cycle" animation (looped) as a green
// wireframe PNG sequence + mp4, via the pose editor (which plays the actual saved keyframes,
// unlike whale-scene.html's live procedural swim).
// Usage: node scripts/capture-whale-swim-sequence.mjs <pose-editor-url> <outDir> [seconds] [fps]
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, existsSync } from 'node:fs';

const [url, outDir, secondsArg, fpsArg] = process.argv.slice(2);
if (!url || !outDir) {
  console.log('Usage: node scripts/capture-whale-swim-sequence.mjs <pose-editor-url> <outDir> [seconds] [fps]');
  process.exit(1);
}
const seconds = Number(secondsArg) || 7;
const fps = Number(fpsArg) || 16;
mkdirSync(outDir, { recursive: true });

const port = 9343;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1324,1024',
  `--remote-debugging-port=${port}`, `--user-data-dir=${outDir}-profile`, 'about:blank',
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

console.log('load swim-cycle:', await evalJs(`(() => {
  const sel = document.querySelector('#loadPose');
  sel.value = 'swim-cycle';
  sel.dispatchEvent(new Event('change'));
  return { options: [...sel.options].map(o => o.value) };
})()`));

await sleep(400);

console.log('duration:', await evalJs(`Number(document.querySelector('#animDuration').value)`));
const duration = Number(await evalJs(`Number(document.querySelector('#animDuration').value)`));

console.log('wireframe + clean overlay:', await evalJs(`(() => {
  window.__poseDebug.hideEditorOverlay();
  window.__poseDebug.setWireframe(2);
  return 'ok';
})()`));

await sleep(300);

const totalFrames = Math.round(seconds * fps);
console.log(`capturing ${totalFrames} frames at ${fps}fps (duration ${duration}s, looping)`);
for (let i = 0; i < totalFrames; i++) {
  const t = (i / fps) % duration;
  await evalJs(`window.__poseDebug.sampleAnimationAt(${t})`);
  // one rAF tick so the scene renders the newly-sampled pose before we screenshot
  await evalJs(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`, true);
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024, scale: 1 } });
  const frameName = `${outDir}/frame_${String(i).padStart(4, '0')}.png`;
  await import('node:fs').then((fs) => fs.writeFileSync(frameName, Buffer.from(shot.result.data, 'base64')));
  if (i % 16 === 0) console.log(`frame ${i}/${totalFrames} (t=${t.toFixed(3)}s)`);
}
console.log('frames saved to', outDir);
ws.close();
chrome.kill();

const mp4Path = `${outDir}.mp4`;
const ff = spawnSync('ffmpeg', ['-y', '-framerate', String(fps), '-i', `${outDir}/frame_%04d.png`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', mp4Path], { stdio: 'inherit' });
if (ff.status === 0) console.log('saved video:', mp4Path);
else console.log('ffmpeg failed, frames are still at', outDir);
process.exit(0);
