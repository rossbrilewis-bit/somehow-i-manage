# Redline '93

A retro low-poly 3D racing game for Android phones (it also runs in any browser). Everything is generated in code: no downloaded models, textures or audio, and no internet needed to play.

- **Quick race**: F1, drift, demolition derby, karts and junior formulas, banger races.
- **Career**: six save slots and three routes. Karts to F1, drift karts to the World Drift Masters, or mini bangers to World Wreck. Train skills, impress scouts, sign for teams with different budgets, move up divisions.
- **WiFi race**: up to eight phones on the same WiFi or on one phone's hotspot, no internet. F1, karts and formulas, bangers, drift and derby, with or without computer cars.
- **Stunts**: 32 levels (big air, explosives, tricks, precision) plus 10 time trials.

## Get the APK

The **Retro racer** workflow (Actions tab) builds it on each push that touches this folder. Download the `redline93` artifact from the run. Builds on `main` are also published as the `redline93` pre-release.

## Work on it

```
npm install
npm run dev      # play in the browser
npm test         # drives every track, stunt level and career with bots
npm run build    # one self-contained file: dist/index.html
```

| Folder | What is in it |
|---|---|
| `src/sim` | Physics, tracks, race, drift, derby and stunt rules. No graphics, so tests run without a browser |
| `src/gfx` | Low-poly cars, scenery, effects, camera |
| `src/career` | Teams, divisions, story, scouting, saves |
| `src/ui`, `src/hud.ts`, `src/input.ts` | Menus, in-race display, touch, tilt, keyboard and gamepad |
| `src/net` | WiFi rooms: lobby, start, results, car positions. Each phone drives its own car; the host runs the computer cars and decides the result |
| `native/android` | The sockets behind WiFi races (Java), copied into the Android project |
| `scripts/android-patch.mjs` | Landscape, full screen, highest refresh rate, version and signing for the APK |

WiFi races are tested with several browser pages, each joined to the real Java networking:

```
javac -d hub native/android/LanHub.java native/test/HubCli.java
npx vite --port 5199 &
node test/wifi.cjs hub /tmp derby 3     # also kart, f1, banger, drift; needs Playwright
```

CI also installs the app on an Android emulator and hosts and joins a race there (`test/android.mjs`). When messages or physics change, raise `PROTO` in `src/net/room.ts` so mismatched versions refuse to pair.
