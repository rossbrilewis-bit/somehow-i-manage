# Backspin

First-person table tennis for Android. One thumb moves you, the other is your racket.

- **Quick game:** singles, doubles, or a rally together to see how long you can keep it going. Pick a player, a racket, a hall and a level. *Fair game* gives everybody the same skills.
- **Career:** start 480th in the world with $60 and a racket from the box by the door. Win XP to raise eight skills, and prize money for blades, rubbers, shoes and tune-ups. Six levels of tournament lead to the World Championship.
- **WiFi:** two phones for singles, four for doubles, up to eight in a room with the winner staying on. The phones share a WiFi network or one phone's hotspot. Computer players fill empty places. No internet needed.
- **Learn to play:** seven short lessons.

Five halls: Parish Hall, The Works, Riverside Arena, Afterglow and the Grand Hall.

## Controls

| Thumb | What it does | Keys |
|---|---|---|
| **Left** | Walks: side to side, up to the table, back from it | WASD |
| **Right, hold and slide** | The racket goes exactly where your thumb goes: right for forehand, left for backhand | Drag with the mouse, or IJKL |
| **Right, sweep** | Swings. Pull back, then sweep through the ball. Up hits over it, down cuts under it, and the ball goes the way you sweep. Longer and quicker hits harder | Drag, or arrows (Shift for soft) |
| **Right, touch** | When you serve, throws the ball up. Keep your thumb down, pull back, and sweep as it drops | Space |

Be sweeping through the ball as the ring closes on it. A tap does nothing, and a swing beside the ball misses. A racket held still in the way blocks a fast ball, but a slow one drops into the net. After a miss the game says why.

**Ball speed** in the settings runs from Slow to Real. **Hand help** is how far off a swing can be and still hit. **Swing needed** is how big and quick it has to be.

A ball with **backspin** drops off your racket into the net: push it back, or lift it hard. One with **topspin** jumps up and long. The tag under the score says which is coming.

## Players and rackets

Ten players, each with their own balance of forehand, backhand, power, spin, control, serve, footwork and reflexes. A racket is a blade and two rubbers. Blades trade speed for control and size of sweet spot. Rubbers trade speed and spin for control, and grippy ones suffer more from the other player's spin.

## How it is made

TypeScript and three.js in an Android app (Capacitor). The athletes, crowd and WiFi link come from [Rubber Match](../rubber-match). Light in the halls is baked in Blender.

| Folder | What is in it |
|---|---|
| `src/play` | The ball's flight, rules, computer players, skills, rackets and career. No graphics, no browser |
| `src/anim` | Poses the skeleton from what the player is doing, in first and third person |
| `src/net`, `native/lan` | Match packets, the lobby and the WiFi link |
| `src/gfx`, `src/app`, `src/ui` | Drawing, camera, controls, sound and menus |
| `tools` | Builds the halls, their floors and boards, and the icon |

What skills and rackets do is in `src/play/skills.ts`. What each shot does to the ball is in `src/play/match.ts`. How a thumb becomes a swing is in `src/app/hand.ts`; `test/thumb.ts` is a pretend person who swings with human errors, for checking how hard the game is.

## Working on it

```sh
npm ci
npm run dev          # play in a browser
npm test             # ball flight, strokes, rules, levels, career, and up to four phones on a bad link
npm run build
```

`test/play.cjs` plays through the lesson, career and every kind of game with real touches in a browser. `test/wifi.cjs` plays matches between browser pages over real sockets. `test/android.mjs` runs the app on an emulator shaped like a POCO F7. Pushing builds the APK, plays it on the emulator, and on `main` publishes it.

Work by others is listed in [LICENSES.md](LICENSES.md).
