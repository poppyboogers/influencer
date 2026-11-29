import type { Vec3 } from './body';

/**
 * Reactions: what the 100 to 999 coin gifts do. Unlike the cheaper gifts these do not fall into
 * the pile. Each is a short scene of its own, made from:
 *
 *   - coloured light on the character and the seat;
 *   - pictures (TikTok's own gift pictures, and drawn ones) placed on or near him, which follow
 *     him as he moves.
 *
 * Shows: a gift's picture pops in large beside his head, a little above it, stays for four
 * seconds with its own lights and its own animation, and pops out.
 *   Wanted Stars     red and blue police lights; the picture moves toward the camera and back,
 *                    with soft red and blue spotlight beams behind it.
 *   Hand Heart       pink light that beats like a heart; the picture beats with it, and small
 *                    hearts rise from behind it.
 *   Game Controller  the light flickers through colours like a game on a screen; the controller
 *                    rumbles and its four buttons are mashed one after another.
 *   Confetti         flashes of gold, pink and blue; the picture bounces, and confetti is fired
 *                    across the whole picture from both bottom corners.
 *   Any other gift   from 100 to 999 coins gets a show too, in a style of its own (STYLES below
 *                    for the ones given a style by name; the rest are given one that is always
 *                    the same for the same gift): the picture moves in one of six ways, with
 *                    sparkles, soft rays or hearts around it, and two-coloured light. The dearer
 *                    the gift, the bigger and brighter.
 * There is one place for a show each side of his head. A second show takes the free side; a third
 * takes the place of the older one. The same gift again starts its four seconds again.
 *
 * Wearables (WEARABLES below): each is worn in one place (`slot`) and comes off by itself after
 * `REACTIONS.wearFor` seconds. A new wearable takes the place of whatever is already worn in the
 * same slot (a cowboy hat replaces a crown); one worn somewhere else is left on (sunglasses do
 * not replace a crown).
 *   Tsar             the crown drops onto his head and sits there crooked.
 *
 * All the numbers to tune are in REACTIONS and WEARABLES.
 */
export const REACTIONS = {
  /** Seconds a wearable stays on before it comes off by itself. */
  wearFor: 4,
  /** Seconds a picture takes to pop in (it swells a little past full size, then settles) and to pop out. */
  popIn: 0.25,
  popOut: 0.18,
  /** A wearable that drops on: it falls from this far above its place, in this many seconds, then bounces this high. */
  from: 0.5,
  fall: 0.35,
  bounce: 0.05,
  show: {
    /** Seconds a show lasts. The same gift again while it plays starts them again. */
    seconds: 4,
    /** The gift's picture: its width in model units, and how high above the shoulder it floats (0.52 = a little above the top of his head). */
    width: 0.3,
    above: 0.52,
    /** How far it bobs up and down. */
    bob: 0.015,
    /** Brightness of a show's lights: 1 = about as bright as the monitor's light. */
    bright: 2.1,
    /** Seconds the lights take to die away at the end. */
    fade: 0.5,
  },
  /** Shows that were not purpose-made (any other gift from 100 to 999 coins). */
  styled: {
    /** How much bigger the picture is at 1,000 coins than at 100, and how much brighter the light, as shares. */
    grow: 0.2,
    brighter: 0.3,
    /** Sparkles around a 100-coin gift (twice as many at 1,000), their width against the picture's; how many rays. */
    sparkles: 6,
    sparkleSize: 0.22,
    rays: 6,
    /** How many times a second its two colours of light swap sides. */
    swaps: 1.2,
  },
  wanted: {
    /** How many times a second the lights swap sides, and how many times each flickers while it is on a side. */
    swaps: 1.6,
    flicker: 3,
    /** The two colours, as red, green, blue. No green: the chroma key would cut it out. */
    red: [1, 0.05, 0.08] as Vec3,
    blue: [0.1, 0.25, 1] as Vec3,
    /** It moves toward the camera and back: this far each way (model units), this many times a second, growing and shrinking by this share as it does. */
    reach: 0.07,
    pumps: 0.9,
    swell: 0.16,
    /**
     * The spotlight beams behind it. Each is separate: they all circle together (`spin` turns a
     * second), and each also swings to and fro on its own (`swing` degrees either way) and
     * stretches and shrinks on its own (`stretch`, as a share of its length).
     */
    beamCount: 6,
    /** How long the beams are: the width of the whole wheel of them against the picture's width. */
    beams: 2.6,
    spin: 0.4,
    swing: 22,
    stretch: 0.2,
    /** Half the width of one beam, in radians; how blurred it is (0 = sharp, 14 = very soft); how strong (0 = invisible, 1 = solid). */
    beamWidth: 0.3,
    blur: 7,
    strength: 0.75,
  },
  handHeart: {
    /** Heartbeats a second, and how much the picture swells on each beat. */
    beats: 1.25,
    swell: 0.22,
    /** The light's colour. */
    pink: [1, 0.12, 0.45] as Vec3,
    /** The small hearts that rise from behind it: how many, their width against the picture's, how high they rise (model units), and the seconds each takes. */
    hearts: 7,
    heartSize: 0.3,
    rise: 0.42,
    riseFor: 1.5,
  },
  controller: {
    /** How far the controller shakes (model units) and how many times a second. */
    rumble: 0.012,
    rattle: 23,
    /** Button presses a second, and the buttons' width against the controller's. */
    presses: 7,
    buttonSize: 0.3,
    /** Changes of the light's colour a second, and the colours it goes through (no greens). */
    flickers: 9,
    colours: [[0.3, 0.5, 1], [1, 0.25, 0.3], [1, 0.8, 0.2], [0.9, 0.3, 1], [0.3, 0.9, 1], [1, 1, 1]] as Vec3[],
  },
  confetti: {
    /** When the cannons fire, in seconds from the start. */
    bursts: [0, 0.7, 1.5],
    /** How high the picture bounces (model units) and bounces a second. */
    hop: 0.06,
    hops: 1.6,
    /** Changes of the light's colour a second, and the colours. */
    flashes: 5,
    colours: [[1, 0.75, 0.15], [1, 0.2, 0.6], [0.25, 0.55, 1]] as Vec3[],
  },
};

/** Where a wearable is worn. Only one thing is worn in each place at a time. */
export type Slot = 'head' | 'eyes';

export interface Wearable {
  slot: Slot;
  /** Its picture, a file in the app's gifts folder. */
  file: string;
  /** Its width, in model units (his head is about 0.2 wide). */
  width: number;
  /** How crooked it sits, in degrees, and how much it rocks. */
  tilt: number;
  rock: number;
  /** true = it drops on from above and bounces; false = it pops in where it is worn. */
  drops: boolean;
}

/** The wearables, by gift name in small letters. Add a cowboy hat or sunglasses here. */
export const WEARABLES: Record<string, Wearable> = {
  tsar: { slot: 'head', file: 'tsar.webp', width: 0.21, tilt: 13, rock: 2.5, drops: true },
};

/** Which side of the picture each purpose-made show prefers: -1 = the left (above his right shoulder), 1 = the right. */
const SHOW_SIDE: Record<string, number> = { 'wanted stars': -1, 'hand heart': 1, 'game controller': -1, confetti: 1 };

/** How a gift's picture moves in a show that was not purpose-made. */
export type Motion =
  | 'pump' // toward the camera and back
  | 'hop' // bouncing along
  | 'glide' // drifting smoothly from side to side
  | 'rumble' // shaking in bursts
  | 'beat' // swelling like a heartbeat
  | 'sway'; // rocking from side to side
/** What is around it. */
export type Deco = 'sparkles' | 'rays' | 'hearts';
export interface Style {
  motion: Motion;
  deco: Deco;
  /** The two colours of its light and its rays, as red, green, blue. No greens: the chroma key would cut them out. */
  colours: [Vec3, Vec3];
  /** Fires the cannons: 'paper' = confetti, 'gold' = a shower of gold. */
  shower?: 'paper' | 'gold';
}
/** Styles given by name (small letters). Add a gift here to choose how its show looks. */
export const STYLES: Record<string, Style> = {
  corgi: { motion: 'hop', deco: 'sparkles', colours: [[1, 0.55, 0.15], [1, 0.85, 0.5]] },
  'money gun': { motion: 'pump', deco: 'rays', colours: [[1, 0.75, 0.15], [1, 0.95, 0.6]], shower: 'gold' },
  swan: { motion: 'glide', deco: 'rays', colours: [[0.4, 0.6, 1], [0.9, 0.95, 1]] },
  train: { motion: 'rumble', deco: 'sparkles', colours: [[1, 0.8, 0.45], [1, 1, 1]] },
};
/** What the rest are given: one of each, picked by the gift's name, so a gift always looks the same. */
const MOTIONS: Motion[] = ['pump', 'hop', 'glide', 'beat', 'sway', 'rumble'];
const DECOS: Deco[] = ['sparkles', 'rays', 'sparkles', 'hearts'];
const COLOURS: [Vec3, Vec3][] = [
  [[1, 0.75, 0.15], [1, 1, 1]], // gold and white
  [[1, 0.2, 0.6], [0.3, 0.55, 1]], // pink and blue
  [[0.3, 0.85, 1], [0.8, 0.35, 1]], // cyan and violet
  [[1, 0.5, 0.15], [1, 0.2, 0.3]], // orange and red
  [[0.7, 0.4, 1], [1, 0.8, 0.3]], // violet and gold
];
function styleFor(gift: string): Style {
  if (STYLES[gift]) return STYLES[gift];
  let n = 0;
  for (let i = 0; i < gift.length; i++) n = (n * 31 + gift.charCodeAt(i)) % 100003;
  return { motion: MOTIONS[n % MOTIONS.length], deco: DECOS[(n >> 3) % DECOS.length], colours: COLOURS[(n >> 5) % COLOURS.length] };
}

/** A coloured light on the character from one side of the picture. */
export interface WashLight {
  /** Red, green, blue, already scaled by brightness. */
  colour: Vec3;
  /** Where it comes from: -1 = the picture's left, 1 = its right. */
  side: number;
}

/** Where on him a picture is placed. 'rightShoulder' is his own right: the left of the picture. */
export type Anchor = Slot | 'rightShoulder' | 'leftShoulder';

/** A picture placed on or near him this frame. */
export interface PlacedPicture {
  /** Stays the same from frame to frame for the same picture. */
  key: string;
  url: string;
  anchor: Anchor;
  /** Its width, in model units. */
  width: number;
  /** How far above its place it is, in model units. */
  lift: number;
  /** Its tilt, in radians. */
  tilt: number;
  /** How far toward the camera it is moved, in model units (0 if left out). */
  forward?: number;
  /** How far toward the picture's right it is moved, in model units (0 if left out). */
  aside?: number;
  /** A see-through glow of this strength (0..1) with soft edges, instead of a solid cut-out. */
  soft?: number;
}

export interface ReactionAction {
  /** Coloured lights to add this frame; null for none. */
  lights: WashLight[] | null;
  /** The pictures to show this frame. */
  pictures: PlacedPicture[];
  /** The cannons that fire this frame: one entry for each time, saying what they fire. */
  confetti: ('paper' | 'gold')[];
}

export interface Reactions {
  /**
   * Starts a show, by gift name in small letters. A gift with no purpose-made show gets one in its
   * own style, with `url` as its picture (a wrapped present if there is none) and sized by `coins`.
   */
  show(gift: string, url?: string, coins?: number): void;
  /** Puts a wearable on, by gift name; whatever is worn in the same place comes off. Returns false if there is no such wearable. */
  wear(gift: string): boolean;
  /** Whether a gift has a purpose-made show or is a wearable. */
  has(gift: string): boolean;
  /** Once a frame. */
  update(dt: number): ReactionAction;
  /** Whether a reaction is playing. */
  playing(): boolean;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const tint = (c: Vec3, by: number): Vec3 => [c[0] * by, c[1] * by, c[2] * by];
/** Size while popping in: swells a little past full size, then settles. */
const popIn = (age: number) => {
  const p = clamp01(age / REACTIONS.popIn);
  return p < 1 ? Math.sin(p * Math.PI * 0.5) * (1 + 0.35 * Math.sin(p * Math.PI)) : 1;
};
/** Size while popping out, from the seconds left. */
const popOut = (left: number) => smooth(clamp01(left / REACTIONS.popOut));
/** A different number 0..1 for each whole number. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---- drawn pictures ---------------------------------------------------------------------------

const drawnPictures: Record<string, string> = {};
/** A picture drawn once and kept, as an address the page can load. The drawing starts at the middle. */
function drawn(name: string, paint: (g: CanvasRenderingContext2D, size: number) => void): string {
  if (drawnPictures[name]) return drawnPictures[name];
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.translate(size / 2, size / 2);
  paint(g, size);
  return (drawnPictures[name] = c.toDataURL());
}

/**
 * One spotlight beam for behind the Wanted Stars picture, red or blue: it fans out from the middle
 * of its picture toward the right, blurred into a soft glow. Each beam on screen is its own copy
 * of one of these, turned its own way.
 */
const beamUrl = (colour: 'red' | 'blue') => rayUrl(colour === 'red' ? [1, 0.18, 0.25] : [0.24, 0.47, 1]);
/** The same in any colour. */
const rayUrl = (colour: Vec3) =>
  drawn(`ray ${colour.join()}`, (g, size) => {
    const w = REACTIONS.wanted;
    g.filter = `blur(${w.blur}px)`;
    const length = size * 0.44;
    // It fades out toward its far end.
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, length);
    const rgb = colour.map((v) => Math.round(255 * v)).join(', ');
    fade.addColorStop(0, `rgba(${rgb}, 1)`);
    fade.addColorStop(0.65, `rgba(${rgb}, 0.9)`);
    fade.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, length, -w.beamWidth, w.beamWidth);
    g.closePath();
    g.fill();
  });

/** A small heart, pink or red, with a shine. */
const heartUrl = (colour: 'pink' | 'red') =>
  drawn(`heart ${colour}`, (g, size) => {
    const heart = (scale: number, fill: string) => {
      const s = size * scale;
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, s * 1.05);
      g.bezierCurveTo(-s * 1.7, -s * 0.1, -s * 0.8, -s * 1.15, 0, -s * 0.35);
      g.bezierCurveTo(s * 0.8, -s * 1.15, s * 1.7, -s * 0.1, 0, s * 1.05);
      g.fill();
    };
    heart(0.36, colour === 'pink' ? '#b0125e' : '#8e0c1a');
    heart(0.31, colour === 'pink' ? '#ff4fa3' : '#ff2f48');
    g.fillStyle = 'rgba(255, 255, 255, 0.7)';
    g.beginPath();
    g.ellipse(-size * 0.13, -size * 0.12, size * 0.06, size * 0.035, -0.7, 0, Math.PI * 2);
    g.fill();
  });

/** A four-pointed sparkle. */
const sparkleUrl = () =>
  drawn('sparkle', (g, size) => {
    const star = (reach: number, waist: number, fill: string) => {
      g.fillStyle = fill;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = size * (i % 2 === 0 ? reach : waist);
        g[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    };
    star(0.47, 0.1, '#ffd23a');
    star(0.38, 0.07, '#ffffff');
  });

/** A wrapped present: the picture of a gift there is no picture of. */
const presentUrl = () =>
  drawn('present', (g, size) => {
    const box = (x: number, y: number, w: number, h: number, colour: string) => {
      g.fillStyle = colour;
      g.fillRect(x * size, y * size, w * size, h * size);
    };
    box(-0.3, -0.12, 0.6, 0.46, '#7a3fd0');
    box(-0.34, -0.22, 0.68, 0.16, '#9a5cf0');
    box(-0.05, -0.22, 0.1, 0.56, '#ffd24a');
    g.strokeStyle = '#ffd24a';
    g.lineWidth = size * 0.045;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * size * 0.1, -size * 0.29, size * 0.09, size * 0.06, side * 0.5, 0, Math.PI * 2);
      g.stroke();
    }
  });

/** A game controller, drawn (there is no TikTok picture of this gift in the app yet). */
const controllerUrl = () =>
  drawn('controller', (g, size) => {
    const body = (grow: number, fill: string) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(-size * 0.34 - grow, -size * 0.17 - grow, size * 0.68 + 2 * grow, size * 0.3 + 2 * grow, size * 0.13);
      g.fill();
      // The two grips.
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(side * size * 0.26, size * 0.12, size * 0.1 + grow, size * 0.17 + grow, side * -0.35, 0, Math.PI * 2);
        g.fill();
      }
    };
    body(size * 0.025, '#12141c');
    body(0, '#3a3f55');
    g.fillStyle = '#565d7c'; // a shine along the top
    g.beginPath();
    g.roundRect(-size * 0.27, -size * 0.145, size * 0.54, size * 0.05, size * 0.025);
    g.fill();
    // The direction pad.
    g.fillStyle = '#12141c';
    g.fillRect(-size * 0.25, -size * 0.045, size * 0.15, size * 0.05);
    g.fillRect(-size * 0.2, -size * 0.095, size * 0.05, size * 0.15);
    // The two sticks.
    for (const x of [-0.08, 0.08]) {
      g.fillStyle = '#12141c';
      g.beginPath();
      g.arc(size * x, size * 0.07, size * 0.045, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6a7194';
      g.beginPath();
      g.arc(size * x, size * 0.07, size * 0.025, 0, Math.PI * 2);
      g.fill();
    }
    // Where the four buttons go (the lit ones are separate pictures, over these).
    g.fillStyle = '#12141c';
    for (const [x, y] of BUTTONS.map((b) => b.at)) {
      g.beginPath();
      g.arc(size * x, size * y, size * 0.036, 0, Math.PI * 2);
      g.fill();
    }
  });

/** The controller's four buttons: where each is on the controller's picture (shares of its width, from the middle), and its colour. */
const BUTTONS: { at: [number, number]; colour: string; glow: string }[] = [
  { at: [0.2, -0.085], colour: '#ffd23a', glow: '#fff3b0' },
  { at: [0.265, -0.02], colour: '#ff3b4e', glow: '#ffb3ba' },
  { at: [0.2, 0.045], colour: '#3d7bff', glow: '#b3ccff' },
  { at: [0.135, -0.02], colour: '#e04dff', glow: '#f3bfff' },
];
/** One button, lit: a bright disc with rays around it. */
const buttonUrl = (i: number) =>
  drawn(`button ${i}`, (g, size) => {
    const b = BUTTONS[i];
    g.strokeStyle = b.colour;
    g.lineWidth = size * 0.05;
    g.lineCap = 'round';
    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * size * 0.3, Math.sin(a) * size * 0.3);
      g.lineTo(Math.cos(a) * size * 0.44, Math.sin(a) * size * 0.44);
      g.stroke();
    }
    g.fillStyle = b.colour;
    g.beginPath();
    g.arc(0, 0, size * 0.24, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = b.glow;
    g.beginPath();
    g.arc(0, 0, size * 0.13, 0, Math.PI * 2);
    g.fill();
  });

// ---- the reactions ----------------------------------------------------------------------------

interface Show {
  /** The gift's name, in small letters. */
  kind: string;
  /** For a show that was not purpose-made: its picture, its price and its style. */
  url: string;
  coins: number;
  style: Style;
  /** Seconds it has been playing. */
  age: number;
  /** -1 = on the left of the picture, 1 = on the right. */
  side: number;
  /** How many times its confetti cannons have fired. */
  fired: number;
}

/**
 * @param pictureUrl the address of a gift picture, from its file name
 */
export function createReactions(pictureUrl: (file: string) => string): Reactions {
  /** The shows playing, oldest first: at most one each side. */
  const shows: Show[] = [];
  /** What is worn in each place, and for how long it has been. */
  const worn = new Map<Slot, { gift: string; what: Wearable; age: number; side: number }>();

  /** One show's pictures and lights this frame. Returns its lights. */
  function play(show: Show, left: number, pictures: PlacedPicture[]): WashLight[] {
    const { show: s } = REACTIONS;
    const t = show.age;
    const anchor: Anchor = show.side < 0 ? 'rightShoulder' : 'leftShoulder';
    const key = `show ${show.side}`;
    const pop = popIn(t) * popOut(left);
    const lift = s.above + s.bob * Math.sin(t * 2.6);
    const level = s.bright * smooth(clamp01(left / s.fade));
    const base = { anchor, lift, tilt: 0.06 * Math.sin(t * 1.7) };

    if (show.kind === 'wanted stars') {
      const w = REACTIONS.wanted;
      // Behind it, the red and blue spotlight beams: circling together, each also moving on its own.
      const round = t * w.spin * Math.PI * 2;
      for (let b = 0; b < w.beamCount; b++) {
        const own = Math.sin(t * (1.7 + 0.53 * b) + b * 2.1); // this beam's own to and fro
        const reach = 1 + w.stretch * Math.sin(t * (2.3 + 0.37 * b) + b * 1.3);
        pictures.push({
          key: `${key} beam ${b}`,
          url: beamUrl(b % 2 === 0 ? 'red' : 'blue'),
          anchor,
          width: s.width * w.beams * pop * reach,
          lift,
          tilt: round + (b / w.beamCount) * Math.PI * 2 + (own * w.swing * Math.PI) / 180,
          forward: -w.reach - 0.03 - b * 0.004,
          soft: w.strength,
        });
      }
      // The picture moves toward the camera and back.
      const pump = Math.sin(t * w.pumps * Math.PI * 2);
      pictures.push({ ...base, key, url: pictureUrl('wanted-stars.webp'), width: s.width * pop * (1 + w.swell * pump), forward: w.reach * pump });
      // Red on one side and blue on the other, swapping sides, each flickering while it is lit.
      const turn = t * w.swaps;
      const swapped = Math.floor(turn) % 2 === 1;
      const flash = 0.25 + 0.75 * Math.pow(Math.abs(Math.sin((turn - Math.floor(turn)) * Math.PI * w.flicker)), 0.6);
      return [
        { colour: tint(w.red, level * flash), side: swapped ? 1 : -1 },
        { colour: tint(w.blue, level * flash), side: swapped ? -1 : 1 },
      ];
    }

    if (show.kind === 'hand heart') {
      const h = REACTIONS.handHeart;
      // A heartbeat: two quick beats, then a rest.
      const beat = (t * h.beats) % 1;
      const thump = Math.max(Math.exp(-beat * 9), 0.7 * Math.exp(-Math.max(0, beat - 0.28) * 9) * (beat > 0.28 ? 1 : 0));
      // Small hearts rise from behind it, one after another, swelling as they come and shrinking as they go.
      for (let i = 0; i < h.hearts; i++) {
        const life = (t / h.riseFor + i / h.hearts) % 1;
        const round = Math.floor(t / h.riseFor + i / h.hearts);
        const sway = hash(i * 7.3 + round) - 0.5;
        pictures.push({
          key: `${key} heart ${i}`,
          url: heartUrl(i % 2 === 0 ? 'pink' : 'red'),
          anchor,
          width: s.width * h.heartSize * pop * Math.sin(life * Math.PI) * (0.7 + 0.6 * hash(i + 0.5)),
          lift: lift + h.rise * life,
          aside: sway * s.width * 1.1 + 0.02 * Math.sin(t * 3 + i),
          tilt: sway * 0.6,
          forward: -0.04 - i * 0.003,
        });
      }
      pictures.push({ ...base, key, url: pictureUrl('hand-heart.webp'), width: s.width * pop * (1 + h.swell * thump) });
      const glow = level * (0.35 + 0.65 * thump);
      return [{ colour: tint(h.pink, glow), side: -1 }, { colour: tint(h.pink, glow), side: 1 }];
    }

    if (show.kind === 'game controller') {
      const c = REACTIONS.controller;
      // It rumbles in bursts.
      const rumbling = Math.sin(t * 5.1) > -0.3 ? 1 : 0.15;
      const shakeX = c.rumble * rumbling * Math.sin(t * c.rattle * Math.PI * 2);
      const shakeY = c.rumble * rumbling * Math.sin(t * c.rattle * Math.PI * 2 * 1.31 + 1);
      const width = s.width * pop;
      pictures.push({ ...base, key, url: controllerUrl(), width, lift: lift + shakeY, aside: shakeX, tilt: 0.1 * Math.sin(t * 6.3) });
      // Its buttons are mashed one after another: each lights up as it is pressed.
      const press = t * c.presses;
      const which = Math.floor(hash(Math.floor(press)) * BUTTONS.length);
      const lit = 1 - (press - Math.floor(press));
      BUTTONS.forEach((b, i) => {
        pictures.push({
          key: `${key} button ${i}`,
          url: buttonUrl(i),
          anchor,
          width: i === which ? width * c.buttonSize * (0.6 + 0.6 * lit) : 0,
          lift: lift + shakeY - b.at[1] * width,
          aside: shakeX + b.at[0] * width,
          tilt: 0,
          forward: 0.02,
        });
      });
      // The light flickers through colours, like a game on a screen.
      const step = Math.floor(t * c.flickers);
      const colour = c.colours[Math.floor(hash(step + 0.3) * c.colours.length)];
      const bright = level * (0.45 + 0.55 * hash(step + 0.7));
      return [{ colour: tint(colour, bright), side: -1 }, { colour: tint(colour, bright), side: 1 }];
    }

    if (show.kind !== 'confetti') return playStyled(show, left, pictures);

    // Confetti: the picture bounces, the cannons fire, and the light flashes.
    const f = REACTIONS.confetti;
    const hop = f.hop * Math.abs(Math.sin(t * f.hops * Math.PI));
    pictures.push({ ...base, key, url: pictureUrl('confetti.webp'), width: s.width * pop, lift: lift + hop, tilt: 0.18 * Math.sin(t * f.hops * Math.PI * 2) });
    const step = Math.floor(t * f.flashes);
    const fading = 1 - 0.6 * (t * f.flashes - step);
    return [
      { colour: tint(f.colours[step % f.colours.length], level * fading), side: -1 },
      { colour: tint(f.colours[(step + 1) % f.colours.length], level * fading), side: 1 },
    ];
  }

  /** A show that was not purpose-made: the gift's picture, moving in its style's way, with its style's decoration and light. */
  function playStyled(show: Show, left: number, pictures: PlacedPicture[]): WashLight[] {
    const { show: s, styled: y } = REACTIONS;
    const { style } = show;
    const t = show.age;
    const anchor: Anchor = show.side < 0 ? 'rightShoulder' : 'leftShoulder';
    const key = `show ${show.side}`;
    const pop = popIn(t) * popOut(left);
    // The dearer the gift, the grander: 0 at 100 coins, 1 at 1,000.
    const grand = clamp01(Math.log10(Math.max(100, show.coins) / 100));
    const width = s.width * (1 + y.grow * grand);
    // A bigger picture sits a little lower, so its top stays in the picture.
    let lift = s.above - (width - s.width) * 0.6 + s.bob * Math.sin(t * 2.6);
    let aside = 0;
    let forward = 0;
    let tilt = 0.06 * Math.sin(t * 1.7);
    let scale = 1;
    if (style.motion === 'pump') {
      const pump = Math.sin(t * 0.9 * Math.PI * 2);
      scale = 1 + 0.16 * pump;
      forward = 0.07 * pump;
    } else if (style.motion === 'hop') {
      lift += 0.07 * Math.abs(Math.sin(t * Math.PI * 1.8));
      aside = 0.04 * Math.sin(t * Math.PI * 0.9);
      tilt = 0.16 * Math.sin(t * Math.PI * 1.8);
    } else if (style.motion === 'glide') {
      aside = 0.07 * Math.sin(t * 1.6);
      lift += 0.02 * Math.sin(t * 3.2);
      tilt = 0.1 * Math.cos(t * 1.6);
    } else if (style.motion === 'rumble') {
      const rumbling = Math.sin(t * 5.1) > -0.3 ? 1 : 0.15;
      aside = 0.012 * rumbling * Math.sin(t * 23 * Math.PI * 2);
      lift += 0.012 * rumbling * Math.sin(t * 30 * Math.PI * 2 + 1);
    } else if (style.motion === 'beat') {
      const beat = (t * 1.25) % 1;
      scale = 1 + 0.2 * Math.max(Math.exp(-beat * 9), beat > 0.28 ? 0.7 * Math.exp(-(beat - 0.28) * 9) : 0);
    } else {
      tilt = 0.28 * Math.sin(t * 3.1);
      scale = 1 + 0.07 * Math.sin(t * 6.2);
    }

    if (style.deco === 'rays') {
      // Soft rays in its two colours, circling slowly behind it, each stretching on its own.
      for (let b = 0; b < y.rays; b++) {
        pictures.push({
          key: `${key} beam ${b}`,
          url: rayUrl(style.colours[b % 2]),
          anchor,
          width: width * 2.4 * pop * (1 + 0.2 * Math.sin(t * (2.3 + 0.37 * b) + b * 1.3)),
          lift,
          aside,
          tilt: t * 0.25 * Math.PI * 2 + (b / y.rays) * Math.PI * 2 + 0.3 * Math.sin(t * (1.7 + 0.53 * b) + b * 2.1),
          forward: -0.1 - b * 0.004,
          soft: 0.75,
        });
      }
    } else if (style.deco === 'hearts') {
      const h = REACTIONS.handHeart;
      for (let i = 0; i < h.hearts; i++) {
        const life = (t / h.riseFor + i / h.hearts) % 1;
        const sway = hash(i * 7.3 + Math.floor(t / h.riseFor + i / h.hearts)) - 0.5;
        pictures.push({
          key: `${key} heart ${i}`,
          url: heartUrl(i % 2 === 0 ? 'pink' : 'red'),
          anchor,
          width: width * h.heartSize * pop * Math.sin(life * Math.PI) * (0.7 + 0.6 * hash(i + 0.5)),
          lift: lift + h.rise * life,
          aside: sway * width * 1.1,
          tilt: sway * 0.6,
          forward: -0.04 - i * 0.003,
        });
      }
    } else {
      // Sparkles circling it, each twinkling on its own. More of them for a dearer gift.
      const count = Math.round(y.sparkles * (1 + grand));
      for (let i = 0; i < count; i++) {
        const round = t * 1.1 + (i / count) * Math.PI * 2;
        const far = width * (0.5 + 0.22 * hash(i + 0.2));
        const twinkle = Math.pow(Math.abs(Math.sin(t * (2.2 + 1.3 * hash(i + 0.6)) + i * 1.7)), 2);
        pictures.push({
          key: `${key} sparkle ${i}`,
          url: sparkleUrl(),
          anchor,
          width: width * y.sparkleSize * pop * twinkle,
          lift: lift + Math.sin(round) * far * 0.7,
          aside: aside + Math.cos(round) * far,
          tilt: t * 1.5 + i,
          forward: forward + 0.03,
        });
      }
    }
    pictures.push({ key, url: show.url || presentUrl(), anchor, width: width * pop * scale, lift, aside, tilt, forward });

    // Its two colours, one each side, swapping sides and pulsing.
    const turn = t * y.swaps;
    const swapped = Math.floor(turn) % 2 === 1;
    const pulse = 0.55 + 0.45 * Math.abs(Math.sin((turn - Math.floor(turn)) * Math.PI));
    const level = s.bright * (0.8 + y.brighter * grand) * pulse * smooth(clamp01(left / s.fade));
    // A pale colour (gold, white) carries far more light than a deep red or blue: evened out, or it bleaches him.
    const even = (c: Vec3) => tint(c, (level * 1.1) / Math.max(1.1, c[0] + c[1] + c[2]));
    return [
      { colour: even(style.colours[0]), side: swapped ? 1 : -1 },
      { colour: even(style.colours[1]), side: swapped ? -1 : 1 },
    ];
  }

  return {
    show(gift, url = '', coins = 100) {
      const playing = shows.find((s) => s.kind === gift);
      if (playing) {
        // The same gift again: it stays, and its four seconds start again (the cannons fire again too).
        playing.age = Math.min(playing.age, REACTIONS.popIn);
        playing.fired = 0;
        return;
      }
      // Its own side if that is free, else the other side, else in place of the older show.
      const free = (side: number) => !shows.some((s) => s.side === side);
      let side = SHOW_SIDE[gift] ?? (gift.length % 2 === 0 ? -1 : 1);
      if (!free(side)) side = free(-side) ? -side : shows.shift()!.side;
      shows.push({ kind: gift, url, coins, style: styleFor(gift), age: 0, side, fired: 0 });
    },
    wear(gift) {
      const what = WEARABLES[gift];
      if (!what) return false;
      const on = worn.get(what.slot);
      // The same thing again: it stays on, and its time starts again. Anything else in that place is replaced.
      if (on && on.gift === gift) on.age = Math.min(on.age, REACTIONS.fall + 0.3);
      else worn.set(what.slot, { gift, what, age: 0, side: Math.random() < 0.5 ? -1 : 1 });
      return true;
    },
    has: (gift) => gift in SHOW_SIDE || gift in WEARABLES,
    playing: () => shows.length > 0 || worn.size > 0,
    update(dt) {
      const pictures: PlacedPicture[] = [];
      let lights: WashLight[] | null = null;
      const confetti: ('paper' | 'gold')[] = [];

      // Wearables.
      for (const [slot, on] of worn) {
        on.age += dt;
        const left = REACTIONS.wearFor - on.age;
        if (left <= 0) {
          worn.delete(slot);
          continue;
        }
        const { what } = on;
        let lift = 0;
        let size = popOut(left);
        let settled = 1;
        if (what.drops) {
          // It falls faster and faster, lands, and bounces once; knocked crooked as it lands.
          const fallen = clamp01(on.age / REACTIONS.fall);
          const since = on.age - REACTIONS.fall;
          const hop = since > 0 && since < 0.3 ? REACTIONS.bounce * Math.sin((since / 0.3) * Math.PI) : 0;
          lift = REACTIONS.from * (1 - fallen * fallen) + hop;
          settled = smooth(clamp01(since / 0.25));
        } else size *= popIn(on.age);
        const tilt = (((what.tilt + what.rock * Math.sin(on.age * 1.9)) * settled * on.side) * Math.PI) / 180;
        pictures.push({ key: `worn ${slot}`, url: pictureUrl(what.file), anchor: slot, width: what.width * size, lift, tilt });
      }

      // Shows. The lights are those of the newest one.
      for (let i = shows.length - 1; i >= 0; i--) {
        const show = shows[i];
        show.age += dt;
        const left = REACTIONS.show.seconds - show.age;
        if (left <= 0) {
          shows.splice(i, 1);
          continue;
        }
        const shower = show.kind === 'confetti' ? 'paper' : show.kind in SHOW_SIDE ? undefined : show.style.shower;
        if (shower) {
          const due = REACTIONS.confetti.bursts.filter((at) => at <= show.age).length;
          for (let n = show.fired; n < due; n++) confetti.push(shower);
          show.fired = Math.max(show.fired, due);
        }
        const its = play(show, left, pictures);
        lights ??= its;
      }
      return { lights, pictures, confetti };
    },
  };
}
