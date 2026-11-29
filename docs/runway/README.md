# Runway video scenes (1,000 coins and up)

One folder per gift. In each:

| File | What it is |
|---|---|
| `start.png` | **Start frame.** The last picture of the gift's 3D lead-in: the live Vanduude, in the pose the lead-in leaves him in, on black. The clip begins here, so the cut from live to clip is not seen. |
| `end.png` | **End frame.** The last picture of the clip. Where it is missing, `prompt.md` has the words to make it in Runway. |
| `prompt.md` | What to give Runway, and how the sender's name comes into the scene. |

`ref-character-front.png` (here, shared by every scene) is the reference image. `ref-character-sheet.png` is a spare with several views.

Settings: square (1:1), 10 seconds.

## How the pictures are made

- `_source/` holds pictures captured from the app:
  - `start-<lead>.png`: the stream view held in a lead-in's pose (`?stream&demo&character=vanduude&pose=0,0,0,0&body=off&scene=recoil`, or `brace`, `drift`), 1024 x 1024.
  - `seat-<lead>.png`: the same with `&key=alpha`, so the background is see-through.
  - `figure-<lead>.png`: the whole figure without the seat (`?demo&character=vanduude&pose=0,0,0,0&body=off&scene=recoil&plain&look=0,1.15,0,5.4,25`), see-through background.
- `python docs/runway/build.py` (run from the project folder) copies the start frames, draws the end-frame backgrounds, puts him into them, and writes every `prompt.md`. Change a scene's words in `build.py`, not in `prompt.md`, or the next build overwrites them.

The three lead-ins and which gift uses which are in `app/src/scenes.ts`.
