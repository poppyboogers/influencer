/**
 * Gifts from the stream, as read by the TikTok reader (tiktok-reader/ beside the app).
 *
 * The reader's command window (receiver.mjs) repeats each line it reads on a local feed; this
 * listens to that feed and calls `onGift` for every gift as it is sent.
 *
 * TikTok shows a gift twice: a banner that counts up while a streak is going (x1, x3, x6 ...,
 * skipping numbers), then a chat row with the final total. Props should fall while the streak is
 * going, so this follows the banner and reports only what is new each time it counts up. The
 * chat row is not used, so nothing is counted twice.
 *
 * With the reader not running nothing happens: the app works exactly as before.
 */
export const GIFT_FEED = 'http://127.0.0.1:8787/feed';

interface FeedLine {
  kind: string;
  source?: 'banner' | 'chat';
  user?: string;
  gift?: string;
  count?: number;
  coins?: number;
  update?: boolean;
}

export interface GiftEvent {
  user: string;
  /** TikTok's name for the gift, e.g. "Rose". */
  gift: string;
  /** How many more of it since the last report from the same streak. */
  count: number;
  /** Coin price of one, when the reader has seen it in the gift tray. */
  coinsEach: number | null;
}

/** A streak is over when its banner has not counted up for this long. */
const STREAK_ENDS_MS = 12000;

export function listenForGifts(onGift: (gift: GiftEvent) => void, feed = GIFT_FEED): { status(): string } {
  let state = 'reader not connected';
  const streaks = new Map<string, { count: number; at: number }>();
  const source = new EventSource(feed);
  source.onopen = () => (state = 'reader connected');
  source.onerror = () => (state = 'reader not connected'); // it keeps trying by itself
  source.onmessage = (message) => {
    let line: FeedLine;
    try {
      line = JSON.parse(message.data);
    } catch {
      return;
    }
    if (line.kind !== 'gift' || line.source !== 'banner' || !line.gift || !line.count) return;
    const now = Date.now();
    const key = `${line.user}|${line.gift}`;
    const streak = streaks.get(key);
    // The same banner counting up: only the difference is new. Otherwise a fresh gift.
    const running = line.update && streak && now - streak.at < STREAK_ENDS_MS && line.count >= streak.count;
    const fresh = running ? line.count - streak.count : line.count;
    streaks.set(key, { count: line.count, at: now });
    for (const [k, s] of streaks) if (now - s.at > STREAK_ENDS_MS) streaks.delete(k);
    if (fresh > 0) onGift({ user: line.user ?? '', gift: line.gift, count: fresh, coinsEach: line.coins != null ? line.coins / line.count : null });
  };
  return { status: () => state };
}
