import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { characterUrl, loadCharacters, type CharacterInfo } from './characters';
import { createRigAvatar } from './rigAvatar';
import { streamConfig, type StreamConfig } from './stream';
import type { StreamSetup } from './lighting';
import type { WrinkleConfig } from './wrinkles';

/**
 * Pose editor (?character=vanduude in the address; defaults to vanduude): pose him by dragging a
 * gizmo on each bone, inside the same square camera frame stream mode captures from. Two kinds of
 * thing get saved, both in characters/<id>/<id>.poses.json (the dev server's /api/poses, see
 * vite.config.ts):
 *   - a "pose": one full snapshot of every bone (plus camera / hide-background), for a single
 *     starting pose like the walkoff lead-in.
 *   - an "animation": a named sequence of keyframes at chosen times, each holding only the bones
 *     that were actually edited for it (sparse) — a bone a keyframe does not mention holds
 *     whatever the nearest earlier keyframe that DOES mention it left it at. Played back live here
 *     by interpolating (slerp/lerp) each bone independently between the keyframes either side of it.
 */

const params = new URLSearchParams(location.search);
const characterId = params.get('character') || 'vanduude';
if (characterId === 'whale-diving') {
  document.querySelector<HTMLAnchorElement>('#sceneLink')!.style.display = 'block';
}

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const boneListEl = document.querySelector<HTMLDivElement>('#boneList')!;
// Pose and animation names are kept as two separate inputs/fields — saving a pose while an
// animation is open must never read or clobber the open animation's own name, and vice versa.
const poseNameInput = document.querySelector<HTMLInputElement>('#poseName')!;
const animNameInput = document.querySelector<HTMLInputElement>('#animName')!;
const poseNamePickerRow = document.querySelector<HTMLDivElement>('#poseNamePickerRow')!;
const poseNamePicker = document.querySelector<HTMLSelectElement>('#poseNamePicker')!;
const loadSelect = document.querySelector<HTMLSelectElement>('#loadPose')!;
const bgToggle = document.querySelector<HTMLInputElement>('#hideBg')!;
const fixCameraToggle = document.querySelector<HTMLInputElement>('#fixCamera')!;
const camDistanceInput = document.querySelector<HTMLInputElement>('#camDistance')!;
const camLookBelowInput = document.querySelector<HTMLInputElement>('#camLookBelow')!;
const overlayImg = document.querySelector<HTMLImageElement>('#overlayImg')!;
const overlayVideo = document.querySelector<HTMLVideoElement>('#overlayVideo')!;
const overlayFile = document.querySelector<HTMLInputElement>('#overlayFile')!;
const overlayOpacity = document.querySelector<HTMLInputElement>('#overlayOpacity')!;
const overlayOpacityText = document.querySelector<HTMLSpanElement>('#overlayOpacityText')!;
const overlayUnderlay = document.querySelector<HTMLInputElement>('#overlayUnderlay')!;
const stageBoxEl = document.querySelector<HTMLDivElement>('#stageBox')!;
const overlayClear = document.querySelector<HTMLButtonElement>('#overlayClear')!;
const modeButtons = document.querySelectorAll<HTMLButtonElement>('#modeRow button');
const statusEl = document.querySelector<HTMLDivElement>('#status')!;
const selectedEl = document.querySelector<HTMLSpanElement>('#selected')!;
const newPoseBtn = document.querySelector<HTMLButtonElement>('#newPose')!;
const newAnimationBtn = document.querySelector<HTMLButtonElement>('#newAnimation')!;
const draftLabelEl = document.querySelector<HTMLDivElement>('#draftLabel')!;
const animLabelEl = document.querySelector<HTMLDivElement>('#animLabel')!;
const animDurationInput = document.querySelector<HTMLInputElement>('#animDuration')!;
const smoothPathToggle = document.querySelector<HTMLInputElement>('#smoothPath')!;
const timeGraphEl = document.querySelector<HTMLDivElement>('#timeGraph')!;
const playheadEl = document.querySelector<HTMLDivElement>('#playhead')!;
const keyInfoEl = document.querySelector<HTMLDivElement>('#keyInfo')!;
const setKeyBtn = document.querySelector<HTMLButtonElement>('#setKey')!;
const deleteKeysBtn = document.querySelector<HTMLButtonElement>('#deleteKeys')!;
const playBtn = document.querySelector<HTMLButtonElement>('#play')!;
const stopBtn = document.querySelector<HTMLButtonElement>('#stop')!;
const loopCheckbox = document.querySelector<HTMLInputElement>('#loopPlayback')!;
const scrubInput = document.querySelector<HTMLInputElement>('#scrub')!;
const timeReadoutEl = document.querySelector<HTMLSpanElement>('#timeReadout')!;
const ghostingToggle = document.querySelector<HTMLInputElement>('#ghosting')!;

function say(text: string) {
  statusEl.textContent = text;
  console.log('[pose-editor]', text);
}

// A reference picture or video (e.g. the mid.png / end.png artwork a pose should match, or a clip
// to rotoscope against), laid over — or, with "underlay" on, behind — the canvas at an adjustable
// opacity. The file itself is never saved (browsers can't reopen a file an input was never granted
// lasting access to), but its name, opacity and underlay flag are tracked here independent of
// whether the file is actually loaded right now, so a pose/animation can be resaved (or just
// re-viewed) without silently losing that metadata just because the overlay file wasn't re-picked
// this session. A video's `currentTime` is kept in lockstep with the animation's own frame timeline
// (see sampleAt) instead of playing on its own, for frame-matched rotoscoping.
let overlayUrl: string | null = null;
let overlayIsVideo = false;
let currentOverlayRef: OverlayRef | null = null;
// Replaced with the real thing once the avatar (and its renderer) exists, inside main() below; a
// harmless no-op until then, which is fine — nothing can toggle the checkbox before the page loads.
let applyUnderlay: (on: boolean) => void = () => {};
overlayFile.onchange = () => {
  const file = overlayFile.files?.[0];
  if (!file) return;
  if (overlayUrl) URL.revokeObjectURL(overlayUrl);
  overlayUrl = URL.createObjectURL(file);
  overlayIsVideo = file.type.startsWith('video/');
  if (overlayIsVideo) {
    overlayVideo.src = overlayUrl;
    overlayVideo.style.display = 'block';
    overlayImg.removeAttribute('src');
    overlayImg.style.display = 'none';
  } else {
    overlayImg.src = overlayUrl;
    overlayImg.style.display = 'block';
    overlayVideo.removeAttribute('src');
    overlayVideo.style.display = 'none';
  }
  currentOverlayRef = { name: file.name, opacity: Number(overlayOpacity.value), underlay: overlayUnderlay.checked };
};
overlayOpacity.oninput = () => {
  const op = String(Number(overlayOpacity.value) / 100);
  overlayImg.style.opacity = op;
  overlayVideo.style.opacity = op;
  overlayOpacityText.textContent = `${overlayOpacity.value}%`;
  if (currentOverlayRef) currentOverlayRef.opacity = Number(overlayOpacity.value);
};
function clearOverlay() {
  if (overlayUrl) URL.revokeObjectURL(overlayUrl);
  overlayUrl = null;
  overlayIsVideo = false;
  overlayImg.removeAttribute('src');
  overlayImg.style.display = 'none';
  overlayVideo.removeAttribute('src');
  overlayVideo.style.display = 'none';
  overlayFile.value = '';
  currentOverlayRef = null;
  overlayUnderlay.checked = false;
  applyUnderlay(false);
}
overlayClear.onclick = clearOverlay;
overlayUnderlay.onchange = () => {
  applyUnderlay(overlayUnderlay.checked);
  if (currentOverlayRef) currentOverlayRef.underlay = overlayUnderlay.checked;
};

/** Adopts a loaded pose/animation's overlay reference (or clears it, if it had none) as the
 * current one, and returns a reminder of which file to re-pick if the one currently loaded (if
 * any) is not already it — a browser can't reopen a file it was never granted lasting access to,
 * so the image itself cannot be brought back automatically. */
function applyOverlayRef(ref?: OverlayRef): string {
  if (!ref) {
    clearOverlay();
    return '';
  }
  currentOverlayRef = { ...ref };
  overlayOpacity.value = String(ref.opacity);
  overlayOpacity.dispatchEvent(new Event('input'));
  overlayUnderlay.checked = !!ref.underlay;
  applyUnderlay(!!ref.underlay);
  const current = overlayFile.files?.[0]?.name;
  return current === ref.name ? '' : ` Re-pick overlay reference "${ref.name}" in the Overlay section (opacity already set to ${ref.opacity}%).`;
}

interface BoneTransform {
  quaternion: [number, number, number, number];
  position: [number, number, number];
}
interface CameraPullback {
  distance: number;
  lookBelow: number;
}
interface CameraFree {
  position: [number, number, number];
  target: [number, number, number];
}
/** The reference picture overlay a pose/animation was made against. Browsers give no way to
 * reopen a file picked via <input type=file> without the user choosing it again, so this is just
 * a reminder of which file and opacity to pick back — not the image itself. */
interface OverlayRef {
  name: string;
  opacity: number;
  underlay?: boolean;
}
/** A complete, self-sufficient starting pose: every bone, plus how the scene should look. */
interface PoseEntry {
  kind?: 'pose'; // absent on poses saved before this field existed — still just a pose.
  title?: string;
  boneOverrides: Record<string, BoneTransform>;
  camera?: CameraPullback;
  cameraFree?: CameraFree;
  fixCamera?: boolean;
  hideSeat?: boolean;
  overlay?: OverlayRef;
}
/** One point in time within an animation. `boneOverrides` is sparse: only bones edited for this
 * key. A bone not mentioned holds whatever the nearest earlier key that DOES mention it left it at. */
interface Keyframe {
  at: number; // seconds
  boneOverrides: Record<string, BoneTransform>;
  camera?: CameraPullback;
  cameraFree?: CameraFree;
  hideSeat?: boolean;
  // Set when this keyframe was dropped in from a saved pose (via the Load dropdown), so clicking
  // it back in the timeline can offer to resave that same pose with "Save pose".
  sourcePoseName?: string;
  // Shapes the transition OUT of this keyframe toward the next one (in [-1, 1]): 0/unset is plain
  // linear, negative eases in (slow start, fast finish), positive eases out (fast start, slow
  // finish). Dragged vertically in the timeline (up = ease-out, down = ease-in).
  ease?: number;
}
interface AnimationEntry {
  kind: 'animation';
  title?: string;
  duration: number;
  fixCamera?: boolean;
  hideSeat?: boolean;
  // Bones follow a curved (Catmull-Rom) path through their keyframe positions instead of straight
  // lines between each pair, when on. Off by default — existing animations play exactly as before.
  smoothPath?: boolean;
  loop?: boolean;
  overlay?: OverlayRef;
  keyframes: Keyframe[];
}
type StoredEntry = PoseEntry | AnimationEntry;
let posesCache: Record<string, StoredEntry> = {};

async function refreshLoadList(keepSelection?: string) {
  const res = await fetch(`/api/poses/${characterId}`);
  posesCache = res.ok ? await res.json() : {};
  loadSelect.innerHTML = '<option value="">(load a saved pose...)</option>';
  for (const [name, entry] of Object.entries(posesCache)) {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = entry.kind === 'animation' ? `${name} [animation]` : name;
    loadSelect.append(opt);
  }
  if (keepSelection && keepSelection in posesCache) loadSelect.value = keepSelection;
}

/** "Save pose" clicked with no name: offer existing poses to rename/overwrite instead of just
 * refusing. Picking one fills the (still freely editable) name field with it; typing a new name
 * there instead is how you create a new pose. */
function showPoseNamePicker() {
  poseNamePicker.innerHTML = '<option value="">(pick a pose to rename/overwrite, or type a new name above instead)</option>';
  for (const [name, entry] of Object.entries(posesCache)) {
    if (entry.kind === 'animation') continue;
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    poseNamePicker.append(opt);
  }
  poseNamePickerRow.style.display = 'flex';
  poseNamePicker.focus();
}
poseNamePicker.onchange = () => {
  if (poseNamePicker.value) {
    poseNameInput.value = poseNamePicker.value;
    poseNameInput.focus();
    poseNameInput.select();
  }
  poseNamePickerRow.style.display = 'none';
};
poseNameInput.addEventListener('input', () => {
  poseNamePickerRow.style.display = 'none';
});

async function main() {
  const characters = await loadCharacters();
  const character: CharacterInfo | undefined = characters.find((c) => c.id === characterId);
  if (!character) {
    say(`No character called "${characterId}". Known: ${characters.map((c) => c.id).join(', ')}`);
    return;
  }

  let wrinkles: WrinkleConfig | undefined;
  let streamTuning: Partial<StreamConfig> | undefined;
  if (character.face) {
    try {
      const tuning = (await (await fetch(characterUrl(character, character.face))).json()) as { stream?: Partial<StreamConfig>; wrinkles?: WrinkleConfig };
      streamTuning = tuning.stream;
      wrinkles = tuning.wrinkles;
    } catch {
      // Defaults are fine.
    }
  }

  // Always stream mode: this is the exact square camera a start/mid/end frame gets captured
  // from (see docs/runway/_source and stream-shot.mjs), so a pose made here lines up with it.
  // The webcam-look lens effects are switched off, though: the fisheye bend in particular warps
  // the rendered picture away from the straight 3D math a joint marker's screen position is
  // computed from (increasingly so toward the edges), which is exactly why outlying joints were
  // unclickable. None of these effects do anything useful for posing.
  const config = streamConfig({ ...streamTuning, fisheye: 0, aberration: 0, grain: 0, soften: 0, green: '#2a2a2a' });
  const streamSetup: StreamSetup = { config, transparent: false, seatUrl: character.seat && characterUrl(character, character.seat) };
  Object.assign(canvas.style, { width: '1024px', height: '1024px' });
  canvas.width = 1024;
  canvas.height = 1024;

  say(`Loading ${character.name}...`);
  const avatar = await createRigAvatar(canvas, character, (fraction) => say(`Loading ${character.name}... ${Math.round(fraction * 100)}%`), wrinkles, streamSetup);
  // "underlay": the reference picture/video shows through wherever the render is transparent
  // (i.e. not covered by the character) instead of sitting blended on top of him.
  const defaultClearColor = avatar.renderer.getClearColor(new THREE.Color());
  const defaultClearAlpha = avatar.renderer.getClearAlpha();
  applyUnderlay = (on: boolean) => {
    stageBoxEl.classList.toggle('underlay', on);
    avatar.setPlainRender(on); // the bloom/post-processing composer doesn't carry alpha through
    if (on) avatar.renderer.setClearColor(0x000000, 0);
    else avatar.renderer.setClearColor(defaultClearColor, defaultClearAlpha);
  };
  applyUnderlay(overlayUnderlay.checked);
  // Blender-style navigation, always on: middle-drag orbits, right-drag pans, wheel dollies. Left
  // button stays free for picking a bone and dragging its gizmo, so it never fights the camera.
  avatar.enableFreeCamera();
  // The stream camera defaults to a tight webcam head-and-shoulders close-up (right for live
  // streaming, wrong for posing a whole body): at that zoom, shoulder/elbow/wrist markers are all
  // within a few pixels of each other on screen, so a click meaning one reliably lands on another.
  // Start pulled back to a full-body view instead, same distance/lookBelow as the walkoff lead-in's
  // wide shot — orbit/zoom (middle-drag / wheel) from there as needed. Skipped for a character whose
  // rig set its own framing (e.g. the whale): this human-scale pull-back would otherwise override it.
  if (!avatar.hasCustomView) avatar.pullBack(1, 2.8, 0.95);
  say('Ready. Middle-drag to orbit, right-drag to pan, wheel to zoom.');

  // Joint markers: a small sphere parented to each bone, so it always tracks it. Picking does not
  // raycast these (a tiny sphere is nearly impossible to hit exactly, and a bigger invisible hit
  // sphere just makes closely-spaced joints like head/jaw ambiguous by 3D depth); instead a click
  // picks whichever joint's on-screen position is closest to the click, within a pixel radius —
  // see pickBoneAt below.
  // Sized relative to the character (same fix made for the whale in viewer.html's joint editor):
  // 0.016 reads fine on a human-scale rig, but is nearly invisible on something whale-sized.
  let boneSpan = 0;
  for (const name of avatar.boneNames()) {
    const b = avatar.bone(name);
    if (b) boneSpan = Math.max(boneSpan, b.getWorldPosition(new THREE.Vector3()).length());
  }
  const markerGeom = new THREE.SphereGeometry(Math.max(boneSpan * 0.012, 0.016), 12, 12);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x44ff77, depthTest: false, transparent: true, opacity: 0.9 });
  const selectedMat = new THREE.MeshBasicMaterial({ color: 0xffcc33, depthTest: false, transparent: true, opacity: 0.95 });
  const markers = new Map<string, THREE.Mesh>();
  const names = avatar.boneNames();
  for (const name of names) {
    const b = avatar.bone(name);
    if (!b) continue;
    const marker = new THREE.Mesh(markerGeom, markerMat.clone());
    marker.renderOrder = 999;
    marker.userData.boneName = name;
    b.add(marker);
    markers.set(name, marker);
    const row = document.createElement('div');
    row.className = 'boneRow';
    row.textContent = name;
    row.onclick = () => select(name);
    row.dataset.bone = name;
    boneListEl.append(row);
  }

  const PICK_RADIUS_PX = 22;
  function markerScreenPos(name: string): { x: number; y: number } | null {
    const m = markers.get(name);
    if (!m) return null;
    const p = m.getWorldPosition(new THREE.Vector3()).project(avatar.camera);
    if (p.z > 1) return null; // behind the camera
    return { x: ((p.x + 1) / 2) * canvas.clientWidth, y: ((1 - p.y) / 2) * canvas.clientHeight };
  }
  /** Every joint within PICK_RADIUS_PX of (x, y), nearest first. */
  function pickCandidatesAt(x: number, y: number): { name: string; dist: number }[] {
    const out: { name: string; dist: number }[] = [];
    for (const name of names) {
      const s = markerScreenPos(name);
      if (!s) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < PICK_RADIUS_PX) out.push({ name, dist: d });
    }
    out.sort((a, b) => a.dist - b.dist);
    return out;
  }

  // Bones as green lines between joints: a line from a bone's parent-joint to the bone's own
  // joint, parented to the parent bone (child.position is already in the parent's local space),
  // so it always follows both ends as they move.
  const lineMat = new THREE.LineBasicMaterial({ color: 0x2ecc55, depthTest: false, transparent: true, opacity: 0.75 });
  const boneLines: THREE.Line[] = [];
  for (const name of names) {
    const b = avatar.bone(name);
    const p = b?.parent;
    if (!b || !p || !(p as THREE.Bone).isBone || !markers.has(p.name)) continue;
    const geom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), b.position.clone()]);
    const line = new THREE.Line(geom, lineMat);
    line.renderOrder = 998;
    p.add(line);
    boneLines.push(line);
  }
  /** Hides every editor-only visual (joint markers, bone lines, the gizmo, ghosting) for a clean
   * capture of just the character — e.g. a start/mid/end frame render. Returns a function that
   * puts it all back exactly as it was. */
  function hideEditorOverlay(): () => void {
    const markerVis = [...markers.values()].map((m) => m.visible);
    const lineVis = boneLines.map((l) => l.visible);
    const gizmoVis = gizmo.getHelper().visible;
    const ghostVis = ghostGroup.visible;
    for (const m of markers.values()) m.visible = false;
    for (const l of boneLines) l.visible = false;
    gizmo.getHelper().visible = false;
    ghostGroup.visible = false;
    return () => {
      [...markers.values()].forEach((m, i) => (m.visible = markerVis[i]));
      boneLines.forEach((l, i) => (l.visible = lineVis[i]));
      gizmo.getHelper().visible = gizmoVis;
      ghostGroup.visible = ghostVis;
    };
  }

  // Bones touched (by a gizmo drag, IK solve, or a reset) since the last keyframe was set: an
  // animation keyframe captures only these, not every bone. Cleared each time a key is set.
  const dirtyBones = new Set<string>();
  // Scrubbing the timeline resamples every bone from keyframe data, which silently overwrites any
  // not-yet-keyed gizmo edit. Rather than block scrubbing, make that recoverable: push one undo
  // step right before the first scrub away from a pending edit (not on every tick of a drag).
  let pendingEditPushed = false;
  function protectUnsavedEdit() {
    if (dirtyBones.size === 0 || pendingEditPushed) return;
    pushHistory();
    pendingEditPushed = true;
    say(`Scrubbing away from an unsaved edit on ${dirtyBones.size} bone(s) — Ctrl+Z gets it back.`);
    // The edit is about to be overwritten by whatever the new scrub position samples to, so it is
    // no longer live on the rig (only in the undo step just pushed) — clear the bookkeeping so a
    // later "Set key"/"Save keyframe" cannot mistake the resampled value for the original edit.
    dirtyBones.clear();
  }

  // IK: select a hand or foot, drag it, and its arm/leg bends to reach it (a standard 2-bone
  // solve), instead of rotating the upper and lower limb bones one at a time by hand.
  interface Chain {
    root: THREE.Bone;
    mid: THREE.Bone;
    end: THREE.Bone;
    restUpperDir: THREE.Vector3; // mid's rest direction, in root's local space
    restLowerDir: THREE.Vector3; // end's rest direction, in mid's local space
    upperLen: number;
    lowerLen: number;
  }
  const CHAIN_DEFS = [
    { root: 'leftUpperArm', mid: 'leftLowerArm', end: 'leftHand' },
    { root: 'rightUpperArm', mid: 'rightLowerArm', end: 'rightHand' },
    { root: 'leftUpperLeg', mid: 'leftLowerLeg', end: 'leftFoot' },
    { root: 'rightUpperLeg', mid: 'rightLowerLeg', end: 'rightFoot' },
  ];
  const chains = new Map<string, Chain>();
  for (const def of CHAIN_DEFS) {
    const root = avatar.bone(def.root);
    const mid = avatar.bone(def.mid);
    const end = avatar.bone(def.end);
    if (!root || !mid || !end) continue;
    chains.set(def.end, { root, mid, end, restUpperDir: mid.position.clone().normalize(), restLowerDir: end.position.clone().normalize(), upperLen: mid.position.length(), lowerLen: end.position.length() });
  }
  const ikTarget = new THREE.Object3D();
  avatar.scene.add(ikTarget);
  let ikChainKey: string | null = null;

  function solveTwoBoneIK(chain: Chain, targetWorldPos: THREE.Vector3) {
    const rootPos = chain.root.getWorldPosition(new THREE.Vector3());
    const polePos = chain.mid.getWorldPosition(new THREE.Vector3()); // current elbow/knee: keeps the bend where it already was
    const toTarget = targetWorldPos.clone().sub(rootPos);
    const maxReach = chain.upperLen + chain.lowerLen - 1e-4;
    const minReach = Math.abs(chain.upperLen - chain.lowerLen) + 1e-4;
    const dist = THREE.MathUtils.clamp(toTarget.length() || 1e-4, minReach, maxReach);
    const dirToTarget = toTarget.normalize();
    const cosA = THREE.MathUtils.clamp((chain.upperLen ** 2 + dist * dist - chain.lowerLen ** 2) / (2 * chain.upperLen * dist), -1, 1);
    const angleA = Math.acos(cosA);
    const pole = polePos.sub(rootPos);
    pole.sub(dirToTarget.clone().multiplyScalar(pole.dot(dirToTarget))); // component across the bend, not along it
    if (pole.lengthSq() < 1e-8) pole.set(0, 1, 0).sub(dirToTarget.clone().multiplyScalar(dirToTarget.y));
    pole.normalize();
    const bendAxis = new THREE.Vector3().crossVectors(dirToTarget, pole).normalize();
    const newMidDir = dirToTarget.clone().applyAxisAngle(bendAxis, angleA);
    const newMidPos = rootPos.clone().addScaledVector(newMidDir, chain.upperLen);
    const targetAtDist = rootPos.clone().addScaledVector(dirToTarget, dist);
    const newLowerDir = targetAtDist.sub(newMidPos).normalize();

    const rootParentWorldQ = chain.root.parent!.getWorldQuaternion(new THREE.Quaternion());
    const rootLocalDir = newMidDir.clone().applyQuaternion(rootParentWorldQ.clone().invert());
    chain.root.quaternion.setFromUnitVectors(chain.restUpperDir, rootLocalDir);

    const rootWorldQNew = rootParentWorldQ.clone().multiply(chain.root.quaternion);
    const midLocalDir = newLowerDir.clone().applyQuaternion(rootWorldQNew.clone().invert());
    chain.mid.quaternion.setFromUnitVectors(chain.restLowerDir, midLocalDir);
    dirtyBones.add(chain.root.name);
    dirtyBones.add(chain.mid.name);
    pendingEditPushed = false;
  }

  // Undo history: a snapshot of every bone's transform, taken right before each change (a gizmo
  // drag, a reset, loading a saved pose), up to 40 deep. Ctrl+Z (or the button) steps back through it.
  const HISTORY_LIMIT = 40;
  type Snapshot = Record<string, BoneTransform>;
  const history: Snapshot[] = [];
  const historyCountEl = document.querySelector<HTMLSpanElement>('#historyCount')!;
  function snapshot(): Snapshot {
    const snap: Snapshot = {};
    for (const n of names) {
      const b = avatar.bone(n);
      if (!b) continue;
      snap[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
    }
    return snap;
  }
  function pushHistory() {
    history.push(snapshot());
    if (history.length > HISTORY_LIMIT) history.shift();
    historyCountEl.textContent = `${history.length}/${HISTORY_LIMIT}`;
  }
  function applySnapshot(snap: Snapshot) {
    for (const [n, t] of Object.entries(snap)) {
      const b = avatar.bone(n);
      if (!b) continue;
      b.quaternion.set(...t.quaternion);
      b.position.set(...t.position);
    }
  }
  function undo() {
    const snap = history.pop();
    if (!snap) return say('Nothing to undo.');
    applySnapshot(snap);
    historyCountEl.textContent = `${history.length}/${HISTORY_LIMIT}`;
    say('Undone.');
  }
  document.querySelector<HTMLButtonElement>('#undo')!.onclick = undo;
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    }
  });

  const gizmo = new TransformControls(avatar.camera, canvas);
  gizmo.setSize(0.7);
  gizmo.setMode('rotate'); // matches the "rotate" button's default "on" state in the HTML —
  // three.js's own default is 'translate', which was silently out of sync with the UI, so dragging
  // a joint moved its pivot through space (stretching the limb) instead of bending it.
  avatar.scene.add(gizmo.getHelper());
  // The orbit camera is always on (enableFreeCamera already moved it off the left button), but it
  // is switched off for the moment a gizmo drag is in progress, so a slightly diagonal drag on a
  // handle can never also spin the camera.
  gizmo.addEventListener('dragging-changed', (e) => {
    avatar.setOrbitEnabled(!e.value);
    if (e.value) pushHistory(); // starting a drag: remember where it started from
  });
  gizmo.addEventListener('objectChange', () => {
    if (ikChainKey) {
      solveTwoBoneIK(chains.get(ikChainKey)!, ikTarget.getWorldPosition(new THREE.Vector3()));
      return;
    }
    if (selected) {
      markers.get(selected)?.position.set(0, 0, 0); // stays put: it is parented to the bone itself
      dirtyBones.add(selected);
      pendingEditPushed = false;
    }
  });

  let selected: string | null = null;
  let ikMode = false;
  function select(name: string | null) {
    if (selected) markers.get(selected)!.material = markerMat;
    selected = name;
    ikChainKey = null;
    selectedEl.textContent = name ?? '(none)';
    for (const row of boneListEl.querySelectorAll<HTMLDivElement>('.boneRow')) row.classList.toggle('on', row.dataset.bone === name);
    if (name && ikMode && chains.has(name)) {
      markers.get(name)!.material = selectedMat;
      ikChainKey = name;
      ikTarget.position.copy(avatar.bone(name)!.getWorldPosition(new THREE.Vector3()));
      gizmo.attach(ikTarget);
      gizmo.setMode('translate');
    } else if (name) {
      if (ikMode) say(`IK only works from a hand or foot; "${name}" has no limb to solve. Rotating it directly instead.`);
      markers.get(name)!.material = selectedMat;
      gizmo.attach(avatar.bone(name)!);
    } else {
      gizmo.detach();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return say(`Click ignored: not the left button (button=${e.button}).`);
    if (gizmo.dragging) return say('Click ignored: a gizmo drag is already in progress.');
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const candidates = pickCandidatesAt(x, y);
    // Some joints sit exactly on top of each other in model space (e.g. tailBase/leftFluke/rightFluke
    // all start at the same hub point), so the closest one alone cannot tell them apart: clicking
    // again on the same cluster, while one of its members is already selected, cycles to the next.
    const CLUSTER_EPS = 3; // pixels
    const cluster = candidates.filter((c) => c.dist <= (candidates[0]?.dist ?? 0) + CLUSTER_EPS).map((c) => c.name);
    let hit = candidates[0]?.name ?? null;
    if (cluster.length > 1 && selected && cluster.includes(selected)) {
      hit = cluster[(cluster.indexOf(selected) + 1) % cluster.length];
    }
    const clusterNote = cluster.length > 1 ? ` (${cluster.length} joints share this spot: ${cluster.join(', ')} — click again to cycle)` : '';
    say(`Click at canvas (${Math.round(x)}, ${Math.round(y)}): ${hit ? `picked "${hit}"` : 'no joint within range'}.${clusterNote}`);
    select(hit);
  });

  for (const btn of modeButtons) {
    btn.onclick = () => {
      for (const b of modeButtons) b.classList.toggle('on', b === btn);
      const mode = btn.dataset.mode as 'rotate' | 'translate' | 'ik';
      ikMode = mode === 'ik';
      gizmo.setMode(ikMode ? 'translate' : mode);
      select(selected); // re-attach to the right target (a limb's IK handle vs. the bone itself)
    };
  }

  bgToggle.onchange = () => avatar.setSeatVisible(!bgToggle.checked);
  fixCameraToggle.onchange = () => {
    if (currentAnimation) currentAnimation.fixCamera = fixCameraToggle.checked;
  };
  smoothPathToggle.onchange = () => {
    if (currentAnimation) currentAnimation.smoothPath = smoothPathToggle.checked;
    sampleAt(scrubSeconds);
  };
  loopCheckbox.onchange = () => {
    if (currentAnimation) currentAnimation.loop = loopCheckbox.checked;
  };

  function applyCamera() {
    const d = camDistanceInput.value ? Number(camDistanceInput.value) : null;
    const l = camLookBelowInput.value ? Number(camLookBelowInput.value) : null;
    if (d !== null && l !== null) avatar.pullBack(1, d, l);
    else avatar.pullBack(0, 0, 0);
  }
  document.querySelector<HTMLButtonElement>('#applyCamera')!.onclick = applyCamera;

  document.querySelector<HTMLButtonElement>('#selectParent')!.onclick = () => {
    if (!selected) return say('Select a bone first.');
    const parentName = avatar.bone(selected)?.parent?.name;
    if (!parentName || !names.includes(parentName)) return say(`"${selected}" has no parent bone — it is the skeleton's root.`);
    select(parentName);
  };
  document.querySelector<HTMLButtonElement>('#resetSelected')!.onclick = () => {
    if (!selected) return say('Select a bone first.');
    pushHistory();
    avatar.resetBone(selected);
    dirtyBones.add(selected);
    pendingEditPushed = false;
  };
  document.querySelector<HTMLButtonElement>('#resetAll')!.onclick = () => {
    pushHistory();
    avatar.resetBone();
    for (const n of names) dirtyBones.add(n);
    pendingEditPushed = false;
    camDistanceInput.value = '';
    camLookBelowInput.value = '';
    applyCamera();
    say('All bones and the camera reset to rest.');
  };

  // --- New pose / new animation, and the single Save button that follows whichever is open. ---
  let currentAnimation: AnimationEntry | null = null;
  let scrubSeconds = 0;
  const selectedKeys = new Set<number>();
  let lastClickedKey: number | null = null;

  // A pose's saved camera is pinned explicitly (by clicking "Pin camera position"), not whatever
  // the live camera happens to be aimed at when Save is clicked — that let an idle orbit/zoom while
  // posing silently change the saved shot. "Jump to pinned camera" snaps back to it to check the
  // framing without losing the orbit you did to pose from another angle.
  let pinnedCamera: CameraFree | null = null;

  document.querySelector<HTMLButtonElement>('#pinCamera')!.onclick = () => {
    pinnedCamera = { ...avatar.cameraState() };
    say('Camera position pinned. Saving this pose will use it.');
  };
  document.querySelector<HTMLButtonElement>('#recallCamera')!.onclick = () => {
    if (!pinnedCamera) return say('No camera position pinned yet.');
    avatar.setCameraState(pinnedCamera.position, pinnedCamera.target);
    say('Camera jumped back to the pinned position.');
  };

  newPoseBtn.onclick = () => {
    currentAnimation = null;
    pinnedCamera = null;
    draftLabelEl.textContent = 'Editing: a one-off pose (not part of an animation).';
    pushHistory();
    avatar.resetBone();
    dirtyBones.clear();
    poseNameInput.value = '';
    animNameInput.value = '';
    poseNamePickerRow.style.display = 'none';
    selectedKeys.clear();
    renderAnimUI();
    say('New pose: rig reset to rest. Pose it, then Save.');
  };
  newAnimationBtn.onclick = () => {
    currentAnimation = { kind: 'animation', duration: 2, fixCamera: fixCameraToggle.checked, smoothPath: false, loop: false, keyframes: [] };
    draftLabelEl.textContent = 'Editing: a new animation (unsaved).';
    pinnedCamera = null; // a pin from an earlier, unrelated pose/animation must not leak into this one
    pushHistory();
    avatar.resetBone();
    dirtyBones.clear();
    animNameInput.value = '';
    poseNamePickerRow.style.display = 'none';
    animDurationInput.value = '2';
    smoothPathToggle.checked = false;
    loopCheckbox.checked = false;
    scrubSeconds = 0;
    selectedKeys.clear();
    renderAnimUI();
    say('New animation (2s default). Pose the start, then "Set key at playhead".');
  };

  // Saving a pose and saving an animation are kept as two separate, always-available actions —
  // neither is inferred from whether an animation happens to be open — so posing a frame while an
  // animation is loaded can never silently overwrite a same-named pose with animation data (or
  // vice versa). See the "never overwrite named work" note: a kind-mismatch gets its own, louder
  // confirmation instead of the generic "already exists" one.
  function confirmOverwrite(name: string, newKind: 'pose' | 'animation'): boolean {
    const existing = posesCache[name];
    if (!existing) return true;
    if (existing.kind !== newKind) {
      return confirm(`"${name}" is currently saved as a ${existing.kind}. Saving here will REPLACE it with a ${newKind} instead, and the old ${existing.kind} data is gone for good. Continue?`);
    }
    return confirm(`"${name}" already exists. Overwrite it?`);
  }

  async function postPose(name: string, body: Record<string, unknown>, kindLabel: string) {
    const res = await fetch(`/api/poses/${characterId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) return say(`Save failed: ${(await res.json().catch(() => ({})))?.log ?? res.statusText}`);
    say(`Saved "${name}" as ${kindLabel}.`);
    await refreshLoadList(name);
  }

  document.querySelector<HTMLButtonElement>('#savePose')!.onclick = async () => {
    const name = poseNameInput.value.trim();
    if (!name) {
      showPoseNamePicker();
      return say('Name blank — pick an existing pose above to rename/overwrite, or type a new name, then click Save pose again.');
    }
    if (!confirmOverwrite(name, 'pose')) return say('Save cancelled.');
    const overlay: OverlayRef | undefined = currentOverlayRef ?? undefined;
    const boneOverrides: PoseEntry['boneOverrides'] = {};
    for (const n of names) {
      const b = avatar.bone(n);
      if (!b) continue;
      boneOverrides[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
    }
    const d = camDistanceInput.value ? Number(camDistanceInput.value) : null;
    const l = camLookBelowInput.value ? Number(camLookBelowInput.value) : null;
    const camera = d !== null && l !== null ? { distance: d, lookBelow: l } : undefined;
    // Prefer an explicitly pinned camera; fall back to wherever the live camera is if nothing was pinned.
    const cameraFree = fixCameraToggle.checked ? undefined : (pinnedCamera ?? { ...avatar.cameraState() });
    const body = { name, title: name, kind: 'pose', boneOverrides, camera, cameraFree, fixCamera: fixCameraToggle.checked, hideSeat: bgToggle.checked, overlay };
    await postPose(name, body, 'a pose (current frame)');
  };

  document.querySelector<HTMLButtonElement>('#saveAnimation')!.onclick = async () => {
    if (!currentAnimation) return say('No animation open — click "New animation" first, or load one.');
    const name = animNameInput.value.trim();
    if (!name) return say('Name the animation first (left field).');
    if (!confirmOverwrite(name, 'animation')) return say('Save cancelled.');
    const overlay: OverlayRef | undefined = currentOverlayRef ?? undefined;
    currentAnimation.duration = Number(animDurationInput.value) || 2;
    currentAnimation.fixCamera = fixCameraToggle.checked;
    currentAnimation.hideSeat = bgToggle.checked;
    currentAnimation.smoothPath = smoothPathToggle.checked;
    currentAnimation.loop = loopCheckbox.checked;
    const body = { name, title: name, kind: 'animation', duration: currentAnimation.duration, fixCamera: currentAnimation.fixCamera, hideSeat: currentAnimation.hideSeat, smoothPath: currentAnimation.smoothPath, loop: currentAnimation.loop, overlay, keyframes: currentAnimation.keyframes };
    await postPose(name, body, 'an animation');
  };

  document.querySelector<HTMLButtonElement>('#deletePose')!.onclick = async () => {
    const name = loadSelect.value;
    if (!name) return say('Pick a saved pose to delete first.');
    await fetch(`/api/poses/${characterId}/${encodeURIComponent(name)}`, { method: 'DELETE' });
    if (poseNameInput.value === name) poseNameInput.value = '';
    if (animNameInput.value === name) animNameInput.value = '';
    say(`Deleted "${name}".`);
    await refreshLoadList();
  };

  function applyPoseBones(entry: PoseEntry) {
    avatar.resetBone();
    for (const [n, t] of Object.entries(entry.boneOverrides)) {
      const b = avatar.bone(n);
      if (b) {
        b.quaternion.set(...t.quaternion);
        b.position.set(...t.position);
      }
    }
  }

  // "Add pose" button: adds whatever pose is currently selected in Load as a new keyframe at the
  // playhead of the currently open animation (merging into the keyframe already there, if any) —
  // separate from the Load dropdown itself, which only ever loads/previews (see loadSelect.onchange
  // below). Keeping these as two distinct actions means picking a pose to look at never silently
  // commits it into the animation, and committing one never requires giving up previewing it first.
  document.querySelector<HTMLButtonElement>('#addPoseKeyframe')!.onclick = () => {
    if (!currentAnimation) return say('No animation open — "New animation" above, or Load one, first.');
    const name = loadSelect.value;
    if (!name) return say('Select a pose in Load first.');
    const entry = posesCache[name];
    if (!entry || entry.kind === 'animation') return say('Select a pose (not an animation) in Load first.');
    pushHistory();
    const at = scrubSeconds;
    const existing = currentAnimation.keyframes.find((k) => Math.abs(k.at - at) < 0.01);
    const kf: Keyframe = existing ?? { at, boneOverrides: {} };
    // Copy each bone's transform, not just a reference to it — the same saved pose is often added
    // at two different times (bookending a loop), and a plain Object.assign would leave both
    // keyframes pointing at the exact same per-bone objects (from posesCache), so editing one via
    // the gizmo + "Save keyframe" would silently edit the other too, for any bone not re-saved.
    for (const [n, t] of Object.entries(entry.boneOverrides)) {
      kf.boneOverrides[n] = { quaternion: [t.quaternion[0], t.quaternion[1], t.quaternion[2], t.quaternion[3]], position: [t.position[0], t.position[1], t.position[2]] };
    }
    kf.sourcePoseName = name;
    if (entry.hideSeat !== undefined) kf.hideSeat = entry.hideSeat;
    if (!currentAnimation.fixCamera) {
      if (entry.cameraFree) kf.cameraFree = { position: [entry.cameraFree.position[0], entry.cameraFree.position[1], entry.cameraFree.position[2]], target: [entry.cameraFree.target[0], entry.cameraFree.target[1], entry.cameraFree.target[2]] };
      else if (entry.camera) kf.camera = { ...entry.camera };
    }
    if (!existing) {
      currentAnimation.keyframes.push(kf);
      currentAnimation.keyframes.sort((a, b) => a.at - b.at);
    }
    dirtyBones.clear();
    sampleAt(scrubSeconds);
    renderAnimUI();
    say(`Added "${name}" as a keyframe at ${at.toFixed(2)}s (${Object.keys(entry.boneOverrides).length} bones).`);
  };

  loadSelect.onchange = () => {
    const name = loadSelect.value;
    if (!name) return;
    const entry = posesCache[name];
    if (!entry) return;
    pushHistory();

    if (entry.kind === 'animation') {
      currentAnimation = entry;
      draftLabelEl.textContent = `Editing animation "${name}".`;
      animDurationInput.value = String(entry.duration);
      fixCameraToggle.checked = !!entry.fixCamera;
      bgToggle.checked = !!entry.hideSeat;
      avatar.setSeatVisible(!entry.hideSeat);
      smoothPathToggle.checked = !!entry.smoothPath;
      loopCheckbox.checked = !!entry.loop;
      pinnedCamera = null; // a pin from an earlier, unrelated pose/animation must not leak into this one
      selectedKeys.clear();
      scrubSeconds = 0;
      animNameInput.value = name;
      sampleAt(0);
      renderAnimUI();
      say(`Loaded animation "${name}" (${entry.keyframes.length} keys).${applyOverlayRef(entry.overlay)}`);
      return;
    }

    // A plain pose: preview it on the rig (whether or not an animation is open). Use "Add pose"
    // to commit it into the open animation as a keyframe once you like what you see.
    applyPoseBones(entry);
    dirtyBones.clear();
    for (const n of Object.keys(entry.boneOverrides)) dirtyBones.add(n);
    pendingEditPushed = false;
    poseNameInput.value = name;
    camDistanceInput.value = entry.camera ? String(entry.camera.distance) : '';
    camLookBelowInput.value = entry.camera ? String(entry.camera.lookBelow) : '';
    pinnedCamera = entry.cameraFree ?? null;
    fixCameraToggle.checked = !!entry.fixCamera;
    if (!fixCameraToggle.checked) {
      if (entry.cameraFree) avatar.setCameraState(entry.cameraFree.position, entry.cameraFree.target);
      else applyCamera();
    }
    bgToggle.checked = !!entry.hideSeat;
    avatar.setSeatVisible(!entry.hideSeat);
    say(`Loaded "${name}".${applyOverlayRef(entry.overlay)}`);
  };

  // --- Animation playback: sparse per-bone interpolation, a time graph with multi-select, and
  // onion-skin ghosting of nearby frames. ---
  /** Shapes a 0..1 transition by the outgoing keyframe's `ease` ([-1, 1]): 0 (every keyframe that
   * has never been dragged off-center) is plain linear, negative pulls it toward ease-in (t^n,
   * slow start), positive toward ease-out (1-(1-t)^n, slow finish) — stronger the further from 0. */
  function easeCurve(t: number, ease: number | undefined): number {
    const k = THREE.MathUtils.clamp(ease ?? 0, -1, 1);
    if (Math.abs(k) < 1e-3) return t;
    const power = 1 + Math.abs(k) * 3; // 1 (linear) .. 4 (strong ease)
    return k > 0 ? 1 - (1 - t) ** power : t ** power;
  }
  // A keyframe diamond's vertical position in the timeline doubles as its `ease` value: centered
  // (ease 0) by default, dragged up toward ease-out (+1), down toward ease-in (-1).
  const EASE_MARGIN_PX = 8; // keeps the diamond's center off the track's top/bottom edge
  function easeToTopPx(ease: number | undefined, trackHeightPx: number): number {
    const usable = trackHeightPx / 2 - EASE_MARGIN_PX;
    return trackHeightPx / 2 - THREE.MathUtils.clamp(ease ?? 0, -1, 1) * usable;
  }
  function topPxToEase(topPx: number, trackHeightPx: number): number {
    const usable = trackHeightPx / 2 - EASE_MARGIN_PX;
    return THREE.MathUtils.clamp((trackHeightPx / 2 - topPx) / usable, -1, 1);
  }
  let playing = false;
  let playStartMs = 0;

  function animDuration(): number {
    return Math.max(0.1, Number(animDurationInput.value) || currentAnimation?.duration || 2);
  }

  /** Uniform Catmull-Rom: a curve through p1 and p2 (t in [0,1]) whose direction at each of them
   * follows the chord to its OTHER neighbor (p0/p3) — the standard way to turn a bare sequence of
   * positions into a smooth arcing path without any authored tangent/handle data. p0/p3 are the
   * previous/next keyframe's position in the same (sparse, per-bone) track, or a duplicate of
   * p1/p2 at the start/end of it (the usual boundary rule — no third point to take a direction from). */
  function catmullRomPoint(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number): THREE.Vector3 {
    const t2 = t * t;
    const t3 = t2 * t;
    const v = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return new THREE.Vector3(v(p0.x, p1.x, p2.x, p3.x), v(p0.y, p1.y, p2.y, p3.y), v(p0.z, p1.z, p2.z, p3.z));
  }

  /** This bone's value at time t, interpolated between the nearest keyframes either side that
   * mention it; null if no keyframe ever mentions it (leave it wherever it already is). Position
   * follows a straight line between them normally, or — with "curved bone path" on — a Catmull-Rom
   * curve shaped by the keyframes on either side of that pair too, for a smoother arc through 3+
   * keyframes instead of a corner at each one. Rotation always slerps directly between the pair:
   * it already follows its own shortest-path arc, with no straight-line corner to smooth out. */
  function valueForBoneAt(name: string, t: number): BoneTransform | null {
    if (!currentAnimation) return null;
    const keys = currentAnimation.keyframes.filter((k) => name in k.boneOverrides);
    if (keys.length === 0) return null; // keyframes is already kept sorted by `at`
    let beforeIdx = -1;
    for (let i = 0; i < keys.length; i++) if (keys[i].at <= t) beforeIdx = i;
    if (beforeIdx === -1) return keys[0].boneOverrides[name];
    // A looping animation wraps the last keyframe straight into the first one (at the animation's
    // `duration`, not whatever time the first keyframe is stored at) instead of holding — so a loop
    // no longer needs an explicit closing keyframe that just duplicates the opening one.
    const loopWrap = currentAnimation.loop && keys.length > 1 && beforeIdx === keys.length - 1;
    if (beforeIdx === keys.length - 1 && !loopWrap) return keys[beforeIdx].boneOverrides[name];
    const before = keys[beforeIdx];
    const after = loopWrap ? keys[0] : keys[beforeIdx + 1];
    const afterAt = loopWrap ? animDuration() : after.at;
    if (afterAt <= before.at) return before.boneOverrides[name];
    const localT = easeCurve(THREE.MathUtils.clamp((t - before.at) / (afterAt - before.at), 0, 1), before.ease);
    const a = before.boneOverrides[name];
    const b = after.boneOverrides[name];
    const q = new THREE.Quaternion(...a.quaternion).slerp(new THREE.Quaternion(...b.quaternion), localT);
    let p: THREE.Vector3;
    if (currentAnimation.smoothPath) {
      const prev = keys[beforeIdx - 1] ?? before;
      const next = loopWrap ? (keys[1] ?? after) : (keys[beforeIdx + 2] ?? after);
      p = catmullRomPoint(new THREE.Vector3(...prev.boneOverrides[name].position), new THREE.Vector3(...a.position), new THREE.Vector3(...b.position), new THREE.Vector3(...next.boneOverrides[name].position), localT);
    } else {
      p = new THREE.Vector3(...a.position).lerp(new THREE.Vector3(...b.position), localT);
    }
    return { quaternion: [q.x, q.y, q.z, q.w], position: [p.x, p.y, p.z] };
  }

  /** The camera's value at time t, treated as its own sparse track exactly like a bone: held
   * steady before the first keyframe that sets it and after the last, lerped between whichever
   * two keyframes either side of t do set it. */
  function cameraValueAt(t: number): CameraFree | null {
    if (!currentAnimation) return null;
    let before: Keyframe | null = null;
    let after: Keyframe | null = null;
    for (const k of currentAnimation.keyframes) {
      if (!k.cameraFree) continue;
      if (k.at <= t && (!before || k.at > before.at)) before = k;
      if (k.at >= t && (!after || k.at < after.at)) after = k;
    }
    if (!before && !after) return null;
    if (!before) return after!.cameraFree!;
    if (!after || after.at <= before.at) return before.cameraFree!;
    const localT = easeCurve(THREE.MathUtils.clamp((t - before.at) / (after.at - before.at), 0, 1), before.ease);
    const p = new THREE.Vector3(...before.cameraFree!.position).lerp(new THREE.Vector3(...after.cameraFree!.position), localT);
    const tg = new THREE.Vector3(...before.cameraFree!.target).lerp(new THREE.Vector3(...after.cameraFree!.target), localT);
    return { position: [p.x, p.y, p.z], target: [tg.x, tg.y, tg.z] };
  }

  function sampleAt(t: number, moveCamera = true) {
    if (!currentAnimation) return;
    // moveCamera is also, in effect, "this is the real playhead position, not a ghost-onion-skin
    // probe" (updateGhosts calls this with it false for nearby frames, then restores the live pose
    // itself rather than re-sampling — so the video must ignore those calls too, or it ends up
    // stuck wherever the last ghost probe left it instead of following the actual playhead).
    // While actually playing, the video runs on its own native clock instead (see playBtn/loop) —
    // reseeking a compressed video to an arbitrary time on every single animation frame (~60/sec)
    // is exactly what made playback stutter so badly.
    if (moveCamera && !playing && overlayIsVideo && overlayVideo.duration > 0 && isFinite(overlayVideo.duration)) {
      if (!overlayVideo.paused) overlayVideo.pause();
      overlayVideo.currentTime = Math.min(t, overlayVideo.duration);
    }
    for (const n of names) {
      const v = valueForBoneAt(n, t);
      if (!v) continue;
      const b = avatar.bone(n);
      if (!b) continue;
      b.quaternion.set(...v.quaternion);
      b.position.set(...v.position);
    }
    if (moveCamera && !currentAnimation.fixCamera && !fixCameraToggle.checked) {
      const cam = cameraValueAt(t);
      if (cam) avatar.setCameraState(cam.position, cam.target);
    }
  }

  function updateScrubUI() {
    const dur = currentAnimation ? animDuration() : 0;
    scrubInput.max = String(Math.max(1, Math.round(dur * 100)));
    scrubInput.value = String(Math.round(scrubSeconds * 100));
    timeReadoutEl.textContent = `${scrubSeconds.toFixed(2)}s / ${dur.toFixed(2)}s`;
    playheadEl.style.left = dur > 0 ? `${(scrubSeconds / dur) * 100}%` : '0%';
  }

  function updateKeyInfo() {
    keyInfoEl.innerHTML = '';
    if (!currentAnimation || selectedKeys.size === 0) {
      keyInfoEl.textContent = 'No key selected.';
      return;
    }
    if (selectedKeys.size === 1) {
      const i = [...selectedKeys][0];
      const kf = currentAnimation.keyframes[i];
      // This keyframe came from a saved pose (dropped in via Load): put that pose's name in the
      // Save pose field, so Save pose resaves that same pose instead of needing it retyped.
      poseNameInput.value = kf.sourcePoseName ?? '';
      const timeInput = document.createElement('input');
      timeInput.type = 'number';
      timeInput.step = '0.05';
      timeInput.min = '0';
      timeInput.style.width = '60px';
      timeInput.value = kf.at.toFixed(2);
      timeInput.onchange = () => {
        kf.at = Math.max(0, Number(timeInput.value) || 0);
        currentAnimation!.keyframes.sort((a, b) => a.at - b.at);
        selectedKeys.clear();
        selectedKeys.add(currentAnimation!.keyframes.indexOf(kf));
        renderAnimUI();
      };
      const label = document.createElement('span');
      label.textContent = ' s';
      const easeInput = document.createElement('input');
      easeInput.type = 'number';
      easeInput.step = '0.05';
      easeInput.min = '-1';
      easeInput.max = '1';
      easeInput.style.width = '55px';
      easeInput.style.marginLeft = '6px';
      easeInput.title = 'Ease out of this keyframe: negative = ease-in (slow start), positive = ease-out (slow finish), 0 = linear. Same as dragging the diamond up/down.';
      easeInput.value = (kf.ease ?? 0).toFixed(2);
      easeInput.onchange = () => {
        kf.ease = THREE.MathUtils.clamp(Number(easeInput.value) || 0, -1, 1);
        renderAnimUI();
      };
      const easeLabel = document.createElement('span');
      easeLabel.textContent = ' ease';
      const saveBtn = document.createElement('button');
      saveBtn.textContent = 'Save keyframe';
      saveBtn.style.marginLeft = '6px';
      saveBtn.onclick = () => {
        if (dirtyBones.size === 0) return say('Nothing edited since the last change — move some bones first.');
        for (const n of dirtyBones) {
          const b = avatar.bone(n);
          if (!b) continue;
          kf.boneOverrides[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
        }
        if (!currentAnimation!.fixCamera) kf.cameraFree = { ...avatar.cameraState() };
        say(`Updated keyframe at ${kf.at.toFixed(2)}s (${dirtyBones.size} bone(s)).`);
        dirtyBones.clear();
        renderAnimUI();
      };
      keyInfoEl.append(timeInput, label, easeInput, easeLabel, saveBtn);
    } else {
      keyInfoEl.textContent = `${selectedKeys.size} keys selected.`;
    }
  }

  const timeGraphEmptyEl = document.querySelector<HTMLDivElement>('#timeGraphEmpty')!;
  function renderAnimUI() {
    timeGraphEl.querySelectorAll('.key').forEach((el) => el.remove());
    if (!currentAnimation) {
      animLabelEl.textContent = 'No animation open — "New animation" above, or Load one.';
      timeGraphEmptyEl.style.display = 'flex';
      timeGraphEmptyEl.textContent = '(open or start an animation first)';
      updateKeyInfo();
      updateScrubUI();
      return;
    }
    animLabelEl.textContent = `Editing animation (${currentAnimation.keyframes.length} key${currentAnimation.keyframes.length === 1 ? '' : 's'}).`;
    timeGraphEmptyEl.style.display = currentAnimation.keyframes.length === 0 ? 'flex' : 'none';
    timeGraphEmptyEl.textContent = '(no keyframes yet — pose him and "Set key at playhead", or Load a pose in)';
    const dur = animDuration();
    const trackHeightPx = timeGraphEl.clientHeight;
    currentAnimation.keyframes.forEach((kf, i) => {
      const el = document.createElement('div');
      el.className = 'key' + (selectedKeys.has(i) ? ' on' : '');
      el.style.left = `${(kf.at / dur) * 100}%`;
      el.style.top = `${easeToTopPx(kf.ease, trackHeightPx)}px`;
      el.title = `${kf.at.toFixed(2)}s, ease ${(kf.ease ?? 0).toFixed(2)} — ${Object.keys(kf.boneOverrides).length} bone(s). Drag to move in time (left/right) or ease (up/down).`;

      // A plain click selects (with shift/ctrl for range/toggle, as before); dragging past a small
      // threshold instead moves the keyframe in time (left/right) and reshapes its ease (up/down) —
      // distinguished on pointerup so a click still works exactly as it did before dragging existed.
      el.onpointerdown = (downEv) => {
        downEv.stopPropagation();
        if (downEv.button !== 0) return;
        el.setPointerCapture(downEv.pointerId);
        const rect = timeGraphEl.getBoundingClientRect();
        const startX = downEv.clientX;
        const startY = downEv.clientY;
        const startAt = kf.at;
        const startEase = kf.ease ?? 0;
        let moved = false;
        const DRAG_THRESHOLD_PX = 4;

        const onMove = (moveEv: PointerEvent) => {
          const dx = moveEv.clientX - startX;
          const dy = moveEv.clientY - startY;
          if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
          moved = true;
          const d = animDuration();
          kf.at = THREE.MathUtils.clamp(startAt + (dx / rect.width) * d, 0, d);
          kf.ease = topPxToEase(easeToTopPx(startEase, rect.height) + dy, rect.height);
          el.style.left = `${(kf.at / d) * 100}%`;
          el.style.top = `${easeToTopPx(kf.ease, rect.height)}px`;
          el.title = `${kf.at.toFixed(2)}s, ease ${kf.ease.toFixed(2)} — ${Object.keys(kf.boneOverrides).length} bone(s).`;
          scrubSeconds = kf.at;
          sampleAt(scrubSeconds);
          updateScrubUI();
        };
        const onUp = (upEv: PointerEvent) => {
          el.releasePointerCapture(upEv.pointerId);
          el.removeEventListener('pointermove', onMove);
          el.removeEventListener('pointerup', onUp);
          if (moved) {
            currentAnimation!.keyframes.sort((a, b) => a.at - b.at);
            const newIndex = currentAnimation!.keyframes.indexOf(kf);
            selectedKeys.clear();
            selectedKeys.add(newIndex);
            lastClickedKey = newIndex;
            renderAnimUI();
            say(`Moved keyframe to ${kf.at.toFixed(2)}s, ease ${(kf.ease ?? 0).toFixed(2)}.`);
            return;
          }
          if (upEv.shiftKey && lastClickedKey !== null) {
            const [lo, hi] = [lastClickedKey, i].sort((a, b) => a - b);
            for (let j = lo; j <= hi; j++) selectedKeys.add(j);
          } else if (upEv.ctrlKey || upEv.metaKey) {
            if (selectedKeys.has(i)) selectedKeys.delete(i);
            else selectedKeys.add(i);
            lastClickedKey = i;
          } else {
            selectedKeys.clear();
            selectedKeys.add(i);
            lastClickedKey = i;
          }
          protectUnsavedEdit();
          scrubSeconds = kf.at;
          sampleAt(scrubSeconds);
          renderAnimUI();
        };
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
      };
      timeGraphEl.append(el);
    });
    updateKeyInfo();
    updateScrubUI();
  }

  // A click on empty track seeks there (key markers stopPropagation their own clicks, so this
  // never fires for those).
  timeGraphEl.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).classList.contains('key')) return; // handled by the key's own onclick
    if (!currentAnimation) return;
    const rect = timeGraphEl.getBoundingClientRect();
    const frac = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0, 1);
    protectUnsavedEdit();
    scrubSeconds = frac * animDuration();
    selectedKeys.clear();
    sampleAt(scrubSeconds);
    renderAnimUI();
  });

  setKeyBtn.onclick = () => {
    if (!currentAnimation) return say('Start a new animation first (or Load one).');
    if (dirtyBones.size === 0) return say('Nothing edited since the last key — move some bones first.');
    const at = scrubSeconds;
    const boneOverrides: Record<string, BoneTransform> = {};
    for (const n of dirtyBones) {
      const b = avatar.bone(n);
      if (!b) continue;
      boneOverrides[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
    }
    const existing = currentAnimation.keyframes.find((k) => Math.abs(k.at - at) < 0.01);
    if (existing) {
      Object.assign(existing.boneOverrides, boneOverrides);
    } else {
      const kf: Keyframe = { at, boneOverrides };
      if (!currentAnimation.fixCamera) kf.cameraFree = { ...avatar.cameraState() };
      currentAnimation.keyframes.push(kf);
      currentAnimation.keyframes.sort((a, b) => a.at - b.at);
    }
    say(`Key set at ${at.toFixed(2)}s (${Object.keys(boneOverrides).length} bone(s)).`);
    dirtyBones.clear();
    renderAnimUI();
  };

  deleteKeysBtn.onclick = () => {
    if (!currentAnimation || selectedKeys.size === 0) return say('Select a key first.');
    const toDelete = [...selectedKeys].sort((a, b) => b - a);
    for (const i of toDelete) currentAnimation.keyframes.splice(i, 1);
    say(`Deleted ${toDelete.length} key(s).`);
    selectedKeys.clear();
    renderAnimUI();
  };

  playBtn.onclick = () => {
    if (!currentAnimation || currentAnimation.keyframes.length < 2) return say('Add at least two keys to play an animation.');
    protectUnsavedEdit();
    playStartMs = performance.now() - scrubSeconds * 1000;
    playing = true;
    // Seek once to where playback is starting from, then let the video run on its own clock in
    // step with real time (same as the animation's own playStartMs-based clock) — see sampleAt.
    if (overlayIsVideo && overlayVideo.duration > 0 && isFinite(overlayVideo.duration)) {
      overlayVideo.currentTime = Math.min(scrubSeconds, overlayVideo.duration);
      overlayVideo.play().catch(() => {});
    }
  };
  stopBtn.onclick = () => {
    playing = false;
    if (overlayIsVideo) overlayVideo.pause();
  };
  scrubInput.oninput = () => {
    playing = false;
    protectUnsavedEdit();
    scrubSeconds = Number(scrubInput.value) / 100;
    sampleAt(scrubSeconds);
    updateScrubUI();
  };
  animDurationInput.onchange = () => renderAnimUI();

  // Onion-skin ghosting: faint skeleton lines of nearby frames either side of the playhead, fading
  // out with distance, so the motion's arc is visible while scrubbing or posing a key. 16 fps to
  // match the gifts' rendered clips, a reduced set of "major" bones to keep it legible.
  const GHOST_RANGE = 5;
  const FRAME_SEC = 1 / 16;
  const GHOST_BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'];
  const GHOST_OFFSETS = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
  const ghostGroup = new THREE.Group();
  avatar.scene.add(ghostGroup);
  const ghostLines: THREE.Line[] = GHOST_OFFSETS.flatMap(() =>
    GHOST_BONES.map(() => {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthTest: false }));
      line.visible = false;
      ghostGroup.add(line);
      return line;
    }),
  );
  function updateGhosts(t: number) {
    const on = ghostingToggle.checked && !!currentAnimation && !gizmo.dragging;
    ghostGroup.visible = ghostingToggle.checked && !!currentAnimation;
    if (!on || !currentAnimation) return;
    // Ghosting works by temporarily re-posing the real rig at nearby frames and reading joint
    // positions off it, then putting it back. It must restore the pose EXACTLY as it was here
    // (including any not-yet-keyed gizmo edit), not re-sample it from keyframe data — that would
    // silently overwrite a live edit every single frame, before it could ever be seen or kept.
    const live: Record<string, BoneTransform> = {};
    for (const n of names) {
      const b = avatar.bone(n);
      if (b) live[n] = { quaternion: [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], position: [b.position.x, b.position.y, b.position.z] };
    }
    const dur = animDuration();
    let li = 0;
    for (const offset of GHOST_OFFSETS) {
      const ft = t + offset * FRAME_SEC;
      const inRange = ft >= 0 && ft <= dur;
      if (inRange) sampleAt(ft, false);
      for (const name of GHOST_BONES) {
        const line = ghostLines[li++];
        const b = inRange ? avatar.bone(name) : null;
        const p = b?.parent as THREE.Bone | undefined;
        if (inRange && b && p && p.isBone && GHOST_BONES.includes(p.name)) {
          const geom = line.geometry as THREE.BufferGeometry;
          geom.setFromPoints([p.getWorldPosition(new THREE.Vector3()), b.getWorldPosition(new THREE.Vector3())]);
          const fade = 1 - Math.abs(offset) / (GHOST_RANGE + 1);
          const mat = line.material as THREE.LineBasicMaterial;
          mat.color.setHSL(offset < 0 ? 0.58 : 0.08, 0.85, 0.6);
          mat.opacity = fade * 0.5;
          line.visible = true;
        } else {
          line.visible = false;
        }
      }
    }
    for (const [n, tr] of Object.entries(live)) {
      const b = avatar.bone(n);
      if (b) {
        b.quaternion.set(...tr.quaternion);
        b.position.set(...tr.position);
      }
    }
  }

  await refreshLoadList();
  renderAnimUI();

  // Debug hook for scripts/test-pick.mjs: projects a bone's current world position to canvas pixels.
  Object.assign(window, {
    __poseDebug: {
      markerScreen: markerScreenPos,
      names: () => names,
      boneQuat: (n: string) => {
        const b = avatar.bone(n);
        return b ? [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w] : null;
      },
      select,
      cameraState: () => avatar.cameraState(),
      hideEditorOverlay,
      setWash: (lights: { colour: [number, number, number]; side: number }[] | null) => avatar.setWash(lights),
      setWireframe: (mode: 0 | 1 | 2) => avatar.setWireframe(mode),
      // Frame-accurate capture: samples the currently loaded animation at an exact time (seconds),
      // bypassing real-time playback entirely, so a headless script can render one frame per call
      // instead of racing requestAnimationFrame's wall-clock timing.
      sampleAnimationAt: (t: number) => {
        playing = false;
        if (!currentAnimation) return false;
        scrubSeconds = t;
        sampleAt(t);
        return true;
      },
      scene: avatar.scene,
      camera: avatar.camera,
      // Re-aims the camera on wherever the head bone currently is (pullBack is anchored on the
      // head's world position), for capture scripts rendering a pose whose saved camera doesn't
      // actually reach the character (e.g. posed far from the origin).
      pullBackCapture: (distance: number, lookBelow: number) => avatar.pullBack(1, distance, lookBelow),
    },
    THREE,
  });

  function loop() {
    requestAnimationFrame(loop);
    if (playing && currentAnimation) {
      const dur = animDuration();
      scrubSeconds = (performance.now() - playStartMs) / 1000;
      if (scrubSeconds >= dur) {
        if (loopCheckbox.checked) {
          // Carry the overflow (whatever this tick ran past `dur` by) into the new cycle instead of
          // hard-resetting to exactly 0 — the closing keyframe (at === dur) is a byte-for-byte copy
          // of the opening one (so the sampler, which has no wraparound, still has something to
          // interpolate toward right up to `dur`), so snapping straight to 0 renders that same pose
          // a second time (first as "nearly there" at dur-ε, then again exactly at 0) — a one-frame
          // freeze right at the loop point. Keeping the leftover time means the frame right after the
          // seam picks up exactly where the motion would have continued.
          const overflow = scrubSeconds - dur;
          playStartMs = performance.now() - overflow * 1000;
          scrubSeconds = overflow;
          // The animation just jumped back to ~0 mid-stream; the video's own clock has no way to
          // know that; resync it here instead of waiting for sampleAt (which won't touch it while
          // playing — see there).
          if (overlayIsVideo && overlayVideo.duration > 0 && isFinite(overlayVideo.duration)) {
            overlayVideo.currentTime = 0;
            overlayVideo.play().catch(() => {});
          }
        } else {
          scrubSeconds = dur;
          playing = false;
        }
      }
      sampleAt(scrubSeconds);
      updateScrubUI();
    }
    if (currentAnimation) updateGhosts(scrubSeconds);
    avatar.render();
  }
  loop();
}

main().catch((err) => say(`Failed to start: ${String(err)}`));
