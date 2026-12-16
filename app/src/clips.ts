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
   * The thank-you, drawn over the clip (it is never part of the clip itself), in Vanduude's own
   * voice — a random pick from THANKS below, with the sender's name dropped in. Its words bounce
   * in one after another starting `at` seconds into the clip, filling most of the picture, and
   * keep drifting about once settled.
   */
  thanks?: { at: number };
  /** Seconds the clip's last picture is held before it fades back to the live character. Default: no hold. */
  hold?: number;
}

/**
 * Vanduude's own thank-yous, chosen at random. Staunch, a little dark, sweary Kiwi — not polite,
 * not soft; `{name}` is swapped for the sender. Each entry is already broken into the lines it
 * should pop in on.
 */
const THANKS = [
  [['Chur,'], ['{name}.'], ['Absolute', 'fucking', 'menace!']],
  [['{name},'], ['ay.'], ['Pure', 'savage.']],
  [['Choice', 'one,'], ['{name}.'], ['Mean', 'as', 'hell.']],
  [['Tumeke,'], ['{name}!'], ['That', 'was', 'vicious.']],
  [['Hard', 'out,'], ['{name}.'], ['Fucking', 'brutal.']],
  [['{name},'], ['you', 'feral'], ['bastard.', 'Legend.']],
  [['Solid,'], ['{name}.'], ['Straight-up', 'savage.']],
  [['Mean', 'as,'], ['{name}.'], ['Dead', 'set', 'menace.']],
  [['Far', 'out,'], ['{name}.'], ["That's", 'demonic.']],
  [['Choice,'], ['{name}.'], ['Properly', 'unhinged.']],
  [['{name},'], ['you'], ['absolute', 'animal.']],
  [['Deadset,'], ['{name}.'], ['Savage', 'as', 'fuck.']],
  [['Rattled,'], ['{name}.'], ['Mean', 'as', 'that.']],
  [['{name},'], ['ay.'], ['Fucking', 'psycho', 'move.']],
  [['Hard', 'case,'], ['{name}.'], ['Pure', 'menace.']],
  [['Gnarly', 'as,'], ['{name}.'], ['Straight', 'savage.']],
  [['{name},'], ['you'], ['vicious', 'legend.']],
  [['Tumeke', 'bro,'], ['{name}.'], ['Dark', 'as', 'fuck.']],
  [['Choice', 'as,'], ['{name}.'], ['Properly', 'savage.']],
  [['{name},'], ['absolute'], ['carnage.']],
  [['Mean', 'gift,'], ['{name}.'], ['Fucking', 'lethal.']],
  [['Solid', 'as,'], ['{name}.'], ['Dead', 'set', 'brutal.']],
  [['{name},'], ['you'], ['feral', 'legend.']],
  [['Hard', 'out,'], ['{name}.'], ["That's", 'savage', 'as.']],
  [['Choice', 'one,'], ['{name}.'], ['Pure', 'carnage.']],
  [['{name},'], ['ay.'], ['Absolute', 'weapon.']],
  [['Mean', 'as', 'hell,'], ['{name}.'], ['Fucking', 'savage.']],
  [['Tumeke,'], ['{name}.'], ['Properly', 'lethal.']],
];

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

  // The thank-you, over the clip, filling most of the picture: Poller One, matrix green with a
  // black outline and a solid red shadow block behind every letter.
  const label = document.createElement('div');
  label.style.cssText =
    'position:fixed;z-index:10;pointer-events:none;opacity:0;text-align:center;white-space:nowrap;line-height:1.08;transform:translateY(-50%);' +
    "font-family:'Poller One',system-ui,sans-serif;letter-spacing:.01em;color:#00ff41;" +
    '-webkit-text-stroke:.045em #000;' +
    'text-shadow:.03em .03em 0 #000,.05em .05em 0 #e3001b,.08em .08em 0 #e3001b,.11em .11em 0 #e3001b,.14em .14em 0 #e3001b;';
  document.body.append(label);

  function showThanks(info: ClipInfo, sender: string) {
    label.replaceChildren();
    if (!info.thanks) return;
    const thanks = info.thanks;
    const who = [...sender.trim()].slice(0, LONGEST_NAME).join('') || 'you';
    const template = THANKS[Math.floor(Math.random() * THANKS.length)];
    const lines = template.map((line) => line.map((word) => word.replace('{name}', who)));
    const box = picture.getBoundingClientRect();
    // As large as fills the picture, both across its longest line and down all of them.
    const longest = Math.max(...lines.map((line) => line.join(' ').length));
    const size = Math.min((box.width * 1.1) / longest / 0.48, (box.height * 1.05) / lines.length / 0.82) / 1.5;
    Object.assign(label.style, { left: `${box.left}px`, top: `${box.top + box.height * 0.5}px`, width: `${box.width}px`, fontSize: `${size}px`, transition: 'none', opacity: '1' });
    const any = (reach: number) => (Math.random() - 0.5) * 2 * reach;
    const rowEls: HTMLDivElement[] = [];
    const wordEls: { pop: HTMLElement; row: number; col: number; isName: boolean }[] = [];
    let count = 0;
    lines.forEach((line, row) => {
      const rowEl = document.createElement('div');
      line.forEach((text, col) => {
        // Two parts to a word: the outer one pops it in, the inner one keeps it drifting.
        const pop = document.createElement('span');
        const drift = document.createElement('span');
        pop.style.cssText = 'display:inline-block;margin:0 .14em;';
        drift.style.cssText = 'display:inline-block;';
        drift.textContent = text;
        pop.append(drift);
        rowEl.append(pop);
        pop.animate(
          [
            { transform: `scale(0) rotate(${any(20)}deg)`, opacity: 0, offset: 0 },
            { transform: `scale(1.3) rotate(${any(8)}deg)`, opacity: 1, offset: 0.55 },
            { transform: `scale(0.88) rotate(${any(4)}deg)`, opacity: 1, offset: 0.78 },
            { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 1 },
          ],
          { duration: 650, delay: (thanks.at + count * 0.13) * 1000, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'both' },
        );
        // Each word wanders its own way, at its own pace: a little along, up and down, and round.
        const place = () => `translate(${any(0.15)}em, ${any(0.18)}em) rotate(${any(6)}deg) scale(${1 + any(0.05)})`;
        drift.animate([{ transform: place() }, { transform: place() }, { transform: place() }, { transform: place() }], {
          duration: 2600 + Math.random() * 2200,
          delay: -Math.random() * 2000,
          iterations: Infinity,
          direction: 'alternate',
          easing: 'ease-in-out',
        });
        wordEls.push({ pop, row, col, isName: template[row][col].includes('{name}') });
        count++;
      });
      rowEls.push(rowEl);
      label.append(rowEl);
    });
    // Once every word is in, the sender's name pops bigger still; the rest ease aside to give it room.
    const nameWord = wordEls.find((w) => w.isName);
    if (nameWord) {
      const settled = (thanks.at + (count - 1) * 0.13) * 1000 + 650 + 300;
      for (const w of wordEls) {
        if (w.isName) {
          w.pop.animate(
            [
              { transform: 'scale(1) rotate(0deg)', offset: 0 },
              { transform: `scale(1.65) rotate(${any(4)}deg)`, offset: 0.6 },
              { transform: `scale(1.3) rotate(${any(2)}deg)`, offset: 0.82 },
              { transform: 'scale(1.42) rotate(0deg)', offset: 1 },
            ],
            { duration: 550, delay: settled, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'forwards' },
          );
        } else if (w.row === nameWord.row) {
          // Same line as the name: slide sideways, away from it, to make room.
          const dx = (w.col < nameWord.col ? -1 : 1) * size * 0.55;
          w.pop.animate([{ transform: 'translateX(0) scale(1) rotate(0deg)' }, { transform: `translateX(${dx}px) scale(1) rotate(0deg)` }], {
            duration: 450,
            delay: settled,
            easing: 'ease-out',
            fill: 'forwards',
          });
        }
      }
      // Other lines: ease up or down, away from the name's line, since it now takes more height.
      rowEls.forEach((rowEl, row) => {
        if (row === nameWord.row) return;
        const dy = (row < nameWord.row ? -1 : 1) * size * 0.4;
        rowEl.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${dy}px)` }], {
          duration: 450,
          delay: settled,
          easing: 'ease-out',
          fill: 'forwards',
        });
      });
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
      // At its end it stays on its last picture for a while (if this clip holds), then fades away.
      video.onended = () => {
        if (playing?.video !== video) return;
        clearTimeout(holding);
        holding = window.setTimeout(() => playing?.video === video && finish(true), (clips[gift].hold ?? 0) * 1000);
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
