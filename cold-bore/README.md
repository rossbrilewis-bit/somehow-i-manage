# Cold Bore

A first-person sniper game for Android phones. It plays offline and needs no account.

- **Career**: 24 contracts with a story. Read the brief, study the photo, find the person, take the shot. Wind, moving targets, lookalikes, guards and rival snipers arrive one at a time. Pay buys new rifles, upgrades and gear.
- **8v8**: you and seven others against eight, with snipers only or all guns.
- **One Man Army**: twelve fighters, no friends.
- **Play with friends**: one phone hosts, the others join on the same Wi-Fi, and bots fill the empty places.

There are eight maps and twenty-nine guns, each with its own figures you can compare. In the arena you can play snipers only or with every gun.

## Controls

| Where | What |
|---|---|
| Left side of the screen | Move. Push all the way up to sprint. |
| Right side | Look around |
| Scope button | Aim, then use the slider to change the zoom |
| Crouch while sprinting | Slide |
| Jump at a ledge | Pull yourself up |
| Walk into a ladder | Climb |

On a computer: WASD, mouse, Shift to sprint, C to crouch, Z to go prone, Space to jump, R to reload.

## Build

```bash
npm ci
npm run dev        # play in a desktop browser
npm test           # story, files, bot matches on every map, ledge climbing
npm run test:lan   # the Wi-Fi link, over real sockets (needs Java)
npm run build      # dist/
```

The Android app is built by `.github/workflows` and kept as the `cold-bore` artifact of each run.

## Where things are

- `src/sim`: the match itself. It knows nothing about drawing, so tests and the Wi-Fi host run the same code.
- `src/gfx`: rendering. Light is baked ahead of time, which is what keeps the frame rate up.
- `src/game`: career contracts and arena matches.
- `src/net` and `android-src`: play over Wi-Fi. The host decides every hit.
- `tools`: Blender scripts that model the maps and guns and bake the light. Their output is committed in `public/a`.
- `art`: the pictures as painted. `tools/ktx.mjs` turns them into the compressed form in `public/a` that graphics chips read directly.

See `LICENSES.md` for the work of others used here.
