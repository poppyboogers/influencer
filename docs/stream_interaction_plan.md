# Stream interaction plan: chat, gifts and subs driving the character

Written 27 November 2026. This is a plan: nothing in it is built. Prices and platform rules come from web searches on that date, mostly from third-party pages; anything marked **to check** I have not confirmed from the platform's own pages. Amounts are in US dollars and local prices differ.

Related: [live_stream_plan.md](live_stream_plan.md) (OBS, the voice helper, the home PC), [glitchy_service_bot_star_citizen.md](glitchy_service_bot_star_citizen.md) (the bot's lines), [../app/plan.md](../app/plan.md) (the mocap app).

## What is being built

1. **A listener** that reads chat and paid events from each platform you stream on.
2. **One common event format**, so a rose, a cheer and a Super Chat all arrive in the same shape with a dollar value attached.
3. **A value ladder** (tiers 0 to 6) that decides how big the reaction is and what interrupts what.
4. **Generic reactions** that work for any character (expression, light, sound, on-screen alert, spoken line).
5. **Character reactions**, defined per character in its own file, starting with Vanduude.
6. **Text to speech** for the parts that cannot be recorded in advance (viewer names and their messages).

## The value ladder

Every event is ranked by **what you receive**, not what the viewer paid. That makes platforms comparable: a viewer's $10 is about $5 to you on Twitch or TikTok, $7 on YouTube and $9.50 on Kick.

| Tier | You receive (per event) | Typical events | Size of reaction |
|---|---|---|---|
| 0 Ambient | nothing | chat message, like / tap, viewer joins | none, or a counter |
| 1 Free support | nothing now, value later | follow, share, raid / host, channel-point redeem, first message | small, short, never interrupts |
| 2 Token | under $0.50 | a Rose, 1-49 Bits, a few KICKs | a flicker; batched when spammed |
| 3 Small | $0.50 to under $2 | 50-199 Bits, 100-399 TikTok coins, $1-2 Super Chat | short reaction with the name |
| 4 Sub level | $2 to under $10 | a paid sub or membership, a Galaxy, 200-999 Bits, $3-14 Super Chat | full reaction, name spoken |
| 5 Large | $10 to under $50 | Tier 3 sub, 5-10 gift subs, 2,000-9,999 TikTok coins, $15-70 Super Chat | long reaction, message read aloud |
| 6 Huge | $50 and up | a Lion or Universe, 20+ gift subs, 5,000+ Bits, $75+ Super Chat | takes over the stream for several seconds |

Rules that go with the ladder:

- **Higher tiers interrupt lower ones.** Lower tiers wait in a queue or are dropped if the queue is long.
- **Batches count as one event.** Ten gift subs or a streak of 50 Roses is ranked by its total, once the streak ends.
- **Cooldowns** per tier and per viewer for tiers 0 to 2, so free and near-free events cannot flood the stream.
- **Recurring support may deserve a bump.** A sub pays again next month and a one-off gift does not. Decision for you: rank subs by one month's value (tier 4, the default here) or one tier higher.
- The thresholds are a first draft and live in one settings file.

## Interactions by platform

"How the app sees it" names the event the listener receives. "To you" is my estimate of your share.

### TikTok LIVE

Gifts are bought with coins. The commonly quoted figures are about $0.0106 per coin on tiktok.com (more in the phone app) and about **half a cent per coin to you**. None of this is from an official TikTok page. There are several hundred gifts and the list changes. Our extension sees a gift's name and count, not its price, so the relay ranks gifts from our own gift-to-coins table. The last column gives the kind of event the extension reports.

| Interaction | Viewer pays | To you (about) | Tier | How the app sees it |
|---|---|---|---|---|
| Chat message | free | - | 0 | `chat` |
| Like / tap | free | - | 0 | `like` (carries a count) |
| Viewer joins | free | - | 0 | `member` (**to check** how much of likes and joins the page shows) |
| Follow | free | - | 1 | `social` (follow) |
| Share | free | - | 1 | `social` (share) |
| Rose | 1 coin | $0.005 | 2 | `gift`, with gift name and streak count |
| Gifts of 2-99 coins | $0.02-$1 | $0.01-$0.50 | 2 | `gift` |
| Gifts of 100-399 coins | $1-$4 | $0.50-$2 | 3 | `gift` |
| Galaxy | 1,000 coins (about $10.60) | $5 | 4 | `gift` |
| Subscription | $5.99 default, $2.99-$99.99 | 50-70% after store fees (sources disagree) | 4 | `subscribe` |
| Super Fan | $9.99 / month | about 50% after store fees | 4 | **to check** whether the listener can tell it from a subscription |
| Gifts of 2,000-9,999 coins | $21-$106 | $10-$50 | 5 | `gift` |
| Lion | 29,999 coins (about $318) | $150-$157 | 6 | `gift` |
| Universe | 44,999 coins (about $475; older lists say 34,999) | $225 | 6 | `gift` |

Going live on TikTok needs 1,000 followers and being 18 or over (**to check** for your region). Streaming a PC game there needs TikTok LIVE Studio or a stream key, and stream-key access is granted per account.

### Twitch

Bits, subs and channel points need Affiliate status.

| Interaction | Viewer pays | To you (about) | Tier | How the app sees it |
|---|---|---|---|---|
| Chat message | free | - | 0 | `channel.chat.message` |
| First-time chatter | free | - | 1 | flag on the chat message |
| Follow | free | - | 1 | `channel.follow` |
| Raid | free | - | 1 (higher by raider count: your choice) | `channel.raid` |
| Channel-point redeem | free (earned by watching) | - | 1 | `channel.channel_points_custom_reward_redemption.add` |
| Cheer, 1-49 Bits | 1.4 cents a Bit | 1 cent a Bit | 2 | `channel.cheer` / `channel.bits.use` |
| Cheer, 50-199 Bits | | $0.50-$2 | 3 | same |
| Power-ups and Combos (paid with Bits) | varies | 1 cent a Bit (**to check**) | by Bits | `channel.bits.use` |
| Tier 1 sub or resub | $4.99-$5.99 (sources disagree) | $2.50-$3 (50%; 60-70% in the Plus Program) | 4 | `channel.subscribe`, `channel.subscription.message` |
| Prime sub | free with Amazon Prime | about a Tier 1 (**to check**) | 4 | same, marked Prime |
| Cheer, 200-999 Bits | | $2-$10 | 4 | `channel.cheer` |
| Tier 2 sub | $9.99 | $5 | 4 | `channel.subscribe` |
| Gift subs, 1-3 | $6-$18 | $2.50-$9 | 4 | `channel.subscription.gift` |
| Tier 3 sub | $24.99 | $12.50 | 5 | `channel.subscribe` |
| Gift subs, 4-19 | | $10-$50 | 5 | `channel.subscription.gift` |
| Cheer, 1,000-4,999 Bits | | $10-$50 | 5 | `channel.cheer` |
| Gift subs 20+, cheers of 5,000+ Bits | | $50+ | 6 | same |
| Hype Train | (made of the above) | - | bonus reaction per level | `channel.hype_train.begin` / `.progress` / `.end` |

### YouTube Live

Super Chat, Super Stickers and memberships need the YouTube Partner Programme. You keep about 70%.

| Interaction | Viewer pays | To you (about) | Tier | How the app sees it |
|---|---|---|---|---|
| Chat message | free | - | 0 | `textMessageEvent` |
| Like, subscribe to the channel | free | - | - | **not in the chat feed**; the app cannot see these live |
| Jewels gift (vertical streams, some countries) | Jewels | 1 cent per Ruby, 2 Jewels = 1 Ruby | by value | **to check**: I could not confirm these appear in the chat feed, or that they are offered in New Zealand |
| Super Chat or Super Sticker, $1-$2 | | $0.70-$1.40 | 3 | `superChatEvent` / `superStickerEvent` (carry the amount) |
| Super Chat, $3-$14 | | $2-$10 | 4 | same |
| New member | set by you, commonly $4.99 | 70% | 4 | `newSponsorEvent` |
| Member milestone message | (already a member) | - | 4 | `memberMilestoneChatEvent` |
| Gifted memberships, 1-2 | | $3.50-$7 | 4 | `membershipGiftingEvent` (buyer), `giftMembershipReceivedEvent` (each receiver) |
| Super Chat, $15-$70 | | $10-$50 | 5 | `superChatEvent` |
| Gifted memberships, 3-14 | | $10-$50 | 5 | `membershipGiftingEvent` |
| Super Chat $75-$500, 15+ gifted memberships | | $50+ | 6 | same |

### Kick

You keep about 95%. Several guides say the share drops while you stream to another platform at the same time; Kick does not publish the figure (**to check** before multistreaming).

| Interaction | Viewer pays | To you (about) | Tier | How the app sees it |
|---|---|---|---|---|
| Chat message | free | - | 0 | `chat.message.sent` |
| Follow | free | - | 1 | `channel.followed` |
| KICKs gift, under 50 | about 1.1 cents a KICK | 1 cent a KICK | 2 | `kicks.gifted` |
| KICKs gift, 50-199 | | $0.50-$2 | 3 | same |
| Sub or renewal | about $5 | $4.75 | 4 | `channel.subscription.new` / `.renewal` |
| Gift subs, 1-2 | | $4.75-$9.50 | 4 | `channel.subscription.gifts` |
| KICKs gift, 200-999 | | $2-$10 | 4 | `kicks.gifted` |
| Gift subs 3-10, KICKs 1,000-4,999 | | $10-$50 | 5 | same |
| Gift subs 11+, KICKs 5,000+ | | $50+ | 6 | same |

## How chat is read

| Platform | Official way | What it needs | Catch |
|---|---|---|---|
| **Twitch** | EventSub over a WebSocket (`wss://eventsub.wss.twitch.tv/ws`) | A free Twitch developer app and a one-time login as you. Scopes: `user:read:chat`, `bits:read`, `channel:read:subscriptions`, `channel:read:redemptions`, `moderator:read:followers`, `channel:read:hype_train` | None. Works straight from a browser page or a local program. Twitch's command-line tool can send fake events for testing. |
| **YouTube** | Live Streaming API: `liveChatMessages.streamList` (one held-open connection) or `liveChatMessages.list` (ask every few seconds) | A Google Cloud project and API key; the stream's live chat id | A daily quota of 10,000 units. `streamList` costs 5 units a call. Polling with `list` would run out in under 3 hours at one call every 5 seconds if it also costs 5 (**to check**), so `streamList` is the one to use. |
| **TikTok** | **None.** TikTok has no public API for live chat. | **Our own Chrome extension** (decided 27 November): your live stream's page stays open in a Chrome tab, and the extension reads each new chat line and gift from the page's text as it appears, then passes it to the relay. No signing service, no other company's tool. | It breaks when TikTok changes the layout of its chat, and we fix it ourselves. The page shows a gift's name and count but not its coin price, so we keep our own gift-to-coins table. Only what the page displays can be read. It can only be tested on a real live stream. |
| **Kick** | Public API with webhooks: Kick calls a web address of yours for each event | A Kick developer app, a login with the `events:subscribe` scope, and **a public https address** to receive the calls | A home PC has no public address, so this needs either a small script on your web hosting or a tunnel. The unofficial route (the WebSocket Kick's own site uses) needs neither but is unsupported. |

### Where the listener runs

**Recommendation: one small local program on the streaming PC ("the relay"), not code inside the mocap page.**

- TikTok is read by an extension in a different tab from the avatar, and Kick's official route needs something that can receive web calls, so something has to sit between the readers and the mocap page.
- The relay turns every platform's events into the common format, ranks them, queues them, and sends them to the mocap page over a local connection. It also plays the bot's clips and the text to speech, next to the voice helper that already plays clips.
- The mocap page gets one new piece: it listens for relay events and plays reactions. With no relay running it behaves exactly as now.
- **To test:** Chrome may ask permission before an https page can talk to a program on the same PC. If that is a problem, the stream copy of the app runs locally.

### No third-party tools (your decision, 27 November)

Everything that reads chat is ours: the relay, the platform connections and the TikTok extension. The only outside parties are the platforms themselves, through their official feeds where they have one.

- **Not used:** Euler Stream (the TikTok signing service) and the libraries that depend on it, Social Stream Ninja, TikFinity, Streamer.bot. They would only save building time, which is not a reason you accept.
- **The cost of this choice:** when TikTok changes its page, the TikTok reader stops until we update the extension. Nobody else maintains it for us.

### The TikTok extension

- **First version built 27 November: logging only**, in `tiktok-reader/` (`extension/` to load in Chrome, `start.bat` for the receiver window, full logs in `logs/`). It reports every line it finds plus a heartbeat every 5 s, so a test beside Star Citizen shows whether a hidden tab keeps reading. Checked only against its own self-test page (`http://127.0.0.1:8787/test`), in a headless browser. **Not yet run on TikTok**: the page layout is unconfirmed, so it finds lines by TikTok's labels and by behaviour, and logs samples of the page structure for writing exact parsing afterwards.
- **First real run, 27 November, 8.5 minutes on someone else's stream beside Star Citizen** (tab on the second monitor, the planned setup):
  - Read 28 chat lines, 144 joins and 1 follow. TikTok's labels are confirmed: `chat-message`, `enter-message`, `social-message`, name in `message-owner-name`; the gift tray (`gift-item`) shows each gift's name and coin price, so the gift-to-coins table can be read from the page.
  - The heartbeat never missed (5.0 s throughout, video playing with sound), so Chrome did not slow the tab.
  - **While the tab counted as hidden, TikTok's page stopped adding chat.** In one 172 s hidden stretch no chat or joins were read; 9 chat lines arrived in a burst when it became visible, and the joins from that stretch were lost. The tab reported hidden three times (21 s, 10 s, 172 s); the user had switched to another tab in that window and switched Windows user during the run, which accounts for it. Rule for streaming: the TikTok page gets its own Chrome window on the second monitor, left as the showing tab, not minimised or fully covered.
  - Some lines reached the receiver 5-18 s late in two stretches while visible (cause not established; possibly the PC under load from the game).
  - **No gift was captured as a line**, though the top-three gifter ranking rose during the run (one viewer to 100 then 200), so gifts were sent. Where the page shows a gift is still unknown.
- **Second version, same day:** exact parsing for the confirmed labels (level and top-gifter badges split from the message), the gift tray's prices reported, the ranking watched with a gift inferred (`gift?`) whenever a score rises, anything else appearing in the stream area logged as a "room" line to find the gift banners, and a quieter command window (joins grouped, unclassified lines in the log file only; `--all` shows them). Self-test passes; **not yet run on TikTok**.
- **Second real run, 27 November, 3.5 minutes, tab left showing:** 43 chat, 99 joins, 3 follows and 1 like read; no heartbeat missed and nothing arrived more than 3 s late (so the earlier late arrivals went with the tab switching). The gift tray gave prices for 9 gifts (Rose 1, GG 1, Finger Heart 5, Dolphin 10, Game Controller 100, Hand Heart 100, ...). The chat is a list of `data-index` rows inside `live-chat-container`; "X liked the LIVE" and TikTok's notices are rows without a label. **Gifts: one 1-coin gift happened (a ranking score rose 222 to 223) and no row or banner appeared for it**, so how the page shows a gift is still unknown; one small gift is not enough to conclude it never does. Third version removes the noise this run showed (video clock, whole chat panel re-reported when the viewer count changed) and reports the viewer count.
- **Gifts found (third round, 27 November):** the user sent a Rose on two streams and both were read. **A gift shows twice:** first a banner over the video (no label, inside `live-room-content`, "NAME sent Rose x 1", counting up during a streak), then about 3 s later a `data-index` row in the chat ("sent Rose × 1", name in `message-owner-name`). The ranking score is not a reliable sign of a gift (it rose once with no gift shown) and is only reported now. Open design point for reactions: react on the banner (fast, but the count is still rising) or on the chat row (later, final count), and never on both.
- **Fourth version:** gifts parsed into sender, gift name, count and coins (price from the gift tray, collected as the tray changes), each marked banner or chat row; the LIVE discovery page (`/live`) is no longer read; sidebar and viewer-counter noise removed. Self-test passes with no unclassified lines; **these changes are not yet run on TikTok**.
- **Other viewers' gifts are readable (fourth round, 27 November).** On a stream where two viewers sent Rose streaks, both were read with nothing sent by the user: the banner counts up as the streak grows (x3, x5, x6, x10; it skips numbers) and the chat row arrives when the streak ends with the final total (x10, x4), about 7.5 s after the first banner. So: **the chat row is the gift's final count; the banner is the early signal.** Only Roses seen so far; a large gift (Galaxy and up) has not been observed and may look different. Two longer runs (22 min at 38-79 viewers, 3 min at about 400) had no gifts on the page at all. No late bursts in this round (one line 3 s late in 22 minutes).
- **Unexplained: lines sometimes reach the receiver late in a burst** (up to 16 s in one of three runs, including the gift's chat row; none in the other clean run). The page noticed them on time, so the wait is between the page and the command window. Each line now carries the time it left the page and the time the extension got it, so the next late burst will show which hop held it. One suspect, unconfirmed: clicking in the command window, which pauses it.
- Runs only on your own live page on tiktok.com. It watches the chat list for new entries and sends each one (name, text, gift name, count) to the relay on the same PC.
- It reads text the page already shows. It does not read pixels, log in, or send anything to TikTok.
- The gift-to-coins table starts with the common gifts (Rose 1, Galaxy 1,000, Lion 29,999, Universe 44,999) and an unknown gift is logged and ranked tier 2 until added.
- **To test on a real stream:** whether the tab keeps updating while hidden behind the game (Chrome slows hidden tabs; it may need to sit on the second monitor or run with background throttling off), whether fast chat and long gift streaks show every line, and how much the tab's video playback costs beside the game (pause or mute it if the chat still updates).
- The same method would work for Kick's page, which avoids needing a public web address there. Decide when Kick's turn comes.

### The common event

```
platform   twitch | youtube | tiktok | kick
kind       chat | like | follow | share | raid | redeem | gift | sub | giftsub | superchat
user       display name
text       the viewer's message, if any
count      streak or batch size (50 roses, 5 gift subs)
value      your estimated share, in dollars
tier       0-6, from the ladder
```

A file of recorded or made-up events can be replayed through the relay, so every reaction can be built and tuned without going live.

## Text to speech

### What it is for

Pre-recorded clips cannot say a viewer's name or read their message. Text to speech fills that gap:

1. **Thanking by name:** "Thank you, *name*" ahead of a recorded bot line.
2. **Reading paid messages aloud:** the text of a Super Chat, a cheer or a resub message.
3. **Reading chosen free messages**, for example a channel-point redeem called "make the bot say it".

Vanduude himself does not need it: you are his voice and his mouth follows your face. The natural speaker is the Glitchy Service Bot, who already answers you on stream.

### Options

| Option | Cost per line | Sounds like | Fit |
|---|---|---|---|
| **ElevenLabs** (the bot's real voice) | One generation each, counted against your 120 limit (25 used) | The bot exactly | Fixed lines only. Live chat would burn the limit in minutes, and there are already 153 command lines waiting for 95 remaining generations. |
| **Kokoro**, run locally | Free | Natural, about 50 stock voices, no custom voice | **Recommended for names and messages.** Open source (Apache-2.0), small (82 million parameters), runs on a processor or graphics card, in Python or in the browser. |
| **Piper**, run locally | Free | Clear but more robotic | Fallback if Kokoro is too slow beside the game. Its licence is now GPL, which only matters if the program is distributed. |
| **Windows / browser built-in voices** | Free | Robotic | Zero setup, good for a first test. Hard to add effects to. |

### How I would use it

- **Recorded clips for the fixed part, local speech for the changing part.** Example for a sub: Kokoro says the name, then a recorded ElevenLabs clip plays ("...has joined the crew. Please do not feed the captain.").
- **A glitch effect on the local voice** (pitch up, stutter, a little crackle) so it sounds like the same android as the recorded clips. **To test:** whether that is convincing; if not, the bot can announce names in a deliberately different "public address" voice.
- **New reaction lines need new clips.** A first set (follow, sub, gift, big gift, raid; two or three variants each) is about 12-15 generations. That competes with the unfinished command lines, so the limit needs a decision from you.

### Safety rules for reading chat aloud

Anything spoken on your stream counts as your content on every platform.

- Free messages are not read unless you switch it on; paid messages are read from tier 4 or 5 up.
- A length cap, links removed, and a blocked-word list applied to names as well as messages.
- A "skip" key and voice command that cuts the current line.
- The speech plays through the PC's sound, so it reaches the stream through OBS desktop audio like the bot's clips, and the headset keeps it out of your microphone.

## Reactions

### Generic: what any character can do

| Reaction | Works on | State |
|---|---|---|
| Expression burst (a shape or mix of shapes for a second or two, over your live tracking) | Characters with expression shapes: Vanduude (49), Loveheart (35). Not Defiance Red (rigid helmet). | New; the shapes exist |
| Monitor light flash or colour (stream mode) | All | New; the light exists |
| Eye glow pulse | Characters with a glow map (Vanduude) | New; the glow exists |
| Bot clip | All | Exists in the voice helper |
| Spoken name / message | All | New (text to speech) |
| On-screen alert (name, amount, picture) | All | New: a separate see-through page for OBS, so it never disturbs the green key |
| Canned body gesture (wave, salute, flinch) | All rigged characters | New and the largest piece: the body only follows the webcam today |

Each character gets `characters/<id>/<id>.reactions.json`. A character without one uses the generic defaults.

### Direction set by the user (27 November): each gift drives its own scene

Reactions are not a generic ladder of "bigger alert for more money". **Each gift triggers a specific, authored piece of show, and the more a gift costs the better the experience.** The ranking by value is a detail inside the code (it picks which reactions a gift may trigger); it is not something to design around or present.

The user's examples:

- **Rose:** a rose falls from above into the stream. More roses pile up, until Vanduude swipes the pile away in annoyance.
- **Galaxy:** one of several Vanduude animations plays, such as being evacuated into outer space, or being accelerated into hyperdrive in a spaceship cockpit.

What these need that does not exist yet:

| Piece | Needed for | Notes |
|---|---|---|
| Falling, piling objects in the scene | Rose and other small gifts | Physics for props (a physics library, Rapier, is already among the app's packages), something for them to land on (desk, lap, shoulders), a rose model |
| A scripted arm / body animation that briefly overrides the webcam | The annoyed swipe | Today the body only follows the webcam. Alternative: the user's own tracked arm knocks the pile away, with no scripted animation |
| Scripted scenes with their own backdrop, camera and effects | Galaxy and above | Several variants per gift, chosen at random; needs a decision on whether the scene stays in the avatar's corner or takes over the whole stream picture (that would mean the app telling OBS to switch scene) |
| A table of gift -> reactions | All | Per character (`<id>.reactions.json`). A gift with no entry of its own falls back to a reaction for its price range |

**The scenarios themselves are in [gift_scenarios.md](gift_scenarios.md)**, which the user edits.

**Rose built (27 November), first version:**

- User's design: the bottom edge of the picture is the floor, roses pile on it, and when the pile fills a third of the picture Vanduude sweeps it away with a set animation.
- `app/src/props.ts`: roses fall and pile in the finished picture (own simple physics, no library), drawn on a sheet in front of the camera and placed so the stream lens's fisheye leaves the floor flat. At a third full the right arm plays a keyframed sweep with an annoyed face, the roses are flung out of the picture, and tracking takes the arm back. Numbers in `PROPS` at the top; the arm's keyframes in `SWIPE_KEYS`. The rose is a drawn stand-in, not a model.
- `app/src/gifts.ts`: the app listens to the TikTok reader's command window (`/feed` on 127.0.0.1:8787) and drops a rose for each Rose as the banner counts up; the chat row is ignored so nothing is counted twice. Only in `?stream` (or with `?gifts`). Reader not running = no change to the app.
- `app/src/giftPanel.ts`: **test panel of TikTok's gifts as buttons** (T, or `?gifts`): click sends one, Shift+click ten. The list and TikTok's pictures come from `tiktok-reader/gifts.json`, which the reader fills from the gift trays it sees (28 gifts so far; only Rose has its picture until the reader runs again). Gifts without a scene are shown faded and do nothing.
- **Changes asked for after the first try (the user said it "looks good"):** roses are larger so about half as many fill a third (`size` 0.085 -> 0.12, roughly 30 instead of 60); a pile that gets nothing new for 60 s is cleared by the same movement (`clearAfter`); the sweep is now the arm and hand swaying back and forth in front of him three times (`swipe.sways`), each pass knocking part of the pile away and the last pass the rest; only the right arm and hand are taken over, blended in from the tracked pose and back out (`blendIn` / `blendOut`), while head, face, torso and the other arm keep tracking. The preview page (`stream-preview.html`) has a "gifts" button for the test panel and passes R / Shift+R / X through.
- **Second round of changes (27 November):** the rose key is **R** (the user read G as Galaxy; G is kept for it); the roses are drawn flat over the finished picture, outside the lighting and the stream's webcam effects (the user saw them going through the shaders), and no longer turn as they move; the sweep is half as long (one and a half sways, `swipe.sways`), rides low across the bottom of the picture (`swipe.height`), and is planned afresh each time so no two are alike (`swipe.vary`: reach, timing and height of each swing differ, the forearm trails the upper arm and the hand trails the forearm). The user said of the first sway version: "love the new hand animation".
- **Third round (27 November):** all 1-coin drops are half the size (`size` 0.12 -> 0.06), so about four times as many (roughly 120) fill a third; GOAT and Flame heart drop into the same pile as Rose, GG and TikTok (keys 4 and 5; drawn stand-ins). Seen in one headless render only.
- **Sweep reworked (27 November):** the user said the sway "looks like a feminine sway" and asked for aggressive and macho. It is now a few hard blows: the fist is drawn back and up, smashed low across the picture, held where it stops, then backhanded the other way (`swipe.strikes` 2, `swipe.snap` for how hard each lands). The whole arm swings from the shoulder, the wrist is locked with a clenched fist (nothing trails), the face is a snarl instead of a frown, and the pile is flung harder (`swipe.fling`). `swipe.sways` is gone. Seen in headless stills only; **the user has not yet judged it moving.**
- **Balloons (27 November), the user's design:** "You're awesome" pops in blue heart balloons reading "Ur Awsm!" and "Love you so much" red ones reading "Luv U so mch", around Vanduude's head, floating up out of the picture (keys 6 and 7; numbers in `PROPS.balloons`; three per gift, 45 at most). They follow where his head is in the picture (`headInPicture` in `rigAvatar.ts`) and do not join the pile. Seen in headless stills only.
- **Five sweeps (27 November), asked for by the user:** one is picked for each pile, never the same twice running (`swipe.kinds`; take a name out to retire it). **double**: the two-blow smash above. **big**: one huge swipe that comes early (at 55% of the usual pile height and waiting time, `swipe.early`) and takes about half the pile (`swipe.bigShare`). **slam**: both fists raised beside the head and driven straight down on their own sides (the first version brought them in and the forearms crossed through each other; the user liked the raise); about 80% of the pile is thrown out (`swipe.slamShare`), **the camera shakes** and the props left lying hop with it (`PROPS.shake`). **rip**: both arms crossed low, then torn apart, throwing the pile out to both sides. **pound**: one fist hammers down three times across the picture, with a smaller shake each time. X sweeps with the movement picked for the pile; **Shift+X steps through all five**. The left arm is taken over only in slam and rip. Balloons made larger and further from the head, and their words lowered, at the user's request. Checked in headless stills and by counting props; **the user has seen slam moving, not yet the others as far as I know.**
- **Rip no longer crosses the arms (27 November):** the user saw the forearms pass through each other at the centre. It now starts with both fists brought together in front of his chest, short of the middle (sway -0.32; the forearms meet at about -0.15), then tears down and apart. Also: whenever a forearm stands upright the fist turns to a hammer grip, because held palm-down there the fingers came out straight (this affected the wind-ups of the one-arm sweeps too). Seen in headless stills of held poses only.
- **Balloons behind and in front (27 November):** the user saw them over Vanduude's face, then asked for them clean of the webcam effects with some in front at the sides. About 70% (`balloons.front` 0.3 is the share in front) pop in anywhere near him **behind him and the chair**: they are drawn into their own picture, which the stream's lens places behind both without bending, graining or colour-splitting it (`tBehind` in `stream.ts`, `setBehind` on the avatar, `prepare()` in `props.ts`). The rest pop in along the left or right edge of the picture **in front of him**, a little larger, drawn over the finished picture like the pile. Works on the green and the see-through background. Outside stream mode all are in front. Seen in headless stills.
- **Drops for every gift up to 100 coins (28 November):** a gift with no scene of its own and a price of 100 coins or less falls into the pile as its own TikTok picture, sized by price (`PROPS.sizes`), the larger ones heavier in the pile. Prices and pictures for 173 gifts are bundled in `app/public/gifts/` (built from the third-party list by a script kept only in the session scratchpad); the reader's own price wins; no picture = a wrapped present; unknown price = nothing. The test panel shows these gifts as working. Seen in one headless still.
- **Gift keys only in test mode (28 November):** the user reported the gift keys clashing with the UI keys. R, 1-7 and X now do nothing unless the gift test panel is open (T, or the preview's "gifts" button), and no shortcut fires with Ctrl, Alt or the Windows key held (Ctrl+R used to reload the page and drop a rose). In the stream preview, T always opens the preview's own panel, never a second one inside. I did not find two actions on one key in the code, so which clash the user saw is unconfirmed. Also: a dropped gift's size now grows smoothly with its price (`PROPS.grow`; 100 coins is about 2.8 times a Rose), replacing the fixed steps.
- **Test keys moved to the top letter row (28 November), at the user's request:** G opens the gift test panel (was T). Only while it is open: Q Rose, W GG, E TikTok, R GOAT, T Flame heart, Y blue balloons, U red balloons, I a 5-coin drop (Finger Heart), O a 100-coin drop (Tsar), Shift for ten; X sweep, Shift+X next sweep. The number keys do nothing now. While the panel is open Y is a balloon, not the helmet (V still swaps the helmet). **The key list on the next line is out of date.**
- **Hammer grip (28 November):** the user saw the fingers underneath when the fists pound. In slam and pound the fist is now turned on edge from the raise to the landing, so its base (little-finger side) lands (`hammer`, the fourth number of a pose key in `props.ts`). Checked in stills from the wider non-stream camera, where the fists are clenched and on edge.
- **Pound landing rebuilt (28 November):** the user still saw palm-down fists after the hammer-grip change, and asked for a fist pounding a desk: closed fist, side of the palm down, fingers facing in, knuckles toward the viewer, landing a little higher. Three causes found. (1) The old landing was below or cut off by the bottom edge of the picture, so the landing itself was never seen. (2) What was seen was the return, where the fist rolled back palm-down; it now stays on edge until the arm has blended back to tracking. (3) The old landing reached up at the lens, so the fists filled the bottom corners. The landing is now its own pose (`POUND` and `LANDS` in `props.ts`): elbows held out at shoulder height, forearms level, fists in front of the chest inside the picture. The picture is cut off just below his shoulders, so the elbows cannot hang lower without the fists leaving it. Checked in stream-view stills of held poses (landing, halfway, one-fist pound); **not watched in motion.**
- **Pound reverted, swipes open-handed, sweeps named (28 November):** the user rejected the rebuilt pound landing; the arm movement of slam and pound is back to the 27 November version with only the wrists turned palm-inward (the user: "the fist pound is perfect now"). The two swipes (double, big) now use an open hand on edge like a karate chop, palm inward; the user said they had asked for the sway to go, not for a fist. Rip, slam and pound keep fists. Sweeps have test names in a fixed order: 1 Double chop, 2 Big swipe, 3 Two-fist slam, 4 Rip apart, 5 Hammer pound. With the gift panel open, X plays the next one and Shift+X the same one again; the name shows in red at the top of the picture for four seconds. Real sweeps are still picked at random. **The "Pound landing rebuilt" note above is superseded.**
- Keys: **R** one rose, **Shift+R** ten, **X** sweep now, **T** test panel. `?roses=40` drops that many at the start.
- Checked in headless renders of `?stream&demo` (slow software drawing): roses fall in front of him, pile to a third (about 55-70 roses), the sweep fires by itself and clears them. **Not seen at real speed or on a webcam: the sweep's look and timing, and how the pile reads over the game in OBS, are for the user to judge.** The whole path TikTok -> reader -> app has not been run together. From the hosted https site the browser may refuse or ask before connecting to the reader on the same PC; untested. Hosting package not rebuilt.

The table below predates this direction: keep it only as a list of small effects (glow, monitor light, bot line) that scenes can use.

### Vanduude: first draft, for you to change

These are my suggestions to start the discussion, not agreed behaviour.

| Tier | Vanduude | Bot | Screen |
|---|---|---|---|
| 0 chat, likes | nothing | nothing | nothing |
| 1 follow, share | brow lift, quick glance | short recorded line, no name | small name tag |
| 1 raid | eyes flare, shoulders up | "incoming vessels" line with the raider count spoken | banner |
| 2 Rose, a few Bits | eye glow pulse; streaks build the glow | a beep or chirp | counter |
| 3 small gift | grin with one-sided snarl | name spoken, short line | name and amount |
| 4 sub, Galaxy | monitor floods a colour, full grin, eye glow up | name spoken, recorded "new crew member" line | full alert |
| 5 large | monitor alarm colours, roar expression | name, line, message read aloud | full alert, longer |
| 6 huge | everything above, held for several seconds; the monitor strobes through colours | name, long line, message read aloud | takeover |

## Order of work

1. **You decide** the platforms and the open points below.
2. **Relay skeleton and the common event**, with a replay file of fake events. No platform connected yet.
3. **Mocap page listens to the relay**; first generic reactions (expression burst, monitor light, eye glow) on Vanduude, driven by the replay file.
4. **First real platform.** Twitch is the easiest and has official test events. TikTok means building the Chrome extension and can only be proved on a real live stream.
5. **Alert page for OBS.**
6. **Text to speech**: Kokoro, the glitch effect, the safety rules, the skip key.
7. **Vanduude's reaction file**, tuned with you tier by tier; then new bot lines and clips within the agreed limit.
8. **Remaining platforms**, one at a time.
9. **Canned body gestures**, if still wanted.
10. **Private test stream**, then live.

## Risks

| Risk | What happens | What to do |
|---|---|---|
| TikTok changes its chat page layout | No TikTok reactions until the extension is updated | The stream works without it; the extension logs what it could not read so the fix is quick |
| Chat spoken aloud says something that earns a strike | Platform penalty | The safety rules above; start with paid messages only |
| Too many programs for the PC | Game or avatar stutters | Measure Kokoro beside the game early (step 6); fall back to Piper or Windows voices |
| Free events flood the stream | Reactions never stop | Cooldowns and batching for tiers 0-2 |
| Dollar values are wrong | A gift is ranked a tier out | Thresholds and rates are settings; correct them from your real payout reports |
| Multistreaming rules | Lower Kick share; Twitch has its own simulcast conditions (**to check**) | Read each platform's rules before streaming to more than one |
| ElevenLabs licence | Streaming generated audio is public use | Still unchecked from the live stream plan |

## What I need from you

1. **Which platforms**, and which first. The examples you gave (rose, galaxy, paid sub, follow) suggest TikTok plus Twitch or Kick.
2. **Whether you are monetised** on each (Twitch Affiliate, YouTube Partner, TikTok LIVE access and gifts).
3. **Subs: tier 4 or one higher?**
4. **Who speaks**: the Glitchy Service Bot for all announcements (my assumption), or a different voice.
5. **Whether free chat messages may ever be read aloud.**
6. **The ElevenLabs limit**: 95 generations remain, 153 command lines are waiting, and reactions need about 12-15 more. I will not generate anything until you give a number.
7. **Your changes to the Vanduude table.**

## Sources

- Twitch: [EventSub subscription types](https://dev.twitch.tv/docs/eventsub/eventsub-subscription-types/), [EventSub reference](https://dev.twitch.tv/docs/eventsub/eventsub-reference), [WebSocket events](https://dev.twitch.tv/docs/eventsub/handling-websocket-events/), [scopes](https://dev.twitch.tv/docs/authentication/scopes/), [changelog](https://dev.twitch.tv/docs/change-log/), [earnings guide](https://howsociable.com/blog/how-much-do-twitch-streamers-make), [Bits statistics](https://voxbooster.com/blog/twitch-bits-cheers-revenue-split-statistics-2026)
- YouTube: [liveChatMessages](https://developers.google.com/youtube/data/live/reference/rest/v3/liveChatMessages), [streamList](https://developers.google.com/youtube/data/live/reference/rest/v3/liveChatMessages/streamList), [quota costs](https://developers.google.com/youtube/data/determine_quota_cost), [Super Chat, Stickers and Gifts](https://www.youtube.com/creators/earn/gifts-and-supers/), [Jewels explained](https://blog.livereacting.com/youtube-gifts-and-jewels/)
- TikTok: [gift list (Euler Stream)](https://www.eulerstream.com/docs/tiktok-gifts-list), [gift value chart](https://ttcalculator.net/learn/live-gifts-value-chart/), [gift prices](https://coinvertify.com/tiktok-gifts), [Dexerto gift guide](https://www.dexerto.com/tiktok/what-are-gifts-on-tiktok-and-how-much-do-they-cost-2216794/), [TikTok-Live-Connector](https://npmjs.com/package/tiktok-live-connector), [Euler API SDK](https://github.com/eulerstream/euler-api-sdk), [LIVE subscriptions](https://metricool.com/tiktok-live-subscriptions/), [Super Fan share](https://routenote.com/blog/tiktok-boosts-creator-earnings-with-new-superfan-revenue-share/)
- Kick: [event types](https://github.com/KickEngineering/KickDevDocs/blob/main/events/event-types.md), [developer docs](https://github.com/KickEngineering/KickDevDocs/blob/main/README.md), [KickLib](https://github.com/Bukk94/KickLib), [KICKs prices](https://win.gg/kicks-currency-buy-kick-gifts/), [monetisation guide](https://streamhub.world/streamer-blog/kick/1925-kick-monetization-explained-creator-share-subscriptions-and-direct-tips-for-stre/), [revenue splits](https://streamer.guide/guides/streaming-platform-revenue-split)
- Text to speech: [kokoro-js](https://npmjs.com/package/kokoro-js), [browser comparison](https://offlinetts.com/blog/browser-tts-showdown-kokoro-piper-kitten/), [Piper vs Kokoro](https://www.promptquorum.com/power-local-llm/piper-vs-kokoro-tts), [open-source options](https://www.assemblyai.com/blog/free-open-source-text-to-speech), [on-device comparison](https://picovoice.ai/blog/on-device-tts/)
