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
 * There are three lead-ins (LEADS), shared between the gifts (GIFT_LEAD says which gift uses which):
 *   recoil  yanked back in the seat, mouth open, arms flung up
 *   brace   pressed back, shoulders up, teeth gritted, eyes shut, hands on the armrests
 *   drift   head tilted, puzzled, arms drifting up and out
 *
 * The clips are in public/clips/ and are played by clips.ts; GIFT_CLIP says which gift has one.
 * A gift with no clip yet plays its lead-in, holds the pose for a moment (SCENES.holdWithoutClip),
 * and lets him go back to the webcam.
 *
 * To make a start frame: open the stream view with ?scene=recoil (or brace, drift, or a gift's
 * name such as ?scene=galaxy) in the address. He is held in that pose for as long as the page is open.
 */
export const SCENES = {
  /** The longest a lead-in may take, seconds. Each sets its own, up to this. */
  longestLead: 0.5,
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
}

export type LeadName = 'recoil' | 'brace' | 'drift';

export interface Lead {
  /** What it looks like, in a few words. */
  title: string;
  /** Seconds it takes (never more than SCENES.longestLead). */
  seconds: number;
  pose: StartPose;
}

const unit = (v: Vec3): Vec3 => {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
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
};

/** Which lead-in each gift's scene starts with, by gift name in small letters. One scene per gift. */
export const GIFT_LEAD: Record<string, LeadName> = {
  galaxy: 'recoil',
  fireworks: 'recoil',
  'whale diving': 'drift',
  motorcycle: 'brace',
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
  galaxy: { file: 'galaxy.mp4', gift: 'Galaxy', thanks: { at: 1.5, y: 0.87 } },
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
const mirror = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];

/** The hand at the end of a raised arm: in line with the forearm, palm toward the camera. */
function hand(arm: ArmPose, open: boolean): HandPose {
  const forward = arm.lower;
  // The hand follows the forearm round, thumb side to the back.
  const side = unit([0, forward[2], -forward[1]]);
  const palm = unit([side[1] * forward[2] - side[2] * forward[1], side[2] * forward[0] - side[0] * forward[2], side[0] * forward[1] - side[1] * forward[0]]);
  const mix = (f: number, s: number, p: number): Vec3 => unit([forward[0] * f + side[0] * s + palm[0] * p, forward[1] * f + side[1] * s + palm[1] * p, forward[2] * f + side[2] * s + palm[2] * p]);
  const fingers = open
    ? [{ prox: mix(0.6, 0.8, 0.12), dist: mix(0.8, 0.6, 0.1) }, ...[0.2, 0.06, -0.08, -0.24].map((s) => ({ prox: mix(1, s, 0.04), dist: mix(1, s, 0.1) }))]
    : [{ prox: mix(0.35, 0.5, 0.8), dist: mix(-0.1, -0.5, 0.85) }, ...Array.from({ length: 4 }, () => ({ prox: mix(0.15, 0, 1), dist: mix(-1, 0, 0.25) }))];
  return { forward, side, fingers };
}
const mirrorHand = (h: HandPose): HandPose => ({ forward: mirror(h.forward), side: mirror(h.side), fingers: h.fingers.map((f) => ({ prox: mirror(f.prox), dist: mirror(f.dist) })) });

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

  function action(l: Lead, weight: number): SceneAction {
    const arm = l.pose.arm;
    const rightHand = arm ? hand(arm, l.pose.open ?? false) : null;
    return {
      weight,
      start: l.pose,
      rightArm: arm,
      leftArm: arm ? { upper: mirror(arm.upper), lower: mirror(arm.lower) } : null,
      rightHand,
      leftHand: rightHand ? mirrorHand(rightHand) : null,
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
      if (held) return action(lead, 1);
      age += dt;
      const seconds = Math.min(SCENES.longestLead, lead.seconds);
      if (clipGift && clips) {
        // In over the lead-in; then the clip, in place of him (he is held in the pose behind it);
        // then, as the clip fades away, he is let go.
        if (age < seconds) return action(lead, smooth(age / seconds));
        if (clip === 'waiting') {
          clip = 'playing';
          clips.play(clipGift, () => (clip = 'over'), sender);
        }
        if (clip === 'playing') return action(lead, 1);
        sinceClip += dt;
        if (sinceClip >= SCENES.letGo) {
          lead = null;
          return null;
        }
        return action(lead, smooth(1 - sinceClip / SCENES.letGo));
      }
      const end = seconds + SCENES.holdWithoutClip + SCENES.letGo;
      if (age >= end) {
        lead = null;
        return null;
      }
      // No clip: in over the lead-in, held, then let go.
      const weight = smooth(Math.min(1, age / seconds)) * smooth(Math.min(1, (end - age) / SCENES.letGo));
      return action(lead, weight);
    },
  };
}
