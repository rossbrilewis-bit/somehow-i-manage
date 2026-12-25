# Drop In

Four board and bike sports for Android, played with two thumbs. No rider: your thumbs are the rider.

- **BMX, skateboard, snowboard and skis.** Each has its own feel, tricks, eight routes and story.
- **Story:** start at 13 in the garage, learn the basics, then go from your own street to the professional tour. Fourteen chapters a sport, with rivals to beat and extra goals to go back for.
- **Routes:** ride any route for a score and a medal. The ghost of your best run rides beside you.
- **Workshop:** spend points on six skills, and money on parts and paint.

## Controls

Hold the phone upright. One thumb near the top of the board, one near the bottom.

| Do this | To |
|---|---|
| Hold both thumbs down | Go. Lift both to roll |
| Slide a thumb left or right | Steer |
| Flick the bottom thumb up | Hop. On a ramp, flick at the lip to go higher |
| Flick a thumb off the screen in the air, then put it back | Do a trick, then catch it. Each thumb has four |
| Slide one thumb left and the other right | Spin |
| Slide both thumbs down, or both up | Flip backwards or forwards |
| Flick both thumbs off the screen together | One whole flip or spin, the way you flicked |
| Land on a rail or ledge | Grind. Slide to balance, lift a thumb to change it |
| Lift the top thumb and pull the bottom one down | Manual, to keep a line of tricks alive |

Everything you link together multiplies. It only counts when you land it.

## How it is made

TypeScript and three.js in an Android app (Capacitor).

| Folder | What is in it |
|---|---|
| `src/sim` | The ground, riding, tricks, scoring and a computer rider. No graphics, no browser |
| `src/play` | The routes, medals, story, lessons, skills and parts |
| `src/gfx` | The bike and boards, ramps, eleven places, the garage, the camera and effects |
| `src/app`, `src/ui` | Touch, ghosts, sound, the game loop and menus |
| `dev` | Pages and scripts for looking at places and tuning routes |
| `tools` | Prepares the scanned objects, trees and people, and draws the icon |

A route is a few lines in `src/play/routes.ts`. After changing one, or how riding feels, run `sh dev/mkmedals.sh` to work out the medals again.

## Working on it

```sh
npm ci
npm run dev          # play in a browser
npm test             # every route, trick, chapter and ghost, and random thumbs
npm run build
```

`test/android.mjs` runs the app on an emulator. Pushing builds the APK, plays it on an Android emulator, and on `main` publishes it.

Work by others is listed in [LICENSES.md](LICENSES.md).
