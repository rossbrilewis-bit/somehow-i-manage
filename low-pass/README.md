# Low Pass

Jet racing close to the ground, for Android. The lower you fly, the faster your burner charges.

- **Career:** a story in six chapters. You start in a glider and work up through a propeller racer, a warbird, a trainer jet and a fighter to a record breaker. Each chapter has five events (races, dogfights, team battles, ring runs, flying under the radar, strikes, chases) and then a boss. Beat the boss and you are given a better sort of plane. Prize money buys parts and paint.
- **Quick flight:** any event on any course, either way round.
- **WiFi:** up to eight phones on the same network, or one phone's hotspot. Computer pilots fill the empty places. No internet needed.
- **First flight:** ten short lessons.

Every course has walls and cliffs to climb over, slabs to dive under and corners that need the brake. Planes are light: a few hits and you start again from the last safe place.

Ten planes, each with six parts to upgrade five times. Six courses: Skarn Fjord, Copper Gulch, Port Vesper, Whitecap Pass, Cinder Isle and Saltline.

## Controls

The left thumb steers from wherever it lands. Resting the right thumb between Burner and Guns holds both.

| Button | What it does | Keys |
|---|---|---|
| **Burner** | Much faster, but you turn wider. Fly low to charge it | Space |
| **Brake** | Turns far tighter | C |
| **Guns** | Aim at the small circle, where they are going to be. Hold too long and they jam | J |
| **Rocket** | In a race, tap it and it goes after whoever is in front. Get rockets by flying through the boxes. In a dogfight, wait for LOCKED | K |
| **Flares** | Lose a rocket. Not in ordinary races | L |
| **Roll** | Bullets miss you while you roll. A rocket misses only if you tap in the third of a second when the closing ring is on the band. Too early and it still hits. Climb as you tap it and you flip right round | Q |

On a computer, WASD or the arrow keys steer. Controllers and tilt work too.

## How it is made

TypeScript and three.js in an Android app (Capacitor). The WiFi link started in [Rubber Match](../rubber-match).

| Folder | What is in it |
|---|---|
| `src/sim` | Flying, courses, weapons, rules and computer pilots. No graphics, no browser |
| `src/play` | The career |
| `src/net`, `native/lan` | Packets, the lobby and the WiFi link |
| `src/gfx`, `src/app`, `src/ui` | Drawing, camera, controls, sound and menus |
| `tools` | Makes the skies, ground, music and icon |

`src/app/pace.ts` decides how often to draw and how sharply. **Settings → Show drawing speed** prints what it chose.

How each plane flies is in `src/sim/planes.ts`. The courses are in `src/sim/courses.ts`, and the career's events and prizes in `src/play/career.ts`.

## Working on it

```sh
npm ci
npm run dev          # play in a browser
npm test             # flying, courses, rules, races, drawing pace, career, every event winnable, lazy players punished, and up to eight phones on a bad link
npm run build
```

`npx vite-node dev/story.ts 3` flies chapter 3 with pretend players of four abilities and prints how often each wins: use it after changing how anything flies.

With `npx vite --port 5199` running, `dev/tale.cjs` takes pictures of the story, `dev/cues.cjs` of the signs in the air, `test/play.cjs` flies with real touches and `test/wifi.cjs` plays between browser pages over real sockets. `test/android.mjs` runs the app on an emulator shaped like a POCO F7. Pushing builds the APK, plays it on that emulator, and on `main` publishes it.

Work by others is listed in [LICENSES.md](LICENSES.md).
