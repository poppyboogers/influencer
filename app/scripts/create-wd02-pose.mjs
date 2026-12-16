// node create-wd02-pose.mjs <url> <out.png> <targets.json>
// Builds the "wd-02-pose" from real MediaPipe pose-landmark directions (tools/build_pose_targets.py
// output) instead of guessed vectors: each limb segment's direction comes from the detected
// reference-image skeleton, converted from MediaPipe's (x=right, y=down, z=toward-camera-negative)
// convention into the pose editor's world space. Saves via the same /api/poses endpoint the
// editor's Save button uses, then captures a clean screenshot so it can be reviewed.
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
const [url, outPath, targetsPath] = process.argv.slice(2);
const targets = JSON.parse(readFileSync(targetsPath, 'utf8'));
const port = 9349;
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
  if (data.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(data.params.type)) console.log('console:', data.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 500));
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

console.log('pose + save:', await evalJs(`(() => {
  const THREE = window.THREE;
  const { scene, camera } = window.__poseDebug;
  const names = window.__poseDebug.names();
  const targets = ${JSON.stringify(targets)};

  const bone = (n) => scene.getObjectByName(n);
  const worldQuat = (b) => { const q = new THREE.Quaternion(); b.getWorldQuaternion(q); return q; };
  const toLocalDir = (parent, worldDir) => worldDir.clone().applyQuaternion(worldQuat(parent).clone().invert()).normalize();

  const hipsWorld = new THREE.Vector3(); bone('hips').getWorldPosition(hipsWorld);
  const camWorld = new THREE.Vector3(); camera.getWorldPosition(camWorld);
  const toCam = camWorld.clone().sub(hipsWorld).normalize();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);

  // MediaPipe world-landmark convention: x=right, y=down, z=toward-camera is negative.
  function mpToWorldDir([x, y, z]) {
    return right.clone().multiplyScalar(x)
      .add(worldUp.clone().multiplyScalar(-y))
      .add(toCam.clone().multiplyScalar(-z))
      .normalize();
  }

  function pointAt(boneName, childName, desiredWorldDir) {
    const b = bone(boneName), c = bone(childName);
    const localDir = c.position.clone().normalize();
    const targetLocalDir = toLocalDir(b.parent, desiredWorldDir);
    b.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(localDir, targetLocalDir));
    scene.updateMatrixWorld(true);
  }
  function pointAtMp(boneName, childName, key) {
    pointAt(boneName, childName, mpToWorldDir(targets.dirs[key]));
  }
  function twist(boneName, twistDeg) {
    const b = bone(boneName);
    const upLocal = toLocalDir(b.parent, worldUp);
    const q = new THREE.Quaternion().setFromAxisAngle(upLocal, THREE.MathUtils.degToRad(twistDeg));
    b.quaternion.premultiply(q);
    scene.updateMatrixWorld(true);
  }
  function bendTwist(boneName, leanDeg, twistDeg) {
    const b = bone(boneName);
    const rightLocal = toLocalDir(b.parent, right);
    const upLocal = toLocalDir(b.parent, worldUp);
    const qLean = new THREE.Quaternion().setFromAxisAngle(rightLocal, THREE.MathUtils.degToRad(leanDeg));
    const qTwist = new THREE.Quaternion().setFromAxisAngle(upLocal, THREE.MathUtils.degToRad(twistDeg));
    b.quaternion.copy(qTwist.multiply(qLean));
    scene.updateMatrixWorld(true);
  }

  // Torso: lean/twist from the detected hip->shoulder line, then a measured twist on top.
  pointAt('spine', 'chest', mpToWorldDir(targets.dirs.spine));
  twist('hips', targets.twistDeg.hips);
  twist('spine', targets.twistDeg.spine);
  pointAt('neck', 'head', mpToWorldDir(targets.dirs.head));
  bendTwist('jaw', -32, 0);

  // Arms: directions straight from the detected elbow/wrist segments.
  pointAtMp('rightUpperArm', 'rightLowerArm', 'rightUpperArm');
  pointAtMp('rightLowerArm', 'rightHand', 'rightLowerArm');
  pointAtMp('leftUpperArm', 'leftLowerArm', 'leftUpperArm');
  pointAtMp('leftLowerArm', 'leftHand', 'leftLowerArm');
  // Claw curl on the reaching (right) hand, reused from the "recoil" pose's finger shapes.
  bone('rightHand').quaternion.set(0.139513436638081, -0.013391179020864251, 0.13916442996748288, -0.9803009429525654);
  bone('rightThumb1').quaternion.set(-0.15684785277365182, -0.1492251218695636, -0.08987838642448043, 0.9721381021938399);
  bone('rightThumb2').quaternion.set(0.13697612422660127, 0.00041481263045717927, -0.08515637632706335, 0.9869071693392363);
  bone('rightIndex1').quaternion.set(-0.13535237810202172, -0.021656380496323503, -0.13575411770765322, 0.981214326460505);
  bone('rightIndex2').quaternion.set(-0.0014911013860835585, -0.0002859646493858878, 0.027341999589270236, 0.9996249846314048);
  bone('rightPinky1').quaternion.set(-0.15638162226946173, 0.02681833100578549, -0.19736384607234847, 0.9674053326305194);
  bone('rightPinky2').quaternion.set(0.0046037759261044415, 0.009448918980003737, -0.0187493469097994, -0.9997689658955151);

  // Legs: directions straight from the detected hip/knee/ankle/toe segments.
  pointAtMp('rightUpperLeg', 'rightLowerLeg', 'rightUpperLeg');
  pointAtMp('rightLowerLeg', 'rightFoot', 'rightLowerLeg');
  pointAtMp('leftUpperLeg', 'leftLowerLeg', 'leftUpperLeg');
  pointAtMp('leftLowerLeg', 'leftFoot', 'leftLowerLeg');
  pointAtMp('rightFoot', 'rightToes', 'rightFoot');
  pointAtMp('leftFoot', 'leftToes', 'leftFoot');

  bone('hips').position.y -= 0.05;

  const boneOverrides = {};
  for (const n of names) {
    const b = bone(n);
    if (!b) continue;
    boneOverrides[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
  }
  return fetch('/api/poses/vanduude', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'wd-02-pose', title: 'wd-02-pose', kind: 'pose', boneOverrides, hideSeat: true }),
  }).then((r) => r.json().catch(() => ({}))).then((j) => ({ ok: true, j }));
})()`, true));

await sleep(300);

console.log('clean view:', await evalJs(`(() => {
  window.__poseDebug.hideEditorOverlay();
  const hideBg = document.querySelector('#hideBg');
  hideBg.checked = true;
  hideBg.dispatchEvent(new Event('change'));
  return 'ok';
})()`));

await sleep(600);
const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1024, height: 1024, scale: 1 } });
writeFileSync(outPath, Buffer.from(shot.result.data, 'base64'));
console.log('saved', outPath);
ws.close();
chrome.kill();
process.exit(0);
