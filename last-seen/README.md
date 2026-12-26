# Last Seen

A police chase game for Android, set in Calder Bay, a made-up city by the sea. The police only know what somebody has seen: break their line of sight and they search where they last saw you.

- **Story:** twelve jobs for Rosa and her crew.
- **Quick chase:** pick one to six stars, the time of day and the weather, and get away.
- **Survival:** how long can you last while the stars keep climbing?
- **Free roam:** the whole city, with safe houses and cars to buy, parts to fit, paid work and spray shops.

| Stars | What the police do |
|---|---|
| 1 to 3 | Come up from behind, draw level and close in from the sides. Nobody drives at you head on, and nobody shoots first |
| 4 | Ram, shoot, block roads and send up a helicopter |
| 5 | Shoot to kill, with SWAT teams |
| 6 | The army: soldiers, armoured vehicles with guns and a helicopter with rockets |

You are only arrested when an officer brings you down, or drags you out of a car that has stopped, and gets the handcuffs on. Tap Hit to break loose.

To lose them: get out of sight, change cars where nobody sees, visit a spray shop, or go underground. There are road tunnels, an old station, a pump house, a car park and stairs down to them, and helicopters cannot see in. Helicopters leave after about a minute to refuel, which is a good time to vanish.

You can also ride motorbikes, take boats on the river and out to sea, fly helicopters from their pads, pick up guns, money, first aid and vests, and jump from 16 ramps. A flight that ends on its wheels is paid by the second and the metre.

## Controls

| | On the phone | Keys |
|---|---|---|
| Steer, or walk | Left thumb, or two buttons (Settings) | A D, or WASD on foot |
| Gas, brake and reverse | Right thumb | W, S |
| Handbrake | Right thumb. Rest between gas and handbrake for both | Space |
| Get in or out | Door button | F |
| Run, jump, hit | Right thumb, on foot. Hit kicks somebody who is on the ground | Shift, Space, Q |
| Shoot, change gun | Buttons that show once you have a gun. Hold and slide to aim | J, R |
| Fly | Left thumb to go, up and down buttons for height | WASD, W and S |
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
- `dev/run.sh dev/jump.ts` drives over every ramp at four speeds, `dev/steps.ts` goes down and up every stairwell, `dev/craft.ts` tries boats, helicopters and tunnels, and `dev/cops.ts` counts what the police do at each star.
- `node dev/poses.cjs OUT dev/newthings.plan.cjs` photographs scenes in the real game.
- `node test/android.mjs` runs on GitHub against an Android emulator.
