# Cold Bore: where things stand

Done
- All eight maps modelled and playable; full-quality light bakes are committed one map at a time (`git log -- public/a/maps`).
- Fourteen guns, bots, 8v8, One Man Army, pickups, sliding, ledge climbing, ladders.
- Career: 24 contracts, photos, shop, bullet camera, payout screen.
- Play over Wi-Fi: tested with two copies in a browser and with the Android socket code on a desktop, not yet on real phones.
- Android build in GitHub Actions.

Next
1. Finish the remaining bakes, then replay every contract on them (`dev/jobs.cjs`) and redraw the home and map pictures.
2. Try it on a real phone: frame rate, touch, Back button, Wi-Fi play.
3. Internet play needs an online service: ask the user first.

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

## Last stretch (23 Dec)
- Textures ship as KTX2 (`tools/ktx.mjs`, sources in `art/`): 210-290 MB of graphics memory per map, was 825-976.
- APK from CI: about 154 MB, signed with the release key.
- Final and checked: ironworks, harbour, alpine. Still to bake with the current scripts, in this order: desert, rig, oldtown, jungle, rooftops (`tools/run.sh <map>`, then `npx vite-node tools/nav.ts <map>`). After each: `tools/ktx.mjs`, look at it, play its contracts, `npm test`. Then new menu pictures for desert and rig, and hand over the APK.
- The build container cannot download workflow artifacts (blob storage host is blocked). Hand over by the Actions page, or by a release if the owner agrees.
- Never tried on a real phone: frame rate, Back button, Wi-Fi play.
