# Rubber Match

First-person dodgeball for Android. Eight a side, eight balls on the line.

- **Quick match:** pick a player, a club, an opponent, a hall and a level. *Fair game* gives you 9 out of 10 at everything.
- **Career:** start on the bench of a small club and play your way into the starting eight, then to captain. Forty clubs in five divisions, promotion and relegation, training drills, traits, and scouts who may offer you a move. See [below](#career).
- **WiFi:** up to eight phones on the same network, or one phone's hotspot, on either side. Computer players fill the empty places. No internet needed.
- **Learn to play:** eight short lessons.

Five halls: Westgate Gym, The Depot, The Dome, Blacklight and The Crown.

## Controls

The left thumb runs. Drag anywhere on the right to look, including on a button you are holding.

| Button | What it does | Keys |
|---|---|---|
| **Throw** | Hold to fill the bar, let go in the green. Run forward for more power and a smaller ring | Left mouse |
| **Catch** | Press as the ring closes on the ball. With a ball in your hands it blocks. While winding up it fakes the throw | Right mouse or E |
| **Dodge** | A burst the way the stick points. With the stick still, hold it to duck | Shift |
| **Jump** | Over the low ones | Space |

On a computer, WASD runs and the mouse looks. Controllers work too.

## Career

- **Divisions:** Gym, City, National, Continental and World League, eight clubs each. Seven matches a season. The top two go up and the bottom two go down.
- **Your place:** every match is marked out of ten, and good marks and training raise the coach's trust. Reserve, rotation, starter, star, captain. On the bench you come on part-way through a match. Stars pick a signing after each season, and the captain picks the team.
- **Training:** two sessions before each match. Play one of five drills for up to three stars, or let the coach run it for one. It fills your skills a little at a time.
- **Skills:** eight of them, up to 10. Levels bring points to spend.
- **Traits:** thirteen, such as Heater, Sniper and Super sub, each with two levels. You pick the first and earn the others by what you do in matches and drills. You can switch on one at first and four by level 15.
- **Scouts:** on some weeks a bigger club is watching. Play well and it may make an offer at the end of the season.

Careers from the first version carry over. The season they were in starts again.

## Rules

- Hit someone on the full, before the ball bounces, and they are out.
- Catch a throw and the thrower is out, and your first teammate out comes back in.
- A ball that comes off a teammate can still be caught before it lands.
- At the opening rush, take a ball back past the dashed line before throwing it.
- Hold a ball for more than ten seconds and it goes to the other side.
- Empty their side to win the set. If time runs out, most players left wins. If it is level, the next one out loses.

## How it is made

TypeScript and three.js in an Android app (Capacitor). It uses the movement engine, athletes and WiFi link from [Untagged](../untagged). Light in the halls is baked in Blender.

| Folder | What is in it |
|---|---|
| `src/play` | Rules, balls, computer players, skills, clubs and career. No graphics, no browser |
| `src/move` | The movement engine |
| `src/anim` | Poses the skeleton from what the body is doing, in first and third person |
| `src/net`, `native/lan` | Match packets, the lobby and the WiFi link |
| `src/gfx`, `src/app`, `src/ui` | Drawing, camera, controls, sound and menus |
| `tools` | Builds the halls, their floors and boards, and the icon |

How hard, how straight and how far everything goes is in `src/play/skills.ts`.

## Working on it

```sh
npm ci
npm run dev          # play in a browser
npm test             # throwing, rules, computer teams, clubs, careers, training drills, and up to eight phones on a bad link
npm run build
```

`test/wifi.cjs` plays a match between browser pages over real sockets. `test/android.mjs` runs the app on an emulator. Pushing builds the APK, plays it on an Android emulator, and on `main` publishes it.

Work by others is listed in [LICENSES.md](LICENSES.md).
