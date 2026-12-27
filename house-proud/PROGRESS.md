# House Proud: where things stand

Hyper-realistic home design game for Android, played in landscape. The owner's full brief is in `BRIEF.md`. Read both, then the root `CLAUDE.md`, before carrying on.

## Stages

See `PLAN.md`: nine stages, each a real download. Stages 1, 2, 3, 6, 5 and 9 are out (0.1.24, published 27 Dec 2026). **Stopped here on the owner's request: do nothing more until they say to resume.** Then come 8, 4 and 7, and after 4 the career gets gardens too.

## Key decisions

- **Name** House Proud. App ID `com.houseproud.game`, never to change. Same signing key as the other games (GitHub secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, alias `sim`).
- **Engine** Godot 4.7.2, Mobile renderer, Vulkan. Compared with the web view the other games use, it gives native memory control, ASTC textures, threads and a real C++ library.
- **Light** is worked out by our own C++ ray tracer (`native/`), on the phone's processor, whenever the room changes. Walls, floors and furniture all get light per corner of a fine mesh, so there is no light map. The graphics chip then only looks it up, so it runs fast. It is on the processor because compute shaders crash on some Adreno drivers and we cannot test the owner's phone from here.
- **Photo mode** uses the same ray tracer for every pixel.
- **Furniture** from Amazon Berkeley Objects (CC BY 4.0, 7,953 real products) and Poly Haven (CC0). `tools/` fetches and converts it.
- **Views** are real places in New Zealand, from LINZ open data (CC BY 4.0): laser-scanned ground and aerial photographs. The owner asked for Queenstown, the Tukituki River in Hawke's Bay, Lake Taupō, Rangitoto, Takapuna Beach and Mount Maunganui.
- **The look to match** is a picture sent by the owner (not kept here, because this repository is public): a cream channelled sofa in front of botanical wallpaper, ribbed panelling in an arch, a black dome pendant, a striped knitted throw, an oak floor, plants and very soft light. "at least this standard, if not better. Lighting is an important one too."

## Lessons taken from the other games

The long list is in the root `CLAUDE.md`. What shapes this game:

- **WiFi** One host, TCP for messages, broadcast and search both ways to find each other, 10 seconds' patience when joining, remember a "go" that comes early, let a dropped phone back in with a token. Own ports: 48020 and 48021. Compare versions first and say which phone must update.
- **Touch** Act when the finger lifts. The place it lifts is its last move. Buttons never move when pressed. Nothing invisible may lie over a button.
- **Loading** Everything slow happens behind the loading bar, including the first drawing of every material. Remember that a slow phone may take 30 seconds.
- **Speed** Even beats fast: every refresh or every second one, never a mix. Each step down in quality has a way back up. Nothing is built during a walk.
- **Saving** A version number in every save. Write to a new file, then swap, and keep the last good one. Change every field, save, load, compare.
- **Installing** Same key, same app ID, version number from the build number. Publish from `main` only.
- **Checking** Look at the pictures, not only at green ticks. A pass on the second try has failed once. Try a new test on the broken version first.

## Where it stands (26 Dec 2026, evening, Swedish time)
- Stage 1 is built: decorating, wall finishes and panelling, windows and doors, made-to-measure cabinets, light fittings, four times of day, walking, photos, saves, backups, sound, thumbnails, title picture. `test/play.gd` plays all of it with a made-up finger (parts: `tools edit time walk save kitchen pinch views colour shelves into`; add `quick` to skip the pictures).
- The app passes `test/android.mjs` on the emulator (15 checks: opening, decorating, evening, walking, photo to the gallery, installing over the old one, saves). Version 0.1 is published from `main`.
- `dev/check.sh` finds script mistakes in a second. `gdx` is xvfb-run + `VK_ICD_FILENAMES=/opt/lavapipe/lvp_icd.json`. `dev/build.tscn` times each kind of change, `dev/parts.tscn` and `dev/swatch.tscn` make the thumbnails.
- To release: merge to `main` and wait about 35 minutes.
- **Kitchens** (`src/kitchen.gd`): a run is one item (`k_base`, `k_tall`, `k_wall`, `k_island`) holding a list of `units`; its width is always their sum. `Hand._meet` clicks runs together, `Hand.room_for` says how much wall is free, `Main.units` changes a run and keeps it in place, `Main.dress` changes the look of one run or all of them. `src/planner.gd` makes the ready-made layouts and does the "Does it work?" check. `src/form.gd` has soft-edged boxes, bent tubes and basins.
- Everything shiny used to mirror a room without shadows and looked too pale. The room pictures it mirrors now have shadows (`src/shell.gd`, `pr.enable_shadows`).
- **The owner's fixes after stage 1** are in: pinch and twist on the chosen piece (`Main._pinch`, saved as `s` and `lean`), camera angles (`Main.look_from`, `view` is free, corner or top), shelves that fill themselves (`src/shelf.gd`; things a quick fill made carry `fill` and make way for the owner's own), a colour for everything (`Cat.parts`, saved as `tint`, `tint2`, `tint3`), and no more sparkles (`src/fx/sunlight.gdshaderinc`; the owner still has to confirm on the phone).
- Four copies of the app at once run this machine out of memory (each takes up to 3.8 GB without a graphics chip). Two are fine.


## Stage 4: gardens (27 Dec 2026)
- **Things**: `src/yard.gd` (34 kinds of thing, all keys begin with `y_`; `y_plant~rose` means a rose), `src/flora.gd` (16 plants, 11 trees, 6 hedges, 11 beds). Shaders `plant`, `pool`, `flame`, `steam`, `mown`. Pools cut a hole in the land (`pits`).
- **Placing**: `Hand.garden`. Things on a deck go with it. `Stage.in_air` works out light for everything while you are outside; indoors only the room in view is done.
- **Exposure**: outside in daylight the camera goes by the sky (`Stage._expose`), or white cushions glowed.
- **By itself**: `src/plot.gd` lays a garden out ("Lay a garden out for me", fair budgets, testing jobs). In jobs the garden is a room called `garden` with no walls: `House.room` and `House.outline` answer for it.
- **Career**: seven new clients (Ana, George, Nico, Marina, the Fujimotos, Tui and Rob, the Vanes); made-up clients ask for gardens too. `dev/worth.tscn -- id` prints what a job ought to cost. Garden jobs are left out of duels.
- **Tests**: `garden`, `yard`, `yardjob` (`test/play.sh <folder> yard`). `dev/plot.tscn` draws garden things on their own.
- **Repairs in the same release**: doors that would not shut, cupboard doors and drawers, sloping ceilings and skylights, walls out or in part with dividers, blinds, curtains and sheers, dragging out of the catalogue, budgets by size of job.

## Stages 6, 5 and 9 (26 Dec 2026, night)
- **Career**: `src/jobs.gd` (clients), `career.gd` (reputation, new clients), `score.gd` (stars), `desk.gd` (screens). To do after stage 4: jobs with gardens; also jobs in drawn houses.
- **Build a house**: `src/plans.gd` makes the plans, `builder.gd` shows them, `draft.gd` and `architect.gd` change them, `section.gd` puts the house on its land (`house.site`; the land moves round the house, `World.settle`). Not built: sloping ceilings.
- **Design Duel**: `src/link.gd` (WiFi, ports 48020 and 48021), `duel.gd` (what happens, saved in `user://duel.json`), `duelpage.gd` (screens). No QR code, which would need the camera: the short code does it. Both phones need the same version. Raising the version is enough; there is no other number to raise.
- **Tests**: `dev/link.tscn`, `test/duel.sh <folder> plain|stop|kill` (two copies on one computer), `test/bot` (a second player for the emulator). In CI the app parts run as four jobs (`test/play.sh <folder> rooms|house|homes|duel`).
- **Release**: run 24 on `main` (0.1.24), started 27 Dec about 01:00 Swedish time.
- **Not tried**: two real phones on real WiFi.
- **The owner's fixes after stage 3** (in the same release): rooms black on entering and the garage (`Stage.even`, `Stage.seen`, `Glow.meter`), two fingers change a piece only after Resize (`Main.sizing`), the first button on the right follows the room (`Hud.ROOMS`, `T_ROOM`).

## The owner's list after 0.1.30 (27 Dec): STARTED. One release, only when all of it is sorted (the owner)
Order: crash (**done**: 17th reflection picture, see `_mirrors`; found in the owner's bug report; `big`, `big more` test it), light, walking and heat, floor plan, kitchens. Also a small "Send crash report" button that asks Android why the game last closed. Never commit the owner's backup or bug report. In the report their Pixel 10a drew one picture in 31 ms at the lowest sharpness.

Played on a Pixel 10a: runs well overall, a bit slow, gets hot.
1. **Ready-made kitchen went into the lounge**, they think because of added doors and too little space. Wanted: choosing a layout asks which kitchen wall, shows it, and the player confirms. Seen in the code: `Planner.plan` tries the walls and takes the best one.
2. **Rooms sometimes black** (a hallway, an added room) while others are fine; closing and opening the house repairs it. Suspect, not proven: `Stage.even` skips a room whose meter reads 0, so a new or changed room keeps no extra light. Reproduce first: add rooms, move walls and doors, then read `lift` for every room.
3. **Less strain and heat**, with little or no change to what the player sees. Ideas given to the owner, none chosen yet: steady middle sharpness in place of climbing to the top; notice heat and ease off early; fewer pictures while walking as a setting; less light work at once after a change; draw less of the garden and land from indoors.
   - It got hot **changing the layout and walking around** (the owner). Their idea, which I recommended: **work the light out once for each room and keep it**, saved with the house. Today: a finished light is kept while the house is open, but opening works everything out again, any change redoes the room and then the whole house (`Rig._go(true, true)`), and stepping into another room before that is done starts it again (`Stage.enter`). Wanted: redo only the room that changed and those open to it; no room may be kept darker than a lowest brightness, so a wrong value is never saved.
   - That saves little while walking in a finished house: there the cost is drawing 60 pictures a second (steady sharpness, not drawing what is hidden).
   - **The light must not change while walking** (the owner, agreed). Worked out once and then fixed; again only when lamps, windows, walls, furniture, time of day or weather change. What they see move is `Stage._expose`: it sets brightness and colour by the view, several times a second. Give each room one fixed brightness worked out with its light, so alike between rooms that nothing jumps at a door, and an even change only between indoors and out.
4. **Floor plan full screen, with zoom.** The owner's idea: the house is not drawn or changed at all while the plan is open; it is built once, on Confirm. Cancel leaves it as it was. Now every drag builds the house and its light again (`Architect.build`).
   - **CRASH, three times, on tapping the map button at the top** (`Hud._rooms`, not "Change the plan"; Pixel 10a). First in line. A medium house, heavily edited (sizes, walls, rooms). Cause unknown. That button only draws the small plan (`Hud.Plan`, `Main.bounds`), so the outside view is not to blame. Look at what heavy editing leaves behind: odd or empty room shapes, rooms the shell no longer has, memory that grows with every rebuild. Reproduce with hundreds of random edits and the button after each; the owner was asked for a Backup file of that house. The emulator test has never pressed this button: add it.
5. **Push a hallway through a room.**
6. **Add rooms inside the house**, not only against an outside wall (`Draft`, "A new room against an outside wall"). Their case: a storage room at the end of the hallway.
7. **Kitchens, cabinets and benches fit themselves to the free wall when placed**: shorter where a door, a window or the end of the wall is in the way, never across a door. The player can change them afterwards. Goes for ready-made layouts and for single pieces from the catalogue (`Hand.room_for`, `Planner.spaces`).

Order told to the owner: crash, floor plan (2 + 4 + 5 + 6), release; then light and black rooms, walking, kitchens (1 + 7), release.

## Stage 8: places and weather
- **Nine places** (`src/places.gd`): Queenstown, Takapuna, Northcote Point (city), Mount Maunganui, Tukituki, Taupō, Russell, Piha, Aoraki. Add one: a line in `LOCS` of `tools/terrain.py`, run it, copy the `.import` files (`keep` for `_a`, `_n`, `_s`), then `dev/env.tscn` and `tools/env.py` twice (the water reflects the picture of the first round), a picture `assets/ui/place_<key>.jpg` from `dev/view.tscn`, and a line in `Places.ALL`.
- `_w.png` says how near the shore is (surf and shallows), `_r0.json` and `_r1.json` are river water that slopes. Trees within 150 m are real ones (`Garden.grove`), further off pictures.
- **Weather** (`house.sky`: cloud, mist, rain, snow): `World.WET`, `World.pano` works the light out from the clear day, `src/drops.gd` draws rain and snow, the global shader value `snowed` whitens what faces up. Snow only where it snows (`Places.skies`).
- **Moving**: the weather button, then "Another place" (`Main.move_to`). `Cat.forget` lets the old place's pictures go.
- **Jobs** have a `place`; four new clients (Skye and Jonty, Mere, Dr Rao, Captain Brandt), and made-up clients live anywhere.
- **Releases**, 27 Dec: gardens (stage 4) 0.1.28, places and weather (stage 8) 0.1.30, 638 MB.
- **Next**: only stage 7 (My Neighbourhood) is left, and the owner adds it the week after: do not start it before they ask. The branch holds one small repair since 0.1.30 (what a client says when no money was spent).
- **Tests**: part `places`; pictures only: `outlook takapuna.day aoraki.day.snow`.
- **Not built**: a flat in a tower block, vineyard rows, autumn colours, the Harbour Bridge.

## Stage 3 so far
- **Battery, options 1 and 2 (the owner chose both)** are built: a picture is drawn only when something changed (`low_processor_usage_mode`, so nothing may be set again every frame), and water and leaves follow the global shader value `clock`, which runs only while walking. Test: `idle` in `test/play.gd` (0 pictures in 2.5 seconds untouched). Real saving still to be measured on the owner's phone.
- **Rooms**: `Demo.whole()` furnishes all eleven. Bathroom and laundry pieces are in `src/bath.gd`. 44 new pieces for bedrooms, study and garage.
- **Beds** get real cloth from `tools/bedding.py` (parts duvet, sheet, throw, pillow; saved as `duvet`, `sheet`, `throw`, `made`).
- **Dark smudges** on furniture came from hidden corners being mixed into the light. Fixed in `native/glow.cpp` (`bur`, `hid`), which also skips tracing them. `tools/furniture.py` leaves out the insides of drawers.
- **Kitchen release**: run 14 failed on two things (a tap lost in a stutter; the emulator test could not read a long log line). Both are fixed; run 15 on `main` should become 0.1.15.
- **Dark rooms** are fixed (the lens opens up to 60 times), shelves in a furnished home fill themselves when it opens, doors close against a rebate (`shuts` in `src/shell.gd`), and in `Joinery.leaf` surfaces that meet share their corners.
- **The person** (`src/person.gd`, made by `tools/person.py` from MakeHuman CC0 parts and CMU walking): Ella, Ben, Grace and Sam. Stand, walk and sit; first person shows them only in mirrors (`Person.HIDDEN`); third person follows with a camera that stops at walls (`_follow` in `src/main.gd`). Light at one place comes from `Glow.probe`. Test: `person` in `test/play.gd`.
- **Doors**: a tap opens or shuts one while walking (`_knock`).
- **Decided**: stairs and upper floors move to stage 5, where the two-storey plans come; the furnished house has one floor.
- **Kitchen release** 0.1.15 is out. Order from the owner: 1, 2, 3, 6, 5, 9, 8, 4, 7, a release after each, and career mode (6) extended after 4.

- **Stages 6, 5 and 9 come out together in ONE release** (the owner, 26 Dec), after 3 on its own.
- **STOP after stage 9 (the owner, 26 Dec):** when the WiFi stage is finished, publish the APK to the games page, send the link, then do nothing more until the owner says to resume. Stages 8, 4 and 7 wait for that.

### Faults known
1. Speed on the real phone is unknown. The game lowers its own sharpness if it is slow.
2. The kowhai wallpaper is sparse. Beech leaves are blocky close up.
3. New Zealand bird recordings exist on archive.org (`aporee_19801_23000`, a dawn chorus near Christchurch, and several from Takapuna Beach, public domain). Its download hosts are closed to these sessions; ask the owner to allow them before stage 8.
