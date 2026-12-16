// Standalone live scene for the Whale Diving gift: /whale-scene.html
// Loads characters/whale-diving/whale-diving.rigged.glb (built by `npm run rig -- whale-diving`),
// swims it in place with a scripted spine/fin/fluke cycle, and toggles between its normal texture
// and a glowing green digital-wireframe look.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// This file does imperative, one-shot Three.js setup (a renderer bound to the canvas, a scene,
// an animation loop) with no teardown for a second run. Vite's hot module reload would otherwise
// re-execute it on top of that leftover state on every edit — a second renderer on the same
// canvas, old materials still referenced by a stale scene graph — which looks like random visual
// corruption (texture vanishing, stuck green mode) that has nothing to do with the edit itself.
// Force a full reload instead.
if (import.meta.hot) import.meta.hot.accept(() => location.reload());

const params = new URLSearchParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const info = document.querySelector<HTMLDivElement>('#info')!;
const greenBtn = document.querySelector<HTMLButtonElement>('#greenBtn')!;
const durationInput = document.querySelector<HTMLInputElement>('#durationInput')!;
const saveBtn = document.querySelector<HTMLButtonElement>('#saveBtn')!;
const playBtn = document.querySelector<HTMLButtonElement>('#playBtn')!;
const pathBtn = document.querySelector<HTMLButtonElement>('#pathBtn')!;
const moveModeBtn = document.querySelector<HTMLButtonElement>('#moveModeBtn')!;
const rotateModeBtn = document.querySelector<HTMLButtonElement>('#rotateModeBtn')!;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const studioEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = studioEnv;
scene.environmentIntensity = 0.35; // the texture is dark and high-contrast; a full-strength studio env washes it out grey

const camera = new THREE.PerspectiveCamera(90, 1, 0.05, 200); // square format, wide-angle lens
camera.position.set(2.2, 1.6, 7.5);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.2, 0);
controls.enableDamping = true;

const key = new THREE.DirectionalLight(0xbfe0ff, 1.3);
key.position.set(3, 5, 4);
scene.add(key);
const fill = new THREE.HemisphereLight(0x3a6ea8, 0x04070b, 0.5);
scene.add(fill);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.0, 0.35, 0.4);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---- bubble flock --------------------------------------------------------------------------
// A flock of small, discrete bubbles emitted along the whole body (not just the tail) that travel
// WITH the whale — each pinned to a body bone's current world position plus a fixed local offset —
// with a bounded random (Brownian/Ornstein-Uhlenbeck) wander layered on top for organic drift.
// No metaball merging: each is its own tiny wireframe sphere, instanced for one draw call.
const FLOCK_COUNT = 90;
const FLOCK_LIFE = 7; // seconds before a bubble fades out and respawns elsewhere
const FLOCK_FADE_IN = 0.3;
const FLOCK_FADE_OUT = 1; // last second of life
const FLOCK_RADIUS_MIN = 0.015;
const FLOCK_RADIUS_MAX = 0.045; // small — these ride on the skin, not the earlier wake-sized bubbles
// Brownian wander: a damped random walk pulled back toward the bone's local offset (so it wanders
// nearby forever instead of drifting off), not a one-shot random displacement.
const WANDER_JITTER = 0.5; // random acceleration magnitude (units/s^2)
const WANDER_SPRING = 1.8; // pull-back-to-centre strength
const WANDER_DAMPING = 2.5; // velocity decay rate
const FLOCK_EMITTER_BONES = [
  'head', 'upperNeck', 'neck', 'neckLower', 'chest', 'midChest', 'spine2', 'midSpine', 'spine1', 'lowerSpine', 'tailBase',
  'leftPectoral', 'rightPectoral', 'leftFluke', 'rightFluke',
];
type FlockBubble = {
  emitter: string;
  localOffset: THREE.Vector3;
  wanderOffset: THREE.Vector3;
  wanderVel: THREE.Vector3;
  age: number;
  life: number;
  radius: number;
};
function spawnFlockBubble(b?: FlockBubble): FlockBubble {
  const emitter = FLOCK_EMITTER_BONES[Math.floor(Math.random() * FLOCK_EMITTER_BONES.length)];
  // Bones sit on the spine centreline, inside the body — push the offset out in a random
  // direction by at least a minimum radius so bubbles clear the skin instead of hiding inside it.
  const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const dist = 0.45 + Math.random() * 0.4;
  const localOffset = dir.multiplyScalar(dist);
  const life = FLOCK_LIFE * (0.85 + Math.random() * 0.3);
  const radius = FLOCK_RADIUS_MIN + Math.random() * (FLOCK_RADIUS_MAX - FLOCK_RADIUS_MIN);
  if (b) {
    b.emitter = emitter;
    b.localOffset.copy(localOffset);
    b.wanderOffset.set(0, 0, 0);
    b.wanderVel.set(0, 0, 0);
    b.age = 0;
    b.life = life;
    b.radius = radius;
    return b;
  }
  return { emitter, localOffset, wanderOffset: new THREE.Vector3(), wanderVel: new THREE.Vector3(), age: 0, life, radius };
}
const flock: FlockBubble[] = Array.from({ length: FLOCK_COUNT }, () => spawnFlockBubble());
// Same green wireframe look as the whale's own digital-mesh skin (see wireMeshes below).
const flockMaterial = new THREE.MeshBasicMaterial({ color: 0x29ff8c, wireframe: true, transparent: true, opacity: 0.8 });
const flockGeometry = new THREE.IcosahedronGeometry(1, 1);
const flockMesh = new THREE.InstancedMesh(flockGeometry, flockMaterial, FLOCK_COUNT);
scene.add(flockMesh);
const flockDummy = new THREE.Object3D();
const emitterPos = new THREE.Vector3();

function updateFlock(dt: number) {
  if (!modelRoot) return;
  for (let i = 0; i < flock.length; i++) {
    const b = flock[i];
    b.age += dt;
    if (b.age >= b.life) spawnFlockBubble(b);

    // Ornstein-Uhlenbeck: random jitter pulls the wander velocity around, a spring pulls the
    // wander offset back toward the bone's local offset, damping keeps it from running away.
    b.wanderVel.x += (-WANDER_SPRING * b.wanderOffset.x + (Math.random() - 0.5) * 2 * WANDER_JITTER) * dt;
    b.wanderVel.y += (-WANDER_SPRING * b.wanderOffset.y + (Math.random() - 0.5) * 2 * WANDER_JITTER) * dt;
    b.wanderVel.z += (-WANDER_SPRING * b.wanderOffset.z + (Math.random() - 0.5) * 2 * WANDER_JITTER) * dt;
    b.wanderVel.multiplyScalar(Math.max(0, 1 - WANDER_DAMPING * dt));
    b.wanderOffset.addScaledVector(b.wanderVel, dt);

    const emitterBone = bones.get(b.emitter);
    if (emitterBone) emitterBone.getWorldPosition(emitterPos);
    else emitterPos.copy(modelRoot.position);

    const fade = Math.min(1, b.age / FLOCK_FADE_IN, (b.life - b.age) / FLOCK_FADE_OUT);
    flockDummy.position.copy(emitterPos).add(b.localOffset).add(b.wanderOffset);
    flockDummy.scale.setScalar(b.radius * Math.max(0, fade));
    flockDummy.updateMatrix();
    flockMesh.setMatrixAt(i, flockDummy.matrix);
  }
  flockMesh.instanceMatrix.needsUpdate = true;
}

function resize() {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- green digital-wireframe look -----------------------------------------------------
// Normal: the model's own textured materials (restored from a clone taken at load).
// Green: the body goes a near-black glowing shell, with a bright green wireframe copy laid over
// it (same two-mesh trick the model viewer uses for its debug wireframe) and bloom turned up.
let green = params.has('green');
const normalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
const glowFill = new THREE.MeshBasicMaterial({ color: 0x021008 }); // unlit near-black: ignores lights/environment
const wireMeshes: THREE.Mesh[] = [];
let modelRoot: THREE.Object3D | null = null;

function applyLook() {
  for (const [mesh, mat] of normalMaterials) mesh.material = green ? glowFill : mat;
  for (const w of wireMeshes) w.visible = green;
  scene.background = new THREE.Color(green ? 0x000503 : 0x04161e);
  scene.environment = green ? null : studioEnv;
  bloom.strength = green ? 0.1 : 0.0;
  key.visible = !green;
  fill.intensity = green ? 0 : 0.5;
  greenBtn.classList.toggle('on', green);
}

// ---- path --------------------------------------------------------------------------------
// A single cubic Bezier segment: two end anchors, each with its own draggable handle (the
// classic two-point bezier-with-handles editor), not a multi-point loop. The whale swims from
// one end to the other and back over `duration` seconds round trip (see followPath below).
// Control points (and duration) persist to localStorage via the Save button.
type SavedPath = {
  points: [number, number, number][];
  duration: number;
  camera?: { position: [number, number, number]; target: [number, number, number] };
};
const PATH_STORAGE_KEY = 'whale-diving-path-v2';
// [startAnchor, startHandle, endHandle, endAnchor]
const DEFAULT_PATH_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(-9, 0, -4),
  new THREE.Vector3(-3, 2.2, -4),
  new THREE.Vector3(3, -2.2, 4),
  new THREE.Vector3(9, 0, 4),
];

function loadSavedPath(): SavedPath | null {
  try {
    const raw = localStorage.getItem(PATH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedPath) : null;
  } catch {
    return null;
  }
}
const saved = loadSavedPath();
const pathPoints: THREE.Vector3[] = saved
  ? saved.points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  : DEFAULT_PATH_POINTS.map((p) => p.clone());
let duration = saved?.duration ?? (Number(durationInput.value) || 10);
durationInput.value = String(duration);

const pathGroup = new THREE.Group();
scene.add(pathGroup);
let curve = new THREE.CubicBezierCurve3(pathPoints[0], pathPoints[1], pathPoints[2], pathPoints[3]);
let tubeMesh = new THREE.Mesh();
const handleLineGeo = new THREE.BufferGeometry();
const handleLineMat = new THREE.LineBasicMaterial({ color: 0x33ccff, transparent: true, opacity: 0.6 });
const handleLines = new THREE.LineSegments(handleLineGeo, handleLineMat);
pathGroup.add(handleLines);
function rebuildPathVisual() {
  curve = new THREE.CubicBezierCurve3(pathPoints[0], pathPoints[1], pathPoints[2], pathPoints[3]);
  pathGroup.remove(tubeMesh);
  tubeMesh.geometry.dispose();
  const geo = new THREE.TubeGeometry(curve, 100, 0.06, 8, false);
  const mat = new THREE.MeshBasicMaterial({ color: 0x29ff8c, transparent: true, opacity: 0.55 });
  tubeMesh = new THREE.Mesh(geo, mat);
  pathGroup.add(tubeMesh);
  // Dashed-feel connector from each anchor to its own handle, like a standard bezier editor.
  handleLineGeo.setFromPoints([pathPoints[0], pathPoints[1], pathPoints[3], pathPoints[2]]);
}
rebuildPathVisual();

const anchorGeo = new THREE.SphereGeometry(0.22, 16, 12);
const anchorMat = new THREE.MeshBasicMaterial({ color: 0xffcc33 });
const handleGeo = new THREE.SphereGeometry(0.15, 16, 12);
const handleMat = new THREE.MeshBasicMaterial({ color: 0x33ccff });
const selectedMat = new THREE.MeshBasicMaterial({ color: 0xff3366 });
const markerMats: THREE.Material[] = [];
const markers: THREE.Mesh[] = pathPoints.map((p, i) => {
  const isAnchor = i === 0 || i === 3;
  const mat = isAnchor ? anchorMat : handleMat;
  markerMats.push(mat);
  const m = new THREE.Mesh(isAnchor ? anchorGeo : handleGeo, mat);
  m.position.copy(p);
  pathGroup.add(m);
  return m;
});

// Click a marker to select it, then a "widget" (the standard move/rotate gizmo) appears on it —
// move drags the point freely; rotate (handles only) pivots the handle around its own anchor,
// changing the curve's tangent direction at that end while keeping the handle's length fixed.
const gizmo = new TransformControls(camera, canvas);
gizmo.setSize(0.7);
scene.add(gizmo.getHelper()); // NOT pathGroup: its picker geometry is huge and would wreck the framing box below, which measures pathGroup
let selectedIndex: number | null = null;
let rotateOffset0 = new THREE.Vector3();
gizmo.addEventListener('dragging-changed', (e) => {
  controls.enabled = !e.value;
  if (e.value && selectedIndex !== null) {
    const anchorIndex = selectedIndex === 1 ? 0 : selectedIndex === 2 ? 3 : null;
    if (anchorIndex !== null) rotateOffset0 = markers[selectedIndex].position.clone().sub(pathPoints[anchorIndex]);
    markers[selectedIndex].quaternion.identity();
  }
});
gizmo.addEventListener('objectChange', () => {
  if (selectedIndex === null) return;
  const marker = markers[selectedIndex];
  const anchorIndex = selectedIndex === 1 ? 0 : selectedIndex === 2 ? 3 : null;
  if (gizmo.getMode() === 'rotate' && anchorIndex !== null) {
    marker.position.copy(pathPoints[anchorIndex]).add(rotateOffset0.clone().applyQuaternion(marker.quaternion));
  }
  pathPoints[selectedIndex].copy(marker.position);
  rebuildPathVisual();
});

function selectMarker(i: number | null) {
  if (selectedIndex !== null) markers[selectedIndex].material = markerMats[selectedIndex];
  selectedIndex = i;
  if (i !== null) {
    markers[i].material = selectedMat;
    gizmo.attach(markers[i]);
  } else {
    gizmo.detach();
  }
}

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
canvas.addEventListener('pointerdown', (e) => {
  if (!pathGroup.visible || gizmo.dragging) return;
  const rect = canvas.getBoundingClientRect();
  pointerNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, camera);
  const hit = raycaster.intersectObjects(markers, false)[0];
  selectMarker(hit ? markers.indexOf(hit.object as THREE.Mesh) : null);
});

function setGizmoMode(mode: 'translate' | 'rotate') {
  gizmo.setMode(mode);
  moveModeBtn.classList.toggle('on', mode === 'translate');
  rotateModeBtn.classList.toggle('on', mode === 'rotate');
}
moveModeBtn.addEventListener('click', () => setGizmoMode('translate'));
rotateModeBtn.addEventListener('click', () => setGizmoMode('rotate'));
window.addEventListener('keydown', (e) => {
  if (e.target !== document.body || selectedIndex === null) return;
  if (e.key.toLowerCase() === 't') setGizmoMode('translate');
  if (e.key.toLowerCase() === 'r') setGizmoMode('rotate');
});

function setPathVisible(value: boolean) {
  pathGroup.visible = value;
  if (!value) selectMarker(null);
  pathBtn.textContent = value ? 'Hide path (P)' : 'Show path (P)';
  pathBtn.classList.toggle('on', value);
}
pathBtn.addEventListener('click', () => setPathVisible(!pathGroup.visible));
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'p' && e.target === document.body) setPathVisible(!pathGroup.visible);
});

function setDuration(value: number) {
  duration = Math.max(0.5, value);
  durationInput.value = String(duration);
}
durationInput.addEventListener('change', () => setDuration(Number(durationInput.value) || duration));

saveBtn.addEventListener('click', () => {
  const data: SavedPath = {
    points: pathPoints.map((p) => [p.x, p.y, p.z]),
    duration,
    camera: {
      position: [camera.position.x, camera.position.y, camera.position.z],
      target: [controls.target.x, controls.target.y, controls.target.z],
    },
  };
  localStorage.setItem(PATH_STORAGE_KEY, JSON.stringify(data));
  const original = saveBtn.textContent;
  saveBtn.textContent = 'Saved!';
  setTimeout(() => (saveBtn.textContent = original), 1200);
});

// Reused scratch objects for the per-frame path lookAt (see the sign note below).
const pathPos = new THREE.Vector3();
const pathTangent = new THREE.Vector3();
const pathLookTarget = new THREE.Vector3();
const pathDummy = new THREE.Object3D();
// `progress` is 0..1 along the curve from the start anchor to the end anchor. One-way: the caller
// wraps progress from 1 back to 0 each `duration` (an instant snap back to the start anchor), the
// whale always facing forward along the path, never turning around.
function followPath(progress: number) {
  if (!modelRoot) return;
  const u = THREE.MathUtils.clamp(progress, 0, 1);
  curve.getPointAt(u, pathPos);
  curve.getTangentAt(u, pathTangent).normalize();
  // Object3D.lookAt() points local -Z at the target, but the whale's nose is local +Z (per the
  // rig's coordinate comment), so the target is offset AHEAD along the direction of travel, which
  // makes local -Z point backward and local +Z (the nose) point forward in that direction.
  pathDummy.position.copy(pathPos);
  pathLookTarget.copy(pathPos).add(pathTangent);
  pathDummy.lookAt(pathLookTarget);
  modelRoot.position.copy(pathPos);
  modelRoot.quaternion.copy(pathDummy.quaternion);
}

// ---- play / pause --------------------------------------------------------------------------
let playing = true;
function setPlaying(value: boolean) {
  playing = value;
  playBtn.textContent = playing ? 'Pause (Space)' : 'Play (Space)';
  playBtn.classList.toggle('on', playing);
}
playBtn.addEventListener('click', () => setPlaying(!playing));
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    setPlaying(!playing);
  }
});

// ---- swim cycle -------------------------------------------------------------------------
// The skeleton is rooted at the chest (whale-diving.rig.json): it is the fixed pivot the rest of
// the body bends around, so it is not in this list and never gets a local rotation — the two
// branches hanging off it (head side, tail side) each get small LOCAL increments, in order out
// from the chest, and the bends accumulate naturally down each branch — the head barely moves,
// the tail curls the most. The fluke adds its own swing on top of the already-accumulated tail
// bend (the power stroke).
const SPINE = ['head', 'upperNeck', 'neck', 'neckLower', 'midChest', 'spine2', 'midSpine', 'spine1', 'lowerSpine', 'tailBase'];
// Local bend at each joint, share of SWIM_DEG — small near the chest, biggest at the tail (and,
// symmetrically, small near the chest going the other way toward the head).
const SPINE_INCREMENT = [0.03, 0.05, 0.07, 0.09, 0.17, 0.22, 0.28, 0.35, 0.45, 0.58];
const SWIM_SPEED = 1.6; // wave cycles per second-ish (radians/sec of phase)
const WAVE_SKEW = 0.5; // phase gap between neighbouring spine bones (head leads, tail lags)
const SWIM_DEG = 16; // scales the per-joint increments above, degrees
const FLUKE_CAMBER_DEG = 20; // fixed, non-animated upward curve of the fluke tips
// The peduncle still tapers the backbone's own travelling wave toward the tail.
const TAIL_EXTRA_LAG: Partial<Record<(typeof SPINE)[number], number>> = { lowerSpine: 0.5, tailBase: 1.0 };
// Reference: real humpback footage (user-supplied frame, tail traced in red) — at the BOTTOM of the
// down-stroke (peduncle at its most-negative bend) the fluke is visibly hooked UP relative to the
// peduncle; by symmetry it hooks DOWN at the top of the up-stroke. That's the fluke's own extra bend
// running in the OPPOSITE direction to the peduncle's current bend, with no time lag — a flexible
// blade still shaped into the counter-curve of whatever the peduncle just did, not a delayed or
// velocity-driven motion like the earlier (rejected) attempts.
const FLUKE_GAIN = 1.4; // extra fluke bend per degree of the peduncle's own bend, opposite sign
const FIN_DEG = 7; // pectoral flutter, degrees
const FIN_SPEED = 0.7;

const bones = new Map<string, THREE.Bone>();
const restQuat = new Map<string, THREE.Quaternion>();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

function poseBone(name: string, xDeg: number, yDeg = 0, zDeg = 0) {
  const bone = bones.get(name);
  const rest = restQuat.get(name);
  if (!bone || !rest) return;
  const d = THREE.MathUtils.degToRad;
  tmpEuler.set(d(xDeg), d(yDeg), d(zDeg), 'YXZ');
  tmpQuat.setFromEuler(tmpEuler);
  bone.quaternion.copy(rest).premultiply(tmpQuat);
}

function swim(t: number) {
  let tailBaseBendDeg = 0;
  SPINE.forEach((name, i) => {
    const phase = t * SWIM_SPEED - i * WAVE_SKEW - (TAIL_EXTRA_LAG[name] ?? 0);
    const bendDeg = SWIM_DEG * SPINE_INCREMENT[i] * Math.sin(phase);
    poseBone(name, bendDeg);
    if (name === 'tailBase') tailBaseBendDeg = bendDeg;
  });
  // Reach runs along the bone's local X (lobes splay sideways), so curving the tips up means rotating
  // about local Z, not X. The two sides are position-mirrored but NOT axis-mirrored (bones are
  // axis-aligned at rest), so the same camber/reaction needs opposite sign on the right to move together.
  const reaction = -FLUKE_GAIN * tailBaseBendDeg;
  const fluke = FLUKE_CAMBER_DEG + reaction;
  poseBone('leftFluke', 0, 0, fluke);
  poseBone('rightFluke', 0, 0, -fluke);
  // The tip segment adds a bit more of the same camber/reaction on top (rotations compound down
  // the chain), so the fluke curves along its length instead of hinging stiffly at one joint.
  poseBone('leftFlukeTip', 0, 0, fluke * 0.35);
  poseBone('rightFlukeTip', 0, 0, -fluke * 0.35);
  const finFlutter = FIN_DEG * Math.sin(t * FIN_SPEED);
  poseBone('leftPectoral', finFlutter * 0.4, 0, finFlutter);
  poseBone('rightPectoral', finFlutter * 0.4, 0, -finFlutter);
  // Each extra segment adds a bit more of its own bend (on top of its parent's, since rotations
  // compound down the chain), so the fin curves smoothly along its length instead of staying a
  // rigid paddle like before these segments existed.
  poseBone('leftPectoralMid', 0, 0, finFlutter * 0.3);
  poseBone('rightPectoralMid', 0, 0, -finFlutter * 0.3);
  poseBone('leftPectoralTip', 0, 0, finFlutter * 0.2);
  poseBone('rightPectoralTip', 0, 0, -finFlutter * 0.2);
  // Root position/orientation come entirely from followPath() now, not from here.
}

// ---- toggle ---------------------------------------------------------------------------
function setGreen(value: boolean) {
  green = value;
  applyLook();
}
greenBtn.addEventListener('click', () => setGreen(!green));
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'g') setGreen(!green);
});
if (params.has('bare')) {
  info.style.display = 'none';
  document.querySelector<HTMLDivElement>('#bar')!.style.display = 'none';
}

// ---- load -------------------------------------------------------------------------------
new GLTFLoader().load(
  '/characters/whale-diving/whale-diving.rigged.glb',
  (gltf) => {
    const model = gltf.scene;
    modelRoot = model;
    model.traverse((o) => {
      const bone = o as THREE.Bone;
      if (bone.isBone) {
        bones.set(bone.name, bone);
        restQuat.set(bone.name, bone.quaternion.clone());
      }
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        normalMaterials.set(mesh, mesh.material);
        const wire = mesh.clone(); // shares the skeleton, so it deforms with the swim cycle too
        wire.material = new THREE.MeshBasicMaterial({ color: 0x29ff8c, wireframe: true, transparent: true, opacity: 0.45 });
        wire.visible = false;
        mesh.parent!.add(wire);
        wireMeshes.push(wire);
      }
    });
    scene.add(model);
    applyLook();
    const modelSize = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()); // size at rest, before the path moves it
    followPath(0); // move to the path's actual start position before measuring the framing box below

    // Frame the WHOLE path, not just wherever the whale happens to be right now — otherwise one
    // end of the back-and-forth trip sits out of frame and the return leg looks like it never
    // happened (reported as "just one way and repeats"). Pad by the whale's own half-length so its
    // body is still fully in view even right at the two end anchors, not just its pivot point.
    const box = new THREE.Box3().setFromObject(pathGroup);
    box.expandByScalar(Math.max(modelSize.x, modelSize.z) / 2);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    controls.target.copy(center);
    const radius = Math.max(size.x, size.y, size.z) / 2;
    const dist = (radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.15;
    camera.position.set(center.x + dist * 0.32, center.y + dist * 0.5, center.z + dist * 0.8);
    controls.minDistance = radius * 0.3;
    controls.maxDistance = radius * 10;
    // A saved camera view overrides the auto-framing above — otherwise "Save animation" silently
    // only kept the path/duration and the view reset to the default every reload.
    if (saved?.camera) {
      camera.position.set(...saved.camera.position);
      controls.target.set(...saved.camera.target);
    }
    controls.update();

    info.textContent = `Whale Diving — live scene\n[G] green wireframe  [Space] play/pause  [P] hide path  drag path dots to edit  scroll to zoom`;
    requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { __ready: boolean }).__ready = true)));
  },
  undefined,
  (err) => {
    info.textContent = `Could not load characters/whale-diving/whale-diving.rigged.glb\n${(err as Error).message ?? err}`;
  },
);

const clock = new THREE.Clock();
let playTime = 0; // accumulated only while playing, so pause actually freezes everything
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (playing) playTime += dt;
  if (modelRoot) {
    // No loop point on an open two-anchor path, so ping-pong: forward across the first half of
    // `duration`, back across the second half — one full there-and-back trip per `duration` seconds.
    // One-way: swim start -> end over `duration` seconds, then snap back to the start and repeat
    // (always facing forward along the path, never turning around).
    followPath((playTime % duration) / duration);
    swim(playTime);
    updateFlock(dt);
  }
  controls.update();
  composer.render();
});
