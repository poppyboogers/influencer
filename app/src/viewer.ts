// Standalone model viewer: /viewer.html?model=vanduude.rigged.glb (looked for in characters/vanduude/).
// Any other file: give its path inside characters/, e.g. model=loveheart/loveheart.lowpoly.glb
// Drag to orbit, scroll to zoom, right-drag to pan.
// Keys: W wireframe mode, S skeleton, T texture, R reset pose.
//
// Optional address parameters (mainly for automated checks):
//   yaw, pitch            starting camera angle in degrees
//   wire=0|1|2            0 shaded, 1 shaded + wireframe, 2 wireframe only
//   skel=1                show the skeleton
//   ortho=a,b,half&dir=front|side   flat (no perspective) view centred on (x,y) or (z,y)
//   pose=jaw:20,0,0;head:0,30,0     bone rotations in degrees (x,y,z)
//   shape=mouthPucker:1,browInnerUp:0.5   expression shapes, 0..1
//   still                           no shirt / hair simulation
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { createBoneOverlay, type BoneOverlay } from './boneOverlay';
import { createSoftBodies, type SoftBodies } from './softBody';

const params = new URLSearchParams(location.search);
const asked = params.get('model') ?? 'vanduude.rigged.glb';
// A character's own files (<id>.rigged.glb, <id>.parts.glb) are found in its folder without spelling the folder out.
const file = asked.includes('/') ? asked : asked.replace(/^([\w-]+(?:\.[\w-]+)*)\.(rigged|parts)\.glb$/, '$1/$&');
const yaw = THREE.MathUtils.degToRad(Number(params.get('yaw') ?? 0));
const pitch = THREE.MathUtils.degToRad(Number(params.get('pitch') ?? 0));

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const info = document.querySelector<HTMLDivElement>('#info')!;
const panel = document.querySelector<HTMLDivElement>('#panel')!;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x15161a);

const DEFAULT_FOV = 35;
const ortho = params.get('ortho')?.split(',').map(Number);
const camera: THREE.PerspectiveCamera | THREE.OrthographicCamera = ortho
  ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100)
  : new THREE.PerspectiveCamera(DEFAULT_FOV, 1, 0.01, 100);
const controls = new OrbitControls(camera, canvas);
controls.zoomSpeed = 3;

scene.add(new THREE.HemisphereLight(0xffffff, 0x30343c, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(2, 3, 4);
scene.add(key);
const rim = new THREE.DirectionalLight(0x88aaff, 1.2);
rim.position.set(-3, 2, -3);
scene.add(rim);

function resize() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.aspect = w / h;
  } else if (ortho) {
    const half = ortho[2];
    camera.top = half;
    camera.bottom = -half;
    camera.left = (-half * w) / h;
    camera.right = (half * w) / h;
  }
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- display state ---------------------------------------------------------
let wireMode = Number(params.get('wire') ?? 0); // 0 shaded, 1 shaded + wire, 2 wire only
let showSkeleton = params.has('skel');
let showTexture = true;
const shaded: THREE.Mesh[] = [];
const wires: THREE.Mesh[] = [];
const texturedMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
const plain = new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.75, metalness: 0.05 });
let showWeightPaint = false;
const weightPaintMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
/** Blender-style weight ramp: 0 blue -> cyan -> green -> yellow -> 1 red. */
function weightColor(w: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [
    [0, [0, 0, 1]],
    [0.25, [0, 1, 1]],
    [0.5, [0, 1, 0]],
    [0.75, [1, 1, 0]],
    [1, [1, 0, 0]],
  ];
  const t = THREE.MathUtils.clamp(w, 0, 1);
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0 || 1);
      return [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f];
    }
  }
  return [1, 0, 0];
}
function computeWeightColors(mesh: THREE.Mesh, boneName: string) {
  const skinned = mesh as THREE.SkinnedMesh;
  if (!skinned.isSkinnedMesh) return;
  const geo = skinned.geometry;
  const skinIndex = geo.attributes.skinIndex;
  const skinWeight = geo.attributes.skinWeight;
  const count = geo.attributes.position.count;
  const boneIdx = skinned.skeleton.bones.findIndex((b) => b.name === boneName);
  let colorAttr = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!colorAttr || colorAttr.count !== count) {
    colorAttr = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    geo.setAttribute('color', colorAttr);
  }
  for (let i = 0; i < count; i++) {
    let w = 0;
    if (boneIdx >= 0) {
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === boneIdx) w += skinWeight.getComponent(i, k);
    }
    const [r, g, b] = weightColor(w);
    colorAttr.setXYZ(i, r, g, b);
  }
  colorAttr.needsUpdate = true;
}
let skeletonHelper: BoneOverlay | null = null;
let softBodies: SoftBodies | null = null;
let modelRoot: THREE.Object3D | null = null;
const bones = new Map<string, THREE.Bone>();
const restPose = new Map<string, THREE.Quaternion>();
const boneAngles = new Map<string, [number, number, number]>();

function applyDisplay() {
  // Weight paint follows whichever joint dot is selected (clicking one is how most people "pick a
  // bone" in this editor), falling back to the pose Bone dropdown when nothing is selected there.
  const selectedJoint = [...selectedJoints][0];
  const paintBone = selectedJoint ? selectedJoint.replace(/:tail$/, '') : (panel.querySelector('#bone') as HTMLSelectElement | null)?.value;
  for (const m of shaded) {
    m.visible = wireMode !== 2;
    if (showWeightPaint && paintBone) {
      computeWeightColors(m, paintBone);
      m.material = weightPaintMaterial;
    } else {
      m.material = showTexture ? texturedMaterials.get(m)! : plain;
    }
  }
  for (const w of wires) w.visible = wireMode !== 0;
  if (skeletonHelper) skeletonHelper.visible = showSkeleton;
  for (const dot of jointDots.values()) dot.visible = showSkeleton;
  (panel.querySelector('#wire') as HTMLSelectElement).value = String(wireMode);
  (panel.querySelector('#skel') as HTMLInputElement).checked = showSkeleton;
  (panel.querySelector('#tex') as HTMLInputElement).checked = showTexture;
  (panel.querySelector('#wpaint') as HTMLInputElement).checked = showWeightPaint;
}

function applyBone(name: string) {
  const bone = bones.get(name);
  if (!bone) return;
  const [x, y, z] = boneAngles.get(name) ?? [0, 0, 0];
  const d = THREE.MathUtils.degToRad;
  const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(d(x), d(y), d(z), 'YXZ'));
  // Rotate on top of the rest pose, in the bone's parent space.
  bone.quaternion.copy(restPose.get(name)!).premultiply(delta);
}

/** Expression shapes (morph targets) by name -> 0..1. */
const shapeValues = new Map<string, number>();
const shapeNames: string[] = [];
function applyShape(name: string) {
  modelRoot?.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const index = mesh.morphTargetDictionary?.[name];
    if (index !== undefined && mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = shapeValues.get(name) ?? 0;
  });
}

// ---- joint editing -----------------------------------------------------------
// Rest positions of the ordinary bones in model axes (x left, y up, z forward). Moving a joint
// here changes where the bone pivots, without moving the mesh; the skin weights are only
// recomputed when the joints are saved and the model is re-rigged.
const jointPos = new Map<string, [number, number, number]>();
const jointMoved = new Set<string>();
const jointDots = new Map<string, THREE.Mesh>();
const selectedJoints = new Set<string>();
function refreshDotHighlight() {
  for (const [name, dot] of jointDots) {
    (dot.material as THREE.MeshBasicMaterial).color.set(selectedJoints.has(name) ? 0xffee33 : 0x33ff66);
  }
}

// Undo history for joint moves: a snapshot of every joint's position, taken right before each
// drag or typed edit (coalesced into one entry per gesture), up to 40 deep. Separate from "Undo
// this joint's saved edit", which only reverts one joint back to its last *saved* position.
const JOINT_HISTORY_LIMIT = 40;
const jointHistory: Map<string, [number, number, number]>[] = [];
let jointEditPushed = false;
function jointHistoryCountEl() {
  return panel.querySelector('#jhistoryCount') as HTMLSpanElement;
}
function pushJointHistory() {
  const snap = new Map<string, [number, number, number]>();
  for (const [k, v] of jointPos) snap.set(k, [...v]);
  jointHistory.push(snap);
  if (jointHistory.length > JOINT_HISTORY_LIMIT) jointHistory.shift();
  jointHistoryCountEl().textContent = `${jointHistory.length}/${JOINT_HISTORY_LIMIT}`;
}
function ensureJointHistoryPushed() {
  if (jointEditPushed) return;
  pushJointHistory();
  jointEditPushed = true;
}
function jointDepth(name: string): number {
  let d = 0;
  let b: THREE.Object3D | null = bones.get(name.endsWith(':tail') ? name.slice(0, -5) : name) ?? null;
  while (b && b.parent && bones.has((b.parent as THREE.Bone).name)) {
    d++;
    b = b.parent;
  }
  return d;
}
function undoJointMove() {
  const snap = jointHistory.pop();
  if (!snap) return;
  jointEditPushed = false;
  for (const name of [...snap.keys()].sort((a, b) => jointDepth(a) - jointDepth(b))) moveJoint(name, snap.get(name)!);
  jointHistoryCountEl().textContent = `${jointHistory.length}/${JOINT_HISTORY_LIMIT}`;
  syncJoint();
  placeHandle();
}
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undoJointMove();
  }
});
const marker = new THREE.Mesh(
  new THREE.SphereGeometry(0.012, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xff3b30, depthTest: false, transparent: true }),
);
marker.renderOrder = 20;
marker.visible = false;
scene.add(marker);
const otherSide = (name: string) => (/^left/.test(name) ? name.replace(/^left/, 'right') : /^right/.test(name) ? name.replace(/^right/, 'left') : null);

function moveJoint(name: string, pos: [number, number, number]) {
  if (name.endsWith(':tail')) {
    // A free end (fin/fluke tip): no bone or mesh to update live, it only affects re-rigging.
    if (!jointPos.has(name)) return;
    jointPos.set(name, pos);
    jointMoved.add(name);
    return;
  }
  const bone = bones.get(name);
  if (!bone || !jointPos.has(name)) return;
  const oldPos = jointPos.get(name)!;
  jointPos.set(name, pos);
  jointMoved.add(name);
  const parent = jointPos.get(bone.parent?.name ?? '');
  bone.position.set(pos[0] - (parent?.[0] ?? 0), pos[1] - (parent?.[1] ?? 0), pos[2] - (parent?.[2] ?? 0));
  // Bones below it stay where they are.
  for (const child of bone.children) {
    const c = jointPos.get(child.name);
    if (c) child.position.set(c[0] - pos[0], c[1] - pos[1], c[2] - pos[2]);
  }
  // A leaf bone's own free end (its ":tail" point) has no bone to stay anchored by the loop above —
  // it rigidly follows the same move instead, same as the rebuild script does when re-rigging.
  const tailName = `${name}:tail`;
  const tailPos = jointPos.get(tailName);
  if (tailPos) jointPos.set(tailName, [tailPos[0] + pos[0] - oldPos[0], tailPos[1] + pos[1] - oldPos[1], tailPos[2] + pos[2] - oldPos[2]]);
  // The mesh is bound to the joint's new place, so it does not move.
  modelRoot?.traverse((o) => {
    const skeleton = (o as THREE.SkinnedMesh).skeleton;
    const index = skeleton?.bones.indexOf(bone) ?? -1;
    if (index >= 0) skeleton.boneInverses[index].makeTranslation(-pos[0], -pos[1], -pos[2]);
  });
  softBodies?.moveJoint(name, pos);
}

const tailOffsetScratch = new THREE.Vector3();
const tailQuatScratch = new THREE.Quaternion();
/** World position of a joint dot — handles both real bones and "<bone>:tail" free-end points. */
function jointWorldPos(name: string, out: THREE.Vector3): THREE.Vector3 | undefined {
  const tailOf = name.endsWith(':tail') ? name.slice(0, -5) : null;
  const bone = bones.get(tailOf ?? name);
  if (!bone) return undefined;
  bone.getWorldPosition(out);
  if (tailOf) {
    const basePos = jointPos.get(tailOf);
    const tailPos = jointPos.get(name);
    if (!basePos || !tailPos) return undefined;
    tailOffsetScratch.set(tailPos[0] - basePos[0], tailPos[1] - basePos[1], tailPos[2] - basePos[2]);
    tailOffsetScratch.applyQuaternion(bone.getWorldQuaternion(tailQuatScratch));
    out.add(tailOffsetScratch);
  }
  return out;
}

// The move handle (red / green / blue arrows) that sits on the selected joint.
const handleTarget = new THREE.Object3D();
scene.add(handleTarget);
const handle = new TransformControls(camera, canvas);
handle.setMode('translate');
handle.setSpace('world');
handle.setSize(0.7);
handle.enabled = false;
const handleGizmo = handle.getHelper();
handleGizmo.visible = false;
scene.add(handleGizmo);
let draggingHandle = false;
handle.addEventListener('dragging-changed', (e) => {
  draggingHandle = e.value as boolean;
  controls.enabled = !draggingHandle; // do not orbit while a joint is being dragged
  if (!draggingHandle) jointEditPushed = false; // next drag starts its own history entry
});
const lastHandle = new THREE.Vector3();
const handleDelta = new THREE.Vector3();
const parentTurn = new THREE.Quaternion();
handle.addEventListener('objectChange', () => {
  // The drag is measured on screen in the current pose; turn it back into the rest pose the joints
  // are stored in, using the dragged joint's own rotation basis (its parent's current world
  // rotation). With more than one joint selected, that basis can differ per joint — e.g. a bone
  // and its own child use different parents — which would drag them apart instead of together, so
  // the whole group instead shares ONE basis (the first selected joint's) to move together rigidly.
  handleDelta.copy(handleTarget.position).sub(lastHandle);
  lastHandle.copy(handleTarget.position);
  const targets = selectedJoints.size > 0 ? [...selectedJoints] : [(panel.querySelector('#joint') as HTMLSelectElement).value];
  let sharedRotBasis: THREE.Object3D | null | undefined;
  for (const name of targets) {
    const tailOf = name.endsWith(':tail') ? name.slice(0, -5) : null;
    const bone = bones.get(tailOf ?? name);
    const pos = jointPos.get(name);
    if (!bone || !pos) continue;
    const delta = handleDelta.clone();
    // A tip is expressed relative to its own bone's frame; an ordinary joint, relative to its parent's.
    const ownRotBasis = tailOf ? bone : bone.parent;
    if (sharedRotBasis === undefined) sharedRotBasis = ownRotBasis;
    const rotBasis = targets.length > 1 ? sharedRotBasis : ownRotBasis;
    if (rotBasis) delta.applyQuaternion(rotBasis.getWorldQuaternion(parentTurn).invert());
    editJoint(name, [pos[0] + delta.x, pos[1] + delta.y, pos[2] + delta.z]);
  }
  syncJoint();
});

/**
 * Moves a joint. With "Mirror X" on, the matching joint on the other side moves the opposite way
 * left/right (both in or both out); with "Mirror Y and Z" on it takes the same depth and height.
 */
function editJoint(name: string, pos: [number, number, number]) {
  ensureJointHistoryPushed();
  moveJoint(name, pos);
  const twin = otherSide(name);
  const twinPos = twin && jointPos.get(twin);
  if (twin && twinPos) {
    const mirrorX = (panel.querySelector('#jmirrorx') as HTMLInputElement).checked;
    const mirrorYZ = (panel.querySelector('#jmirror') as HTMLInputElement).checked;
    const next: [number, number, number] = [mirrorX ? -pos[0] : twinPos[0], mirrorYZ ? pos[1] : twinPos[1], mirrorYZ ? pos[2] : twinPos[2]];
    if (next.some((v, k) => Math.abs(v - twinPos[k]) > 1e-7)) moveJoint(twin, next);
  }
  (panel.querySelector('#jstatus') as HTMLDivElement).textContent = `${jointMoved.size} joint(s) moved, not saved yet.`;
}

/** Shows the handle on a single joint and selects it in the panel (clears any multi-selection). */
function selectJoint(name: string) {
  if (!jointPos.has(name)) return;
  selectedJoints.clear();
  selectedJoints.add(name);
  jointEditPushed = false;
  refreshDotHighlight();
  (panel.querySelector('#joint') as HTMLSelectElement).value = name;
  showSkeleton = true;
  applyDisplay();
  handle.attach(handleTarget);
  handle.enabled = true;
  handleGizmo.visible = true;
  syncJoint();
  placeHandle();
}
/** Marquee-select result: any number of joints, moved together as one rigid group. */
function selectJoints(names: string[]) {
  selectedJoints.clear();
  for (const n of names) selectedJoints.add(n);
  jointEditPushed = false;
  refreshDotHighlight();
  if (selectedJoints.size === 0) {
    marker.visible = false;
    handle.enabled = false;
    handleGizmo.visible = false;
    return;
  }
  (panel.querySelector('#joint') as HTMLSelectElement).value = names[0];
  showSkeleton = true;
  applyDisplay();
  handle.attach(handleTarget);
  handle.enabled = true;
  handleGizmo.visible = true;
  syncJoint();
  placeHandle();
}
const jointWorld = new THREE.Vector3();
/** Keeps the handle (and, with one joint selected, the red dot) on the selection as the model is posed. */
function placeHandle() {
  if (selectedJoints.size === 0) return;
  modelRoot?.updateMatrixWorld(true);
  if (selectedJoints.size === 1) {
    const [name] = selectedJoints;
    if (!jointWorldPos(name, jointWorld)) return;
    marker.position.copy(jointWorld);
    marker.visible = true;
    if (!draggingHandle) {
      handleTarget.position.copy(jointWorld);
      lastHandle.copy(jointWorld);
    }
    return;
  }
  marker.visible = false;
  const centroid = new THREE.Vector3();
  let n = 0;
  for (const name of selectedJoints) {
    if (jointWorldPos(name, jointWorld)) {
      centroid.add(jointWorld);
      n++;
    }
  }
  if (n === 0) return;
  centroid.divideScalar(n);
  if (!draggingHandle) {
    handleTarget.position.copy(centroid);
    lastHandle.copy(centroid);
  }
}

// Click a joint dot to select it (a click, not a drag: dragging still orbits the view).
// Shift-drag instead draws a marquee box: every joint dot projecting inside it gets selected,
// including ones hidden behind the mesh from this angle (there is no depth/occlusion test here).
let pressAt: [number, number] | null = null;
let marqueeStart: [number, number] | null = null;
const marqueeEl = document.querySelector<HTMLDivElement>('#marquee')!;
canvas.addEventListener('pointerdown', (e) => {
  pressAt = [e.clientX, e.clientY];
  if (e.shiftKey && e.button === 0 && jointPos.size) {
    marqueeStart = pressAt;
    controls.enabled = false;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!marqueeStart) return;
  const x0 = Math.min(marqueeStart[0], e.clientX);
  const x1 = Math.max(marqueeStart[0], e.clientX);
  const y0 = Math.min(marqueeStart[1], e.clientY);
  const y1 = Math.max(marqueeStart[1], e.clientY);
  marqueeEl.style.left = `${x0}px`;
  marqueeEl.style.top = `${y0}px`;
  marqueeEl.style.width = `${x1 - x0}px`;
  marqueeEl.style.height = `${y1 - y0}px`;
  marqueeEl.style.display = 'block';
});
canvas.addEventListener('pointerup', (e) => {
  if (marqueeStart) {
    const [sx, sy] = marqueeStart;
    const x0 = Math.min(sx, e.clientX);
    const x1 = Math.max(sx, e.clientX);
    const y0 = Math.min(sy, e.clientY);
    const y1 = Math.max(sy, e.clientY);
    marqueeEl.style.display = 'none';
    marqueeStart = null;
    controls.enabled = true;
    pressAt = null;
    if (x1 - x0 < 3 && y1 - y0 < 3) return; // a shift-click, not a drag: treat as no-op
    const rect = canvas.getBoundingClientRect();
    const hits: string[] = [];
    for (const name of jointPos.keys()) {
      if (!jointWorldPos(name, jointWorld)) continue;
      jointWorld.project(camera);
      if (jointWorld.z < -1 || jointWorld.z > 1) continue; // behind the camera
      const sx2 = rect.left + ((jointWorld.x + 1) / 2) * rect.width;
      const sy2 = rect.top + ((1 - jointWorld.y) / 2) * rect.height;
      if (sx2 >= x0 && sx2 <= x1 && sy2 >= y0 && sy2 <= y1) hits.push(name);
    }
    selectJoints(hits);
    return;
  }
  if (!pressAt || draggingHandle || handle.axis || !jointPos.size) return;
  if (Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) > 4) return;
  const rect = canvas.getBoundingClientRect();
  const candidates: { name: string; gap: number }[] = [];
  for (const name of jointPos.keys()) {
    if (!jointWorldPos(name, jointWorld)) continue;
    jointWorld.project(camera);
    const gap = Math.hypot(rect.left + ((jointWorld.x + 1) / 2) * rect.width - e.clientX, rect.top + ((1 - jointWorld.y) / 2) * rect.height - e.clientY);
    if (gap < 16) candidates.push({ name, gap });
  }
  if (!candidates.length) return;
  candidates.sort((a, b) => a.gap - b.gap);
  // Some joints sit exactly on top of each other in model space (e.g. tailBase/leftFluke/rightFluke
  // all start at the same hub point), so the closest one alone cannot tell them apart: clicking
  // again on the same cluster, while one of its members is already selected, cycles to the next.
  const CLUSTER_EPS = 3; // pixels
  const cluster = candidates.filter((c) => c.gap <= candidates[0].gap + CLUSTER_EPS).map((c) => c.name);
  const current = selectedJoints.size === 1 ? [...selectedJoints][0] : null;
  let pick = candidates[0].name;
  if (cluster.length > 1 && current && cluster.includes(current)) {
    pick = cluster[(cluster.indexOf(current) + 1) % cluster.length];
  }
  selectJoint(pick);
  (panel.querySelector('#jcluster') as HTMLDivElement).textContent =
    cluster.length > 1 ? `${cluster.length} joints share this spot (${cluster.join(', ')}) — click again to cycle to the next one.` : '';
});

function syncJoint() {
  const name = (panel.querySelector('#joint') as HTMLSelectElement).value;
  const pos = jointPos.get(name);
  if (!pos) return;
  // Shown in Blender's axes: X = left/right, Y = depth (forward is negative), Z = up.
  (panel.querySelector('#jx') as HTMLInputElement).value = pos[0].toFixed(3);
  (panel.querySelector('#jy') as HTMLInputElement).value = (-pos[2]).toFixed(3);
  (panel.querySelector('#jz') as HTMLInputElement).value = pos[1].toFixed(3);
}

function resetPose() {
  boneAngles.clear();
  for (const name of bones.keys()) applyBone(name);
  shapeValues.clear();
  for (const name of shapeNames) applyShape(name);
  syncSliders();
}

function syncSliders() {
  const name = (panel.querySelector('#bone') as HTMLSelectElement).value;
  const angles = boneAngles.get(name) ?? [0, 0, 0];
  ['rx', 'ry', 'rz'].forEach((id, i) => {
    (panel.querySelector(`#${id}`) as HTMLInputElement).value = String(angles[i]);
    (panel.querySelector(`#${id}v`) as HTMLSpanElement).textContent = `${angles[i]}°`;
  });
  const shape = (panel.querySelector('#shape') as HTMLSelectElement).value;
  const amount = Math.round((shapeValues.get(shape) ?? 0) * 100);
  (panel.querySelector('#amount') as HTMLInputElement).value = String(amount);
  (panel.querySelector('#amountv') as HTMLSpanElement).textContent = `${amount}%`;
}

panel.innerHTML = `
  <label>View <select id="wire">
    <option value="0">Shaded</option><option value="1">Shaded + wireframe</option><option value="2">Wireframe only</option>
  </select></label>
  <label><input type="checkbox" id="tex" checked> Texture</label>
  <label><input type="checkbox" id="skel"> Skeleton</label>
  <label><input type="checkbox" id="wpaint"> Weight paint (selected bone)</label>
  <div id="rig" hidden>
    <hr>
    <label>Bone <select id="bone"></select></label>
    <label>X <input type="range" id="rx" min="-90" max="90" value="0"> <span id="rxv">0°</span></label>
    <label>Y <input type="range" id="ry" min="-90" max="90" value="0"> <span id="ryv">0°</span></label>
    <label>Z <input type="range" id="rz" min="-90" max="90" value="0"> <span id="rzv">0°</span></label>
    <div id="face" hidden>
      <hr>
      <label>Expression <select id="shape"></select></label>
      <label>Amount <input type="range" id="amount" min="0" max="100" value="0"> <span id="amountv">0%</span></label>
    </div>
    <button id="reset">Reset pose</button>
    <div id="joints" hidden>
      <hr>
      <b>Move joints</b>
      <label>Joint <select id="joint"></select></label>
      <label>X left/right <input type="number" id="jx" step="0.005"></label>
      <label>Y depth <input type="number" id="jy" step="0.005"></label>
      <label>Z up <input type="number" id="jz" step="0.005"></label>
      <label><input type="checkbox" id="jmirrorx" checked> Mirror X (other side moves opposite)</label>
      <label><input type="checkbox" id="jmirror" checked> Mirror Y and Z to the other side</label>
      <div class="hint">Shift-drag a box to select several joints at once (even ones hidden behind the mesh) and move them together.</div>
      <div class="hint" id="jstatus">Click a green joint dot on the model, then drag the arrows that appear on it (or type values here). Axes as in Blender.</div>
      <div class="hint" id="jcluster"></div>
      <button id="jmoveundo">Undo move (Ctrl+Z) — <span id="jhistoryCount">0/40</span></button>
      <button id="jsave">Save joints and re-rig</button>
      <button id="jundo">Undo this joint's saved edit</button>
    </div>
  </div>`;
panel.querySelector('#shape')!.addEventListener('change', syncSliders);
panel.querySelector('#amount')!.addEventListener('input', (e) => {
  const name = (panel.querySelector('#shape') as HTMLSelectElement).value;
  shapeValues.set(name, Number((e.target as HTMLInputElement).value) / 100);
  applyShape(name);
  syncSliders();
});
panel.querySelector('#wire')!.addEventListener('change', (e) => {
  wireMode = Number((e.target as HTMLSelectElement).value);
  applyDisplay();
});
panel.querySelector('#tex')!.addEventListener('change', (e) => {
  showTexture = (e.target as HTMLInputElement).checked;
  applyDisplay();
});
panel.querySelector('#skel')!.addEventListener('change', (e) => {
  showSkeleton = (e.target as HTMLInputElement).checked;
  applyDisplay();
});
panel.querySelector('#wpaint')!.addEventListener('change', (e) => {
  showWeightPaint = (e.target as HTMLInputElement).checked;
  applyDisplay();
});
panel.querySelector('#bone')!.addEventListener('change', () => {
  syncSliders();
  if (showWeightPaint) applyDisplay();
});
panel.querySelector('#reset')!.addEventListener('click', resetPose);
['rx', 'ry', 'rz'].forEach((id, i) => {
  panel.querySelector(`#${id}`)!.addEventListener('input', (e) => {
    const name = (panel.querySelector('#bone') as HTMLSelectElement).value;
    const angles = boneAngles.get(name) ?? [0, 0, 0];
    angles[i] = Number((e.target as HTMLInputElement).value);
    boneAngles.set(name, angles);
    applyBone(name);
    syncSliders();
  });
});
// Blender-style numpad view snaps: 1/3/7 = front/side/top, Ctrl+same = the opposite side.
// Keeps the current zoom distance and orbit pivot, only the viewing angle changes.
function setView(yawDeg: number, pitchDeg: number) {
  const dist = camera.position.distanceTo(controls.target);
  const yawRad = THREE.MathUtils.degToRad(yawDeg);
  const pitchRad = THREE.MathUtils.degToRad(pitchDeg);
  camera.position.set(
    controls.target.x + dist * Math.sin(yawRad) * Math.cos(pitchRad),
    controls.target.y + dist * Math.sin(pitchRad),
    controls.target.z + dist * Math.cos(yawRad) * Math.cos(pitchRad),
  );
  controls.update();
}
const NUMPAD_VIEWS: Record<string, [number, number]> = {
  Numpad1: [0, 0], // front
  Numpad3: [90, 0], // side
  Numpad7: [0, 90], // top
};
// Numpad 5: toggle a near-orthographic view (true ortho needs a different camera class, so this
// narrows the FOV to ~0 and pulls back to compensate, same trick as the whale's own "view" framing).
const NARROW_FOV = 1.5;
let orthoApprox = false;
let defaultFar = 0;
function toggleOrthoApprox() {
  if (!(camera instanceof THREE.PerspectiveCamera)) return; // already a true orthographic camera (?ortho=)
  if (!defaultFar) defaultFar = camera.far;
  const fromFov = camera.fov;
  const toFov = orthoApprox ? DEFAULT_FOV : NARROW_FOV;
  const dist = camera.position.distanceTo(controls.target);
  const dir = camera.position.clone().sub(controls.target).normalize();
  const newDist = (dist * Math.tan(THREE.MathUtils.degToRad(fromFov / 2))) / Math.tan(THREE.MathUtils.degToRad(toFov / 2));
  camera.position.copy(controls.target).addScaledVector(dir, newDist);
  camera.fov = toFov;
  // Pulling the camera back this far would put it beyond the default far clip plane (the model
  // would be entirely clipped away, not just small) — push the plane out to match while narrowed.
  camera.far = orthoApprox ? defaultFar : newDist * 1.5;
  camera.updateProjectionMatrix();
  controls.update();
  orthoApprox = !orthoApprox;
}
window.addEventListener('keydown', (e) => {
  if (NUMPAD_VIEWS[e.code]) {
    const [yawDeg, pitchDeg] = NUMPAD_VIEWS[e.code];
    setView(e.ctrlKey ? yawDeg + 180 : yawDeg, e.ctrlKey ? -pitchDeg : pitchDeg);
    e.preventDefault();
    return;
  }
  if (e.code === 'Numpad5') {
    toggleOrthoApprox();
    e.preventDefault();
    return;
  }
  if ((e.target as HTMLElement).tagName === 'SELECT') return;
  const k = e.key.toLowerCase();
  if (k === 'w') wireMode = (wireMode + 1) % 3;
  else if (k === 's') showSkeleton = !showSkeleton;
  else if (k === 't') showTexture = !showTexture;
  else if (k === 'r') resetPose();
  else return;
  applyDisplay();
});

// ---- load ------------------------------------------------------------------
new GLTFLoader().load(
  `/characters/${file}`,
  (gltf) => {
    const model = gltf.scene;
    let triangles = 0;
    let vertices = 0;
    let textured = false;
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      const bone = o as THREE.Bone;
      if (bone.isBone) {
        bones.set(bone.name, bone);
        restPose.set(bone.name, bone.quaternion.clone());
      }
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    for (const mesh of meshes) {
      const g = mesh.geometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
      vertices += g.attributes.position.count;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map) textured = true;
      mat.polygonOffset = true; // keeps the wireframe overlay from flickering against the surface
      mat.polygonOffsetFactor = 1;
      mat.polygonOffsetUnits = 1;
      texturedMaterials.set(mesh, mesh.material);
      shaded.push(mesh);

      const wire = mesh.clone(); // a SkinnedMesh clone shares the skeleton, so it deforms too
      wire.material = new THREE.MeshBasicMaterial({ color: 0x35e0ff, wireframe: true, transparent: true, opacity: 0.45 });
      mesh.parent!.add(wire);
      wires.push(wire);
    }
    scene.add(model);

    if (bones.size > 0) {
      skeletonHelper = createBoneOverlay(bones.values());
      scene.add(skeletonHelper.object);
      modelRoot = model;
      // ?still turns the shirt / hair simulation off (they then move as ordinary skin), to inspect the mesh exactly as rigged.
      softBodies = createSoftBodies(model, bones, !params.has('still'));
      // The wireframe copies and the untextured material are not part of the loaded model.
      for (const w of wires) softBodies?.patch(w.material as THREE.Material);
      softBodies?.patch(plain);
      const select = panel.querySelector('#bone') as HTMLSelectElement;
      for (const name of bones.keys()) select.add(new Option(name, name));
      (panel.querySelector('#rig') as HTMLDivElement).hidden = false;
    }

    // Joint editor: every ordinary bone, at the rest position the rig script recorded.
    let rigRest: Record<string, [number, number, number]> | undefined;
    let rigRestTails: Record<string, [number, number, number]> | undefined;
    for (const b of bones.values()) if (b.userData.restPositions) rigRest = b.userData.restPositions;
    for (const b of bones.values()) if (b.userData.restTails) rigRestTails = b.userData.restTails;
    const characterId = file.replace(/^.*\//, '').replace(/\.rigged\.glb$/, '');
    if (rigRest && file.endsWith('.rigged.glb')) {
      const select = panel.querySelector('#joint') as HTMLSelectElement;
      for (const [name, pos] of Object.entries(rigRest)) {
        jointPos.set(name, [pos[0], pos[1], pos[2]]);
        select.add(new Option(name, name));
      }
      // A leaf bone (a fluke, a fin tip — nothing parented to it) has a free end that is not shared
      // with any other bone's joint. Give that end its own draggable point too, saved separately
      // (as "<name>:tail") so moving it does not drag the bone's own base along with it.
      const hasChild = new Set([...bones.values()].map((b) => b.parent?.name).filter((n): n is string => !!n));
      if (rigRestTails) {
        for (const [name, tail] of Object.entries(rigRestTails)) {
          if (hasChild.has(name) || !jointPos.has(name)) continue;
          jointPos.set(`${name}:tail`, [tail[0], tail[1], tail[2]]);
          select.add(new Option(`${name} (tip)`, `${name}:tail`));
        }
      }
      // A small, always-visible, clickable dot at every joint (not just the selected one — that's
      // what the single red `marker` above is for) — sized relative to the model so it reads at
      // any character's scale, not just a human-sized one.
      let span = 0;
      for (const p of jointPos.values()) span = Math.max(span, Math.hypot(p[0], p[1], p[2]));
      const dotRadius = Math.max(span * 0.012, 0.02);
      const dotGeo = new THREE.SphereGeometry(dotRadius, 12, 8);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0x33ff66, depthTest: false, transparent: true, opacity: 0.85 });
      for (const name of jointPos.keys()) {
        const dot = new THREE.Mesh(dotGeo, dotMat.clone());
        dot.renderOrder = 15;
        dot.visible = showSkeleton;
        dot.userData.jointName = name;
        scene.add(dot);
        jointDots.set(name, dot);
      }
      marker.geometry.dispose();
      marker.geometry = new THREE.SphereGeometry(dotRadius * 1.6, 16, 12); // a bit bigger: stands out as "selected"
      select.value = jointPos.has('leftUpperArm') ? 'leftUpperArm' : select.value;
      (panel.querySelector('#joints') as HTMLDivElement).hidden = false;
      const status = panel.querySelector('#jstatus') as HTMLDivElement;
      select.addEventListener('change', () => selectJoint(select.value));
      ['jx', 'jy', 'jz'].forEach((inputId) => {
        const input = panel.querySelector(`#${inputId}`)!;
        input.addEventListener('input', () => {
          const value = (q: string) => Number((panel.querySelector(q) as HTMLInputElement).value);
          const name = select.value;
          if (![value('#jx'), value('#jy'), value('#jz')].every(Number.isFinite)) return;
          if (selectedJoints.size === 0) selectJoint(name);
          editJoint(name, [value('#jx'), value('#jz'), -value('#jy')]);
        });
        input.addEventListener('change', () => (jointEditPushed = false)); // next edit is a new undo step
      });
      const send = async (body: Record<string, number[] | null>) => {
        status.textContent = 'Saving and re-rigging (a few seconds)...';
        try {
          const res = await fetch(`/api/joints/${characterId}`, { method: 'POST', body: JSON.stringify(body) });
          const out = (await res.json()) as { ok: boolean; log: string };
          if (!out.ok) throw new Error(out.log.trim().split('\n').pop());
          location.reload();
        } catch (err) {
          status.textContent = `Could not save: ${(err as Error).message}`;
        }
      };
      panel.querySelector('#jmoveundo')!.addEventListener('click', undoJointMove);
      panel.querySelector('#jsave')!.addEventListener('click', () => {
        void send(Object.fromEntries([...jointMoved].map((name) => [name, jointPos.get(name)!])));
      });
      panel.querySelector('#jundo')!.addEventListener('click', () => {
        const name = select.value;
        const twin = otherSide(name);
        const mirror = (panel.querySelector('#jmirror') as HTMLInputElement).checked || (panel.querySelector('#jmirrorx') as HTMLInputElement).checked;
        void send({ [name]: null, ...(twin && mirror ? { [twin]: null } : {}) });
      });
      syncJoint();
      // ?joint=leftUpperArm opens with that joint selected.
      if (params.get('joint')) selectJoint(params.get('joint')!);
    }

    // Expression shapes, after the wireframe copies exist so both get them.
    modelRoot = model;
    for (const mesh of meshes) for (const name of Object.keys(mesh.morphTargetDictionary ?? {})) if (!shapeNames.includes(name)) shapeNames.push(name);
    if (shapeNames.length) {
      const select = panel.querySelector('#shape') as HTMLSelectElement;
      for (const name of shapeNames) select.add(new Option(name, name));
      (panel.querySelector('#face') as HTMLDivElement).hidden = false;
      (panel.querySelector('#rig') as HTMLDivElement).hidden = false;
    }
    for (const part of (params.get('shape') ?? '').split(',').filter(Boolean)) {
      const [name, value] = part.split(':');
      shapeValues.set(name, Number(value ?? 1));
      applyShape(name);
    }

    // Pose from the address, e.g. pose=jaw:20,0,0;head:0,30,0
    for (const part of (params.get('pose') ?? '').split(';').filter(Boolean)) {
      const [name, values] = part.split(':');
      const [x = 0, y = 0, z = 0] = (values ?? '').split(',').map(Number);
      boneAngles.set(name, [x, y, z]);
      applyBone(name);
    }
    syncSliders();
    applyDisplay();

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    if (ortho) {
      const side = params.get('dir') === 'side';
      const target = side ? new THREE.Vector3(0, ortho[1], ortho[0]) : new THREE.Vector3(ortho[0], ortho[1], 0);
      camera.position.copy(target).add(side ? new THREE.Vector3(20, 0, 0) : new THREE.Vector3(0, 0, 20));
      controls.target.copy(target);
    } else {
      const radius = Math.max(size.x, size.y, size.z) / 2;
      const fov = (camera as THREE.PerspectiveCamera).fov;
      const dist = (radius / Math.tan(THREE.MathUtils.degToRad(fov / 2))) * 1.15;
      camera.position.set(
        center.x + dist * Math.sin(yaw) * Math.cos(pitch),
        center.y + dist * Math.sin(pitch),
        center.z + dist * Math.cos(yaw) * Math.cos(pitch),
      );
      controls.target.copy(center);
    }
    controls.update();

    info.textContent =
      `${file}\n${Math.round(triangles).toLocaleString()} triangles, ${vertices.toLocaleString()} vertices\n` +
      `texture: ${textured ? 'yes' : 'none'}   skeleton: ${bones.size ? bones.size + ' bones' : 'none'}   expressions: ${shapeNames.length || 'none'}\n` +
      `size ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}\n` +
      `[W] wireframe  [S] skeleton  [T] texture  [R] reset pose`;
    // Lets automated screenshots wait until the model is on screen.
    requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { __ready: boolean }).__ready = true)));
    if (params.has('bare')) {
      info.style.display = 'none';
      panel.style.display = 'none';
    }
  },
  undefined,
  (err) => {
    info.textContent = `Could not load characters/${file}\n${(err as Error).message ?? err}`;
  },
);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.1, clock.getDelta());
  controls.update();
  softBodies?.update(dt);
  placeHandle();
  if (modelRoot) modelRoot.updateMatrixWorld(true);
  if (skeletonHelper?.visible) skeletonHelper.update();
  for (const [name, dot] of jointDots) {
    if (jointWorldPos(name, jointWorld)) dot.position.copy(jointWorld);
  }
  renderer.render(scene, camera);
});
