# Overrun: plan and lessons

A realistic racing game for the POCO F7 (2772 x 1280, 120 Hz), landscape, in Chrome and as an Android app.

## Lessons learnt from the other thirteen games

**WiFi**
- Low Pass's link is the one to keep: the host answers, each phone owns its own vehicle, positions go over a channel that may lose packets, and things that matter (start, finish, leaving) go over one that may not.
- Test 15% loss, a phone that loads slowly, and people leaving while loading. Remember a "go" that comes early.
- A room that is closing must not close the next one (`fresh`). Wait 10 seconds for a slow host.
- A browser page cannot open sockets, so that link only exists in the app. Chrome needs WebRTC.

**Touch**
- Answer when the finger lifts (`press.ts`). The lift is the last move. No button moves when pressed.
- A thumb never comes back to exactly where it started: let small offsets fade.
- Help must not drive the car. Test the laziest player as well as a good one.

**Loading**
- Do everything slow behind the loading bar: shaders, textures, one hidden picture, then wait on a fence.
- Many small uploads are slow. Few big ones are quick.

**Performance**
- Even beats fast: draw on every refresh or every second one, never a mix (`pace.ts`).
- Nothing may be built during a race. Changing the canvas size in play is a freeze: draw in a corner of it.
- Every step down in quality needs a way back up.

**Audio**
- Count the sounds. A sound that restarts with every picture once brought Low Pass to a crawl.

## Plan

1. One car, one track: road, forest, light, paint, physics, camera, sound. Compare with the reference and fix the weakest thing until it holds up.
2. Six cars, four tracks (each both ways), weather and time of day, damage, computer drivers.
3. Quick race, career, garage, time trial with ghosts, settings, saving.
4. WiFi: Low Pass's link in the app, WebRTC in Chrome, one room code, coming back after a drop.
5. Test every mode at the phone's size, then on the emulator, then publish.
