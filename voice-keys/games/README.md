# Voice commands per game

The helper looks at which game is in front and uses that game's phrases:

| Game in front | Phrases come from |
|---|---|
| Star Citizen | `../commands.json` |
| a game with its own file here | that file |
| any other game from Steam, Epic, GOG or Xbox | `any-game.json` (common PC default keys) |
| anything else (browser, Discord, desktop) | nothing is pressed |

To give a game its own phrases, copy `any-game.json` to a new name in this folder and replace its
`"game"` part with the game's name and program file (Task Manager > Details shows the program file):

    "game": { "name": "Cyberpunk 2077", "process": ["Cyberpunk2077.exe"] }

Then edit the phrases and keys, and restart the helper. `"hold": 1.5` on a command holds the key for that long.

Folders under `"never"` in `any-game.json` get no key presses. Marvel Rivals and Dota 2 are there
because simulated key presses in competitive online games can put an account at risk.
