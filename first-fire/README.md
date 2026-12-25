# First Fire

An empire builder for Android, held upright. Start with one campfire in the Stone Age and work up through nine ages to a starship. Tap for coins, build things that earn while you are away, and defend the wall yourself.

## How it plays

- **Town.** Tap anywhere for coins. Fill the bar to start a fever. Eleven kinds of building earn all the time, and each one's income doubles at level 10 and every 25 levels.
- **Away.** Buildings go on earning into their stores, up to a limit the Storehouse raises.
- **Town Hall.** The next age needs every building at a set level, the age's wonder, all five of its battles, and the coins.
- **Defend.** Drag to run, let go to shoot. Five waves, a perk to choose at each level, and a boss at the end of each age. Coins count even if the wall falls. Beaten battles can play themselves.
- **After space.** The Ark carries your relics and legacy stars to a new world, and you begin again faster.

## Code

| Where | What |
|---|---|
| `src/play` | The rules: ages, money, battles, perks, relics, goals, the save. No drawing in here. |
| `src/gfx` | The pictures. Every model is built in code. `town.ts` and `arena.ts` are the two places. |
| `src/app` | `game.ts` runs the clock, the save and the fingers. `audio.ts` makes every sound effect. |
| `src/ui` | The buttons and panels. |
| `test/run.ts` | `npm test`: the rules, a whole simulated life, and every battle eight times. |
| `test/play.cjs` | Plays the real game in a browser with real touches. |
| `test/android.mjs` | Runs on an Android emulator shaped like a POCO F7, on GitHub. |
| `test/pace.ts`, `test/fights.ts` | How many days each age takes, and how hard each battle is. Run these after changing any number. |
| `dev/` | Pictures for whoever is working on it: `look.cjs` (screens), `lib.cjs` (model sheets), `icon.cjs` (app icon). |

The numbers in `econ.ts` marked "found by test/tune.ts" were searched for, not chosen. Change the targets in `tune.ts` and run it again rather than editing them by hand.

Work by others is listed in [LICENSES.md](LICENSES.md).
