# Notes for Claude

This repository holds several Android games, each in its own folder with its own workflow. The owner plays them on an Android phone and is not a programmer: explain results in plain words.

Add to "Lessons" when a bug teaches something that would help the next game. Keep each one short.

## Lessons

**Code copied between games carries its bugs along.**
- New games start from older ones. `native/lan/LanHub.java` is nearly the same file in `retro-racer`, `untagged` and `rubber-match`.
- When you fix something in shared code, search every game for it and tell the owner which others have it. Before copying from a game, check the newest game for fixes it lacks.

**A check that passes on the second try has failed once.**
- The emulator tests retry up to three times, so a green run can hide a failure. Read the log for `FAILED` before calling a build good.
- Find the cause before blaming the emulator. If a failure comes back after a fix, the fix was for something else.
- After a tap or drag, wait for the result instead of reading it at once. The emulator can take a second to draw the next picture, and a Rubber Match release was held up by a test that looked too early.
- When a wait times out, have the test print what the app was doing. A bare "did not arrive" cannot be diagnosed later.

**Test slow phones and bad WiFi from the start.** Most WiFi bugs only showed up there.
- One phone taking over 30 seconds to load. A "go" message can arrive before a phone is ready for it, so remember it.
- 15% of packets lost and the rest delayed.
- A player leaving, both host and guest, during loading and during play. Two bugs hid in the loading part: a guest who left while the host was loading stayed in the match, frozen, because there was no match yet to take them out of. And when the host left, a guest still loading kept the loading screen for good. `rubber-match` still has both (`left` and `menu` in `src/app/game.ts`); Low Pass has the fix and the test (`LOADLEAVE` in `test/wifi.cjs`).
- Joining many times in a row while the host is sending. Queue the welcome message before adding the guest to the list that gets every message.

**Lower the sharpness in menus too, not only in play.** Crux's menu always drew at full sharpness, and frames slower than 1.5 seconds were skipped as loading gaps, so the slowest phones never got help.

**The emulator's `swiftshader_indirect` graphics can crash** (`RenderThread segfault` in `sudo dmesg`). Crux and Rubber Match use `-gpu swangle_indirect` instead. Redline and Untagged still use the old one.

**Android can close any of these games when Google Play services restarts.** The log says `depends on provider com.google.android.gms/.fonts.provider.FontsProvider`. The emoji link is removed in `android-patch.mjs`; the one left seems to come from Android's own web view, so no game can remove it. It is rare on a phone but common just after an emulator boots. Check for that exact line, and count every other failure.

**Do not share one counter between two jobs.** Rubber Match used one for drawing and for sending positions. At a steady 60 frames a second, positions stopped being sent.

**Give every external command in a test a time limit,** and each emulator step a `timeout-minutes`. A frozen `adb` once held a release for half an hour.

**Only count the game's own crashes.** Other apps on the emulator crash too, so check the package name in the crash log.

**Do not edit source files while a browser test runs.** The dev server swaps the new code into the open pages, and the app forgets it was in a match. Two WiFi tests failed that way with nothing wrong in the game.

**Load graphics behind the loading screen.** The first picture drawn after loading compiles shaders and uploads textures, which froze slow phones just as a match began. Rubber Match draws one hidden picture first (`warm` in `src/app/game.ts`). That picture turns everything on and then puts it back, so anything that changes what is visible while it is drawn gets put back wrong. Low Pass had holes in the ground that way. Look at a screenshot from high up, not only from where play starts. `gl.finish()` does not wait in a browser, so the loading screen went too soon and the freeze came back: wait on a fence instead (`drawn` in `low-pass/src/app/game.ts`). `rubber-match` still uses `finish`. Draw the picture small, and each piece of ground once.

**three.js reflections can be the slowest part of loading.** `PMREMGenerator` never works smaller than 256, whatever size you ask for, and took most of a minute on the emulator. Low Pass overrides it to 64 (`src/gfx/view.ts`) and looks the same. Time each step before fixing a slow load: two earlier guesses here changed nothing.

**The owner's phone is a POCO F7:** 2772 x 1280 at 3 pixels to the point, 120 Hz, Android 15, a camera hole. `rubber-match/test/android.mjs` and its workflow shape the emulator like it. Copy from there. It also deals with these:
- Play services restart soon after an emulator boots, and Android closes every WebView app with them. Switch them off for the test.
- The emulator's home screen locks up and its "isn't responding" pop-up takes the game's touches. Have failures print which window is in front.

## Releasing

- A game's workflow publishes its APK only from `main`.
- Add the row to `games/README.md` after the first release exists. The games page fails if it links to a file that is not there.
