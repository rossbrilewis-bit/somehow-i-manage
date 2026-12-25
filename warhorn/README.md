# Warhorn

Build a town, raise an army and take what your rivals have built. A strategy game for Android, seen from above, for wars of about half an hour to an hour.

- **Story:** eight nations, five chapters each, with up to three stars a chapter.
- **Quick play:** two to eight colonies on eight kinds of map, with allies or without.
- **WiFi:** up to eight phones on the same network, or one phone's hotspot, together against the computer or against each other. The computer can lead the rest. Somebody who drops out can come back in.
- **First steps:** a lesson of about ten minutes.

Knock a building down to a quarter of its strength, keep soldiers beside it, and it is yours. Beat a colony and you get its towns, stores and villagers. A captured barracks still trains the soldiers of the nation that built it.

## Nations

| Nation | Known for |
|---|---|
| England | Longbows and strong farms |
| Spain | Guns on horseback, quick builders |
| The Huns | Fast raiders who need no houses |
| The Mongols | Horse archers and rolling siege |
| Persia | War elephants and rich towns |
| China | Fast learning and fire from the sky |
| The Turks | Great guns, rich in gold |
| The Vikings | Hard workers, harder infantry |

## Controls

| Do this | To |
|---|---|
| Drag, pinch | Look around, zoom |
| Tap one of your people or buildings | Choose it |
| Double tap a soldier | Choose every one like it on the screen |
| Hold, then drag | Draw a box round your soldiers |
| Tap the ground, or an enemy | March there, or attack it |
| Double tap the ground | Run there without stopping to fight |
| Hammer | Build. Walls are drawn with a finger |
| Tap food, wood, gold or stone at the top | Move villagers between jobs |
| Hold any button | Read what it does |

## How it is made

TypeScript and WebGL in an Android app (Capacitor). Buildings and people are Blender models, made by the scripts in `art` and turned into pictures.

| Folder | What is in it |
|---|---|
| `src/sim` | The rules, maps, path finding and computer players. No graphics, no browser. Every phone works out the same war from the same orders |
| `src/play` | The story |
| `src/net`, `native/lan` | Orders between phones, the lobby and the WiFi link |
| `src/gfx`, `src/app`, `src/ui` | Drawing, touch, sound and menus |
| `art`, `tools` | Make the pictures, music and icon |
| `dev` | Computer against computer, the story played by itself, and a rehearsal of the phone test |
