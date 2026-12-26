# Last Seen

A police chase game for Android, set in Calder Bay, a made-up city by the sea. The police only know what somebody has seen: break their line of sight and they search where they last saw you.

- **Story:** twelve jobs for Rosa and her crew.
- **Quick chase:** pick one to six stars, the time of day and the weather, and get away.
- **Survival:** how long can you last while the stars keep climbing?
- **Free roam:** the whole city, with safe houses and cars to buy, parts to fit, paid work and spray shops.

One star brings patrol cars. Then come pursuit cars, roadblocks, spike strips, a helicopter with a searchlight, SWAT teams and armoured trucks. To lose them: get out of sight, change cars where nobody sees, or visit a spray shop. Helicopters leave after about a minute to refuel, which is a good time to vanish.

## Controls

| | On the phone | Keys |
|---|---|---|
| Steer, or walk | Left thumb, or two buttons (Settings) | A D, or WASD on foot |
| Gas, brake and reverse | Right thumb | W, S |
| Handbrake | Right thumb. Rest between gas and handbrake for both | Space |
| Get in or out | Door button | F |
| Run, jump, hit | Right thumb, on foot | Shift, Space, Q |
| Look round | Drag on the right half | |
| Horn, look back | Small buttons | H, C |
| Go into a place | The sign that appears | E |
| Map | Tap the small map | M |

A controller works too.

## How it is made

TypeScript, three.js and Rapier physics in an Android app (Capacitor). `LICENSES.md` lists everything that came from somebody else.

| Folder | What is in it |
|---|---|
| `src/world` | The city: roads, blocks, buildings, street furniture |
| `src/sim` | Cars, people, police, jobs and money. No graphics, so tests can play it |
| `src/gfx` | Drawing |
| `src/app`, `src/ui` | Camera, controls, sound, map and menus |
| `tools` | Makes the vehicles, people, pictures and sounds (Blender and Python) |

## Checks

- `npm test` plays without a screen: rules and saves, traffic, whether lazy players are caught and good ones get away, the whole story and the odd jobs.
- `npm run build`, then `node test/play.cjs` plays the finished build with real touches at the size of a POCO F7.
- `dev/run.sh test/fox.ts 5 0 10` tries to escape five stars ten times.
- `node test/android.mjs` runs on GitHub against an Android emulator.
