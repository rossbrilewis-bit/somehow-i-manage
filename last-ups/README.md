# Last Ups

Baseball with one thumb, for Android. Put it down anywhere, slide to aim, let go to swing.

- **Career:** six leagues of six events, from a backyard with a greenhouse behind first base, through school, regional, national and professional ball, to the world final. Win games in the last inning, hit for bases, hit to a part of the field, strike people out, hold a lead, and beat a boss at the end of each league. Stars pay skill points and money for eight skills, bats and new pitches.
- **Quick play:** a game, a home run showdown against a score, or batting practice, in any of the six ballparks.
- **WiFi:** up to eight phones on the same network, or one phone's hotspot. **Pitch v hit** is two sides, one throwing and one swinging, then the other way round; the computer takes an empty side. **Home run showdown** gives everybody the same pitches at once. No internet needed.
- **First swings:** a lesson of about two minutes.

## Controls

| Do this | To |
|---|---|
| Hold your thumb down and slide | Move the oval, or aim a pitch |
| Let go as the ring closes | Swing |
| Let go as the ring touches the band | Throw a good pitch |
| Contact / Power | A bigger oval, or a harder hit |
| Tap a pitch | Choose what to throw |

Early pulls the ball and late sends it the other way. A little under the middle lifts it. Ten runs in one inning and the sides swap.

On a computer: hold Space, aim with the arrow keys, let go of Space. E switches to Power, and 1 to 6 choose a pitch. Controllers work too.

## How it is made

TypeScript and three.js in an Android app (Capacitor). The WiFi link started in [Rubber Match](../rubber-match), and the running in [Backspin](../backspin).

| Folder | What is in it |
|---|---|
| `src/sim` | Pitches, swings, flight, fielding, the rules and computer players. No graphics, no browser |
| `src/play` | The career, the players, and who throws and swings (`director.ts`) |
| `src/net`, `native/lan` | The lobby and the WiFi link |
| `src/anim`, `src/gfx`, `src/app`, `src/ui` | Movement, drawing, controls, sound and menus |
| `tools` | Makes the movement, ground, music and icon |
| `test`, `dev` | `npm test` plays every event with good and bad players. `test/play.cjs` and `test/wifi.sh` drive the real page |

A play is worked out in full when the bat meets the ball, and then acted out. Over WiFi the pitcher's phone sends the pitch, the batter's phone sends what happened, and the host sends the score after every pitch, so a slow phone sees the same game.
