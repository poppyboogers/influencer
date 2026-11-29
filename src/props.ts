import * as THREE from 'three';
import type { ArmPose, HandPose } from './rigAvatar';
import type { Vec3 } from './body';

/**
 * Gift props: things that fall into the picture and pile up. So far the 1-coin gifts Rose, GG,
 * TikTok, GOAT and Flame heart, which share one pile: every one of them counts toward the sweep.
 *
 *   - The bottom edge of the picture is the floor and its sides are walls, so the pile is built
 *     in the picture itself, in front of the character.
 *   - When the pile fills about a third of the picture's height (`fill`: a little under or over,
 *     picked for each pile), the character clears it away:
 *     the right arm smashes across the lower part of the picture, fist clenched, with a snarl,
 *     knocking the pile out in a couple of hard blows. The same happens when no prop has fallen for a while (`clearAfter`:
 *     up to a minute, picked for each pile),
 *     so a small pile does not sit there for the rest of the stream.
 *   - Only the right arm and hand are taken over, and they are blended in from wherever tracking
 *     has them and back out again. Everything else keeps following the webcam throughout.
 *   - No two sweeps are the same: each one is planned afresh (how far each swing goes, how long it
 *     takes, how high the hand rides), within `vary`.
 *
 * The props are drawn flat, straight onto the finished picture, after everything else. They do
 * not pass through the scene's lighting or the stream's webcam effects (fisheye, grain, glow,
 * colour split), so a rose looks the same whatever the character's look is.
 *
 * Where props overlap, a dearer gift is drawn over a cheaper one, and among gifts of the same
 * price the one that fell last is in front. Balloons are 1-coin gifts, so anything dearer is over them.
 *
 * All the numbers to tune are in PROPS.
 */
export const PROPS = {
  /** Radius of one rose, as a share of half the picture's height. Smaller = more roses to fill a third. */
  size: 0.06,
  /**
   * How much bigger a dearer gift lands: its radius is `size` times (1 + grow for every tenfold in
   * price). At 0.5: 5 coins is 1.35 times a Rose, 10 coins 1.5, 30 coins 1.74, 100 coins 2.
   * 0 = every gift the same size. (It was 0.9 until 28 November, when a 100-coin gift was 2.8 times a Rose: too big.)
   */
  grow: 0.5,
  /** How much larger the drawn rose is than the circle it collides with, so a pile looks dense. */
  drawn: 1.35,
  /** Roses lie at a fixed tilt of up to this many degrees either way. They do not turn as they move. */
  tilt: 20,
  /**
   * The pile is swept away when it fills this share of the picture's height: a new value is picked
   * between these two for each pile, so it is not always at the same height. A third, give or take a quarter.
   */
  fill: [0.25, 0.42] as [number, number],
  /**
   * Seconds with nothing new falling before whatever is lying there is cleared away: picked afresh
   * between these two for each pile. Never under the first, so a rose is not swept the moment it lands.
   */
  clearAfter: [15, 60] as [number, number],
  /** Never more than this many props in the picture. */
  most: 220,
  /** Downward pull, in half-picture-heights per second squared. */
  gravity: 7,
  /** Roses dropped per second when many arrive at once. */
  perSecond: 14,
  /** The shake when fists slam down: the camera jolts, and whatever is left of the pile jumps with it. */
  shake: {
    /** How far the picture moves at the hardest slam, as a share of half its height. */
    amount: 0.045,
    /** Seconds until it has died away, and how many times a second it rattles. */
    seconds: 0.55,
    rattle: 17,
    /** How high the props left lying are thrown by it: 0 = they stay put, 1 = a clear hop. */
    jump: 1,
  },
  confetti: {
    /** Pieces fired from each bottom corner each time the cannons go off, and the most in the picture at a time. */
    pieces: 60,
    most: 400,
    /** The size of a piece, as a share of half the picture's height. */
    size: 0.045,
    /** How fast they leave the cannon, slowest and fastest, in half-picture-heights per second. */
    speed: [2.0, 4.6] as [number, number],
    /** Their downward pull (far less than the props': they are paper) and how quickly the air slows them, per second. */
    gravity: 1.5,
    drag: 0.9,
    /** Their colours. No greens: the chroma key would cut them out. */
    colours: ['#ff2f48', '#ffd23a', '#3d7bff', '#ff4fa3', '#39d5ff', '#ffffff', '#ff8a1f', '#a04dff'],
    /** The colours of a shower of gold (Money Gun). */
    gold: ['#ffd23a', '#ffb300', '#fff3b0', '#e09a00', '#ffe680'],
  },
  balloons: {
    /** Balloons that pop in for each gift. */
    perGift: 3,
    /** Radius of a balloon, as a share of half the picture's height. */
    size: 0.17,
    /** Share of the balloons that come in front of him (at the sides); the rest are behind him and the chair. */
    front: 0.3,
    /** Radius of the ones in front, which are nearer and so a little larger. */
    frontSize: 0.21,
    /** In front: they pop in within this distance of the picture's left or right edge. */
    edge: 0.2,
    /** Behind: how far to either side of the head they may pop in. */
    near: 0.85,
    /** Seconds a balloon takes to pop in (it swells a little past full size, then settles). */
    pop: 0.28,
    /** How fast they float up, slowest and fastest, in half-picture-heights per second. */
    rise: [0.11, 0.2] as [number, number],
    /** How far a balloon drifts from side to side as it rises. */
    drift: 0.05,
    /** Balloons let in per second when many arrive at once, and the most in the picture at a time. */
    perSecond: 7,
    most: 45,
  },
  swipe: {
    /** Seconds the whole movement takes, about (each sweep varies). */
    length: 1.9,
    /**
     * The movements he may use, one picked for each pile (never the same twice running). Take a name out to retire it.
     *   double  drawn back, smashed across, backhanded the other way
     *   big     one huge swipe that comes early and only takes about half the pile
     *   slam    both fists raised and slammed down: everything scatters
     *   rip     both fists brought together at his chest, then torn down and apart: the pile is thrown out to both sides
     *   pound   one fist hammers down three times across the picture
     */
    kinds: ['double', 'big', 'slam', 'rip', 'pound'] as SweepKind[],
    /** The big swipe comes at this share of the usual pile height and waiting time, and knocks away this share of the pile. */
    early: 0.55,
    bigShare: 0.5,
    /** Share of the pile the two-fist slam throws out. The rest jumps with the shake and settles back. */
    slamShare: 0.8,
    /** How many blows in "double": the fist is drawn back, then smashed across this many times, one way then the other. */
    strikes: 2,
    /** How hard a blow lands: 1 = an even swing, higher = it whips in faster and stops dead. */
    snap: 2.8,
    /** How much one sweep differs from the next, and one blow from the one before: 0 = identical, 1 = loose. */
    vary: 1,
    /** How high the fist rides: 0 = along the bottom edge of the picture, 1 = up at chest height. */
    height: 0.62,
    /** Seconds to blend from the tracked arm into the movement, and back out to tracking at the end. */
    blendIn: 0.2,
    blendOut: 0.4,
    /** Share of the props in its path that a blow knocks away when another blow follows (the last takes all). */
    knock: 0.6,
    /** How hard the props are flung: 1 = as hard as the old sway knocked them. */
    fling: 1.7,
    /** Seconds after a sweep before the pile is measured again. */
    rest: 2.5,
    /** How strongly the snarl is shown, 0..1. */
    face: 1,
  },
};

interface Prop {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  /** The radius of the circle it collides with. */
  r: number;
  px: number; // where it was last step: the difference is its speed
  py: number;
  /** Swept: no longer held by the floor and walls, on its way out of the picture. */
  loose: boolean;
  /** Has come to rest in the pile at least once. Until then it is still falling, and a sweep leaves it alone. */
  landed: boolean;
  /** The last blow that had its chance at this prop: each blow gets one. */
  blow: number;
}

/** The movements that clear the pile (described in PROPS.swipe.kinds). */
export type SweepKind = 'double' | 'big' | 'slam' | 'rip' | 'pound';
/** What each is called when testing, in the order the test key plays them. */
export const SWEEP_NAMES: Record<SweepKind, string> = {
  double: 'Double chop',
  big: 'Big swipe',
  slam: 'Two-fist slam',
  rip: 'Rip apart',
  pound: 'Hammer pound',
};
export interface SweepTest {
  kind: SweepKind;
  name: string;
  /** Its place in the order, from 1, and how many there are. */
  number: number;
  of: number;
}

/** The things that can fall. Each is a 1-coin TikTok gift; all of them pile together and count toward the sweep. */
export type PropKind = 'rose' | 'gg' | 'tiktok' | 'goat' | 'flameheart';

/**
 * Balloons: these do not fall or pile. They pop in near the character and float up out of the
 * picture: most behind him and the chair, some in front of him out to the sides. Like the pile,
 * none of them pass through the stream's webcam effects. "You're awesome" is the blue one, "Love you so much" the red one.
 */
export type BalloonKind = 'awesome' | 'loveyou';

interface Balloon {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  size: number;
  age: number;
  rise: number;
  phase: number; // where it is in its side-to-side drift
  tilt: number;
}

export interface PropsAction {
  /** While sweeping: the pose for the character's right arm (the one on the left of the picture). */
  rightArm: ArmPose | null;
  /** While sweeping: the right hand, a clenched fist. */
  rightHand: HandPose | null;
  /** The same for the left arm and hand, in the movements that use both; null in the others. */
  leftArm: ArmPose | null;
  leftHand: HandPose | null;
  /** How much of the arm is the sweep's, 0 (all tracking) .. 1 (all sweep): blend by this. */
  weight: number;
  /** Expression shapes to add to the face while sweeping. */
  shapes: Record<string, number>;
}

export interface Props {
  /** Drop `count` props of one kind in, one after another. All kinds share the one pile. */
  drop(count?: number, kind?: PropKind): void;
  /** Drop `count` of a gift as its own picture (an address the page can load), sized by its coin price. Same pile. */
  dropPicture(count: number, url: string, coins: number): void;
  /** For `count` gifts of one kind, pop balloons in around the head and let them float up. */
  balloons(count: number, kind: BalloonKind): void;
  /**
   * Fires the confetti cannons: paper pieces shoot up across the picture from both bottom corners and
   * flutter down. They do not pile. `gold` = a shower of gold pieces instead of the many colours.
   */
  confetti(gold?: boolean): void;
  /** Where the character's head is in the picture (x, y from -1 to 1), so balloons know where to appear. */
  setHead(at: { x: number; y: number } | null): void;
  /** Once a frame, before the character is posed. Returns what the character should do, if anything. */
  update(dt: number): PropsAction;
  /** Once a frame, just before the character is drawn: gets the balloons that go behind the character ready. */
  prepare(): void;
  /** Once a frame, after the character has been drawn: draws the props over the finished picture. */
  draw(): void;
  /** Where a slam's shake has the picture this frame, as a share of half its height: move the camera by this. */
  shakeNow(): { x: number; y: number };
  /** Sweep the pile away now, whatever its height: with the movement picked for this pile, or the one named. */
  sweep(kind?: SweepKind): void;
  /**
   * For testing: sweep now with the next movement in a fixed order (it starts at the first and goes
   * round), whatever was picked for this pile. Returns which one, or null if a sweep is already playing.
   */
  sweepNext(): SweepTest | null;
  /** For testing: play the last tested movement again. */
  sweepAgain(): SweepTest | null;
  /**
   * For checking a pose: freeze the arm at one point of the swing (-1 .. 1), with the fist lowered or
   * lifted (`lift`), raised overhead (`raise` 0..1), and the left arm doing the same (`both`). null lets go.
   */
  hold(sway: number | null, lift?: number, raise?: number, both?: boolean, hammer?: number, open?: boolean): void;
  /** How full the pile is, 0..1 of the picture's height, how many props there are, and the movement that will clear it. */
  state(): { fill: number; count: number; sweeping: boolean; clearsIn: number | null; sweepsAt: number; kind: SweepKind };
}

/** A stand-in rose, drawn rather than modelled: a red bloom over two leaves. */
function roseTexture(): THREE.Texture {
  const size = 160;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.translate(size / 2, size / 2);
  // Leaves
  g.fillStyle = '#2f7d32';
  for (const turn of [-0.9, 2.3]) {
    g.save();
    g.rotate(turn);
    g.beginPath();
    g.ellipse(size * 0.3, 0, size * 0.2, size * 0.09, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Bloom: rings of petals, darker toward the middle.
  const reds = ['#c21528', '#d81b30', '#a80f20', '#8e0c1a', '#74081a'];
  reds.forEach((colour, ring) => {
    const radius = size * (0.33 - ring * 0.062);
    const petals = 6 - ring;
    g.fillStyle = colour;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + ring * 0.6;
      g.beginPath();
      g.ellipse(Math.cos(a) * radius * 0.35, Math.sin(a) * radius * 0.35, radius * 0.8, radius * 0.62, a, 0, Math.PI * 2);
      g.fill();
    }
  });
  g.strokeStyle = 'rgba(60, 0, 10, 0.55)';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let a = 0; a < Math.PI * 5; a += 0.2) {
    const r = size * 0.012 * a;
    g[a === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  g.stroke();
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Finishes a drawn stand-in as a texture. */
function drawn(size: number, paint: (g: CanvasRenderingContext2D, size: number) => void): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.translate(size / 2, size / 2);
  paint(g, size);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A stand-in for the GG gift: the two letters on a round badge. */
function ggTexture(): THREE.Texture {
  return drawn(160, (g, size) => {
    g.fillStyle = '#1d2233';
    g.beginPath();
    g.arc(0, 0, size * 0.4, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = size * 0.05;
    g.strokeStyle = '#7ad7ff';
    g.stroke();
    g.font = `900 ${size * 0.4}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = size * 0.03;
    g.strokeStyle = '#0b0e18';
    g.strokeText('GG', 0, size * 0.02);
    g.fillStyle = '#ffffff';
    g.fillText('GG', 0, size * 0.02);
  });
}

/** A stand-in for the TikTok gift: a gold coin with a music note on it. */
function coinTexture(): THREE.Texture {
  return drawn(160, (g, size) => {
    g.fillStyle = '#b8860b';
    g.beginPath();
    g.arc(0, 0, size * 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd24a';
    g.beginPath();
    g.arc(0, 0, size * 0.34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff1a8';
    g.beginPath();
    g.ellipse(-size * 0.12, -size * 0.16, size * 0.13, size * 0.06, -0.6, 0, Math.PI * 2);
    g.fill();
    // The note: a head, a stem and a flag.
    g.fillStyle = '#7a4a00';
    g.beginPath();
    g.ellipse(-size * 0.05, size * 0.12, size * 0.085, size * 0.065, -0.4, 0, Math.PI * 2);
    g.fill();
    g.fillRect(size * 0.015, -size * 0.2, size * 0.035, size * 0.33);
    g.beginPath();
    g.moveTo(size * 0.05, -size * 0.2);
    g.quadraticCurveTo(size * 0.2, -size * 0.14, size * 0.16, size * 0.02);
    g.quadraticCurveTo(size * 0.13, -size * 0.07, size * 0.05, -size * 0.09);
    g.fill();
  });
}

/** A stand-in for the GOAT gift: the goat emoji. */
function goatTexture(): THREE.Texture {
  return drawn(160, (g, size) => {
    g.font = `${size * 0.72}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('\u{1F410}', 0, size * 0.04);
  });
}

/** A stand-in for the Flame heart gift: a red heart with flames rising behind it. */
function flameHeartTexture(): THREE.Texture {
  return drawn(160, (g, size) => {
    const flame = (x: number, tip: number, width: number, colour: string) => {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(x, tip);
      g.bezierCurveTo(x + width * 1.2, tip + size * 0.22, x + width, size * 0.2, x, size * 0.2);
      g.bezierCurveTo(x - width, size * 0.2, x - width * 1.2, tip + size * 0.22, x, tip);
      g.fill();
    };
    flame(-size * 0.2, -size * 0.3, size * 0.16, '#ff7a1a');
    flame(size * 0.2, -size * 0.34, size * 0.16, '#ff7a1a');
    flame(0, -size * 0.44, size * 0.2, '#ff9d2e');
    flame(0, -size * 0.3, size * 0.12, '#ffd84a');
    // The heart, in front of the flames.
    const heart = (scale: number, colour: string) => {
      const s = size * scale;
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(0, s * 1.05);
      g.bezierCurveTo(-s * 1.7, -s * 0.1, -s * 0.8, -s * 1.15, 0, -s * 0.35);
      g.bezierCurveTo(s * 0.8, -s * 1.15, s * 1.7, -s * 0.1, 0, s * 1.05);
      g.fill();
    };
    g.translate(0, size * 0.1);
    heart(0.3, '#8e0c1a');
    heart(0.26, '#e3203a');
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';
    g.beginPath();
    g.ellipse(-size * 0.11, -size * 0.08, size * 0.05, size * 0.03, -0.7, 0, Math.PI * 2);
    g.fill();
  });
}

/** A wrapped present: what a gift falls as when there is no picture of it. */
function presentTexture(): THREE.Texture {
  return drawn(160, (g, size) => {
    const box = (x: number, y: number, w: number, h: number, colour: string) => {
      g.fillStyle = colour;
      g.fillRect(x * size, y * size, w * size, h * size);
    };
    box(-0.3, -0.12, 0.6, 0.46, '#7a3fd0'); // the box
    box(-0.34, -0.22, 0.68, 0.16, '#9a5cf0'); // its lid
    box(-0.05, -0.22, 0.1, 0.56, '#ffd24a'); // the ribbon
    g.strokeStyle = '#ffd24a'; // the bow
    g.lineWidth = size * 0.045;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * size * 0.1, -size * 0.29, size * 0.09, size * 0.06, side * 0.5, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

/** A heart-shaped balloon with words on it, a knot and a short string. */
function balloonTexture(light: string, main: string, dark: string, lines: [string, string]): THREE.Texture {
  return drawn(256, (g, size) => {
    // The string, then the knot, under the heart's point.
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    g.lineWidth = size * 0.012;
    g.beginPath();
    g.moveTo(0, size * 0.3);
    g.bezierCurveTo(size * 0.06, size * 0.36, -size * 0.06, size * 0.42, size * 0.01, size * 0.48);
    g.stroke();
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(0, size * 0.27);
    g.lineTo(-size * 0.035, size * 0.33);
    g.lineTo(size * 0.035, size * 0.33);
    g.fill();
    const heart = (scale: number, colour: string | CanvasGradient) => {
      const s = size * scale;
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(0, s * 1.05);
      g.bezierCurveTo(-s * 1.75, -s * 0.1, -s * 0.85, -s * 1.2, 0, -s * 0.38);
      g.bezierCurveTo(s * 0.85, -s * 1.2, s * 1.75, -s * 0.1, 0, s * 1.05);
      g.fill();
    };
    g.translate(0, -size * 0.02);
    heart(0.3, dark);
    const shade = g.createRadialGradient(-size * 0.1, -size * 0.12, size * 0.02, 0, 0, size * 0.38);
    shade.addColorStop(0, light);
    shade.addColorStop(0.5, main);
    shade.addColorStop(1, dark);
    heart(0.275, shade);
    // The shine of a balloon.
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.beginPath();
    g.ellipse(-size * 0.16, -size * 0.14, size * 0.035, size * 0.065, 0.6, 0, Math.PI * 2);
    g.fill();
    // The words.
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.fillStyle = '#ffffff';
    g.strokeStyle = dark;
    lines.forEach((line, i) => {
      // Large for the balloon: the balloons were made smaller (28 November) and the words kept the size they were.
      g.font = `900 ${size * (i === 0 ? 0.142 : 0.124)}px system-ui, sans-serif`;
      g.lineWidth = size * 0.028;
      // Below the dip between the heart's two lobes, where the first line was being cut into.
      const y = size * (i === 0 ? -0.045 : 0.085);
      g.strokeText(line, 0, y);
      g.fillText(line, 0, y);
    });
  });
}

const unit = (v: Vec3): Vec3 => {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
};
/** A direction part of the way from one to another. */
export const mixDirection = (a: Vec3, b: Vec3, t: number): Vec3 => unit([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
const smooth = (t: number) => t * t * (3 - 2 * t);
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Where an arm is at one point of a movement: [place in the swing, fist lowered / lifted, raised
 * overhead, hammer grip]. Hammer grip (0..1, 0 if left out): the fist turned on edge, so its base,
 * the little-finger side, is underneath and is what lands. Without it the fist is palm-down, with
 * the fingers underneath.
 */
type Key = [sway: number, lift: number, raise: number, hammer?: number];

/** What a blow does to the pile. */
type Hit =
  /** The fist knocks away this share of what lies in its path. `split`: each fist only takes its own half of the picture. */
  | { how: 'path'; share: number; split?: boolean }
  /**
   * When the fist lands, a `share` of what lies within `reach` of it is thrown up and outward
   * (null = the whole pile), and the picture shakes this hard (1 = PROPS.shake.amount; 0 = not at all).
   */
  | { how: 'burst'; reach: number | null; share: number; shake: number };

interface Step {
  /** How long this stretch takes, compared with the others. */
  span: number;
  right: Key;
  left?: Key;
  /** A blow: whipped in and stopped dead, rather than eased. */
  blow?: boolean;
  hit?: Hit;
}

/**
 * One planned sweep: the points the arms move between and when they reach each, as shares of the
 * movement. Every sweep is planned afresh, so no two are alike.
 */
interface SweepPlan {
  kind: SweepKind;
  /** When each point of the movement is reached, 0..1. */
  times: number[];
  /** Where the right arm is at each, and the left arm in the movements that use both. */
  right: Key[];
  left: Key[] | null;
  /** Whether the stretch that starts at each point is a blow, and what it does to the pile. */
  blow: boolean[];
  hits: (Hit | null)[];
  /** Seconds the whole movement takes this time. */
  length: number;
  /** How far the shoulder leads the forearm into each blow, as a share of the movement. */
  lead: number;
  /** How far the mouth opens with the snarl, 0..1. */
  roar: number;
  /** The hand is an open blade, like a karate chop, with the palm facing in toward his middle; otherwise a fist. */
  open: boolean;
  /** Which way an open hand faces: 1 = palm in toward his middle, -1 = palm out to its own side (pushing outward). */
  palm: number;
}

/** A different amount each time: -vary .. vary. */
const loose = () => (Math.random() - 0.5) * 2 * PROPS.swipe.vary;
/** With both arms moving: no nearer the middle than this, or the forearms pass through each other (they meet at about -0.15). */
const APART = -0.42;

/** Turns a list of steps into a plan: adds the return to rest and works out the timing. */
function plan(kind: SweepKind, steps: Step[], length: number, roar: number, open = false, palm = 1, apart = APART): SweepPlan {
  // Going back to rest, a fist that landed on its edge stays on its edge: it does not roll over where it landed.
  const lastRight = steps[steps.length - 1].right;
  // A movement starts and ends with the arm in the middle of its swing. With both arms that puts
  // one forearm through the other, so there each starts and ends on its own side instead.
  const both = steps.some((s) => s.left);
  const start: Key = [both ? apart : 0, 0, 0];
  const back: Key = [both ? apart : 0, 0, 0, lastRight[3] ?? 0];
  const all: Step[] = [...steps, { span: 0.7 * (1 + 0.2 * loose()), right: back, left: back }];
  const total = all.reduce((sum, s) => sum + s.span, 0);
  const times = [0];
  for (const s of all) times.push(times[times.length - 1] + s.span / total);
  times[times.length - 1] = 1;
  return {
    kind,
    times,
    right: [start, ...all.map((s) => s.right)],
    left: both ? [start, ...all.map((s) => s.left ?? start)] : null,
    blow: all.map((s) => !!s.blow),
    hits: all.map((s) => s.hit ?? null),
    length: length * (1 + 0.12 * loose()),
    lead: 0.012,
    roar,
    open,
    palm,
  };
}

/** The five movements. In all of them the fists are clenched and each blow whips in and stops dead. */
function planSweep(kind: SweepKind): SweepPlan {
  const { strikes, knock, bigShare } = PROPS.swipe;
  const span = (seconds: number, by = 0.2) => seconds * (1 + by * loose());
  if (kind === 'big') {
    // One huge swipe: drawn a long way back and high, then right across with a long follow-through.
    const back: Key = [-1, 0.9 + 0.2 * loose(), 0.3];
    const across: Key = [1.12 + 0.06 * loose(), -0.7 + 0.2 * loose(), 0];
    return plan(kind, [
      { span: span(1.1), right: back },
      { span: span(0.18), right: back },
      { span: span(0.62), right: across, blow: true, hit: { how: 'path', share: bigShare } },
      { span: span(0.55, 0.3), right: across },
    ], 2.1, 0.45, true);
  }
  if (kind === 'slam') {
    // Both fists up beside the head, held for a beat, then driven straight down, each on its own
    // side (further in and the forearms cross through each other).
    const up: Key = [0.15 + 0.15 * loose(), 0, 1, 1];
    const down: Key = [-0.42 + 0.06 * loose(), -0.9, 0, 1];
    return plan(kind, [
      { span: span(0.85), right: up, left: up },
      { span: span(0.28, 0.4), right: up, left: up },
      { span: span(0.3), right: down, left: down, blow: true, hit: { how: 'burst', reach: null, share: PROPS.swipe.slamShare, shake: 1 } },
      { span: span(0.6, 0.3), right: down, left: down },
    ], 2.0, 0.9);
  }
  if (kind === 'rip') {
    // Both open hands brought together in front of his chest, palms facing each other,
    // then swept down and apart to their own sides. They stop short of the middle: any further in and the forearms
    // pass through each other (they meet at about -0.15).
    const crossed: Key = [-0.19 + 0.005 * loose(), 0.12 + 0.1 * loose(), 0]; // as near as they go: at -0.24 the hands touch
    const apart: Key = [-1, -0.6 + 0.2 * loose(), 0];
    return plan(kind, [
      { span: span(0.8), right: crossed, left: crossed },
      { span: span(0.22, 0.4), right: crossed, left: crossed },
      { span: span(0.45), right: apart, left: apart, blow: true, hit: { how: 'path', share: 1, split: true } },
      { span: span(0.5, 0.3), right: apart, left: apart },
    ], 1.9, 0.6, true, 1.11, -0.32); // 1.11: turned about 10 degrees past on-edge, so the palms face a little upward; // open hands, palms inward, like the two chops; it starts and ends nearer the middle than the slam
  }
  if (kind === 'pound') {
    // One fist hammers down three times, working its way across the picture.
    const spots = [-0.75, 0.1, 0.9].map((s) => s + 0.1 * loose());
    if (Math.random() < 0.5) spots.reverse();
    const steps: Step[] = [];
    spots.forEach((spot, i) => {
      steps.push({ span: span(i === 0 ? 0.6 : 0.42), right: [spot, 0, 0.8, 1] });
      steps.push({ span: span(0.2), right: [spot, -0.9, 0, 1], blow: true, hit: { how: 'burst', reach: i === spots.length - 1 ? null : 0.5, share: 1, shake: 0.45 } });
      steps.push({ span: span(0.16, 0.4), right: [spot, -0.9, 0, 1] });
    });
    return plan(kind, steps, 2.6, 0.7);
  }
  // 'double': drawn back and up, smashed low across, held where it stops, then backhanded the other way.
  // Usually it draws back to its own side first; now and then it starts from across the body, with a backhand.
  let side = Math.random() < 0.25 * PROPS.swipe.vary ? 1 : -1;
  const steps: Step[] = [{ span: span(0.95), right: [side * (0.92 + 0.08 * loose()), 0.8 + 0.3 * loose(), 0] }];
  const blows = Math.max(1, strikes);
  for (let i = 0; i < blows; i++) {
    side = -side;
    const end: Key = [side * (0.98 + 0.08 * loose()), -0.6 + 0.3 * loose(), 0];
    steps.push({ span: span(0.5), right: end, blow: true, hit: { how: 'path', share: i === blows - 1 ? 1 : knock } });
    steps.push({ span: span(0.32, 0.4), right: end });
  }
  return plan('double', steps, PROPS.swipe.length, 0.3, true);
}

/** Where the plan has one arm at share `u` of the movement, and which stretch that is. */
function along(p: SweepPlan, keys: Key[], u: number): { sway: number; lift: number; raise: number; hammer: number; stretch: number } {
  const t = Math.min(1, Math.max(0, u));
  let i = 0;
  while (i < p.times.length - 2 && t > p.times[i + 1]) i++;
  const part = Math.min(1, Math.max(0, (t - p.times[i]) / Math.max(1e-6, p.times[i + 1] - p.times[i])));
  // A blow gathers speed all the way and stops dead; everything else eases in and out.
  const k = p.blow[i] ? Math.pow(part, PROPS.swipe.snap) : smooth(part);
  const [a, b] = [keys[i], keys[i + 1]];
  return { sway: a[0] + (b[0] - a[0]) * k, lift: a[1] + (b[1] - a[1]) * k, raise: a[2] + (b[2] - a[2]) * k, hammer: (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * k, stretch: i };
}

type ArmAndHand = { arm: ArmPose; hand: HandPose };



/**
 * A sweeping arm, for the character's right arm (the left of the picture): the whole arm swung
 * from the shoulder, the forearm held like a bar with a clenched fist on a locked wrist.
 * Directions are [to the picture's right, up, toward the camera]. `shoulder` and `forearm` are
 * each part's place in the swing (-1 out to its own side .. 1 right across the body); `lift`
 * raises or lowers the fist; `raise` (0..1) takes the fist up beside the head, ready to slam down.
 */
function swayPose(shoulder: number, forearm: number, lift = 0, raise = 0, hammer = 0, open = false): ArmAndHand {
  // The arm's own side of the swing is cut short: fully out to that side it leaves the picture.
  const near = (v: number) => 0.3 + 0.7 * v;
  const [a, b] = [near(shoulder), near(forearm)];
  // 0 = the fist along the bottom edge of the picture, 1 = up at chest height.
  const h = Math.min(1.4, Math.max(-0.3, PROPS.swipe.height + 0.35 * lift));
  // The elbow is brought forward and in toward the middle: this close to the camera, anything out
  // to the side or hanging low is outside the picture. The shoulder drives the swing.
  let upper = unit([0.1 + 0.38 * a, -0.2 + 0.3 * h + 0.05 * Math.abs(a), 0.87]);
  let lower = unit([0.1 + 0.8 * b, 0.42 + 0.3 * h, 0.6 - 0.25 * h - 0.08 * Math.abs(b)]);
  // Below zero the hand is on edge the other way up: palm out to its own side instead of in.
  const grip = Math.min(1, Math.abs(hammer));
  const facing = hammer < 0 ? -1 : 1;
  const r = smooth(Math.min(1, Math.max(0, raise)));
  if (r > 0) {
    // Raised: the elbow out and up, the forearm upright, the fist beside the head.
    upper = mixDirection(upper, unit([-0.12 + 0.2 * a, 0.3, 0.9]), r);
    lower = mixDirection(lower, unit([0.05 + 0.25 * b, 0.95, 0.28]), r);
  }
  // The fist: wrist locked in line with the forearm, fingers curled into the palm, thumb across them.
  const forward = lower;
  // Pinky -> index: for a right hand held palm down when it sweeps, turning to a hammer grip
  // (palm toward the middle, little finger leading the way down) as the fist is raised.
  // The same turn whenever the forearm stands upright, raised or not: held palm-down there, the
  // fingers come out straight instead of clenched.
  const upright = smooth(Math.min(1, Math.max(0, (forward[1] - 0.72) / 0.14)));
  // The hammer grip: the fist on its edge, like a fist pounding a desk. Thumb side on top, little-
  // finger side (the side of the palm) underneath, curled fingers facing in toward his middle,
  // knuckles forward. It follows the forearm round: thumb side to the back when the forearm is upright.
  const onEdge = unit([0, forward[2] * facing, -forward[1] * facing]);
  const flat = unit(cross([0, 1, 0], forward));
  let side = mixDirection(flat, onEdge, Math.max(r, upright, grip));
  // Past 1 the wrist keeps turning the same way, beyond on-edge: 1.11 is about 10 degrees more, the palm tipped upward.
  const over = Math.max(0, Math.abs(hammer) - 1) * (Math.PI / 2);
  if (over > 0) side = unit([side[0] * Math.cos(over) - flat[0] * Math.sin(over), side[1] * Math.cos(over) - flat[1] * Math.sin(over), side[2] * Math.cos(over) - flat[2] * Math.sin(over)]);
  const palm = unit(cross(side, forward)); // the way the palm faces
  const mix = (f: number, s: number, p: number): Vec3 => unit([forward[0] * f + side[0] * s + palm[0] * p, forward[1] * f + side[1] * s + palm[1] * p, forward[2] * f + side[2] * s + palm[2] * p]);
  const fingers = open
    ? // An open blade: fingers straight and together, the thumb laid along the edge of the hand.
      [{ prox: mix(0.9, 0.35, 0.15), dist: mix(1, 0.1, 0.1) }, ...Array.from({ length: 4 }, () => ({ prox: forward, dist: forward }))]
    : // A fist: fingers curled into the palm, the thumb across them.
      [{ prox: mix(0.35, 0.5, 0.8), dist: mix(-0.1, -0.5, 0.85) }, ...Array.from({ length: 4 }, () => ({ prox: mix(0.15, 0, 1), dist: mix(-1, 0, 0.25) }))];
  return { arm: { upper, lower }, hand: { forward, side, fingers } };
}

/** The same pose for the other arm: left for right. */
function mirrored(pose: ArmAndHand): ArmAndHand {
  const m = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];
  return {
    arm: { upper: m(pose.arm.upper), lower: m(pose.arm.lower) },
    hand: { forward: m(pose.hand.forward), side: m(pose.hand.side), fingers: pose.hand.fingers.map((f) => ({ prox: m(f.prox), dist: m(f.dist) })) },
  };
}

/**
 * @param renderer the app's renderer: the props are drawn with it, over the finished picture.
 */
export function createProps(renderer: THREE.WebGLRenderer, setBehind?: (picture: THREE.Texture | null) => boolean): Props {
  // The props' own flat scene: x from -aspect to aspect, y from -1 (bottom) to 1 (top).
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const geometry = new THREE.PlaneGeometry(1, 1);
  // Drawn exactly as painted: no lighting, no tone mapping.
  const look = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false, depthTest: false, depthWrite: false });
  const materials: Record<PropKind, THREE.Material> = { rose: look(roseTexture()), gg: look(ggTexture()), tiktok: look(coinTexture()), goat: look(goatTexture()), flameheart: look(flameHeartTexture()) };
  const balloonLooks: Record<BalloonKind, THREE.Material> = {
    awesome: look(balloonTexture('#8fd0ff', '#2f7fe8', '#123a8c', ['Ur', 'Awsm!'])),
    loveyou: look(balloonTexture('#ff8f9c', '#e3203a', '#7c0a1c', ['Luv U', 'so mch'])),
  };
  // Some balloons are in front of the character, drawn over the finished picture like the pile.
  // The rest are behind him and the chair: those are drawn into a picture of their own, which the
  // stream's lens puts behind both (hidden where they are in front) without passing it through
  // the webcam effects. Outside stream mode there is no such place, and all of them are in front.
  const behindScene = new THREE.Scene();
  const behindPicture = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const bufferSize = new THREE.Vector2();
  const clearWas = new THREE.Color();
  let behindWorks = !!setBehind?.(null);
  let behindShown = false;
  const balloons: Balloon[] = [];
  // Confetti: flat paper pieces, in front of everything else in the picture.
  const paper: { mesh: THREE.Mesh; x: number; y: number; vx: number; vy: number; turn: number; spin: number; flip: number; flutter: number; w: number; h: number }[] = [];
  const goldLooks = PROPS.confetti.gold.map((colour) => new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  const paperLooks = PROPS.confetti.colours.map((colour) => new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  function flutterPaper(dt: number, aspect: number) {
    const c = PROPS.confetti;
    const slow = Math.exp(-c.drag * dt);
    for (let i = paper.length - 1; i >= 0; i--) {
      const p = paper[i];
      p.vx *= slow;
      p.vy = p.vy * slow - c.gravity * dt;
      p.flip += p.flutter * dt;
      p.turn += p.spin * dt;
      p.x += (p.vx + 0.25 * Math.sin(p.flip * 0.7)) * dt; // it slides from side to side as it falls
      p.y += p.vy * dt;
      if (p.y < -1.1 || Math.abs(p.x) > aspect + 0.3) {
        scene.remove(p.mesh);
        paper.splice(i, 1);
        continue;
      }
      p.mesh.position.set(p.x, p.y, 0);
      p.mesh.rotation.z = p.turn;
      // Tumbling: seen edge-on it all but disappears.
      p.mesh.scale.set(p.w, p.h * (0.15 + 0.85 * Math.abs(Math.cos(p.flip))), 1);
    }
  }
  const balloonsWaiting: BalloonKind[] = [];
  let balloonClock = 0;
  let head = { x: 0, y: 0.3 }; // where the head is in the picture, until the app says otherwise
  const canvas = renderer.domElement;
  const aspectNow = () => (canvas.clientHeight ? canvas.clientWidth / canvas.clientHeight : 1);

  const props: Prop[] = [];
  const waiting: { look: THREE.Material; r: number; coins: number }[] = []; // props still to drop, in the order they were sent
  // Which prop is drawn over which. A dearer gift is always over a cheaper one; among gifts of the
  // same price, the one that fell last is in front. A balloon counts as the 1-coin gift it is.
  const LAYER = 1e6; // more props than ever fall between two sweeps
  let fallen = 0; // how many props have fallen so far
  let inflated = 0; // and how many balloons
  const layerOf = (coins: number) => Math.min(1000, Math.max(0, Math.round(coins))) * LAYER + (fallen++ % LAYER);
  // Gifts that drop as their own picture (TikTok's, bundled with the app): one material per picture.
  const pictures = new Map<string, THREE.Material>();
  const present = look(presentTexture());
  const pictureLook = (url: string): THREE.Material => {
    if (!url) return present; // no picture known for this gift
    let material = pictures.get(url);
    if (!material) {
      const made = look(new THREE.Texture());
      made.visible = false; // nothing is drawn until the picture has arrived
      new THREE.TextureLoader().load(url, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        made.map = texture;
        made.needsUpdate = true;
        made.visible = true;
      });
      pictures.set(url, (material = made));
    }
    return material;
  };
  let dropClock = 0;
  let sweeping = -1; // seconds into the sweep, or -1
  let plan: SweepPlan | null = null; // this sweep's movement
  let resting = 0; // seconds until the pile is measured again
  let held: { sway: number; lift: number; raise: number; both: boolean; hammer: number; open: boolean } | null = null; // for checking: the arm frozen in one pose
  let idle = 0; // seconds since a prop last fell in
  let lastRight = 0; // where each fist was across the picture last frame
  let lastLeft = 0;
  let stretchWas = -1; // the stretch of the movement the last frame was in
  let tested = -1; // the movement last played with the test key, as a place in ALL_KINDS
  let blowId = 0; // goes up with every stretch, so each blow gets one chance at each prop
  let shakeAge = 1e9; // seconds since the last slam shook the picture
  let shakeStrength = 0;
  let shakeTurn = 0; // so no two shakes rattle the same way
  let shakeX = 0; // where the shake has the picture this frame, as a share of half its height
  let shakeY = 0;
  let fill = 0;
  // This pile's own limits and the movement that will clear it, picked again after every sweep.
  const between = ([low, high]: [number, number]) => low + Math.random() * (high - low);
  const ALL_KINDS: SweepKind[] = ['double', 'big', 'slam', 'rip', 'pound'];
  let kind: SweepKind = 'double';
  let fillLimit = 0;
  let idleLimit = 0;
  function newPile(not: SweepKind | null) {
    const allowed = PROPS.swipe.kinds.length ? PROPS.swipe.kinds : ALL_KINDS;
    const choice = allowed.filter((k) => k !== not);
    kind = (choice.length ? choice : allowed)[Math.floor(Math.random() * (choice.length || allowed.length))];
    // The big swipe comes early: before the pile is as high, or has lain as long, as it usually would.
    const early = kind === 'big' ? PROPS.swipe.early : 1;
    fillLimit = between(PROPS.fill) * early;
    idleLimit = Math.max(PROPS.clearAfter[0] * early, between(PROPS.clearAfter) * early);
  }
  newPile(null);

  function spawn(aspect: number, { look: material, r, coins }: { look: THREE.Material; r: number; coins: number }) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.z = THREE.MathUtils.degToRad((Math.random() * 2 - 1) * PROPS.tilt);
    mesh.scale.setScalar(2 * r * PROPS.drawn);
    mesh.renderOrder = layerOf(coins);
    scene.add(mesh);
    const x = (Math.random() * 2 - 1) * (aspect - r * 1.2);
    const y = 1 + r * 2 + Math.random() * 0.3;
    const drift = (Math.random() - 0.5) * 0.01;
    idle = 0;
    props.push({ mesh, x, y, r, px: x - drift, py: y + 0.004, loose: false, landed: false, blow: -1 });
  }

  /** A balloon pops in somewhere on a ring around the head, kept inside the picture. */
  function inflate(aspect: number, kind: BalloonKind) {
    const b = PROPS.balloons;
    const mesh = new THREE.Mesh(geometry, balloonLooks[kind]);
    mesh.scale.setScalar(0);
    const front = !behindWorks || Math.random() < b.front;
    // A balloon is a 1-coin gift: in front, it is layered with the pile's 1-coin gifts, behind anything dearer.
    mesh.renderOrder = front ? layerOf(1) : inflated++;
    (front ? scene : behindScene).add(mesh);
    const size = front ? b.frontSize : b.size;
    let x: number;
    if (front) {
      // In front: along the left or right edge of the picture, clear of his face. When he is
      // over to one side, they keep to the other.
      const side = head.x > 0.2 ? -1 : head.x < -0.2 ? 1 : Math.random() < 0.5 ? -1 : 1;
      x = side * (aspect - size * 0.7 - Math.random() * b.edge);
    } else {
      // Behind him and the chair: anywhere near him. They come into view as they float clear.
      x = head.x * aspect + (Math.random() * 2 - 1) * b.near;
    }
    x = Math.min(aspect - size * 0.6, Math.max(-aspect + size * 0.6, x));
    const y = Math.min(0.45, Math.max(-0.6, head.y - 0.75 + Math.random() * 0.75));
    balloons.push({ mesh, x, y, size, age: 0, rise: between(b.rise), phase: Math.random() * Math.PI * 2, tilt: (Math.random() - 0.5) * 0.3 });
  }

  function floatBalloons(dt: number) {
    const b = PROPS.balloons;
    for (let i = balloons.length - 1; i >= 0; i--) {
      const one = balloons[i];
      one.age += dt;
      // It hangs for a moment as it pops in, then rises faster and faster to its own speed.
      one.y += one.rise * Math.min(1, Math.max(0, (one.age - b.pop) / 0.8)) * dt;
      if (one.y > 1 + one.size * 2.5) {
        one.mesh.removeFromParent();
        balloons.splice(i, 1);
        continue;
      }
      // Swells past full size and settles back.
      const p = Math.min(1, one.age / b.pop);
      const swell = p < 1 ? Math.sin(p * Math.PI * 0.5) * (1 + 0.35 * Math.sin(p * Math.PI)) : 1;
      const sway = Math.sin(one.age * 1.7 + one.phase);
      one.mesh.scale.setScalar(2 * one.size * swell);
      one.mesh.position.set(one.x + sway * b.drift, one.y, 0);
      one.mesh.rotation.z = one.tilt + sway * 0.12;
    }
  }

  function remove(i: number) {
    scene.remove(props[i].mesh);
    props.splice(i, 1);
  }

  /** One step of falling and settling. */
  function step(dt: number, aspect: number) {
    const g = PROPS.gravity * dt * dt;
    for (const p of props) {
      const vx = (p.x - p.px) * 0.992;
      const vy = (p.y - p.py) * 0.992;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy - g;
    }
    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < props.length; i++) {
        const a = props[i];
        if (a.loose) continue;
        for (let j = i + 1; j < props.length; j++) {
          const b = props[j];
          if (b.loose) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          const reach = a.r + b.r;
          if (d2 >= reach * reach || d2 === 0) continue;
          const d = Math.sqrt(d2);
          // The larger of two is the heavier, so it gives way less.
          const overlap = (reach - d) / d;
          const aShare = (b.r * b.r) / (a.r * a.r + b.r * b.r);
          a.x -= dx * overlap * aShare;
          a.y -= dy * overlap * aShare;
          b.x += dx * overlap * (1 - aShare);
          b.y += dy * overlap * (1 - aShare);
        }
        // The picture's bottom edge is the floor; its sides are walls.
        if (a.y < -1 + a.r) {
          a.y = -1 + a.r;
          a.px += (a.x - a.px) * 0.35; // it grips: sliding dies away
        }
        if (a.x < -aspect + a.r) a.x = -aspect + a.r;
        if (a.x > aspect - a.r) a.x = aspect - a.r;
      }
    }
  }

  /** How full the pile is: the average height of its top across the picture, as a share of the picture's height. */
  function measure(aspect: number): number {
    const columns = 10;
    const top = new Array<number>(columns).fill(-1);
    for (const p of props) {
      if (p.loose) continue;
      if (Math.hypot(p.x - p.px, p.y - p.py) > 0.004) continue; // moving: still falling, or being jostled
      p.landed = true;
      const c = Math.min(columns - 1, Math.max(0, Math.floor(((p.x + aspect) / (2 * aspect)) * columns)));
      top[c] = Math.max(top[c], p.y + p.r);
    }
    return top.reduce((sum, y) => sum + (y + 1) / 2, 0) / columns;
  }

  /**
   * A fist passing across the picture from `from` to `to` knocks loose a `share` of the props in
   * its path. Each prop gets one chance per blow. `half`: -1 = only props in the left half of the
   * picture, 1 = only the right half, 0 = any.
   */
  function knock(from: number, to: number, share: number, half = 0) {
    const way = Math.sign(to - from) || 1;
    const reach = 0.28;
    const lo = Math.min(from, to) - reach;
    const hi = Math.max(from, to) + reach;
    for (const p of props) {
      // A rose still on its way down is not part of the pile yet: it lands and waits for the next sweep.
      if (p.loose || !p.landed || p.blow === blowId || p.x < lo || p.x > hi) continue;
      if (half && p.x * half < -0.05) continue;
      p.blow = blowId;
      if (Math.random() > share) continue;
      p.loose = true;
      const fling = PROPS.swipe.fling;
      p.px = p.x - way * (0.03 + Math.random() * 0.045) * fling; // flung the way the fist is going
      p.py = p.y - (0.012 + Math.random() * 0.04) * fling; // and up
    }
  }

  /**
   * The slam's shake. The camera's part is read with shakeNow(); the props' part is physical:
   * everything still lying in the picture is thrown up off the floor and comes down again.
   */
  function shake(strength: number) {
    if (strength <= 0) return;
    shakeAge = 0;
    shakeStrength = Math.max(strength, shakeStrength * shakeFade());
    shakeTurn = Math.random() * Math.PI * 2;
    const jump = PROPS.shake.jump * strength;
    for (const p of props) {
      if (p.loose) continue;
      p.py = p.y - (0.004 + Math.random() * 0.007) * jump; // up
      p.px = p.x - (Math.random() - 0.5) * 0.006 * jump; // and a little to either side
    }
  }
  /** How much of the shake is left, 1 at the slam .. 0 when it has died away. */
  const shakeFade = () => Math.max(0, 1 - shakeAge / PROPS.shake.seconds) ** 2;

  /**
   * A fist landing at `at` throws a `share` of what lies within `reach` of it up and outward
   * (null = the whole pile), then shakes the picture.
   */
  function burst(at: number, reach: number | null, share: number, shakes: number) {
    const fling = PROPS.swipe.fling;
    for (const p of props) {
      if (p.loose || !p.landed || (reach !== null && Math.abs(p.x - at) > reach) || Math.random() > share) continue;
      p.loose = true;
      const way = Math.abs(p.x - at) < 0.05 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(p.x - at);
      p.px = p.x - way * (0.012 + Math.random() * 0.05) * fling; // outward from where it landed
      p.py = p.y - (0.03 + Math.random() * 0.05) * fling; // and well up
    }
    shake(shakes);
  }

  return {
    drop(count = 1, kind = 'rose') {
      for (let i = 0; i < count && waiting.length < PROPS.most; i++) waiting.push({ look: materials[kind], r: PROPS.size, coins: 1 });
    },
    dropPicture(count, url, coins) {
      // The dearer the gift, the bigger it lands.
      const r = PROPS.size * (1 + PROPS.grow * Math.log10(Math.max(1, coins)));
      for (let i = 0; i < count && waiting.length < PROPS.most; i++) waiting.push({ look: pictureLook(url), r, coins });
    },
    balloons(count, kind) {
      const { perGift, most } = PROPS.balloons;
      for (let i = 0; i < count * perGift && balloonsWaiting.length < most; i++) balloonsWaiting.push(kind);
    },
    confetti(gold = false) {
      const c = PROPS.confetti;
      const looks = gold ? goldLooks : paperLooks;
      const aspect = aspectNow();
      for (const side of [-1, 1]) {
        for (let i = 0; i < c.pieces && paper.length < c.most; i++) {
          const mesh = new THREE.Mesh(geometry, looks[Math.floor(Math.random() * looks.length)]);
          mesh.renderOrder = 3000 * LAYER + paper.length;
          scene.add(mesh);
          // Up and in toward the middle, in a wide fan.
          const aim = (55 + (Math.random() - 0.5) * 50) * (Math.PI / 180);
          const speed = between(c.speed);
          const size = c.size * (0.7 + 0.6 * Math.random());
          paper.push({
            mesh, x: side * (aspect + 0.02), y: -0.75 + Math.random() * 0.15,
            vx: -side * Math.cos(aim) * speed, vy: Math.sin(aim) * speed,
            turn: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 8, flip: Math.random() * Math.PI, flutter: 5 + Math.random() * 9,
            w: size, h: size * (0.5 + 0.3 * Math.random()),
          });
        }
      }
    },
    setHead(at) {
      if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) head = at;
    },
    shakeNow: () => ({ x: shakeX, y: shakeY }),
    sweep(named) {
      if (sweeping >= 0) return;
      if (named) kind = named;
      sweeping = 0;
    },
    sweepNext() {
      if (sweeping >= 0) return null; // one at a time
      tested = (tested + 1) % ALL_KINDS.length;
      kind = ALL_KINDS[tested];
      sweeping = 0;
      return { kind, name: SWEEP_NAMES[kind], number: tested + 1, of: ALL_KINDS.length };
    },
    sweepAgain() {
      if (sweeping >= 0) return null;
      tested = Math.max(0, tested);
      kind = ALL_KINDS[tested];
      sweeping = 0;
      return { kind, name: SWEEP_NAMES[kind], number: tested + 1, of: ALL_KINDS.length };
    },
    hold(sway, lift = 0, raise = 0, both = false, hammer = 0, open = false) {
      held = sway === null ? null : { sway, lift, raise, both, hammer, open };
    },
    state: () => ({ fill, count: props.length, sweeping: sweeping >= 0, clearsIn: props.length && sweeping < 0 ? Math.max(0, idleLimit - idle) : null, sweepsAt: fillLimit, kind }),
    update(dt) {
      const aspect = aspectNow();
      // Let waiting props in at a steady rate.
      dropClock += dt * PROPS.perSecond;
      while (dropClock >= 1) {
        dropClock -= 1;
        if (waiting.length && props.length < PROPS.most) spawn(aspect, waiting.shift()!);
      }
      if (!waiting.length) dropClock = Math.min(dropClock, 1);
      // Balloons the same way, then float the ones that are out.
      balloonClock += dt * PROPS.balloons.perSecond;
      while (balloonClock >= 1) {
        balloonClock -= 1;
        if (balloonsWaiting.length && balloons.length < PROPS.balloons.most) inflate(aspect, balloonsWaiting.shift()!);
      }
      if (!balloonsWaiting.length) balloonClock = Math.min(balloonClock, 1);
      floatBalloons(dt);
      flutterPaper(dt, aspect);

      // The sweep: one of the movements in PROPS.swipe.kinds, knocking the pile away.
      let action: PropsAction = { rightArm: null, rightHand: null, leftArm: null, leftHand: null, weight: 0, shapes: {} };
      if (held !== null) {
        // Checking a pose: the arm (or both) frozen in it.
        const right = swayPose(held.sway, held.sway, held.lift, held.raise, held.hammer, held.open);
        const left = held.both ? mirrored(right) : null;
        action = { rightArm: right.arm, rightHand: right.hand, leftArm: left?.arm ?? null, leftHand: left?.hand ?? null, weight: 1, shapes: {} };
      } else if (sweeping >= 0) {
        if (!plan) {
          plan = planSweep(kind);
          stretchWas = -1;
          lastRight = lastLeft = 0;
        }
        sweeping += dt;
        const { blendIn, blendOut, face: faceMost } = PROPS.swipe;
        const length = plan.length;
        if (sweeping >= length) {
          sweeping = -1;
          plan = null;
          newPile(kind);
          idle = 0; // what is left lies a while before it is cleared again
          resting = PROPS.swipe.rest;
          // Nothing more is knocked once the arm has finished: whatever landed after the hand
          // passed stays where it is, for the next sweep.
        } else {
          // Blended in from tracking at the start and back out to it at the end.
          const weight = smooth(Math.min(1, sweeping / blendIn)) * smooth(Math.min(1, (length - sweeping) / blendOut));
          // The swaying itself runs between the two blends.
          const u = Math.min(1, Math.max(0, (sweeping - blendIn * 0.6) / (length - blendIn * 0.6 - blendOut * 0.8)));
          // The shoulder drives a touch ahead of the forearm; the wrist is locked, so nothing trails.
          const lead = along(plan, plan.right, u + plan.lead);
          const mid = along(plan, plan.right, u);
          const right = swayPose(lead.sway, mid.sway, mid.lift, mid.raise, plan.open ? plan.palm : mid.hammer, plan.open);
          // The left arm, in the movements that use both: the same shapes, mirrored.
          const leftMid = plan.left ? along(plan, plan.left, u) : null;
          const left = plan.left && leftMid ? mirrored(swayPose(along(plan, plan.left, u + plan.lead).sway, leftMid.sway, leftMid.lift, leftMid.raise, plan.open ? plan.palm : leftMid.hammer, plan.open)) : null;
          const face = faceMost * weight;
          // A snarl: brows down hard, nose wrinkled, top lip pulled up off the teeth, jaw set forward.
          action = {
            rightArm: right.arm,
            rightHand: right.hand,
            leftArm: left?.arm ?? null,
            leftHand: left?.hand ?? null,
            weight,
            shapes: {
              browDownLeft: face, browDownRight: face, noseSneerLeft: face, noseSneerRight: face,
              mouthUpperUpLeft: face * 0.8, mouthUpperUpRight: face * 0.8, mouthFrownLeft: face * 0.5, mouthFrownRight: face * 0.5,
              jawOpen: face * plan.roar, jawForward: face * 0.6, eyeSquintLeft: face * 0.6, eyeSquintRight: face * 0.6,
            },
          };
          // Where each fist is across the picture. Only a blow touches the pile.
          const rightX = aspect * 0.95 * mid.sway;
          const leftX = leftMid ? -aspect * 0.95 * leftMid.sway : 0;
          // Blows that have ended since the last frame: one that slams down throws up what is around
          // it, and one that swings across is carried to its end (a blow can be over in a frame or two).
          for (let s = Math.max(0, stretchWas); s < mid.stretch; s++) {
            const done = plan.hits[s];
            const endRight = aspect * 0.95 * plan.right[s + 1][0];
            const endLeft = plan.left ? -aspect * 0.95 * plan.left[s + 1][0] : 0;
            if (done?.how === 'burst') burst(plan.left ? 0 : endRight, done.reach, done.share, done.shake);
            else if (done?.how === 'path') {
              knock(lastRight, endRight, done.share, done.split ? -1 : 0);
              if (plan.left) knock(lastLeft, endLeft, done.share, done.split ? 1 : 0);
            }
            lastRight = endRight;
            lastLeft = endLeft;
            blowId++;
          }
          stretchWas = mid.stretch;
          // A blow that swings across knocks away what is in its path.
          const hit = plan.hits[mid.stretch];
          if (hit?.how === 'path') {
            knock(lastRight, rightX, hit.share, hit.split ? -1 : 0);
            if (plan.left) knock(lastLeft, leftX, hit.share, hit.split ? 1 : 0);
          }
          lastRight = rightX;
          lastLeft = leftX;
        }
      }

      // The shake dies away as it rattles.
      shakeAge += dt;
      const shaking = PROPS.shake.amount * shakeStrength * shakeFade();
      const turn = shakeAge * PROPS.shake.rattle * Math.PI * 2 + shakeTurn;
      shakeX = shaking * 0.6 * Math.sin(turn * 0.83 + 1.3);
      shakeY = shaking * Math.cos(turn); // starts at its furthest: the jolt of the fists landing
      if (shaking === 0) shakeStrength = 0;

      const steps = 2;
      for (let s = 0; s < steps; s++) step(Math.min(dt, 1 / 30) / steps, aspect);

      // Gone from the picture.
      for (let i = props.length - 1; i >= 0; i--) {
        const p = props[i];
        if (p.loose && (p.x > aspect + 0.5 || p.x < -aspect - 0.5 || p.y < -1.6)) remove(i);
      }

      // Clear the pile when it is a third full, or when nothing new has fallen for a while.
      resting = Math.max(0, resting - dt);
      fill = measure(aspect);
      idle += dt;
      const lying = props.some((p) => !p.loose && p.landed);
      if (sweeping < 0 && resting === 0 && lying && (fill >= fillLimit || idle >= idleLimit)) sweeping = 0;

      for (const p of props) p.mesh.position.set(p.x, p.y, 0);
      return action;
    },
    prepare() {
      if (!behindWorks || !setBehind) return;
      if (!behindScene.children.length) {
        if (behindShown) setBehind(null);
        behindShown = false;
        return;
      }
      // The balloons behind him, drawn into their own picture at the size of the finished one.
      renderer.getDrawingBufferSize(bufferSize);
      if (behindPicture.width !== bufferSize.x || behindPicture.height !== bufferSize.y) behindPicture.setSize(bufferSize.x, bufferSize.y);
      const aspect = aspectNow();
      camera.left = -aspect;
      camera.right = aspect;
      camera.updateProjectionMatrix();
      camera.position.set(shakeX, shakeY, 0);
      renderer.getClearColor(clearWas);
      const alphaWas = renderer.getClearAlpha();
      const autoClear = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0); // nothing where there is no balloon
      renderer.setRenderTarget(behindPicture);
      renderer.render(behindScene, camera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(clearWas, alphaWas);
      renderer.autoClear = autoClear;
      behindWorks = setBehind(behindPicture.texture);
      behindShown = true;
    },
    draw() {
      if (!scene.children.length) return;
      const aspect = aspectNow();
      if (camera.right !== aspect) {
        camera.left = -aspect;
        camera.right = aspect;
        camera.updateProjectionMatrix();
      }
      camera.position.set(shakeX, shakeY, 0); // the props shake with the rest of the picture
      // Over whatever has just been drawn, without clearing it.
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
    },
  };
}
