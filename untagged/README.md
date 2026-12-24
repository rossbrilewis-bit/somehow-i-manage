# Untagged

Professional indoor tag for Android. One chases, one runs, twenty seconds on the clock.

- **Quick match:** pick an athlete, a rival and a course. *Even skills* makes everyone 10 out of 10.
- **Career:** start with threes, win XP, raise ten skills to 10 and climb five leagues.
- **Time trials and stunts:** 13 timed runs with medals and a ghost of your best, plus sixty-second stunt runs on every course.
- **Freeplay:** lessons, open practice, and a sparring partner if you want one.
- **WiFi:** two phones on the same network, or one phone's hotspot. No internet needed.

Six halls: The Quad, The Foundry, Skylight, Neon, the Training Hall and The Line.

## Controls

The stick is on the left. A small push walks, a full push runs. The buttons read where the stick points.

| Button | Into it | Across it or away |
|---|---|---|
| **Jump** | Vault, climb, or catch an edge and pull up | Kick off a wall, or just jump |
| **Slide** | Under a rail or through a window | A slide that turns with the stick |
| **Grab** | Climb a pole, or swing on a high bar | Spin round a pole and leave where the stick points |
| **Dash** | A lunge that reaches further for a tag | A sidestep |

There is no tag button. The chaser tags by getting a hand to the runner. A missed lunge costs time.

## How it is made

TypeScript and three.js in an Android app (Capacitor). Light in the halls is baked in Blender.

| Folder | What is in it |
|---|---|
| `src/move` | The movement engine. No graphics, no browser: use it in another game |
| `src/anim` | Poses the skeleton from what the body is doing |
| `src/courses` | Floor plans, time trials and lessons' hall |
| `src/play` | Rules, computer players, career, stunts |
| `src/net`, `native/lan` | Two phones: rollback play and the WiFi link |
| `src/gfx`, `src/app`, `src/ui` | Drawing, camera, controls, sound and menus |
| `tools` | Builds halls, athletes, textures, sounds and the map the computer players use |

### Using the movement engine elsewhere

```ts
import { World } from './src/move/world';
import { Mover, newBody } from './src/move/body';
import { evenSkills, tune } from './src/move/tuning';

const world = new World(boxes, pipes);           // blocks to vault, climb and slide under; poles, rails and bars
const mover = new Mover(world, tune(evenSkills(8)), event => {});
const body = newBody(0, x, y, z, heading);       // plain numbers: copy it, save it, send it
mover.step(body, { x, z, jump, slide, grab, dash }, 1 / 60);
```

`x` and `z` are the stick, in the world's directions. Heading 0 looks along +Z. The same input always gives the same run, which is what makes ghosts and WiFi play possible. All the feel is in `src/move/tuning.ts`.

## Working on it

```sh
npm ci
npm run dev          # play in a browser: arrows or WASD, and the keys shown on the buttons
npm test             # movement, rules, career, trials, computer players and two phones on a bad link
npm run build
```

After changing a course, run `npx vite-node tools/nav.ts <course>` so the computer players learn it, then `tools/plans.ts` and `tools/arena.py` to rebuild the hall. Pushing builds the APK, plays it on an Android emulator, and on `main` publishes it.

Work by others is listed in [LICENSES.md](LICENSES.md).
