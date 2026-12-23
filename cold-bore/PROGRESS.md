# Cold Bore: where things stand

Done
- Renderer, baked lighting, six rifles, soldiers with poses, foliage, water.
- Map scripts in `tools/maps`: ironworks, oldtown, harbour, alpine, desert, rooftops. Only quick (`-q`) test bakes so far.
  Checked on screen: ironworks, oldtown, harbour. Alpine was re-lit and rebaked but not looked at since. Desert and rooftops not yet seen.

Next
1. Look at alpine, desert and rooftops; fix what is wrong.
2. `rig` and `jungle` are written but not yet baked or looked at.
3. Full-quality bakes of all eight (`tools/run.sh <map>` without `-q`), then commit `public/a/maps`.
4. Game code: player, ballistics, scope, touch HUD, bots and navigation, 8v8, One Man Army.
5. Career: story, about 24 missions, target photos, wind, decoys, money, shop.
6. Sound, menus, performance pass, tests, Android build workflow, README, credits.

Rebuilding the asset cache in a fresh container
- `pip install bpy` into a venv and point `CB_PY` at it.
- Source textures and models come from Poly Haven through `tools/ph.py`; people come from Microsoft Rocketbox.
- `container_grey` is a greyscale version of `container_side`; `tools/signs.py` draws the neon signs; `tools/foliage_tex.py` renders the leaf cards.
- `garden` is only a test map and must not ship.
