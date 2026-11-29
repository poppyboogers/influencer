# Gift scenarios: what each TikTok gift does on stream

Written 27 November 2026, brought up to date with what is built on 28 November. **This file is yours to edit**: change, delete or add scenarios and I will build from it. Everything under "Scenario" is my suggestion except the Rose, which is your design.

The rule: **the more a gift costs, the better the show.** Cheap gifts are quick and can happen hundreds of times a stream; expensive gifts take over.

## About the gift list

TikTok has no fixed public list. There are several hundred gifts, they differ by country, and they change. The reader collects names and coin prices from the gift tray on whatever stream it is watching, so the list below grows as we test.

- **Seen** = read from a real TikTok page by our reader on 27 November.
- **List** = not seen by our reader, but the name and price match the third-party list below (checked 27 November).
- **Memory** = a well-known gift whose price I am recalling, not confirmed. Check before relying on it. Now only Airplane and Rocket: neither is on the third-party list under that name (its nearest are Private Jet, 4,888, and nothing for Rocket).
- **Icons** are TikTok's own gift pictures, saved in `gift_icons/` from the addresses on that third-party list. Seven gifts have no picture yet because the list does not have them: Flame heart, Wave Firework, Panther, You're the Best!, Game Controller, Airplane, Rocket. The first five were seen by our reader, so it will collect their pictures the next time it watches a stream. Two to check: "Tiny Dino" is "Tiny Diny" on the list (same price, picture used); "Heart" is 1 coin on the list but our reader saw 10, so that picture may be of a different Heart.
- A fuller third-party list: https://www.eulerstream.com/docs/tiktok-gifts-list (not official either).
- You receive roughly half a cent per coin (unconfirmed, from third-party pages).

A gift with no scenario of its own uses the fallback for its price range (last section).

## How a gift arrives

The page shows each gift twice: a banner at once (counting up while a streak is going), then a chat row with the final total when the streak ends, a few seconds later.

- **Small gifts (props that drop)** react to the banner, so each rose falls as it is sent.
- **Big gifts (scenes)** start on the banner too, so the scene begins straight away.
- Nothing ever fires twice for one gift.

## What is built so far (29 November)

- **The pile.** Rose, TikTok, GG, GOAT and Flame heart fall and pile up at the bottom of the picture, and Vanduude clears the pile in one of five ways.
- **Balloons.** "You're awesome" (blue) and "Love you so much" (red) pop in around his head and float up.
- **Every other gift up to 100 coins** falls into the same pile as TikTok's own picture of it, a little bigger the more it cost (scaled down on 28 November: a 100-coin gift such as the Tsar crown is now twice a Rose, down from 2.8 times; 30 coins is 1.74 times, 10 coins 1.5, 5 coins 1.35). That covers all the gifts in the 5 to 10 and 20 to 100 tables below, except the 100-coin ones, which are shows.
- **Shows: every gift from 100 to 999 coins.** These get a different treatment from the pile, and none of them drops. The gift's picture pops in large beside his head, a little above it, stays four seconds with its own lights and its own animation, and pops out. There is one place each side of his head: a second show takes the free side, a third takes the place of the older one, and the same gift again starts its four seconds again. Wanted Stars, Hand Heart, Game Controller and Confetti have shows made for them. Corgi, Money Gun, Swan and Train have a style chosen for them. Any other gift in this range gets a style picked from its name, so the same gift always looks the same; the dearer the gift, the bigger its picture, the more sparkles and the brighter the light. The Tsar crown is a wearable instead (next line).
- **Wearables (your rule, 28 November).** Anything he wears, like the crown, comes off by itself after four seconds. Each wearable has a place it is worn (head, eyes). A new wearable takes the place of one already worn in the same place, so a cowboy hat would replace the crown; one worn somewhere else is left alone, so sunglasses would not. Only the crown exists so far.
- **Gifts of 1,000 coins and up** play a half-second 3D lead-in only (he snaps into a pose and lets go). The Runway clips that follow are not made yet.
- **Which gift is in front (new, 28 November).** Where gifts overlap in the pile, a dearer gift is always drawn over a cheaper one. Among gifts of the same price, the one that fell last is in front. Balloons count as the 1-coin gifts they are, so any dearer gift is in front of them. The balloons are also about a third smaller than they were, with the words kept at the size they had.

The "Scenario" columns for 5 coins and up are still ideas: none of those scenes is built. The "Now" column says what the gift actually does on stream today.

## 1 coin

| Icon | Gift | Source | Scenario |
|---|---|---|---|
| <img src="gift_icons/rose.webp" width="48" alt="Rose"> | **Rose** | Seen | **Yours. Built.** A rose falls from above and lands at the bottom of the picture, which is the floor. Roses pile up. When the pile fills the bottom third of the picture (about 120 items since the 1-coin gifts were halved in size on 27 November; it was about 30), or nothing new has fallen for a minute, Vanduude smashes them away: his right fist is drawn back, then swung hard across the bottom of the picture and backhanded the other way, with a snarl, different each time, and the pile starts again. That is one of five ways he clears it, picked at random: the two-blow smash; one huge early swipe that only takes half; both fists slammed down with a camera shake that makes the leftovers hop; both arms crossed and torn apart; one fist hammering three times across the picture. Items still falling are left alone. |
| <img src="gift_icons/tiktok.webp" width="48" alt="TikTok"> | TikTok | Seen | **Built (your call, 27 November).** A gold coin drops into the same pile as the roses and counts toward the sweep. |
| <img src="gift_icons/gg.webp" width="48" alt="GG"> | GG | Seen | **Built (your call, 27 November).** A "GG" badge drops into the same pile and counts toward the sweep. (My earlier idea, a stamp on the monitor glow and a nod, was not used.) |
| <img src="gift_icons/goat.webp" width="48" alt="GOAT"> | GOAT | Seen | **Built (your call, 27 November).** A small goat drops into the same pile and counts toward the sweep. (The bleat and Vanduude's glance are not built.) |
| <img src="gift_icons/youre-awesome.webp" width="48" alt="You're awesome"> | You're awesome | Seen | **Built (27 November), three balloons per gift.** Blue heart shaped balloons with the words "Ur Awsm!" pop in and the floats up from around vanduudes head. |
|  | Flame heart | Seen | **Built (your call, 27 November).** A heart with flames drops into the same pile and counts toward the sweep. (My earlier idea, a flame that singes the pile, was not used.) |
| <img src="gift_icons/love-you-so-much.webp" width="48" alt="Love you so much"> | Love you so much | Seen | **Built (27 November), three balloons per gift.** Red hart shaped balloons with the words "Luv U so mch" pop in and the floats up from around vanduudes head. |

## 5 to 10 coins

| Icon | Gift | Coins | Source | Now (built) | Scenario (idea, not built) |
|---|---|---|---|---|---|
| <img src="gift_icons/finger-heart.webp" width="48" alt="Finger Heart"> | Finger Heart | 5 | Seen | Drops into the pile as its own picture. | A heart pops on screen at the sender's name; Vanduude does a reluctant one-sided smile. |
|  | Wave Firework | 5 | Seen | Drops into the pile as a wrapped present (no picture of it yet). | A small firework bursts behind him; the monitor light flashes its colour. |
| <img src="gift_icons/south-coast-vibes.webp" width="48" alt="South Coast Vibes"> | South Coast Vibes | 5 | Seen | Drops into the pile as its own picture. | The light turns sunset orange for five seconds and his aloha shirt flutters in a breeze. |
| <img src="gift_icons/dolphin.webp" width="48" alt="Dolphin"> | Dolphin | 10 | Seen | Drops into the pile as its own picture. | A dolphin leaps across the bottom of the picture, scattering part of the pile. |
|  | Panther | 10 | Seen | Drops into the pile as a wrapped present (no picture of it yet). | A pair of eyes opens in the dark behind him. He notices a second too late and flinches. |
| <img src="gift_icons/tiny-dino.webp" width="48" alt="Tiny Dino"> | Tiny Dino | 10 | Seen | Drops into the pile as its own picture. | A small dinosaur walks along the bottom edge and eats one rose from the pile. |
| <img src="gift_icons/heart.webp" width="48" alt="Heart"> | Heart | 10 | Seen | Drops into the pile as its own picture, at the size of a 10-coin gift. | A large heart inflates over his head and pops. He looks up, annoyed, as it rains bits. |
|  | You're the Best! | 10 | Seen | Drops into the pile as a wrapped present (no picture of it yet). | A trophy drops into the pile with a clang. The bot announces the sender by name. |
| <img src="gift_icons/gold-boxing-gloves.webp" width="48" alt="Gold Boxing Gloves"> | Gold Boxing Gloves | 10 | Seen | Drops into the pile as its own picture. | A glove swings in from the side and taps his jaw; his head snaps and returns. |
| <img src="gift_icons/rosa.webp" width="48" alt="Rosa"> | Rosa | 10 | Seen | Drops into the pile as its own picture. | A bouquet lands as one heavy object and knocks the pile sideways. |

## 20 to 100 coins

| Icon | Gift | Coins | Source | Now (built) | Scenario (idea, not built) |
|---|---|---|---|---|---|
| <img src="gift_icons/perfume.webp" width="48" alt="Perfume"> | Perfume | 20 | List | Drops into the pile as its own picture. | A pink cloud drifts across; Vanduude coughs and waves it away. |
| <img src="gift_icons/doughnut.webp" width="48" alt="Doughnut"> | Doughnut | 30 | Seen | Drops into the pile as its own picture. | A doughnut drops, he catches it out of the air and takes a bite (jaw animation), then tosses it into the pile. |
| <img src="gift_icons/paper-crane.webp" width="48" alt="Paper Crane"> | Paper Crane | 99 | List | Drops into the pile as its own picture. | A crane glides down and lands on his shoulder. It stays until the next swipe. |
|  | **Game Controller** | 100 | Seen | **Built (29 November), a show.** A drawn controller (there is no TikTok picture of this gift in the app yet) pops in beside his head for four seconds. It rumbles in bursts and its four buttons light up one after another as if being mashed, while the light on him flickers through colours like a game on a screen. It does not drop into the pile. | The monitor light flickers through a rapid game sequence; he mashes invisible buttons for three seconds. |
| <img src="gift_icons/hand-heart.webp" width="48" alt="Hand Heart"> | **Hand Heart** | 100 | Seen | **Built (29 November), a show.** The gift's picture pops in beside his head for four seconds and beats like a heart, with small pink and red hearts rising from behind it and pink light pulsing on him in time. It does not drop into the pile. | The picture gets a heart-shaped vignette; he rolls his eyes and makes the gesture back, badly. |
| <img src="gift_icons/tsar.webp" width="48" alt="Tsar"> | **Tsar** | 100 | Seen | **Built (28 November), a wearable.** The crown drops onto his head, bounces once and sits there crooked, following his head, then pops off four seconds after it was sent. The bot saying "Your Majesty" is not built. | A crown drops onto his head and sits crooked for 20 seconds. The bot addresses him as "Your Majesty". |
| <img src="gift_icons/wanted-stars.webp" width="48" alt="Wanted Stars"> | **Wanted Stars** | 100 | Seen | **Built (28 November), a reaction.** Red and blue police lights flash across him and the seat, swapping sides, and the gift's own picture pops in large on the left of the screen, a little above his head, for four seconds, then pops out. While it is there it moves toward the camera and back, with six soft, blurred red and blue spotlight beams behind it: they circle together, and each also swings and stretches on its own. Another Wanted Stars while it plays starts the four seconds again. He does not raise his hands and there is no siren (both were tried and taken out). It does not drop into the pile. | Yours (28 November): red and blue lights sweep the room and the icon pops in and appears floating above his right shoulder for four seconds before popping out. |
| <img src="gift_icons/confetti.webp" width="48" alt="Confetti"> | **Confetti** | 100 | List | **Built (29 November), a show.** The gift's picture pops in beside his head and bounces for four seconds, confetti is fired right across the picture from both bottom corners three times, and the light on him flashes gold, pink and blue. The pieces flutter down and out of the picture; they do not join the pile. | Confetti cannons from both sides; pieces join the pile. |

## The sender's name

Your decisions (29 November): **the sender's name is shown only for the video scenes, 1,000 coins and up**, and there it is **part of the animation, not a caption**. Gifts under 1,000 coins (drops, balloons, shows, the crown) show no name.

The name is always added by the app, never part of the clip itself. Its letters are treated as objects in the scene: each scene's idea is in its `prompt.md` in `docs/runway/`. Long names are cut at 16 characters with "...". Names are shown exactly as TikTok gives them, so a rude name would be shown too; a blocked-words list is worth adding before going live. Not built yet: it is timed against each clip, so it needs the clips first.

## 200 to 999 coins: shows

Built (29 November). Each of these plays a four-second show beside his head, like the 100-coin gifts. None of them drops into the pile. The earlier ideas are kept in the last column in case you want any of them made later.

| Icon | Gift | Coins | Source | Now (built 29 November): a four-second show | Earlier idea (not built) |
|---|---|---|---|---|---|
| <img src="gift_icons/corgi.webp" width="48" alt="Corgi"> | **Corgi** | 299 | List | Its picture hops along beside his head with sparkles circling it, in orange and gold light. | A corgi runs in, steals something from the pile and runs off. He points after it. |
| <img src="gift_icons/money-gun.webp" width="48" alt="Money Gun"> | **Money Gun** | 500 | List | Its picture pumps toward the camera with soft gold rays behind it, and a shower of gold pieces is fired across the whole picture three times, in gold light. | Credits rain for ten seconds and bury the bottom third at once, forcing an early swipe. |
| <img src="gift_icons/swan.webp" width="48" alt="Swan"> | **Swan** | 699 | List | Its picture glides smoothly from side to side with soft blue and white rays behind it, in moonlit blue light. | The room light drops to moonlit blue; a swan glides across behind him. He turns slowly to watch it go. |
| <img src="gift_icons/train.webp" width="48" alt="Train"> | **Train** | 899 | List | Its picture rumbles in bursts with sparkles circling it, in warm white light. | The whole picture shakes as a cargo hauler passes overhead; everything in the pile rattles and he grips the desk. |

Any gift from 100 to 999 coins that is not named in this file still gets a show: its own picture if the app has one (a wrapped present if not), moving in one of six ways (pumping toward the camera, hopping, gliding, rumbling, beating like a heart, rocking), with sparkles, soft rays or small hearts around it and two-coloured light. Which of these it gets is worked out from its name, so it is the same every time.

**Pictures still missing.** The app only has TikTok's pictures for gifts up to 100 coins, plus Corgi, Money Gun, Swan and Train. Other gifts from 101 to 999 coins show as a wrapped present until their pictures are added, and only if our reader has seen their price in the gift tray. I tried to fetch the rest from the third-party list on 29 November and the site did not answer.

## 1,000 coins and up: video scenes made with Runway

Each of these gifts has one scene. It plays in the square stream window in three parts:

1. **3D lead-in (built).** The live Vanduude is moved from wherever the webcam has him into a set pose, in half a second or less.
2. **Runway clip (not made yet).** The clip starts from a picture of exactly that pose, so the cut is not seen, and ends on the scene's last picture. About 10 seconds.
3. **Back to live (not built).** The app returns to the webcam.

Until the app can play clips, each of these gifts plays its lead-in only: he snaps into the pose, holds it about a second and a half, and lets go.

There are three lead-ins, shared between the gifts:

| Lead-in | What he does | Takes |
|---|---|---|
| Recoil | Yanked back in the seat, mouth open, arms flung up | 0.4 s |
| Brace | Pressed back, shoulders up, teeth gritted, eyes shut | 0.3 s |
| Drift | Head tilted, puzzled, arms drifting up and out | 0.5 s |

| Icon | Gift | Coins | Lead-in | Then, in the clip | Frames |
|---|---|---|---|---|---|
| <img src="gift_icons/galaxy.webp" width="48" alt="Galaxy"> | **Galaxy** | 1,000 | Recoil | He is blown backwards out of his seat into outer space, tumbling away, and ends floating small among the stars in front of a nebula. | Start and end frame ready |
| <img src="gift_icons/fireworks.webp" width="48" alt="Fireworks"> | **Fireworks** | 1,088 | Recoil | A firework goes off right in front of him; the room opens to a night sky and a full display bursts all around while he gives in and watches. | Start and end frame ready |
| <img src="gift_icons/whale-diving.webp" width="48" alt="Whale Diving"> | **Whale Diving** | 2,150 | Drift | The room floods to deep blue and he floats up out of his seat as an enormous space whale glides past behind him. | Start frame ready; end frame to make in Runway |
| <img src="gift_icons/motorcycle.webp" width="48" alt="Motorcycle"> | **Motorcycle** | 2,988 | Brace | A hover bike is suddenly under him and he is riding it flat out down a canyon, straight at the camera. | Start frame ready; end frame to make in Runway |
|  | **Airplane** | 6,000 | Brace | He is in a cockpit at full thrust and a fighter escort forms up on both sides; he salutes. | Start frame ready; end frame to make in Runway |
| <img src="gift_icons/sports-car.webp" width="48" alt="Sports Car"> | **Sports Car** | 7,000 | Recoil | A hangar opens up around him and a gleaming new ship lowers on a lift behind him; he turns and admires it. | Start frame ready; end frame to make in Runway |
| <img src="gift_icons/interstellar.webp" width="48" alt="Interstellar"> | **Interstellar** | 10,000 | Brace | A jump point opens behind him and pulls everything through: he is pinned in his seat in a tunnel of stretched light. | Start and end frame ready |
| <img src="gift_icons/rosa-nebula.webp" width="48" alt="Rosa Nebula"> | **Rosa Nebula** | 15,000 | Drift | The walls fall away to a rose-pink nebula and roses bloom up around his chair; this once he does not smash them. | Start and end frame ready |
|  | **Rocket** | 20,000 | Brace | Launch: he is crushed into his seat, the sky goes from blue to black, the engine cuts and he floats free in orbit. | Start and end frame ready |
| <img src="gift_icons/lion.webp" width="48" alt="Lion"> | **Lion** | 29,999 | Recoil | A huge alien predator steps out of the dark behind him and roars; he turns and roars back, and they hold it, face to face. | Start frame ready; end frame to make in Runway |
| <img src="gift_icons/universe.webp" width="48" alt="Universe"> | **Universe** | 44,999 | Drift | The camera pulls back out of the room, the ship and the system until he is a speck in front of a whole galaxy. | Start and end frame ready |

**Where everything is.** Each gift has a folder in `docs/runway/` (for example `docs/runway/galaxy/`) with:

- `start.png`: the start frame, the last picture of the lead-in, on green.
- `end.png`: the end frame, the last picture of the clip.
- `prompt.md`: the Runway prompt, a description of the end frame, and how the sender's name comes into the scene.

The reference image for all of them is `docs/runway/ref-character-front.png`. Settings: square, 10 seconds.

**End frames.** Six are made (Galaxy, Fireworks, Interstellar, Rosa Nebula, Rocket, Universe): the 3D Vanduude put into a drawn background. Five are not (Whale Diving, Motorcycle, Airplane, Sports Car, Lion), because they need a creature or a vehicle I have no picture of; each of those folders has the words to make its end frame in Runway from the reference image.

**Green at the start, a background at the end.** The start frame is on green because it is taken from the live picture. The clip then fills in its own background (space, a hangar, a night sky), which covers the game for as long as the clip plays.

**The sender's name** is added by the app, never part of the clip, and as part of the action rather than a caption: for Galaxy, the letters are torn loose and fly out after him, and float beside him in the nebula at the end. Each scene's idea is in its `prompt.md`. Not built; it is timed against each clip, so it needs the clips first.

## What happens by price

For a gift with no entry of its own in this file.

| Coins | What happens | State |
|---|---|---|
| 1-9 | The gift's own picture drops into the pile like a rose (a little larger from 5 coins). | Built |
| 10-99 | Its picture drops as a larger, heavier object that shoves smaller ones aside. | Built |
| 100-999 | A four-second show beside his head, in a style picked from its name; bigger and brighter the more it cost. | Built |
| 1,000 and up | A Runway video scene. Until the gift has one of its own: nothing. | Not built |

How it knows a gift: the app carries a table of the gifts priced up to 100 coins on the third-party list (173 of them), plus Corgi, Money Gun, Swan and Train, each with TikTok's picture (`app/public/gifts/`). A price our reader saw on the real page wins over the table's. A gift the table has no picture for (Wave Firework, Panther, You're the Best!) falls, or shows, as a wrapped present. A gift that is in neither the table nor the reader's tray has no known price and does nothing.

## Not gifts, but worth a reaction

None of these is built yet.

| Event | Scenario |
|---|---|
| Follow | A small "new crew member" tag with the name; brow lift. |
| Like | Nothing per like. At every 100 likes, a quick eye-glow pulse. |
| Share | A brief nod toward the camera. |
| Subscription | Not yet seen on the page. Suggested: a crew badge is pinned to his shirt for the rest of the stream. |

## What has to be built, in order

1. **Done:** Rose: props that fall and pile at the bottom of the picture, and the five ways he clears the pile.
2. **Done:** the other 1-coin props in the same pile (TikTok, GG, GOAT, Flame heart), and the two balloons.
3. **Done:** every other gift up to 99 coins drops as its own picture; dearer gifts are drawn over cheaper ones, and the newest of the same price is in front.
4. **Done (29 November):** every gift from 100 to 999 coins plays a four-second show, and the Tsar crown is a wearable.
5. Next: pictures for the rest of the 101 to 999 coin gifts, so they do not show as a wrapped present.
6. **Started (29 November):** the Runway video scenes. All eleven gifts have a 3D lead-in, a start frame and a prompt; six have an end frame. Next: you generate the first clip (Galaxy) and make the five missing end frames in Runway; then I build the part of the app that plays a clip in the stream window, checked against a real clip.
7. With the clip player: the sender's name as letters in the scene, timed to each clip (1,000 coins and up only).
8. Later, if wanted: reactions to follows, likes and shares.

Each video scene that names the sender also needs a bot line, which counts against the voice generation limit.
