# House Proud: where things stand

Hyper-realistic home design game for Android, played in landscape. The owner's full brief is in `BRIEF.md`. Read both, then the root `CLAUDE.md`, before carrying on.

## Stages

| | Stage | State |
|---|---|---|
| 1 | One living room, decorating, four times of day, Queenstown view, walkthrough, APK | in progress |
| 2 | Functional kitchen | |
| 3 | Full house, exterior, garden | |
| 4 | Quick Build, then Architect | |
| 5 | Career | |
| 6 | Neighbourhood | |
| 7 | Other locations | |
| 8 | Design Duel | |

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

## Where it stands (26 Dec 2026, 12:05 Swedish time)
- **The first picture of the living room exists.** Everything in `src/` has now run: 145 pieces load, the room builds in 1 s, and the tracer lights 350,000 corners in about 30 s here (4 slow cores, quality 0). Time it on a phone's 8 cores before trusting it; one pass is 8 to 9 s here, so a dragged sofa needs a quicker first pass.
- The land works too. The Queenstown site was at the bottom of a gully; `tools/terrain.py` now takes the floor level from the hillside around. The view over the lake is open and convincing.
- `dev/check.sh` finds script mistakes in a second (ignore "Compile Error" and lines that only say `Cat` is unknown). `gdx` is xvfb-run + `VK_ICD_FILENAMES=/opt/lavapipe/lvp_icd.json`, 1 to 2 minutes a picture. Write its output to a file and watch that; piped output is lost when it is stopped.
- Commands: `gdx --path . res://dev/look.tscn --resolution 960x444 -- queenstown day <out> 0 -4 70` and `gdx --path . res://dev/shot.tscn --resolution 960x444 -- <out> day 0 "-2.9,1.45,-2.3,-140,-5,68"`.

### Faults seen in the pictures, worst first
Pictures of the room by day and in the evening now look close to a property photograph. Fixed so far: orange light, tartan boucle, black specks on edges, exposure thrown off by near things, bright spots from lamps (cap in `Glow::look`), the deck glaring beside the toned view (`bal`). The last two are not looked at yet.
1. The evening and morning set need another look, and night has never been seen.
2. The edge of the sun patch is ragged: check the real size of the shadow picture.
3. The ribs of the arched panel are stepped, and contact shadows under furniture are weak.
4. The ground round the house is a dark blur and needs lawn, plants and trees. The buildings on the hill to the left are smeared shapes: hide them with trees.
5. The lake was made without a view to reflect: run `dev/env.gd` and `tools/env.py` once more.
6. A bake takes 40 to 77 s here with the drawing going on beside it. Time it on its own, and make the first pass quick.
Good test views: `2.0,1.35,1.75,40,-4,72` (towards the lake) and `-2.9,1.35,-2.3,-140,-4,62` (towards the sofa).

### Next
Fix the faults above, look at all four times of day beside real property photographs, then the decorating screens. Still missing: `src/main.tscn`, `icon.png`, saves, screens, walking, sound, tests, the APK workflow.
