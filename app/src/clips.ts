/**
 * The clip player: plays a video scene's clip over the character's picture, in place of the live
 * character (see scenes.ts). The clips are in public/clips/.
 *
 * Each clip is loaded when the page opens and parked on its first picture, so it starts the
 * moment the lead-in ends. It is shown with a hard cut (its first picture is the lead-in's pose),
 * held on its last picture for a few seconds, and taken away with a short fade back to the live character.
 */
export interface ClipInfo {
  /** The file in public/clips/. */
  file: string;
  /** The gift's name as it is written in the thank-you ("Galaxy"). */
  gift: string;
  /**
   * The thank-you, drawn over the clip (it is never part of the clip itself): "thankyou <sender>
   * for the <gift>!", in blue with the sender's name in red. Its words fly out of the middle of
   * the picture one after another, starting `at` seconds into the clip, settle in two lines
   * centred `y` of the way down the picture (0 = top, 1 = bottom), and keep drifting about there.
   */
  thanks?: { at: number; y: number };
}

export interface ClipPlayer {
  /** Whether there is a clip for this gift that loaded. */
  has(gift: string): boolean;
  /** Plays the gift's clip, thanking the sender over it if one is given; `done` is called once when it ends (or at once if it cannot play). */
  play(gift: string, done: () => void, sender?: string): void;
  /** Takes away whatever is playing, now. */
  stop(): void;
}

/** Seconds the clip takes to fade away at its end, showing the live character again. */
export const CLIP_FADE = 0.5;
/** Seconds the clip's last picture is held before that fade, so the thank-you can be read. */
export const CLIP_HOLD = 3;
/** The thank-you's colours: the words, and the sender's name. */
const THANKS_BLUE = '#3fb4ff';
const THANKS_RED = '#ff2d2d';
/** The longest sender's name shown; a longer one is cut short. */
const LONGEST_NAME = 20;

/**
 * `picture` is the element the clip covers (the character's canvas); `clips` maps a gift's name in
 * small letters to its clip; `url` turns a file name into its address.
 */
export function createClipPlayer(picture: HTMLElement, clips: Record<string, ClipInfo>, url: (file: string) => string): ClipPlayer {
  const videos = new Map<string, HTMLVideoElement>();
  const broken = new Set<string>();
  let playing: { video: HTMLVideoElement; done: () => void } | null = null;

  // The thank-you, over the clip. A dark edge round every letter keeps blue readable on a blue sky.
  const label = document.createElement('div');
  label.style.cssText =
    'position:fixed;z-index:10;pointer-events:none;opacity:0;text-align:center;white-space:nowrap;line-height:1.25;transform:translateY(-50%);' +
    'font-weight:900;font-family:system-ui,sans-serif;letter-spacing:.03em;' +
    'text-shadow:0 0 .05em #000,0 0 .1em #000,0 0 .16em #000,0 .05em .14em #000,0 0 .6em rgba(255,255,255,.4);';
  document.body.append(label);

  function showThanks(info: ClipInfo, sender: string) {
    label.replaceChildren();
    if (!info.thanks) return;
    const who = [...sender.trim()].slice(0, LONGEST_NAME).join('') || 'you';
    const lines = [
      [{ text: 'thankyou', colour: THANKS_BLUE }, { text: who, colour: THANKS_RED }],
      [{ text: 'for', colour: THANKS_BLUE }, { text: 'the', colour: THANKS_BLUE }, { text: `${info.gift}!`, colour: THANKS_BLUE }],
    ];
    const box = picture.getBoundingClientRect();
    // As large as lets the longer line fit across the picture.
    const longest = Math.max(...lines.map((line) => line.map((word) => word.text).join(' ').length));
    const size = Math.min(box.width * 0.078, (box.width * 0.9) / longest / 0.64);
    Object.assign(label.style, { left: `${box.left}px`, top: `${box.top + box.height * info.thanks.y}px`, width: `${box.width}px`, fontSize: `${size}px`, transition: 'none', opacity: '1' });
    const rise = (0.45 - info.thanks.y) * box.height; // from the middle of the picture, where the rush comes from
    const any = (reach: number) => (Math.random() - 0.5) * 2 * reach;
    let count = 0;
    for (const line of lines) {
      const row = document.createElement('div');
      for (const word of line) {
        // Two parts to a word: the outer one flies it in, the inner one keeps it drifting.
        const fly = document.createElement('span');
        const drift = document.createElement('span');
        fly.style.cssText = 'display:inline-block;margin:0 .17em;';
        drift.style.cssText = `display:inline-block;color:${word.colour};`;
        drift.textContent = word.text;
        fly.append(drift);
        row.append(fly);
        fly.animate(
          [
            { transform: `translate(${any(size * 2)}px, ${rise}px) scale(0.02) rotate(${any(160)}deg)`, opacity: 0 },
            { opacity: 1, offset: 0.2 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 900, delay: (info.thanks.at + count * 0.16) * 1000, easing: 'cubic-bezier(.15,.8,.25,1)', fill: 'both' },
        );
        // Each word wanders its own way, at its own pace: a little along, up and down, and round.
        const place = () => `translate(${any(0.22)}em, ${any(0.28)}em) rotate(${any(9)}deg) scale(${1 + any(0.07)})`;
        drift.animate([{ transform: place() }, { transform: place() }, { transform: place() }, { transform: place() }], {
          duration: 2600 + Math.random() * 2200,
          delay: -Math.random() * 2000,
          iterations: Infinity,
          direction: 'alternate',
          easing: 'ease-in-out',
        });
        count++;
      }
      label.append(row);
    }
  }

  for (const [gift, { file }] of Object.entries(clips)) {
    const video = document.createElement('video');
    video.src = url(file);
    video.preload = 'auto';
    video.playsInline = true;
    video.style.cssText = 'position:fixed;object-fit:cover;background:#000;opacity:0;pointer-events:none;z-index:9;';
    video.addEventListener('error', () => {
      broken.add(gift);
      console.warn(`The clip for "${gift}" did not load: ${file}`);
    });
    document.body.append(video);
    videos.set(gift, video);
  }

  /** Over the character's picture, wherever that is on the page just now. */
  function cover(video: HTMLVideoElement) {
    const box = picture.getBoundingClientRect();
    Object.assign(video.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  }

  let holding = 0;
  let parking = 0;
  function finish(fade: boolean) {
    clearTimeout(holding);
    if (!playing) return;
    const { video, done } = playing;
    playing = null;
    video.style.transition = label.style.transition = fade ? `opacity ${CLIP_FADE}s` : 'none';
    video.style.opacity = label.style.opacity = '0';
    // Back to its first picture once it is out of sight, ready for next time.
    const park = () => {
      if (playing?.video === video) return;
      video.pause();
      video.currentTime = 0;
    };
    clearTimeout(parking);
    if (fade) parking = window.setTimeout(park, CLIP_FADE * 1000 + 50);
    else park();
    done();
  }

  window.addEventListener('resize', () => playing && cover(playing.video));

  return {
    has: (gift) => videos.has(gift) && !broken.has(gift),
    play(gift, done, sender) {
      const video = videos.get(gift);
      if (!video || broken.has(gift)) return done();
      if (playing) finish(false);
      clearTimeout(parking); // the one before may still be fading away: this one must not be parked by it
      playing = { video, done };
      cover(video);
      showThanks(clips[gift], sender ?? '');
      video.currentTime = 0;
      video.style.transition = 'none';
      video.style.opacity = '1';
      // At its end it stays on its last picture for a while, then fades away.
      video.onended = () => {
        if (playing?.video !== video) return;
        clearTimeout(holding);
        holding = window.setTimeout(() => playing?.video === video && finish(true), CLIP_HOLD * 1000);
      };
      video.muted = false;
      // A browser may refuse sound before the page has been clicked: then play it silent.
      video.play().catch(() => {
        video.muted = true;
        return video.play();
      }).catch(() => playing?.video === video && finish(false));
    },
    stop: () => finish(false),
  };
}
