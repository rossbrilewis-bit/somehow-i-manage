# Where the models, materials and land come from

| What | Source | Licence |
|---|---|---|
| Most furniture (`assets/items`) | Amazon Berkeley Objects. Credit: Amazon.com for the data, and Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora (Amazon.com), Jasmine Collins and Jitendra Malik (UC Berkeley) for the archive | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Other furniture, some surfaces (`assets/surf`) and all skies (`assets/sky`) | [Poly Haven](https://polyhaven.com) | CC0 |
| The other surfaces (`assets/surf`), leaves and flowers of the garden (`leaves.webp`) | [ambientCG](https://ambientcg.com) | CC0 |
| Land and photographs from the air (`assets/land`) | Toitū Te Whenua Land Information New Zealand (LINZ) and the partners named on [data.linz.govt.nz](https://data.linz.govt.nz). Photographs: Otago 2025, Auckland 2024, Bay of Plenty 2024, Hawke's Bay 2023, Taupō 2025, Northland 2023, Mackenzie 2021, and New Zealand 10 m satellite 2024 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Birds (`assets/sound/birds`, `song`), wind, water, crickets | [OpenGameArt](https://opengameart.org): [park ambiences by thimras](https://opengameart.org/content/park-ambiences), [bird sounds by isaiah658](https://opengameart.org/content/ambient-bird-sounds), [wind by lukerustltd](https://opengameart.org/content/wind1), [waves by randommind](https://opengameart.org/content/sea-and-river-wave-sounds), [crickets by wolfgang](https://opengameart.org/content/crickets-ambient-noise-loopable) | CC0 |
| Wallpapers (`assets/surf/p_*`), footsteps and taps, windows, doors, cabinets, light fittings | Made for this game (`tools/papers.py`, `tools/sounds.py`, `src/joinery.gd`, `src/craft.gd`), kitchens (`src/kitchen.gd`), everything for the garden (`src/yard.gd`, `src/flora.gd`), Calacatta and viola marble (`tools/stones.py`), the backs of the books with invented titles (`src/shelf.gd`, `tools/spines.py`) | Our own |
| People (`assets/people/*.person` and their pictures) | [MakeHuman](https://static.makehumancommunity.org) system assets, released as CC0 in September 2020, shaped by `tools/person.py` | CC0 |
| How they walk and stand (`assets/people/moves.bin`) | Carnegie Mellon University Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), made with funding from NSF EIA-0196217 | Free for any use |
| Icons (`assets/ui/icons.json`) | [Lucide](https://lucide.dev) | ISC |
| Letters (`assets/ui`) | Hanken Grotesk and Bodoni Moda, from Google Fonts | SIL Open Font License 1.1 |
| Engine | [Godot](https://godotengine.org) and godot-cpp | MIT |
| Picture packing (`native/astcenc`) | [astcenc](https://github.com/ARM-software/astc-encoder) by Arm | Apache 2.0 |

All were changed for the game: made smaller, recoloured where the player can choose a colour, and converted to the game's own format. `tools/catalog.py`, `tools/surfaces.py`, `tools/skies.py`, `tools/sounds.py` and `tools/terrain.py` name the source of every single file.
