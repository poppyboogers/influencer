# Live stream plan: Vanduude, the Glitchy Service Bot and Star Citizen on one PC

Written 26 November 2026. This is a plan, not a record of a working setup: nothing here has been run on the home PC yet. Items marked **to test** are my expectation, not something I have seen work.

Chat, gifts and subs driving the character are planned separately in [stream_interaction_plan.md](stream_interaction_plan.md).

## What the viewer gets

- Star Citizen gameplay, full screen.
- Vanduude in a corner, moving with your face, arms and hands in place of a face cam.
- Your voice, the game sound, and the Glitchy Service Bot answering your voice commands.

## The pieces

| Piece | What it does | Uses | State today |
|---|---|---|---|
| Star Citizen | The game | GPU, keyboard focus | Yours |
| Mocap app (in Chrome) | Webcam to Vanduude | Webcam, microphone (f / v mouth), GPU | Working on the work PC |
| Voice helper (`voice-keys`) | Hears a command, presses the key, plays a bot clip | Microphone, speakers | Working; power commands have clips |
| OBS Studio | Puts game, avatar and sound together and sends the stream | GPU video encoder | Not set up |
| Headset | Keeps the bot and game sound out of the microphone | | Needed |

How they connect:

```
webcam ──────────> Chrome: mocap app ── avatar window ──┐
                                                         ├─> OBS ──> stream
Star Citizen ───── game picture ────────────────────────┘     ^
     ^                                                         │
     │ key presses                                             │
microphone ──> voice helper ── bot clips ──> PC sound ─────────┤ (desktop audio)
     │                                        game sound ──────┤
     └───────────────────────────────────────> your voice ─────┘ (mic source)
```

## What has to be built or changed first

1. **A removable background for the avatar.** The app draws Vanduude on a solid near-black background. OBS needs either a transparent page or a flat green one to cut him out. This is a small change to the app (an address option such as `?bg=green`), followed by a rebuild of the hosting package.
2. **An up-to-date hosting package.** The packaged site predates the f / v mouth trigger and has not been uploaded. It needs rebuilding after item 1.
3. **A copy of `voice-keys` for the home PC.** The folder is not in the GitHub repository, so it travels as a zip (about 70 MB with the speech model and clips). The ElevenLabs key is not needed at home: clips are generated here and copied over.
4. **The rest of the bot's clips.** 25 of 178 lines are made. Commands without clips still work but only beep.

## Decisions to make

| Decision | Options | My recommendation |
|---|---|---|
| How the avatar gets into OBS | **A.** Chrome window with a green background, captured by OBS with a chroma key. **B.** OBS's built-in browser source with a transparent page. | **A.** The built-in browser needs a special launch setting before it will use a webcam, and puts the tracking load inside OBS. B is the fallback if A drops frames. |
| Where the mocap app runs from | **A.** The hosted site over https. **B.** A local copy on the home PC (needs Node.js and the repository). | **A**, once the package is rebuilt and uploaded. Nothing to install at home but Chrome. |
| One monitor or two | Chrome slows or stops drawing a window that is hidden behind a full-screen game. | **Two monitors**, with the avatar window on the second. One monitor may work with the game in borderless mode and Chrome started with its background throttling switched off. **To test.** |
| Bot volume on stream | **A.** OBS desktop audio carries game and bot together. **B.** A separate OBS source for the helper so the bot has its own slider. | **A** to start. Move to B only if the balance is wrong. |

## Setting up the home PC

1. **Install** OBS Studio, Chrome and Python 3.13.
2. **Voice helper.** Unzip `voice-keys`, run `pip install -r requirements.txt` in it, then run the dry-run test from the test section below.
3. **Bindings.** Check every command against your own Options > Keybindings. The list in `commands.json` is the community default for Alpha 4.10.2.
4. **Mocap app.** Open the site in Chrome with the green background option, pick Vanduude, press C to calibrate, and leave the window open on the second monitor.
5. **OBS scene.**
   - Game Capture for Star Citizen.
   - Window Capture for the Chrome avatar window, with a Chroma Key filter, cropped and placed in a corner.
   - Desktop Audio (game and bot).
   - Mic source (your voice).
6. **OBS output.** Use the graphics card's hardware encoder (NVENC on Nvidia) so encoding does not compete with the game for processor time.
7. **Windows sound.** In the microphone's properties, switch off "Allow applications to take exclusive control". Three programs share the microphone: OBS, the voice helper and Chrome.
8. **Webcam.** Only Chrome may open it. Do not also add it as an OBS video source; Windows normally gives a webcam to one program at a time.

## Test ladder

Do these in order and stop at the first that fails.

1. **Voice helper alone:** `python voice_keys.py --dry-run`, say "power on" twice. A clip, then an "already on" clip.
2. **Avatar alone:** Vanduude tracks you in Chrome. Press H for the read-out and note the frame rates.
3. **Avatar in OBS:** the green is gone and the edges are clean in the OBS preview.
4. **Game plus helper:** in a hangar, "power on" powers the ship and the bot answers.
5. **Everything, recording only:** record ten minutes in OBS without streaming. Fly, talk in character, use commands. Watch it back for avatar stutter, sound balance and false triggers.
6. **Private stream:** an unlisted or test stream for ten minutes to check upload speed and dropped frames.
7. **Live.**

## Go-live checklist

- Headset on, not speakers.
- Voice helper started; console shows the right microphone.
- Avatar calibrated (C), UI hidden, window visible on the second monitor.
- OBS preview shows game and avatar; sound meters move for mic, game and bot.
- Ship state matches the flags: all flags start as unknown, so the first "power on" always presses the key.
- "Stop listening" and "start listening" work.

## Risks and limits

| Risk | What happens | What to do |
|---|---|---|
| The PC cannot run all four at once | Game, face tracking and encoding all use the graphics card; the avatar or the game stutters | **To test** at step 5. Lower the game's settings, cap its frame rate, or shrink the avatar window. |
| Talking in character fires a command | The ship does something you did not ask for | Switch on the wake word in `commands.json`, or raise `min_confidence`. |
| The flag is wrong | You press a key by hand, or the ship powers down itself; the bot then says "already on" wrongly | Say "correction power off" (or the matching phrase). A later option is to have the helper watch your own key presses. |
| Viewers hear every command | They hear you say "power on", then the bot | Part of the act. It cannot be hidden without muting your microphone. |
| Vanduude mouths the commands | His mouth moves when you give one | Same as above. |
| Anti-cheat | Star Citizen uses Easy Anti-Cheat. Voice tools that press keys this way are widely used, and one phrase pressing one key is the accepted pattern | Keep it to one key per phrase. I cannot guarantee how any tool is treated. |
| Game run as administrator | Key presses are refused | Start the helper as administrator too. |
| Licence for the bot's voice | Streaming is public use of generated audio | Check that your ElevenLabs plan's licence covers it. I have not checked. |

## What I need from you

1. The home PC's graphics card, processor, memory and number of monitors.
2. The streaming platform (it sets the OBS bitrate and resolution).
3. Whether the site is going onto your hosting, or the app should run locally at home.
4. Agreement on the four decisions in the table above.

## Order of work

1. Green / transparent background option in the mocap app; rebuild the package.
2. You upload the package (or we set up a local copy at home).
3. Finish the response file, agree the generation limit, generate the remaining clips.
4. Zip `voice-keys` for the home PC, with a short install note.
5. You run the test ladder at home and send back what fails.
6. Tune: wake word, confidence, volumes, avatar size.
