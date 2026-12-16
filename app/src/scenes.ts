import type { ArmPose, HandPose } from './rigAvatar';
import type { Vec3 } from './body';
import type { TorsoPose } from './torso';
import type { ClipInfo, ClipPlayer } from './clips';

/**
 * Video scenes: what the 1,000 coin and up gifts do. Each gift has one scene: a clip made in
 * Runway, played in the stream window in place of the live character.
 *
 * A scene starts in shot, with the live character: in up to half a second he is moved from
 * wherever the webcam has him into a set pose (a lead-in). That pose is the same every time, so a
 * picture of it is the start frame the clip was generated from, and the cut from the live
 * character to the clip is not seen.
 *
 *   gift arrives -> lead-in (live, up to 0.5 s) -> the clip -> back to live
 *
 * There are six lead-ins (LEADS), shared between the gifts (GIFT_LEAD says which gift uses which):
 *   recoil      yanked back in the seat, mouth open, arms flung up
 *   brace       pressed back, shoulders up, teeth gritted, eyes shut, hands on the armrests
 *   drift       head tilted, puzzled, arms drifting up and out
 *   walkoff     stands up, turns his back and steps away, reaching out with his left hand for
 *               something that is not there yet (a camera pull-back shows all of this one)
 *   motorcycle  an animation, not a single pose (see `keyframes` on Lead): flings both arms up
 *               and scrambles up out of his chair, which fades from shot as he goes. Built and
 *               saved in the pose editor (pose-editor.html) as "motorcycle_anim", loaded in by
 *               loadAnimatedLead at startup.
 *
 * The clips are in public/clips/ and are played by clips.ts; GIFT_CLIP says which gift has one.
 * A gift with no clip yet plays its lead-in, holds the pose for a moment (SCENES.holdWithoutClip),
 * and lets him go back to the webcam.
 *
 * To make a start frame: open the stream view with ?scene=recoil (or brace, drift, walkoff, or a
 * gift's name such as ?scene=galaxy) in the address. He is held in that pose for as long as the page is open.
 */
export const SCENES = {
  /** The longest a lead-in may take, seconds. Each sets its own, up to this. */
  longestLead: 0.8,
  /** For a gift with no clip: seconds the pose is held. For all: seconds to let go of it. */
  holdWithoutClip: 1.4,
  letGo: 0.4,
};

/** The pose a clip starts from. Angles in radians; directions are [to the picture's right, up, toward the camera]. */
export interface StartPose {
  /** Head: yaw, pitch, roll. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Jaw, 0 (shut) .. 1 (wide open). */
  jaw: number;
  /** Expression shapes, each 0..1. Any not named are 0. */
  shapes: Record<string, number>;
  torso: TorsoPose;
  /** His right arm (the left of the picture); the left arm is the same, mirrored. null = resting, hands below the picture. */
  arm: ArmPose | null;
  /** With `arm`: true = open hands, false = fists. */
  open?: boolean;
  /** With `arm`: which way the thumb side of his (right) hand points, overriding the default reaching grip. */
  handAxis?: Vec3;
  /** His left arm, when it is not just `arm` mirrored (e.g. reaching for something with one hand only). undefined = mirror `arm` as usual; null = resting even if `arm` is not. */
  leftArm?: ArmPose | null;
  /** With `leftArm`: as `open` / `handAxis`, for the left hand. */
  leftOpen?: boolean;
  leftHandAxis?: Vec3;
  /** Turns him (from the hips down) this many radians round from facing the camera, and steps him
   * this many model units along the new facing direction: for standing up and walking off, since
   * nothing poses the legs themselves. `forward` only shows while `camera` is not also following
   * his head (RigAvatar.pullBack re-centres on wherever his head now is, every frame, so a step
   * away from the chair is otherwise cancelled out by the camera keeping him framed the same). */
  stance?: { turn: number; forward: number };
  /** Pulls the stream camera back from its usual head-and-shoulders framing, to show more of him (RigAvatar.pullBack's `distance` / `lookBelow`). */
  camera?: { distance: number; lookBelow: number };
  /** Hides the flat seat/chair picture once this lead-in is more than half in (RigAvatar.setSeatVisible). For a pose made in the pose editor with "hide background" checked. */
  hideSeat?: boolean;
  /** A pose made in the pose editor (pose-editor.html), by bone name, blended in the same way as the rest of the lead-in (RigAvatar.applyBoneOverrides). Sits on top of `arm` / `torso` / etc: a bone named here follows this instead of them. */
  boneOverrides?: Record<string, { quaternion: [number, number, number, number]; position?: Vec3 }>;
  /** A free-orbited camera shot, exactly as framed in the pose editor (RigAvatar.cameraState/setCameraState) — used instead of `camera` when a lead animates (see `keyframes` on Lead), since a free shot does not fit the distance/lookBelow pullback model. */
  cameraFree?: { position: Vec3; target: Vec3 };
}

export type LeadName = 'recoil' | 'brace' | 'drift' | 'walkoff' | 'motorcycle';

/** One point in time within an animated lead-in, exactly as the pose editor (pose-editor.html)
 * saves an "animation" entry's keyframes: sparse (a bone/camera/hideSeat not mentioned holds
 * whatever the nearest earlier keyframe that does mention it left it at). */
export interface AnimKeyframe {
  at: number; // seconds
  boneOverrides: Record<string, { quaternion: [number, number, number, number]; position?: Vec3 }>;
  cameraFree?: { position: Vec3; target: Vec3 };
  hideSeat?: boolean;
}

export interface Lead {
  /** What it looks like, in a few words. */
  title: string;
  /** Seconds it takes (never more than SCENES.longestLead). */
  seconds: number;
  pose: StartPose;
  /** A lead-in built in the pose editor as an animation, not a single pose: while set, `pose`'s
   * `boneOverrides` / `cameraFree` / `hideSeat` are ignored, and resampled instead every frame from
   * these keyframes at the lead's current age (held at the last keyframe once age passes `seconds`,
   * so it freezes there for the rest of the lead-in exactly as the clip's start frame was captured).
   * Loaded at startup by `loadAnimatedLead` from the character's saved poses; absent until then. */
  keyframes?: AnimKeyframe[];
}

const unit = (v: Vec3): Vec3 => {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
};
const mirror = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];
const mirrorArm = (a: ArmPose): ArmPose => ({ upper: mirror(a.upper), lower: mirror(a.lower) });
/** Arm / hand direction vectors are world-space (RigAvatar's `aim()` resolves them against the
 * bone's current world-rotated parent), while `raised()` and friends are written as if he still
 * faces the camera. Rotating them by `stance.turn` round Y carries them to face however he now
 * does; 0 (no stance turn) leaves them exactly as given. */
const rotateY = (v: Vec3, rad: number): Vec3 => {
  const c = Math.cos(rad), s = Math.sin(rad);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

/**
 * An arm raised in front of him, for his right arm: `up` 0 = forearm level, reaching at the camera,
 * 1 = forearm upright, hand beside the head; `apart` 0 = hands close together, 1 = at the picture's edges.
 * This close to the camera the picture is very wide, so the elbows stay forward.
 */
function raised(up: number, apart: number): ArmPose {
  const inward = 0.72 - 0.42 * apart;
  return {
    upper: unit([-0.12 + 0.2 * inward, 0.3 * up - 0.15 * (1 - up), 0.9]),
    lower: unit([0.05 + 0.25 * inward, 0.95 * up + 0.2 * (1 - up), 0.28 + 0.6 * (1 - up)]),
  };
}

export const LEADS: Record<LeadName, Lead> = {
  recoil: {
    title: 'Yanked back in the seat, mouth open, arms flung up',
    seconds: 0.4,
    pose: {
      yaw: 0, pitch: -0.12, roll: 0.06, jaw: 0.75,
      shapes: { eyeWideLeft: 1, eyeWideRight: 1, browInnerUp: 1, browOuterUpLeft: 1, browOuterUpRight: 1, jawOpen: 0.6, mouthFunnel: 0.4 },
      torso: { lean: 0, bend: -0.25, twist: 0, shrugLeft: 0.22, shrugRight: 0.22 },
      arm: raised(0.55, 0.75), open: true,
    },
  },
  brace: {
    title: 'Pressed back, shoulders up, teeth gritted, eyes shut',
    seconds: 0.3,
    pose: {
      yaw: 0, pitch: -0.2, roll: 0, jaw: 0.1,
      shapes: { eyeSquintLeft: 1, eyeSquintRight: 1, browDownLeft: 0.8, browDownRight: 0.8, mouthStretchLeft: 1, mouthStretchRight: 1, mouthUpperUpLeft: 0.6, mouthUpperUpRight: 0.6, noseSneerLeft: 0.5, noseSneerRight: 0.5 },
      torso: { lean: 0, bend: -0.3, twist: 0, shrugLeft: 0.3, shrugRight: 0.3 },
      arm: null,
    },
  },
  drift: {
    title: 'Head tilted, puzzled, arms drifting up and out',
    seconds: 0.5,
    pose: {
      yaw: 0.1, pitch: 0.1, roll: -0.05, jaw: 0.2,
      shapes: { browInnerUp: 0.9, browOuterUpLeft: 0.7, browOuterUpRight: 0.7, eyeWideLeft: 0.5, eyeWideRight: 0.5, mouthPucker: 0.3 },
      torso: { lean: 0.05, bend: -0.08, twist: 0, shrugLeft: 0.15, shrugRight: 0.15 },
      arm: raised(0.7, 1), open: true,
    },
  },
  walkoff: {
    title: 'Stands up, turns his back and steps away, reaching out with his left hand',
    seconds: 0.4,
    pose: {
      yaw: 0, pitch: 0.05, roll: 0, jaw: 0,
      shapes: {},
      torso: { lean: 0, bend: 0.1, twist: 0, shrugLeft: 0.1, shrugRight: 0.05 },
      arm: null,
      // Mostly sideways (large x), a little up, only a little forward: reaching for something at
      // his side reads clearly from behind, where a reach into the screen's depth would foreshorten
      // away to almost nothing.
      leftArm: { upper: unit([-0.6, 0.1, 0.3]), lower: unit([-0.8, 0.3, 0.2]) }, leftOpen: true, leftHandAxis: mirror([1, 0, 0]),
      stance: { turn: Math.PI, forward: 0 },
      camera: { distance: 2.8, lookBelow: 0.95 },
    },
  },
  // Built in the pose editor as the "motorcycle_anim" animation (flings both arms up, scrambles
  // into a crouch, the chair fading out early on); its keyframes are loaded in by
  // loadAnimatedLead and drive this lead's pose/camera/hideSeat instead of anything below. Until
  // that loads (or for a character without it), this holds a neutral stand as a safe fallback.
  motorcycle: {
    title: 'Flings both arms up and scrambles up out of his chair (pose-editor animation)',
    seconds: 0.8,
    pose: {
      yaw: 0, pitch: 0, roll: 0, jaw: 0,
      shapes: {},
      torso: { lean: 0, bend: 0, twist: 0, shrugLeft: 0, shrugRight: 0 },
      arm: null,
    },
  },
};

/** Which lead-in each gift's scene starts with, by gift name in small letters. One scene per gift. */
export const GIFT_LEAD: Record<string, LeadName> = {
  galaxy: 'recoil',
  fireworks: 'recoil',
  'whale diving': 'drift',
  motorcycle: 'motorcycle',
  airplane: 'brace',
  'sports car': 'recoil',
  interstellar: 'brace',
  'rosa nebula': 'drift',
  rocket: 'brace',
  lion: 'recoil',
  universe: 'drift',
};

/** The clip each gift's scene plays, by gift name in small letters, and when and where the thank-you to its sender comes into it (clips.ts). A gift not here has no clip yet. */
export const GIFT_CLIP: Record<string, ClipInfo> = {
  // The words fly out after him through the rush and come to rest under him as the galaxy appears.
  galaxy: { file: 'galaxy.mp4', gift: 'Galaxy', thanks: { at: 1.5 }, hold: 3 },
  interstellar: { file: 'interstellar.mp4', gift: 'Interstellar', thanks: { at: 0.3 } },
  fireworks: { file: 'fireworks.mp4', gift: 'Fireworks', thanks: { at: 0.4 } },
  'whale diving': { file: 'whale-diving.mp4', gift: 'Whale Diving', thanks: { at: 2.5 } },
  motorcycle: { file: 'motorcycle.mp4', gift: 'Motorcycle', thanks: { at: 1.8 } },
  airplane: { file: 'airplane.mp4', gift: 'Airplane', thanks: { at: 4.3 } },
  'sports car': { file: 'sports-car.mp4', gift: 'Sports Car', thanks: { at: 4.0 } },
  'rosa nebula': { file: 'rosa-nebula.mp4', gift: 'Rosa Nebula', thanks: { at: 4.5 } },
  rocket: { file: 'rocket.mp4', gift: 'Rocket', thanks: { at: 2.0 } },
  lion: { file: 'lion.mp4', gift: 'Lion', thanks: { at: 4.0 } },
  // Stars come out one by one across the galaxy and join into the sender's name as a constellation.
  universe: { file: 'universe.mp4', gift: 'Universe', thanks: { at: 3.5 }, hold: 3 },
};

/** What a scene asks of the character this frame. */
export interface SceneAction {
  /** How much of the character is the scene's, 0 (all webcam) .. 1 (all the lead-in's pose): blend everything by this. */
  weight: number;
  start: StartPose;
  /** Both arms and hands in the pose; null where the arms rest. */
  rightArm: ArmPose | null;
  leftArm: ArmPose | null;
  rightHand: HandPose | null;
  leftHand: HandPose | null;
}

export interface Scenes {
  /** Starts a gift's scene, for the viewer who sent it (their name is shown over the clip). Returns false if the gift has none. */
  start(gift: string, sender?: string): boolean;
  /** Whether a gift has a scene. */
  has(gift: string): boolean;
  /** For making start frames: holds a lead-in's pose, named by lead-in or by gift, until told otherwise (null lets go). Returns false if there is none of that name. */
  hold(name: string | null): boolean;
  /** Once a frame. null when no scene is playing. */
  update(dt: number): SceneAction | null;
  /** The scene playing, for the read-out. */
  playing(): string;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The hand at the end of a raised arm: in line with the forearm, palm toward the camera.
 * `axis` overrides which way the thumb side points (unit vector); default follows the forearm
 * round. Used to turn a reaching/open hand into one wrapped round a handlebar. */
function hand(arm: ArmPose, open: boolean, axis?: Vec3): HandPose {
  const forward = arm.lower;
  // The hand follows the forearm round, thumb side to the back.
  const side = axis ?? unit([0, forward[2], -forward[1]]);
  const palm = unit([side[1] * forward[2] - side[2] * forward[1], side[2] * forward[0] - side[0] * forward[2], side[0] * forward[1] - side[1] * forward[0]]);
  const mix = (f: number, s: number, p: number): Vec3 => unit([forward[0] * f + side[0] * s + palm[0] * p, forward[1] * f + side[1] * s + palm[1] * p, forward[2] * f + side[2] * s + palm[2] * p]);
  const fingers = open
    ? [{ prox: mix(0.6, 0.8, 0.12), dist: mix(0.8, 0.6, 0.1) }, ...[0.2, 0.06, -0.08, -0.24].map((s) => ({ prox: mix(1, s, 0.04), dist: mix(1, s, 0.1) }))]
    : [{ prox: mix(0.35, 0.5, 0.8), dist: mix(-0.1, -0.5, 0.85) }, ...Array.from({ length: 4 }, () => ({ prox: mix(0.15, 0, 1), dist: mix(-1, 0, 0.25) }))];
  return { forward, side, fingers };
}
const mirrorHand = (h: HandPose): HandPose => ({ forward: mirror(h.forward), side: mirror(h.side), fingers: h.fingers.map((f) => ({ prox: mirror(f.prox), dist: mirror(f.dist) })) });
/** `hand()` assumes it is given a right arm; for a left arm pose given directly (not mirrored
 * from `arm`), mirror it to a right-equivalent, build the hand, then mirror the result back. */
const leftHandFor = (arm: ArmPose, open: boolean, axis?: Vec3): HandPose => mirrorHand(hand(mirrorArm(arm), open, axis ? mirror(axis) : undefined));

// --- Sampling an animated lead's keyframes at a point in time (mirrors pose-editor.ts's
// valueForBoneAt/cameraValueAt, in plain JS since scenes.ts carries no three.js dependency). ---
type Quat = [number, number, number, number];
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function slerpQ(a: Quat, b: Quat, t: number): Quat {
  let [ax, ay, az, aw] = a;
  let [bx, by, bz, bw] = b;
  let cosom = ax * bx + ay * by + az * bz + aw * bw;
  if (cosom < 0) {
    cosom = -cosom;
    bx = -bx; by = -by; bz = -bz; bw = -bw;
  }
  let scale0: number, scale1: number;
  if (1 - cosom > 1e-6) {
    const omega = Math.acos(cosom);
    const sinom = Math.sin(omega);
    scale0 = Math.sin((1 - t) * omega) / sinom;
    scale1 = Math.sin(t * omega) / sinom;
  } else {
    scale0 = 1 - t;
    scale1 = t;
  }
  return [ax * scale0 + bx * scale1, ay * scale0 + by * scale1, az * scale0 + bz * scale1, aw * scale0 + bw * scale1];
}
/** This bone's value at time t, interpolated between the nearest keyframes either side that
 * mention it (held steady outside that range); null if no keyframe ever mentions it. */
function boneAt(keyframes: AnimKeyframe[], name: string, t: number): { quaternion: Quat; position?: Vec3 } | null {
  let before: AnimKeyframe | null = null;
  let after: AnimKeyframe | null = null;
  for (const k of keyframes) {
    if (!(name in k.boneOverrides)) continue;
    if (k.at <= t && (!before || k.at > before.at)) before = k;
    if (k.at >= t && (!after || k.at < after.at)) after = k;
  }
  if (!before && !after) return null;
  if (!before) return after!.boneOverrides[name];
  if (!after || after.at <= before.at) return before.boneOverrides[name];
  const localT = smooth(Math.min(1, Math.max(0, (t - before.at) / (after.at - before.at))));
  const a = before.boneOverrides[name];
  const b = after.boneOverrides[name];
  return { quaternion: slerpQ(a.quaternion, b.quaternion, localT), position: a.position && b.position ? lerp3(a.position, b.position, localT) : (b.position ?? a.position) };
}
/** The free camera's value at time t, treated as its own sparse track exactly like a bone. */
function cameraFreeAt(keyframes: AnimKeyframe[], t: number): { position: Vec3; target: Vec3 } | null {
  let before: AnimKeyframe | null = null;
  let after: AnimKeyframe | null = null;
  for (const k of keyframes) {
    if (!k.cameraFree) continue;
    if (k.at <= t && (!before || k.at > before.at)) before = k;
    if (k.at >= t && (!after || k.at < after.at)) after = k;
  }
  if (!before && !after) return null;
  if (!before) return after!.cameraFree!;
  if (!after || after.at <= before.at) return before.cameraFree!;
  const localT = smooth(Math.min(1, Math.max(0, (t - before.at) / (after.at - before.at))));
  return { position: lerp3(before.cameraFree!.position, after.cameraFree!.position, localT), target: lerp3(before.cameraFree!.target, after.cameraFree!.target, localT) };
}
/** Sticky: true from whichever keyframe first sets it, onward (the chair fades out early and
 * never comes back for the rest of the lead-in). */
function hideSeatAt(keyframes: AnimKeyframe[], t: number): boolean {
  let result = false;
  for (const k of keyframes) {
    if (k.at > t) break;
    if (k.hideSeat !== undefined) result = k.hideSeat;
  }
  return result;
}

/** Loads the "motorcycle_anim" animation a character has saved in the pose editor (if any) and
 * wires it into LEADS.motorcycle, so the live lead-in plays through it instead of holding the
 * fallback neutral stand above. Call once at startup, before any gift can fire; safe to skip or
 * fail (a character without one just keeps the fallback). */
export async function loadAnimatedLead(url: string): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const data = (await res.json()) as Record<string, { kind?: string; duration?: number; keyframes?: AnimKeyframe[] }>;
    const anim = data['motorcycle_anim'];
    if (anim?.kind === 'animation' && anim.keyframes?.length) {
      LEADS.motorcycle.keyframes = anim.keyframes;
      LEADS.motorcycle.seconds = Math.min(SCENES.longestLead, anim.duration ?? LEADS.motorcycle.seconds);
    }
  } catch (err) {
    console.warn('motorcycle_anim lead-in animation did not load, using the fallback pose:', err);
  }
}

export function createScenes(clips?: ClipPlayer): Scenes {
  let lead: Lead | null = null;
  let label = '';
  let age = 0;
  let held = false;
  /** The gift whose clip this scene plays, if it has one; and how far that has got. */
  let clipGift: string | null = null;
  let clip: 'waiting' | 'playing' | 'over' = 'waiting';
  let sinceClip = 0;
  let sender = '';
  /** Scenes asked for while one was playing, in the order they came. */
  const waiting: { gift: string; from?: string }[] = [];

  function begin(gift: string, from?: string) {
    const name = GIFT_LEAD[gift];
    lead = LEADS[name];
    label = `${gift} (${name})`;
    age = 0;
    held = false;
    clipGift = clips?.has(gift) ? gift : null;
    sender = from ?? '';
    clip = 'waiting';
    sinceClip = 0;
  }

  function action(l: Lead, weight: number, age: number): SceneAction {
    let pose = l.pose;
    if (l.keyframes?.length) {
      // Resample the animation at the lead's current age, held at the last keyframe once age
      // passes `seconds` (the clip's hold/let-go phases freeze on the same final frame the start
      // frame was captured from). The first keyframe is always a full snapshot (every bone the
      // pose editor knows), so its keys are the set to sample.
      const t = Math.min(age, l.seconds);
      const boneOverrides: Record<string, { quaternion: [number, number, number, number]; position?: Vec3 }> = {};
      for (const name of Object.keys(l.keyframes[0].boneOverrides)) {
        const v = boneAt(l.keyframes, name, t);
        if (v) boneOverrides[name] = v;
      }
      pose = { ...l.pose, boneOverrides, cameraFree: cameraFreeAt(l.keyframes, t) ?? undefined, hideSeat: hideSeatAt(l.keyframes, t), camera: undefined };
    }
    const turn = pose.stance?.turn ?? 0;
    const toWorld = (v: Vec3): Vec3 => (turn ? rotateY(v, turn) : v);
    const armToWorld = (a: ArmPose): ArmPose => ({ upper: toWorld(a.upper), lower: toWorld(a.lower) });
    const handToWorld = (h: HandPose): HandPose => ({
      forward: toWorld(h.forward),
      side: toWorld(h.side),
      fingers: h.fingers.map((f) => ({ prox: toWorld(f.prox), dist: toWorld(f.dist) })),
    });
    // Built and mirrored body-relative (as if he still faced the camera), then carried to world
    // space last, so mirroring for chirality stays a simple left/right flip whatever he is turned to.
    const armBody = pose.arm;
    const rightHandBody = armBody ? hand(armBody, pose.open ?? false, pose.handAxis) : null;
    // leftArm undefined (the usual case): mirror the right side, as before. Given explicitly
    // (even as null): his own, independent of the right arm (e.g. reaching with one hand only).
    const leftArmBody = pose.leftArm !== undefined ? pose.leftArm : armBody ? mirrorArm(armBody) : null;
    const leftHandBody =
      pose.leftArm !== undefined
        ? leftArmBody
          ? leftHandFor(leftArmBody, pose.leftOpen ?? pose.open ?? false, pose.leftHandAxis)
          : null
        : rightHandBody
          ? mirrorHand(rightHandBody)
          : null;
    return {
      weight,
      start: pose,
      rightArm: armBody && (turn ? armToWorld(armBody) : armBody),
      leftArm: leftArmBody && (turn ? armToWorld(leftArmBody) : leftArmBody),
      rightHand: rightHandBody && (turn ? handToWorld(rightHandBody) : rightHandBody),
      leftHand: leftHandBody && (turn ? handToWorld(leftHandBody) : leftHandBody),
    };
  }

  return {
    has: (gift) => gift in GIFT_LEAD,
    start(gift, from) {
      if (!GIFT_LEAD[gift]) return false;
      // One at a time: while a scene is playing, the next waits its turn and plays straight after.
      if (lead && !held) waiting.push({ gift, from });
      else begin(gift, from);
      return true;
    },
    hold(name) {
      if (name === null) {
        lead = null;
        held = false;
        return true;
      }
      const key = name.toLowerCase().replace(/-/g, ' ');
      const which = (key in LEADS ? key : GIFT_LEAD[key]) as LeadName | undefined;
      if (!which) return false;
      lead = LEADS[which];
      label = `${which}, held`;
      held = true;
      return true;
    },
    playing: () => (lead ? label + (waiting.length ? `, ${waiting.length} waiting` : '') : ''),
    update(dt) {
      if (!lead && waiting.length) {
        const next = waiting.shift()!;
        begin(next.gift, next.from);
      }
      if (!lead) return null;
      // Held (for making a start frame, e.g. ?scene=motorcycle): the frame the clip actually
      // starts from, i.e. the lead's last keyframe for an animated one, same as every static lead.
      if (held) return action(lead, 1, lead.seconds);
      age += dt;
      const seconds = Math.min(SCENES.longestLead, lead.seconds);
      if (clipGift && clips) {
        // In over the lead-in; then the clip, in place of him (he is held in the pose behind it);
        // then, as the clip fades away, he is let go.
        if (age < seconds) return action(lead, smooth(age / seconds), age);
        if (clip === 'waiting') {
          clip = 'playing';
          clips.play(clipGift, () => (clip = 'over'), sender);
        }
        if (clip === 'playing') return action(lead, 1, age);
        sinceClip += dt;
        if (sinceClip >= SCENES.letGo) {
          lead = null;
          return null;
        }
        return action(lead, smooth(1 - sinceClip / SCENES.letGo), age);
      }
      const end = seconds + SCENES.holdWithoutClip + SCENES.letGo;
      if (age >= end) {
        lead = null;
        return null;
      }
      // No clip: in over the lead-in, held, then let go.
      const weight = smooth(Math.min(1, age / seconds)) * smooth(Math.min(1, (end - age) / SCENES.letGo));
      return action(lead, weight, age);
    },
  };
}
