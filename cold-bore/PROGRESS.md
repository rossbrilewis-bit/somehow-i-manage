# Cold Bore: where things stand

Done
- Renderer, baked lighting, six rifles, soldiers with poses, foliage, water.
- Map scripts in `tools/maps`: ironworks, oldtown, harbour, alpine, desert, rooftops. Only quick (`-q`) test bakes so far.
  Checked on screen: ironworks, oldtown, harbour. Alpine was re-lit and rebaked but not looked at since. Desert and rooftops not yet seen.

All eight map scripts are written, seen on screen in quick bakes, and pass the reachability check (`tools/nav.ts`).

Next
1. Full-quality bakes of all eight (running in the background from the scratchpad), then commit `public/a/maps`. `garden` must not ship.
2. Game code: match simulation, bots, player, scope, touch HUD, 8v8, One Man Army.
3. Career: story, about 24 missions, target photos, wind, decoys, money, shop.
4. Sound, menus, performance pass, tests, Android build workflow, README, credits.
5. More guns, then multiplayer.

Rebuilding the asset cache in a fresh container
- `pip install bpy` into a venv and point `CB_PY` at it.
- Source textures and models come from Poly Haven through `tools/ph.py`; people come from Microsoft Rocketbox.
- `container_grey` is a greyscale version of `container_side`; `tools/signs.py` draws the neon signs; `tools/foliage_tex.py` renders the leaf cards.
- `garden` is only a test map and must not ship.

Asked for later by the user
- Movement like CoD Mobile: jumping at a ledge within hand reach pulls you up (mantle/vault).
- More weapon classes: assault rifles, SMGs, machine guns, shotguns, pistols. Arena modes get all of them, career stays sniper-focused.
- Multiplayer: friends install the same APK and play together, bots fill both sides. One phone hosts. Same Wi-Fi first.
  Internet play needs an online service: ask the user before creating one.
  So keep the match simulation separate from rendering and input, with players driven by plain input packets.

Rules the user set
- Sniper headshot always kills with one bullet. Chest shot kills in one, or two if the target wears armour.
- Armour is a pickup and must be uncommon. Health regenerates by itself.
- Magazines are limited, spare ammo is unlimited.
- Movement must look natural and professional, and the frame rate must stay high.
