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

## Where it stands (26 Dec 2026)
- All pictures are imported. The land, water and sky run without errors (`gdx --path . res://dev/look.tscn --resolution 1280x592 -- queenstown day <out> 0 -4 70`, about 90 s with software Vulkan). `gdx` is xvfb-run + `VK_ICD_FILENAMES=/opt/lavapipe/lvp_icd.json`.
- First picture: lake, snowy ranges and sky are convincing. The house stood at the bottom of a 20 m gully, so it was dark with banks on both sides. `tools/terrain.py` now takes the floor level from the hillside around (70th percentile of 100 m). Look again after the rebuild; near ground may still need trees, and the lake looks flat and pale because it has no all-round view to reflect yet.
- Still never run: `src/` rig, house, shell, piece, mirror, craft, stage and demo, and the light tracer.
- Missing: `src/main.tscn`, `icon.png`.
- Next: look at the land again at all four times of day, make the all-round views (`assets/land/queenstown_env_<time>.hdr`, u = atan2(x, -z) in the house's own directions), then the first picture of the living room with `dev/shot`, and compare it with real property photographs.
