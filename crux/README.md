# Crux

Rock climbing for Android and the browser. One button for each hand. Point the stick, press a hand, and it goes there.

- **Routes:** 12 climbs in four places, with medals and a ghost of your best climb.
- **Race:** the same wall twice, side by side, against a computer climber at four levels.
- **High water:** the sea is rising up a cliff that never repeats. How high can you get?
- **Practice wall:** ten short lessons.

The places: The Hangar (indoor, rope from above), Red Canyon (ledges to run along), Saltwater (no rope, deep water), Grey Tower (up to 48 metres).

## Controls

Hold the phone either way up.

| Button | On the rock | On a ledge | In the air |
|---|---|---|---|
| **Left**, **Right** | Move that hand to the hold the stick points at | Grab the rock, a rope or a bar | Catch a hold |
| **Jump** | Hold to wind up, let go to leap | Jump, vault or climb | |
| **Drop** | Let go | Slide | |

The ring round each hand button fills as that arm tires. Rest with both hands on a big hold.

On a keyboard: WASD to aim, J and K (or the two mouse buttons) for the hands, Space to jump, L to drop. Gamepads work, with the shoulder buttons as hands.

## How it is made

TypeScript and three.js, in an Android app with Capacitor. There is no baked scenery: the rock is built from a route written in a few lines.

| Folder | What is in it |
|---|---|
| `src/climb` | Climbing: the wall, building a route, hands, arms, leaps and the rope. No graphics, no browser |
| `src/move` | Running, vaulting and jumping on ledges. From Untagged |
| `src/play` | The routes, the computer climber, the climbers |
| `src/anim` | Poses the skeleton from what the body is doing |
| `src/gfx`, `src/app`, `src/ui` | Drawing, camera, controls, sound and menus |
| `dev` | Tools for looking at and measuring the game |

### Adding a route

Add a line to `ROUTES` in `src/play/routes.ts`. A route is a list of sections from the ground up: `c(height)` climbs, `leap(up, across)` needs a jump, `ledge(depth, run)` is a ledge to run along, `rope(height)` a fixed rope. Then:

```sh
npx vite-node dev/bots.ts my-route   # can the computer climb it?
npx vite-node dev/medals.ts          # how long do climbers of different speeds take?
```

The same presses always give the same climb, which is what makes ghosts possible. If you change the movement in `src/climb` or `src/move`, old ghosts will go wrong, so change `KEY` in `src/save.ts`.

## Working on it

```sh
npm ci
npm run dev
npm test             # every route, ghosts, random thumbs, random walls, falls
npm run build
```

With `npm run dev -- --port 5199` running, `node dev/touch.cjs` plays the lessons with real touches and `node dev/play.cjs desk|ghost|sea|race` checks the rest. Both need Playwright.

Pushing builds the APK, climbs with it on an Android emulator, and on `main` publishes it.

Work by others is listed in [LICENSES.md](LICENSES.md).
