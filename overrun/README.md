# Overrun

A realistic racing game for a phone held sideways: 21 vehicles in seven classes from go-karts to Grand Prix cars, four tracks that can be driven both ways, seven kinds of weather and light, a career in five chapters, time trials against ghosts, and races with friends on one WiFi. Runs in Chrome and as an Android app.

`npm install`, then `npm run dev` (port 5210), `npm run build`, `npm test`.

## How it is made

| Folder | What is in it |
|---|---|
| `src/sim` | The driving, with no pictures: tyres, springs, engine, gears, air, damage (`car.ts`), the tracks, the computer drivers (`bot.ts`) and the race. Rapier works out collisions, 120 steps a second |
| `src/gfx` | The picture, three.js with shaders of its own: paint, glass, wet roads, trees, smoke, light |
| `src/app` | The loop, sound, controls, the display in a race, and `pace.ts`, which keeps the pictures even |
| `src/play` | The career. `medals.ts` is worked out by `tools/medals.sh`: run it again after any change to cars, tracks or driving |
| `src/net` | WiFi. `room.ts` is who is in the room, `wire.ts` keeps the cars in step, `lan.ts` picks between `native/lan` (the app: real sockets, ports 48010 and 48011) and `rtc.ts` (Chrome: WebRTC) |
| `src/ui` | The menus. The pictures on the cards are made by `tools/cards.sh` |
| `tools` | Turns the downloaded models, pictures and sounds into `public/a`. Needs the originals, which are not kept here |
| `dev` | Scripts for looking at things: `cars.cjs` takes every vehicle from every side, `race.cjs` takes pictures of a race, `menus.cjs` of the menus, `field.ts` and `career.ts` let the computer play |

## In Chrome

A web page may not listen for other phones, so in Chrome two phones are introduced by the PeerJS project's public meeting point on the internet. After that they talk straight to each other. The app needs no internet at all. The two kinds cannot meet each other yet.

The credits are in `LICENSES.md`.
