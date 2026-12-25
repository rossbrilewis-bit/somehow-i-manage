// Every age: its names, its buildings, its raiders. Numbers live in econ.ts.
export const AGES = [
  { name: 'Stone Age', town: 'Cave Camp', hall: 'Great Fire', wonder: 'Stone Circle', wall: 'Thorn Fence', when: '10,000 BC', say: 'Someone learned to keep a fire alive. Everything starts here.' },
  { name: 'Bronze Age', town: 'River Village', hall: 'Chieftain\'s House', wonder: 'Great Pyramid', wall: 'Mudbrick Wall', when: '3000 BC', say: 'Copper meets tin. The village gets a wall, a market and a chief.' },
  { name: 'Classical Age', town: 'City-State', hall: 'Senate', wonder: 'Colosseum', wall: 'Marble Wall', when: '100 AD', say: 'Straight roads, tall columns and long speeches.' },
  { name: 'Medieval Age', town: 'Castle Town', hall: 'Castle Keep', wonder: 'Cathedral', wall: 'Castle Wall', when: '1200 AD', say: 'Banners go up, drawbridges come down, and something large is flying over the hills.' },
  { name: 'Age of Sail', town: 'Free Port', hall: 'Governor\'s Hall', wonder: 'Grand Lighthouse', wall: 'Star Fort', when: '1650 AD', say: 'The maps have edges, and the ships are past them.' },
  { name: 'Steam Age', town: 'Mill City', hall: 'City Hall', wonder: 'Iron Tower', wall: 'Iron Wall', when: '1880 AD', say: 'Coal goes in one end. The future comes out the other.' },
  { name: 'Modern Age', town: 'Metropolis', hall: 'Capitol Tower', wonder: 'Harbour Statue', wall: 'Concrete Barrier', when: '1990 AD', say: 'The lights stay on all night now.' },
  { name: 'Digital Age', town: 'Neon City', hall: 'Core Tower', wonder: 'Sky Needle', wall: 'Laser Fence', when: '2070 AD', say: 'The city has started to think for itself. Mostly nice things.' },
  { name: 'Space Age', town: 'Star Colony', hall: 'Command Dome', wonder: 'Star Gate', wall: 'Shield Wall', when: '2300 AD', say: 'One fire became a million lights. Now, about those stars.' },
] as const;
export const NAGE = AGES.length;

/** the eleven kinds of building. `from` is the age it first appears; names are listed from that age on. */
export const LINES = [
  { id: 'farm', from: 0, names: ['Berry Patch', 'Grain Field', 'Olive Grove', 'Farmstead', 'Orchard', 'Steam Farm', 'Mega Farm', 'Vertical Farm', 'Hydro Dome'] },
  { id: 'inn', from: 0, names: ['Hunters\' Camp', 'Fish Smokery', 'Banquet House', 'Tavern', 'Harbour Inn', 'Music Hall', 'Restaurant', 'Noodle Bar', 'Star Diner'] },
  { id: 'mine', from: 0, names: ['Flint Pit', 'Copper Mine', 'Silver Mine', 'Iron Mine', 'Gold Mine', 'Coal Mine', 'Oil Field', 'Crystal Mine', 'Asteroid Mine'] },
  { id: 'forge', from: 1, names: ['Bronze Forge', 'Sculptor', 'Blacksmith', 'Gunsmith', 'Factory', 'Car Plant', 'Robot Works', 'Nano Forge'] },
  { id: 'market', from: 1, names: ['Bazaar', 'Forum', 'Market Square', 'Trading House', 'Arcade', 'Mall', 'Drone Depot', 'Star Exchange'] },
  { id: 'stable', from: 2, names: ['Chariot Stable', 'Coach House', 'Shipyard', 'Railway', 'Airport', 'Sky Port', 'Space Port'] },
  { id: 'school', from: 3, names: ['Library', 'University', 'Institute', 'Laboratory', 'Mind Lab', 'Observatory'] },
  { id: 'bank', from: 4, names: ['Bank', 'Stock Exchange', 'Finance Tower', 'Data Vault', 'Star Reserve'] },
  { id: 'power', from: 5, names: ['Steam Works', 'Power Station', 'Fusion Core', 'Sun Relay'] },
  { id: 'studio', from: 6, names: ['TV Studio', 'Holo Studio', 'Dream Studio'] },
  { id: 'data', from: 7, names: ['Data Core', 'Planet Brain'] },
] as const;
export const NLINE = LINES.length;
export const lineName = (i: number, age: number) => LINES[i].names[Math.max(0, age - LINES[i].from)] ?? LINES[i].names[0];

/** what the hero carries and calls down in each age */
export const ARMS = [
  { weapon: 'Sling', suit: 'Furs', troop: 'Clubman', tower: 'Rock Thrower', ult: 'Rockfall', shot: 'rock' },
  { weapon: 'Bronze Bow', suit: 'Bronze Scales', troop: 'Spearman', tower: 'Archer Post', ult: 'Arrow Storm', shot: 'arrow' },
  { weapon: 'Javelin', suit: 'Bronze Cuirass', troop: 'Legionary', tower: 'Ballista', ult: 'Fire Pots', shot: 'spear' },
  { weapon: 'Crossbow', suit: 'Plate Armour', troop: 'Knight', tower: 'Bolt Tower', ult: 'Trebuchets', shot: 'bolt' },
  { weapon: 'Musket', suit: 'Captain\'s Coat', troop: 'Musketeer', tower: 'Cannon', ult: 'Broadside', shot: 'ball' },
  { weapon: 'Repeater', suit: 'Iron Longcoat', troop: 'Rifleman', tower: 'Gatling Gun', ult: 'Artillery', shot: 'ball' },
  { weapon: 'Assault Rifle', suit: 'Body Armour', troop: 'Trooper', tower: 'Auto Turret', ult: 'Air Strike', shot: 'tracer' },
  { weapon: 'Pulse Rifle', suit: 'Exo-Suit', troop: 'Android', tower: 'Pulse Turret', ult: 'Drone Swarm', shot: 'pulse' },
  { weapon: 'Star Blaster', suit: 'Star Armour', troop: 'Star Guard', tower: 'Laser Turret', ult: 'Orbital Strike', shot: 'laser' },
] as const;

/** raiders: who comes over the hill in each age */
export const RAIDERS = [
  { name: 'Wild Tribes', boss: 'The Mammoth' },
  { name: 'Tomb Army', boss: 'Scorpion Queen' },
  { name: 'Underworld', boss: 'The Cyclops' },
  { name: 'Goblin Horde', boss: 'The Red Dragon' },
  { name: 'Ghost Pirates', boss: 'The Kraken' },
  { name: 'Clockwork Army', boss: 'The Juggernaut' },
  { name: 'Rogue Machines', boss: 'Fortress Tank' },
  { name: 'Virus Bots', boss: 'Titan Mech' },
  { name: 'Star Swarm', boss: 'The Mothership' },
] as const;

/** where the Ark lands. Each world bends the rules a little. */
export const WORLDS = [
  { name: 'Earth', hue: 0, note: 'Home. No surprises.', income: 1, tap: 1, loot: 1, foe: 1, speed: 1, store: 1 },
  { name: 'Ember', hue: -0.07, note: 'Hot ground, rich ore: income x2, but raiders move 15% faster.', income: 2, tap: 1, loot: 1, foe: 1, speed: 1.15, store: 1 },
  { name: 'Frost', hue: 0.3, note: 'Long nights: stores hold twice as long and taps pay x3.', income: 1, tap: 3, loot: 1, foe: 1, speed: 0.95, store: 2 },
  { name: 'Verdant', hue: 0.1, note: 'Wild country: battle coins x3, raiders 25% tougher.', income: 1, tap: 1, loot: 3, foe: 1.25, speed: 1, store: 1 },
  { name: 'Amethyst', hue: 0.55, note: 'Crystal light: income x2 and battle coins x2, raiders 40% tougher.', income: 2, tap: 1, loot: 2, foe: 1.4, speed: 1, store: 1 },
] as const;
export const worldOf = (n: number) => WORLDS[n < WORLDS.length ? n : 1 + ((n - 1) % (WORLDS.length - 1))];
