# Notes for Claude

This repository holds several Android games, each in its own folder with its own workflow. The owner plays them on an Android phone and is not a programmer: explain results in plain words.

Add to "Lessons" when a bug teaches something that would help the next game. Keep each one short.

## Lessons

**Code copied between games carries its bugs along.**
- New games start from older ones. `native/lan/LanHub.java` is nearly the same file in `retro-racer`, `untagged`, `rubber-match`, `backspin`, `low-pass`, `warhorn`, `last-ups` and `overrun`. Give each new game its own two ports (`PORT`, `FIND_PORT`): Low Pass and Backspin first picked the same ones. House Proud has 48020 and 48021. The next free pair is 48022 and 48023.
- When you fix something in shared code, search every game for it and tell the owner which others have it. Before copying from a game, check the newest game for fixes it lacks.

**Measure the old version beside the new one before saying what a fix did.** The tap fix was explained wrongly twice: first as a busy phone, then as a fault every phone had. Measure touch on Android before telling the owner; a desktop browser differs.

**A check that passes on the second try has failed once.**
- The emulator tests retry up to three times, so a green run can hide a failure. Read the log for `FAILED` before calling a build good.
- Find the cause before blaming the emulator. If a failure comes back after a fix, the fix was for something else.
- After a tap or drag, wait for the result instead of reading it at once. The emulator can take a second to draw the next picture, and a Rubber Match release was held up by a test that looked too early.
- Wait for panels to finish sliding before measuring a button. On the slow emulator, First Fire's test measured it before the slide had begun and tapped 46 points too low. `document.getAnimations()` tells you what is still moving; two equal measurements do not.
- When a wait times out, have the test print what the app was doing. A bare "did not arrive" cannot be diagnosed later.

**Test slow phones and bad WiFi from the start.** Most WiFi bugs only showed up there.
- One phone taking over 30 seconds to load. A "go" message can arrive before a phone is ready for it, so remember it.
- 15% of packets lost and the rest delayed.
- A player leaving, both host and guest, during loading and during play. Two bugs hid in the loading part: a guest who left while the host was loading stayed in the match, frozen, because there was no match yet to take them out of. And when the host left, a guest still loading kept the loading screen for good. The test is `LOADLEAVE` in `test/wifi.cjs` of the four newest WiFi games. Slow down every file in it: slowing only the people let the fault through.
- Leaving a room and joining another at once, and going back while still joining. The first room's late `stop` closed the second, and going back left the phone in a room nobody could see. All four had it; the fix is `fresh` in `src/net/room.ts` and the test is `REJOIN` in `test/wifi.cjs`.
- A host that is slow to answer. Joining gave up after 4 seconds; now it waits 10 (`PATIENCE` in `LanHub.java`, tested by `native/test/SlowHost.java`). `retro-racer` still gives up at 4. Keep the phone's own reason for a failed join, so a test can print it.
- Joining many times in a row while the host is sending. Queue the welcome message before adding the guest to the list that gets every message.

**A phone that has just joined a room knows nobody yet.** Its screen is drawn once before the list of players arrives. Backspin crashed there. Show "Joining…" until the list comes.

**The place a finger lifts is its last move.** A busy phone may report only where the finger went down and where it lifted, with no move between. Warhorn ignored the second, so drags did nothing and counted as taps where they began. Handle `pointerup` as a move first. It showed only when the emulator repeated the failing swipe five times and printed every finger event; three likelier explanations were wrong.

**A tap straight after a swipe can be lost, mostly on a computer.** Desktop Chromium takes it for a tap that stops the sliding and never sends the "click": all were lost, in every game. On the Android emulator it was 1 in 30, so a phone rarely shows it. `warhorn/src/ui/press.ts` answers when the finger lifts instead, and drops the late click. Every game has a copy (Somehow I Manage's also covers rows and names; `game-night/www/press.js` and `tap-tap-revenge-v2/js/press.js` are the same in plain JavaScript); a new game should have one too.
- The first copy had two faults of its own. A finger that stopped a gliding list pressed the button under it, and when a press kept the page busy for over 0.8 seconds the browser's late click pressed again. Judge by the time the finger moved (`timeStamp`), not by when the news arrives.
- `node scripts/press.cjs` checks taps in every built game. Run it after touching any copy, and keep the copies the same.

**Never let a button move when it is pressed.** In Warhorn the list of people in training opened to the left of the villager button and pushed it along, so a second tap took the first villager off again. Tap ten times in one place and count ten.

**A timer can overtake a finger.** Moves are handed to the page with the next picture, so on a stutter a "held still" timer fires before the move that was already waiting. In Warhorn a drag became a selection box. Look again after `requestAnimationFrame` before deciding. In a test, send a drag as one `input swipe`, not as separate `adb` commands.

**A report from the phone can be older than the last swipe.** House Proud's emulator test read a button's place from the log, swiped, and tapped the old place: one swipe off, so another list opened. Wait for three reports in a row that agree (`still` in `house-proud/test/android.mjs`).

**Before a test presses a button, wait until it is showing.** A hidden button measures as 0 wide at the top left corner, so the press lands on nothing and looks like broken controls.

**Lower the sharpness in menus too, not only in play.** Crux's menu always drew at full sharpness, and frames slower than 1.5 seconds were skipped as loading gaps, so the slowest phones never got help. The pacing rule copied from Low Pass still did this: it waited for nine pictures and forgot gaps over 6 seconds, so Last Seen crawled on the emulator at full sharpness and Android called it not responding. Time one picture behind the loading screen and start from that (`measured` in `last-seen/src/app/pace.ts`, tested by `last-seen/test/pace.ts`). `backspin`, `last-ups`, `low-pass`, `rubber-match`, `untagged` and `warhorn` have the old rule.

**The emulator's `swiftshader_indirect` graphics can crash** (`RenderThread segfault` in `sudo dmesg`). Crux and Rubber Match use `-gpu swangle_indirect` instead. Redline still uses the old one.

**Android cuts a log line off after about 1,000 letters.** House Proud's list of buttons for the emulator test grew past that, could not be read, and eleven checks failed with nothing wrong in the game. Send long lists in numbered pieces (`src/probe.gd`, `whole` in `test/android.mjs`).

**A stutter must not turn a quick tap into a long press.** House Proud counted a tap only if the finger lifted within 0.45 seconds by the clock, so on a slow picture the tap was lost. Add up the time picture by picture and count at most 0.08 seconds for each (`held` in `house-proud/src/main.gd`, tested by `views` in `test/play.gd`).

**Buy when the finger lifts, not when it lands.** Otherwise a scroll that starts on a button spends money. In First Fire the buttons are down the right side, where a thumb scrolls.

**Never define a component inside another one's function.** It is rebuilt on every redraw, so a switch or slider loses the finger that is on it. First Fire redraws eight times a second and its settings lost touches.

**Android can close any of these games when Google Play services restarts.** The log says `depends on provider com.google.android.gms/.fonts.provider.FontsProvider`. The emoji link is removed in `android-patch.mjs`; the one left seems to come from Android's own web view, so no game can remove it. It is rare on a phone but common just after an emulator boots. Check for that exact line, and count every other failure.

**Do not share one counter between two jobs.** Rubber Match used one for drawing and for sending positions. At a steady 60 frames a second, positions stopped being sent.

**Give every external command in a test a time limit,** and each emulator step a `timeout-minutes`. A frozen `adb` once held a release for half an hour.

**Only count the game's own crashes.** Other apps on the emulator crash too, so check the package name in the crash log.

**Do not edit source files while a browser test runs.** The dev server swaps the new code into the open pages, and the app forgets it was in a match. Two WiFi tests failed that way with nothing wrong in the game.

**Load graphics behind the loading screen.** The first picture drawn after loading compiles shaders and uploads textures, which froze slow phones just as a match began. Rubber Match draws one hidden picture first (`warm` in `src/app/game.ts`). That picture turns everything on and then puts it back, so anything that changes what is visible while it is drawn gets put back wrong. Low Pass had holes in the ground that way. Look at a screenshot from high up, not only from where play starts. `gl.finish()` does not wait in a browser, so the loading screen went too soon and the freeze came back: wait on a fence instead (`drawn` in `low-pass/src/app/game.ts`). Draw the picture small, and each piece of ground once.

**Measure a slow load on the emulator before fixing it.** `low-pass/test/probe.js` times every graphics call there and prints what was slow at the end of each run; copy it. Several guesses about Low Pass moved little; the measurement found it in one go.
- Many small uploads are slow, whatever their size. The ground went over in 1,200 pieces; in a dozen (`tile` in `low-pass/src/gfx/land.ts`) starts fell from about 50 seconds to 21.
- three.js `PMREMGenerator` (reflections) never works smaller than 256, whatever size you ask for. Low Pass uses 64 (`src/gfx/view.ts`) and looks the same.
- Every different shader costs a slow phone a second or two. Numbers written into a shader's text make a new one each time; hand them over as a uniform and one shader does for every surface (`surf` in `last-ups/src/gfx/mat.ts`). Last Ups went from 20 to 12.
- Give a changed material a cache name made from its text, never a counter. Last Seen counted, so every kind of car and every person built its own copy: 96 shaders where 31 do (`dress` in `last-seen/src/gfx/dress.ts`). Print `renderer.info.programs.length` once the menu shows.
- Work reflections out beforehand and ship them (`last-ups/dev/env.cjs`). three.js 0.188 keeps them as a cube in several sizes, not the flat sheet of older versions.
- Ask for every shader (`compileAsync`) before drawing anything. Drawing first builds the shadow shaders without the lamp, then again with it on the first picture in play.
- A start time close to its limit passes one run and fails the next. Get well under it before releasing.

**The owner's phone is a POCO F7:** 2772 x 1280 at 3 pixels to the point, 120 Hz, Android 15, a camera hole. `rubber-match/test/android.mjs` and its workflow shape the emulator like it. Copy from there. It also deals with these:
- Play services restart soon after an emulator boots, and Android closes every WebView app with them. Switch them off for the test.
- The emulator's home screen locks up and its "isn't responding" pop-up takes the game's touches. Have failures print which window is in front.
- Do not tap near the top edge in a test. Notifications slide down there, and a tap most likely landed on one: Settings opened over the game. Switch them off (`heads_up_notifications_enabled 0` in `house-proud/test/android.mjs`): one about Play services lay over House Proud's tabs and took every swipe. `FINGER` lines there tell a tap that never arrived from a button that did nothing.

**A thumb never comes back to exactly where it started.** In Drop In that left a slight steer on, and the rider drifted past every ramp. Let small offsets fade, and steer gently towards the next thing when nobody is steering.

**Even beats fast.** On a 120 Hz phone, Low Pass drew some pictures after one refresh and some after two. That averaged 94 a second and still looked like skipping. Draw on every refresh or every second one, never a mix, and raise the sharpness only between flights (`src/app/pace.ts`, tested on a pretend phone by `test/pace.ts`). `backspin`, `rubber-match` and `untagged` had the old rule and did the same. Their copy also tries every refresh for half a second when it is not sure. Drop In has its own rule for 120 Hz (`drop-in/src/app/sharp.ts`).

**Back must know at once what is on the screen.** The listener was put on in `useEffect`, which waits for the next picture, so a quick second press was lost. Use `useLayoutEffect`. `crux` and `drop-in` still have the old line in `src/ui/App.tsx`.

**Count the sounds.** In Low Pass a plane that had gone by once started its whoosh again with every picture. After 40 seconds 19,000 were playing and the game crawled, and no graphics check could see it. Cap how many play at once (`MOST` in `low-pass/src/app/audio.ts`) and count them in a real-time flight (`smooth` in `low-pass/test/play.cjs`). Running the game by hand, faster than the clock, hides it.

**When frames are slow, look at everything before blaming the graphics.** Record a real flight with the processor slowed down four times and read what the time went on. Low Pass's names and sights were a second full-screen canvas, which cost a third of handing the page over; now they are drawn in the picture (`low-pass/src/gfx/over.ts`). A slow page also made the game blur the picture for nothing, and it remembered that: change the name of the saved value when such a fault is fixed.

**Changing the size of the canvas in play is a freeze.** Low Pass draws in a corner of it and lets the page stretch that (`size` in `low-pass/src/gfx/view.ts`), so sharpness is free to change. The other games still resize.

**Every step down needs a way back up.** The pacing rule halved the pictures on a 60 Hz screen after one hard moment and stayed there until the game was closed.

**Count what is built during play; it should be nothing.** Every shader compiled in the middle of a race is a freeze. Low Pass built two when a rival first came close and one for the first rocket. `race` in `low-pass/test/play.cjs` counts them. Start counting the instant the loading screen goes, and try every place: slow phones draw shadows every other picture, and when the hidden loading picture was one without, the players' shadow shader was built on the first picture in play (`built` in `last-ups/test/play.cjs`). In three.js, switching `transparent` on a two-sided material rebuilds it: keep two materials and swap them.

**Check that every goal can be reached.** Have computer players of several abilities try each one. Low Pass does it for the whole career (`goals` in `low-pass/test/run.ts`, `low-pass/dev/story.ts`). It found a boss fight that never ended and radar sites in pits nobody could shoot into. Drop In asked for 50 metres of rail on routes where even the best rider gets 25. When how the game plays changes, work the medals out again (`drop-in/dev/mkmedals.sh`).

**Rehearse the emulator script on the computer first.** `test/android.mjs` talks to a page through its debugging port, so a copy with `adb` stubbed out runs against desktop Chromium in two minutes (`dev/rehearse.cjs` in `warhorn` and `last-ups`; copy it). Three mistakes in Drop In's script were found that way, each worth a 20-minute build.

**Test timing from inside the page.** The emulator draws about 4 pictures a second, so fixed waits and checks every 300 ms miss things that last a moment. Wait in the page for the moment itself, then ask the game whether it counted.

**Turn things by changing their speed, never by jumping their angle.** The owner found Drop In's tricks jumpy next to Touchgrind BMX, though every check passed.
- Start, catch and land by easing the speed (`arrive` in `drop-in/src/sim/ride.ts`). Setting an angle to 0 on landing shows as a snap.
- Draw every angle part way between two steps, not only the position (`between.ts`). At 120 Hz a screen otherwise gets no step, then two.
- Move the part while the thumb is still sliding, not only once it lifts.
- Measure it: `drop-in/test/smooth.ts` finds the biggest jump in speed between two pictures.

**While the page is served by `vite` and a source file has been edited, `import('/src/save.ts')` in a test gives a second copy,** not the one the game uses. Change saves through `localStorage` and reload, and reach the game through `window.__game`.

**Test touch on a made-up clock.** Desktop browsers draw too slowly here for a flick to be timed. `drop-in/dev/feel.cjs` stamps each touch and steps the game itself, 120 times a second.

**A `//` comment in the middle of a long line switches off the rest of the line.** Nothing complains. Drop In's automatic sharpness was lost that way for an hour, with every check passing. Use `/* */` there, and give each piece of logic a check that fails without it.

**Help must not play the game.** Backspin's hand help pulled the racket to the ball, so a tap, or nothing at all, sent it back. Test the laziest player you can think of (`only: 'tap'` in `backspin/test/thumb.ts`) as well as a good one.

**A new default does not reach a phone that already has the game.** Its saved settings win. When a setting changes meaning, raise the number in the save and drop the old value (`rev` in `backspin/src/save.ts`).

**Let the computer play a whole game before you judge it.** In Warhorn it plays every story chapter (`dev/chapters.ts`), every nation against every other (`dev/sweep.ts`) and armies against single buildings (`dev/siege.ts`), without drawing anything.
- It found six chapters nobody could win. One asked for four villages on a map with three.
- One chapter never ended when the player lost everybody, because they had captured a house. Ask of every way to lose: does the game say so?
- Change a nation and play the whole story again. Three chapters that had been won were lost.
- One empty castle beat 30 soldiers. Nothing looked wrong until it was measured alone.
- Seven games per nation is luck. Use at least twenty before changing a number.

**When many things move in a WiFi game, send the orders, not the positions.** Warhorn's phones each work out the same war from the same taps and compare a number every few seconds (`src/net/lock.ts`). A phone that differs, or loads late, is sent the whole war. That needs rules with no `Math.random`, no clock and no `Math.sin`, which may differ between phones.

**Two meanings for one CSS class hide things.** In Warhorn `thin` was both a narrow button and the settings page, so the page was centred and its first two rows could not be reached. Have a test check that the first row of every page shows.

**A timed move is judged by what the player saw when they pressed,** not by where things are later. In Low Pass a roll moves the plane, so a rocket from the side came later than the ring said, and a well-timed roll was hit (`at` in `low-pass/src/sim/sim.ts`). Say "too early" or "too late" even when the hit shoots you down.

**Press the phone's Back on the result screen too.** In Low Pass it skipped the promotion and the story after a boss.

**A pause or a freeze-frame is a picture in which no time has passed: never divide by it.** Last Ups stops for a moment when the bat meets the ball. Movement was worked out as distance over time, so the skeleton became "not a number" and the screen went black, seconds later and only after ground balls. `last-ups/dev/hunt.cjs` plays whole games without drawing and looks for such numbers and for people who hop.

**Anything turned a little in every picture must be turned about an axis exactly 1 long.** In Last Ups it was 1.02, so the ball stretched with each picture: fine at first, a white blade across the field after a game. Look at pictures from the end of a game, not only the start, and check that round things are still round (`built` in `last-ups/test/play.cjs`).

**Check who is playing, not only that the game can be won.** Last Ups went out with the computer batting and pitching for the owner in all 36 career events: the career never marked the player's side as theirs. Every check passed, because the pretend player moved the bat directly and the test on the screen counted the computer's win as its own.
- In every mode, do nothing for a minute: nothing may be thrown or swung for you. Then play it to the end and count that every turn was yours (`yours` in `last-ups/test/run.ts`).
- Play each kind of event with a finger on the glass, on the emulator as well (`yours` in `last-ups/test/play.cjs`).
- Run a new test against the broken version first. It has to fail there.

**Two messages in one place: the last one wins.** "Desk left" was wiped off at once by "You pitch to the computer". Say the important one last, and have a test wait for its words.

**Cap an inning, a round or a turn that skill can stretch.** Two good players could bat all day in Last Ups. A test with players who never miss found it: 36 runs and still the first inning.

**Test what a plane or a car is said to do.** Low Pass's glider was meant to swap height for speed, and its engine rule quietly cancelled it.

**Check that every saved field comes back.** Last Seen saved which car you had out but never read it again, so your car was gone after a restart. Change every field, save, load and compare (`last-seen/test/rules.ts`).

**Give the hunted player a way out, and measure it.** In Last Seen nobody could escape four stars or more: the helicopter never left. Now it goes for fuel after a minute, and a spray shop can hide you. `last-seen/test/fox.ts` counts how often a crude driver gets away at each level.

**Look at things from low down and close up.** Every driver's feet hung through the car floor, and coloured police light lay over the wheels like paint. Neither showed from the usual camera.

**Measure the sound on the way out.** Crashes went to twice full scale, which crackles. One compressor is too slow for a bang, so Last Seen has a second, faster one (`src/app/audio.ts`). `loud` in `overrun/test/play.cjs` listens to what reaches the loudspeaker; copy it.

**Look at the emulator's pictures even when every check passes.** Last Seen passed 18 of 18 with a black sky and mirror walls. Neither gave an error the game could see.
- A picture wider than the graphics chip allows shows as black. The emulator stops at 4096 (`shrunk` in `last-seen/src/gfx/assets.ts`).
- Some systems offer ASTC and then refuse a stack of such pictures. Try a tiny one first (`stacks` in the same file).
- `last-seen/test/glerr.js` asks after every graphics call whether it failed and names the call. Copy it. `test/look.js` measures the light piece by piece, to compare a phone with a computer.
- GitHub's file store is blocked from here, so `print` in `last-seen/test/android.mjs` puts small pictures in the log.

**A small canvas in a menu slows the whole page.** Lists stopped gliding because of the title board. Draw it once and show it as an ordinary picture (`Board` in `last-seen/src/ui/App.tsx`).

**A clear layer over the buttons kills them, and a scripted click does not notice.** Overrun's steering area lay over the pause, camera and reset buttons. `element.click()` worked; a real finger did nothing. In a test, tap with `touchscreen.tap` or `adb` at the button's place on the screen.

**Compare two phones at the same moment of the match, not the same moment of the test.** Overrun's cars seemed 24 metres apart; the check had read the two pages a second apart. Have each page write down its own positions with the time and compare those (`near` in `overrun/test/wifi.cjs`). That then showed a real fault of 6 metres: a guest's clock ran late by the network delay, and its news took the same delay to come back. Measure the way there and back, and set the guest's clock from it (`trip` in `overrun/src/net/wire.ts`).

**Look at free models from every side before shipping them.** One of Overrun's cars had a real maker's grille, one had a face pasted across its mouth, and one had no wheel rims. None showed from behind, where the game's camera is.

**A picture can be upside down on a model and still look almost right.** Overrun was released with every car's skin flipped: grilles, lamps and dashboards showed bits of other parts, and it passed for a rough model. Compare one part you know, such as a headlight, with the original. `tools/textures.py` in `overrun` turns them over.

**When you add slower or faster vehicles, race them against each other without drawing.** In Overrun a hire kart was put up against superkarts 35 seconds a lap quicker. `rivals` in `overrun/src/sim/race.ts` now takes only those that can be made to keep level. Distances the computer drivers keep must come from the size of both vehicles, not from one typical car (`dev/field.ts` counts knocks).

**Android refuses a shader that names a thing `uv`, `color`, `normal` or `position` when three.js has its own.** Overrun's last three shaders had a uniform called `uv`. Every desktop check passed; on Android the picture was black with working buttons. `test/play.cjs` in `overrun` compares the names, and `SHADERS` in its `test/android.mjs` prints any shader the phone refuses, with the reason. Copy both.

**Look at the emulator's glass, not only at what the page says.** `small` in `overrun/test/android.mjs` photographs the screen, checks that the picture is lit, and writes a small copy into the log, because the picture files cannot be fetched from here. Every check had passed when the first photograph showed no speed, gear or lap time. They were drawn once, at the start, on a canvas kept by the graphics, and Android had lost it by the race. Use `willReadFrequently` for a sheet of letters and draw it again before each race.

**Real grip is too little for a game, and the computer drivers will not tell you.** They got round Overrun's tracks every time while the owner and friends hit every wall. `test/turn.ts` drives like somebody new: too fast, a quarter of a second late, with a thumb. It hit 508 walls in 24 laps, and 21 after the fix. Copy the idea for any game with steering.
- Check what the help does at full steering. Overrun's stability help took a third of the turn away, because it went by where the wheels pointed and those counter-steer by themselves.
- Help that slows the car must look at the road ahead. The first try held a weaving player at 36 km/h on a straight.
- After changing grip, set the computer drivers, the medals (`tools/medals.sh`) and the career (`dev/career.ts`) again, and raise `VER` in `src/net/room.ts`, or old and new phones race with different grip.

**In a shader, clamp before `pow`.** `pow(1.0 - dot(n, v), 5.0)` is "not a number" when rounding takes the dot a hair past 1, just where a surface faces the camera, and the glow spreads it into a black spot. White dots along the edges of a model come from edge smoothing: declare what the shader hands over as `centroid varying`.

**To freeze a page in a test, keep it busy; do not pause it with the debugger.** The debugger stops it in the middle of a physics step and still lets messages in, which broke Rapier in a way no phone could.

**A web page cannot find other phones by itself.** The app's WiFi link needs Android. In Chrome, Overrun's phones are introduced by a public meeting point on the internet (`overrun/src/net/rtc.ts`) and then talk directly.

**All the browser games share one GitHub Pages site and one address,** so one game's offline copy can serve or delete another's. Each service worker must touch only its own caches and folder. Every publish replaces the whole site: add a new browser game to `.github/workflows/pages.yml`, never to a workflow of its own.

**Metres above the water is not in the water.** Last Seen counted a car as sinking whenever the ground under it was river, so every river jump went straight up instead of across. Ask how high it is too. `last-seen/dev/jump.ts` drives over every ramp at four speeds and prints how it flew and landed; copy it.

**An arrest needs something the player can see happen.** Being near an officer for a few seconds filled a hidden meter in Last Seen, so it said "arrested" to somebody running away. Now an officer has to knock you down first. `last-seen/dev/cops.ts` counts what the police do at each star, and `chase.ts lazy` still checks that somebody who stands still is caught.

**Send a searcher past the place, not to the corner nearest it.** Police drove to the closest crossroads and then on at random, so somebody standing halfway down a street was never found (`trip` in `last-seen/src/sim/law.ts`).

**Two libraries built for different Android versions do not share a thread's own memory.** House Proud's C++ light library was built for Android 10 and godot-cpp for Android 7, so the game closed as soon as it made the first object, on Android only. `native/build.sh` in `house-proud` now compares the two and stops the build.

**In GDScript, `else` belongs to the last `if` on the line above it.** `if a: if b: c()` followed by `else:` ran the wrong way and silenced sounds kept starting again. Nothing complains. `for` and `if` on one line also swallow everything after them: `for i in l: a(); return b` returns in the first round. House Proud's `dev/check.sh` finds the first kind, also as `if a: b; if c: d` with the `else` below: there a chosen kitchen was thrown away the moment it was confirmed.

**A test that keeps its saved files can fail the second time only.** House Proud's garden job was reopened with the garden of the run before in it, and money piled up. Clear what a test saves at its start.

**Outdoors, set the camera's brightness by the sky.** House Proud measured the few surfaces in view, so a dark doorway made white cushions glow (`_expose` in `house-proud/src/stage.gd`).

**If only the room in view gets its light worked out, nothing in the garden has any.** Lamps, fires and pools stayed dark out there until going outside switched everything on (`in_air` in `house-proud/src/stage.gd`).

**Godot on the emulator.** Frame pacing (Swappy) froze House Proud after its first picture on every emulator, so it is off (`enable_frame_pacing=false`). Of the emulator's kinds of graphics only `-gpu lavapipe` could draw the room; the others got stuck on one picture for minutes. When an app hangs, print what each thread is doing (`why` in `house-proud/test/android.mjs`), and try several kinds side by side in one run.

**A black dot with a white halo is an impossible number, spread by the glow.** The owner saw them all over House Proud's plants and wire frames; no picture made here showed one. Godot works out sunlight on phones with half-size numbers that stop at 65,504, and an edge that turns away from the camera goes past that.
- Copy that sum with half-size rounding into the shader, paint magenta where it breaks, and count the pixels. That found it when looking could not.
- `house-proud/src/fx/sunlight.gdshaderinc` replaces the sum with full-size numbers. Every shader that takes sunlight must use it; `dev/check.sh` says which do not.
- A light direction mixed from several corners can come out longer than 1. Shorten it before using it, or the shine divides by nothing.

**To find shelves or gaps by feeling with rays, feel along them too.** A board thinner than the step between two rays fell between them, so two halves of a bookcase counted as one and nothing could be put in it. Test each such piece in the state the button first shows it.

**In a Godot shader, writing ALPHA anywhere makes the whole material see-through,** even in a branch that never runs. House Proud's people could be looked through until hair and skin had shaders of their own.

**Test buttons are found by their names, so renaming a button breaks tests far away.** After changing the words on one, run every part that presses it.

**Load whatever a button needs before the button can be pressed.** Pressing Walk in House Proud fetched the person and built 24 shaders, which froze the emulator for 40 seconds, and the swipe that followed was lost. Now the person is drawn once behind the loading screen (`_rehearse` in `src/main.gd`), after the sharpness has been chosen, because changing it builds everything again. `hitch` in `test/play.gd` counts what is built at the first press.

**A handshake must work whichever phone is first.** In House Proud's duel the clock started only if the guest's home opened after the host's. Work the answer out from what both have said, each time either says anything, and repeat it until it is settled (`_go` in `house-proud/src/duel.gd`). Two copies of the game on one computer find this (`test/duel.sh`); one of them is also stopped or closed in the middle.

**Do not answer every request for something big.** In House Proud's duel each phone says which pictures it has, and the other sends the rest. A pretend player that said "none" after every picture got 312,414 of them in two minutes, and the game hung. The same thing is now sent once in 15 seconds at most (`_once` in `house-proud/src/duel.gd`). A very slow page in the emulator was the only sign, and more patience in the test hid it.

**Waiting for "a picture was drawn" can wait for good.** House Proud only draws when something changed, so `await RenderingServer.frame_post_draw` hung when a duel home was handed in, on the emulator only. Change something (`wake`) straight before waiting.

**A stutter can throw a list much too far.** The emulator test slid for a tab, went past it to the end and never looked back. Let such a search go both ways (`along` in `house-proud/test/android.mjs`). Going both ways with one step size swung past it eight times; make the step smaller at each turn.

**Let the old place go before loading the next.** House Proud keeps every picture it has loaded, and each landscape is some 200 MB. `Cat.forget` empties it, and `places` in `test/play.gd` checks.

**The WiFi code needs no Java in Godot.** `house-proud/src/link.gd` is the whole of it: finding, codes, rejoining. Closing a line right after the last word can throw that word away, so close it a few seconds later.

**One brightness for a whole house makes rooms black.** House Proud set its brightness by the view, and the garage has 1/27 of the light of a sunny bedroom. So every dim room was black when you walked in, until the camera caught up. Now each room is given extra light before anything is drawn (`even` in `house-proud/src/stage.gd`), more in its dim corners than its bright ones, and `doorways` in `test/play.gd` walks through every door with the brightness frozen.
- "No reading" must never count as "outdoors". Close to a wall the light meter had nothing to go by, and the garage went black for good.

**Setting something again to the same value can still draw the whole picture again.** One camera setting written every frame undid all of House Proud's battery saving, and nothing looked wrong. `idle` in `test/play.gd` counts pictures drawn while nobody touches the phone, and `blame` there names the part that does it.

**Android does not let Godot write into Pictures.** Ask Android itself (`house-proud/src/album.gd`), and test that the gallery knows the photo.

**Ask the owner for the phone's bug report early; it named the crash in a minute.** House Proud closed when the map button was pressed, and hours of guessing (memory, stack, graphics driver) found nothing. The report's log had the engine's own words. (Settings, System, Developer options, Bug report; it is private, so read only the game's lines and never commit it.)
- The cause: Godot keeps 16 pictures for reflections (`ReflectionProbe`), never gives one back, and closes the game at the 17th. One per room meant any house of 17 rooms crashed once every room had been seen. Keep a fixed set and hand it on (`_mirrors` in `house-proud/src/shell.gd`).
- Test the largest thing the game lets people make, and twice that. `big` and `big more` in `test/play.gd` look into every room of houses with 17 and 34.

**A light sum that stops early is dark everywhere by the same amount, and nobody sees it** until one part is done again and comes out brighter. Do the whole of it twice and compare (`lit` in `house-proud/test/play.gd`).

**After a small change, redo only what it can reach.** Moving a sofa in House Proud worked out the light of three rooms again, which is heat. Trying a few corners and comparing with the old light did not work (chance and old errors look like changes). Asking which corners see the changed place did (`settle` in `house-proud/native/glow.cpp`).

**One heavy thing in "set everything again" hides in every edit.** House Proud painted every wall again after each change: 0.3 seconds. Remember what was set last and leave it alone (`worn` in `house-proud/src/shell.gd`).

**In GDScript, everything after a one-line `func(): …` on the same line belongs to it.** `var f := func(): a(); b()` never runs `b` by itself. And do not filter "Cannot infer the type" out of the checker's output: that hid real mistakes for an hour.

**Never let two runs of one test write to one log.** The older run went on after its time was up and mixed its lines in; an afternoon's results were worthless.

**Count the triangles by kind before saving anywhere.** House Proud's furniture and walls were trimmed for weeks; the land outside was 85% of every picture, because one big piece all round the player is never left out. Cut anything large into squares, and plants into beds. Hide one kind at a time and read `viewport_get_render_info`.

**The emulator's own reporter needs a test on the computer.** `src/probe.gd` asked for a value that had moved, so the app "never started" for a whole 40-minute run. `house-proud/test/play.gd` now runs it once at the start of every part.

**Pictures taken by a script of your own can lie about brightness.** Save them the way the tests do (`Glow.grab` in House Proud), or the room looks far too dark. If the buttons are darker as well, it is the picture and not the room.

**A new `ReflectionProbe` shows leftover memory until its picture is finished:** about 13 drawn pictures for each, one after the other. On the emulator House Proud's fridge had purple streaks for seconds. Keep its `intensity` at 0 until then (`polish` in `house-proud/src/shell.gd`). All 57 checks had passed; only looking at the picture showed it.

**Walk through every door in a test, both ways, on every floor, and measure the feet.** In House Proud a doorway belonged to no room, so upstairs one began to fall to the garden and stuck half in the floor. The edge of the floor also kept people out of the garage. The owner found both; `feet` in `house-proud/test/play.gd` now does in a minute what no check had done. Floors are not walls: keep them out of what the body bumps into.

**A "belongs to" value that is set and not reset is inherited by whatever is built next.** House Proud's deck and lawn took over the rooms of the stairs built just before, and vanished when the stairwell was out of sight. It needed a house with two storeys to show.

**A test must allow for what the game does by itself on a slow computer.** Two House Proud checks failed on GitHub only: the game had lowered its own sharpness in the middle of one, and an autosave had written the time and the camera into the house in the middle of the other. Force the slow case (a wait, forty slow pictures) and see the old check fail in the same way before believing the cause. Doing so also showed that an autosave could keep a kitchen that was only being tried.

**Do not press Back twice in a hurry in a test.** On House Proud's first screen Back closes the app. The slow emulator had not yet said that the house was closed, so the script pressed again, and four checks failed with nothing wrong in the game. Wait for the answer first.

**A wall ends somewhere.** House Proud pushed furniture away from every wall as if it went on for ever, so in an L-shaped hall every rug landed in one odd spot, half in the living room. Test placing in the oddest room of the house, with fingers all over the glass and far past the walls (`put` in `house-proud/test/play.gd`).

**A quiet stand-in hides a broken feature.** Painting one wall never worked in House Proud: the wall's name was cut at its first colon, so the colour was kept under a name nobody read, and nothing complained. Tap the thing, then look at what is drawn, for every wall and not just one.

**What the camera looks through, a finger must go through too:** walls that are cut away, and what hangs on them, seen from behind. An archway frame took every tap in House Proud's living room.

**Drawing something once behind the loading screen may not be enough in Godot.** Later the engine can ask for the same shader in another form. House Proud keeps two tiny triangles in the shadow's material far below the ground, one for each way its models are built, and so it is always ready (`Piece.seeds`).

**Say again what has not changed.** In House Proud's duel a phone told the other where its player stood only when that changed. When the WiFi dropped at that moment the message was gone, and two people standing still never saw each other. Repeat such news every few seconds and at once when the line is back. The test cuts the line while both stand still (`duel_part` in `house-proud/test/play.gd`).

## Releasing

- A game's workflow publishes its APK only from `main`.
- Add the row to `games/README.md` after the first release exists. The games page fails if it links to a file that is not there.
- The "Updated" times in `games/README.md` are written by `games-page.yml` after every build, as a commit on `main`: fetch and merge before you push. Add a new row without a time, and add the new game's workflow name to the `workflow_run` list there, or its time never changes. If a merge conflicts on a time, keep either one.
