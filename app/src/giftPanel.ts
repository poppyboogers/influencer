import type { GiftEvent } from './gifts';

/**
 * Test panel: TikTok's gifts as buttons, to try each gift's scene without anyone sending one.
 * Click = one gift, Shift+click = ten. Shown with G, or ?gifts in the address.
 *
 * The list (names, coin prices and TikTok's own pictures) comes from the TikTok reader, which
 * collects it from the gift tray of whatever stream it watches (tiktok-reader/gifts.json, served
 * by its command window). With the reader not running, a short built-in list without pictures
 * is used. The pictures are loaded from TikTok's own addresses; none are stored in the app.
 */
const GIFT_LIST = 'http://127.0.0.1:8787/gifts';

interface ListedGift {
  name: string;
  coins?: number;
  icon?: string;
}

const BUILT_IN: ListedGift[] = [
  { name: 'Rose', coins: 1 },
  { name: 'TikTok', coins: 1 },
  { name: 'GG', coins: 1 },
  { name: 'GOAT', coins: 1 },
  { name: 'Flame heart', coins: 1 },
  { name: "You're awesome", coins: 1 },
  { name: 'Love you so much', coins: 1 },
  { name: 'Finger Heart', coins: 5 },
  { name: 'Dolphin', coins: 10 },
  { name: 'Doughnut', coins: 30 },
  { name: 'Paper Crane', coins: 99 },
  { name: 'Hand Heart', coins: 100 },
  { name: 'Wanted Stars', coins: 100 },
  { name: 'Tsar', coins: 100 },
  { name: 'Game Controller', coins: 100 },
  { name: 'Confetti', coins: 100 },
  { name: 'Galaxy', coins: 1000 },
  { name: 'Fireworks', coins: 1088 },
  { name: 'Whale Diving', coins: 2150 },
  { name: 'Motorcycle', coins: 2988 },
  { name: 'Airplane', coins: 6000 },
  { name: 'Sports Car', coins: 7000 },
  { name: 'Interstellar', coins: 10000 },
  { name: 'Rosa Nebula', coins: 15000 },
  { name: 'Rocket', coins: 20000 },
  { name: 'Lion', coins: 29999 },
  { name: 'Universe', coins: 44999 },
];

export interface GiftPanel {
  /** Shows / hides the panel; returns whether it is now showing. */
  toggle(): boolean;
  /** Whether the panel is showing. The gift test keys only work while it is. */
  isOpen(): boolean;
}

/**
 * @param send called as if the gift had just been sent on the stream
 * @param hasScene whether a gift does anything yet, given its name and coin price (the others are shown faded)
 */
export function createGiftPanel(send: (gift: GiftEvent) => void, hasScene: (name: string, coins?: number) => boolean, side: 'left' | 'right' = 'right'): GiftPanel {
  const panel = document.createElement('div');
  panel.id = 'gift-panel';
  panel.hidden = true;
  Object.assign(panel.style, {
    position: 'fixed', [side]: '12px', bottom: '12px', zIndex: '20', width: '348px', maxHeight: '70vh', overflowY: 'auto',
    padding: '10px', borderRadius: '10px', background: 'rgba(16, 18, 24, 0.92)', color: '#e8eaf0',
    font: '12px/1.35 system-ui, sans-serif', boxShadow: '0 6px 24px rgba(0, 0, 0, 0.5)',
  });
  const title = document.createElement('div');
  title.textContent = 'Gift test: click to send one, Shift+click for ten';
  title.style.cssText = 'font-weight:600;margin-bottom:4px';
  const keys = document.createElement('div');
  keys.textContent = 'Click a gift to send it (Shift+click = ten). Keys while this panel is open: X plays the next sweep (its name shows in red over his head), Shift+X plays that one again. G closes the panel.';
  keys.style.cssText = 'margin-bottom:6px;color:#9aa3b5';
  const note = document.createElement('div');
  note.style.cssText = 'min-height:16px;margin-bottom:8px;color:#9aa3b5';
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:6px';
  panel.append(title, keys, note, grid);
  document.body.append(panel);

  let loaded = false;
  function fill(gifts: ListedGift[], source: string) {
    grid.replaceChildren();
    note.textContent = source;
    for (const gift of gifts) {
      const ready = hasScene(gift.name, gift.coins);
      const button = document.createElement('button');
      button.type = 'button';
      button.title = ready ? `${gift.name}: does something` : `${gift.name}: nothing yet`;
      button.style.cssText =
        `display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:8px;cursor:pointer;color:inherit;` +
        `font:inherit;background:${ready ? '#26324a' : '#1c1f28'};border:1px solid ${ready ? '#5b8cff' : '#2c303b'};opacity:${ready ? 1 : 0.6}`;
      const picture = document.createElement(gift.icon ? 'img' : 'div');
      picture.style.cssText = 'width:40px;height:40px;border-radius:6px;object-fit:contain';
      if (gift.icon) {
        (picture as HTMLImageElement).src = gift.icon;
        (picture as HTMLImageElement).alt = '';
        (picture as HTMLImageElement).referrerPolicy = 'no-referrer';
        picture.addEventListener('error', () => (picture.style.visibility = 'hidden'));
      } else {
        // No picture known yet: the gift's first letter.
        picture.textContent = gift.name.slice(0, 1);
        picture.style.cssText += ';display:flex;align-items:center;justify-content:center;background:#2c303b;font-size:18px';
      }
      const name = document.createElement('span');
      name.textContent = gift.name;
      name.style.cssText = 'max-width:76px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      const coins = document.createElement('span');
      coins.textContent = gift.coins === undefined ? '?' : `${gift.coins.toLocaleString()} coin${gift.coins === 1 ? '' : 's'}`;
      coins.style.color = '#d9a441';
      button.append(picture, name, coins);
      button.addEventListener('click', (e) => {
        const count = e.shiftKey ? 10 : 1;
        send({ user: 'tiki_tane88', gift: gift.name, count, coinsEach: gift.coins ?? null });
        note.textContent = ready ? `Sent ${count} x ${gift.name}` : `${gift.name} has no scene yet, so nothing happens`;
        button.blur(); // so the app's keys keep working
      });
      grid.append(button);
    }
  }

  async function load() {
    // Buttons at once; the reader's fuller list replaces them if it answers.
    if (!loaded) fill(BUILT_IN, 'Looking for the TikTok reader...');
    loaded = true;
    try {
      const gifts = (await (await fetch(GIFT_LIST, { signal: AbortSignal.timeout(4000) })).json()) as ListedGift[];
      if (!gifts.length) throw new Error('empty');
      fill(gifts, `${gifts.length} gifts seen by the TikTok reader${gifts.some((g) => !g.icon) ? '; pictures fill in as it sees them' : ''}`);
    } catch {
      fill(BUILT_IN, 'TikTok reader not running: a short list without pictures');
    }
  }

  return {
    toggle() {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) void load(); // reload each time it opens: the reader may have seen more
      return !panel.hidden;
    },
    isOpen: () => !panel.hidden,
  };
}
