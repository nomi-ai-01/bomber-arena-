/* Bomber Arena 3D - static game data (no DOM, safe to import from Node tests) */

export const VERSION = '7.0.0';
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left

/* ---------------- worlds ---------------- */
export const WORLDS = [
  { id: 'grass', name: 'Sunny Meadow', sky: ['#7ec8ff', '#d9f2c4'], floorA: '#6dbb4a', floorB: '#5fae42', wall: '#8f98aa', top: '#c3cad6', brick: '#c4673a', edge: '#4b5d86', accent: '#5be37d', gim: null, props: 'trees', amb: 'pollen', music: 0, blurb: 'Learn the basics in a sunny park.' },
  { id: 'desert', name: 'Dusty Dunes', sky: ['#ffcf8a', '#fff0cc'], floorA: '#e6c47a', floorB: '#d9b567', wall: '#a8794a', top: '#d3a971', brick: '#a8512f', edge: '#7e5230', accent: '#ffb347', gim: 'sand', props: 'cacti', amb: 'dust', music: 1, blurb: 'Quicksand slows you down.' },
  { id: 'ice', name: 'Frost Peaks', sky: ['#a9ddff', '#eaf8ff'], floorA: '#cfeaf5', floorB: '#b9dcec', wall: '#5f8fb0', top: '#a6cfe6', brick: '#6aa5d6', edge: '#3d6a8a', accent: '#6fd6ff', gim: 'ice', props: 'crystals', amb: 'snow', music: 2, blurb: 'Slippery ice: you slide until you hit something.' },
  { id: 'lava', name: 'Magma Forge', sky: ['#2b0b0b', '#7a2512'], floorA: '#946058', floorB: '#83524b', wall: '#8a7f92', top: '#7a7a8c', brick: '#c0592c', edge: '#6a4450', accent: '#ff6a2e', gim: 'lava', props: 'torches', amb: 'embers', music: 3, blurb: 'Lava tiles heat up on a timer. Watch the glow!' },
  { id: 'ocean', name: 'Pirate Bay', sky: ['#5fc8ff', '#2a86c0'], floorA: '#c9a56a', floorB: '#b8934f', wall: '#6a4a2a', top: '#93703f', brick: '#d09a3e', edge: '#2f5a78', accent: '#38d1d9', gim: 'current', props: 'barrels', amb: 'bubbles', music: 4, blurb: 'Water currents push you along.' },
  { id: 'space', name: 'Neon Orbit', sky: ['#04051a', '#221a6a'], floorA: '#38408c', floorB: '#2e3678', wall: '#8088dc', top: '#8a92f0', brick: '#a45cf2', edge: '#474c9c', accent: '#ff4fd8', gim: 'tele', props: 'pylons', amb: 'stars', music: 5, blurb: 'Teleporter pairs link far-away tiles.' },
  { id: 'haunt', name: 'Haunted Mire', sky: ['#0f1a14', '#34452f'], floorA: '#506448', floorB: '#445639', wall: '#9a9ab0', top: '#9a9aae', brick: '#8f6248', edge: '#56685a', accent: '#9bff4f', gim: 'poison', props: 'lanterns', amb: 'fireflies', music: 6, blurb: 'Poison puddles reverse your controls.' },
  { id: 'city', name: 'Neon City', sky: ['#8fc4f4', '#f3e3c8'], floorA: '#7c8290', floorB: '#6c7280', wall: '#9aa6bc', top: '#c3cbdb', brick: '#d08a3e', edge: '#46506a', accent: '#ffd23d', gim: 'current', props: 'barrels', amb: 'dust', music: 7, blurb: 'Big city streets: moving walkways, traps and portals.' },
  { id: 'candy', name: 'Candy Kingdom', sky: ['#ff9fd6', '#ffe3f4'], floorA: '#ffc4e1', floorB: '#f7a9d2', wall: '#b96ad9', top: '#d998f0', brick: '#ff7eb6', edge: '#8a4fb0', accent: '#5ff0d0', gim: 'ice', props: 'barrels', amb: 'dust', music: 1, blurb: 'Slippery sugar floors in a sweet kingdom.' }
];

/* ---------------- enemy types ---------------- */
export const ENEMY_TYPES = {
  chaser: { name: 'Chaser', icon: 'target', color: '#ff5a5a', spd: 1.0, touch: true, bombs: 0, weak: 'Slow to turn - lure it down a corridor and bomb the line.', models: ['Orc_Enemy', 'Spiky_Blob', 'Cyclops', 'KK_Skeleton_Minion', 'Robot_Walker'] },
  trapper: { name: 'Trapper', icon: 'hex', color: '#b46cff', spd: 0.95, touch: true, bombs: 2, weak: 'Drops many bombs - stay out of straight lines and wait for the blasts.', models: ['Skull', 'Cthulhu', 'Goleling'] },
  coward: { name: 'Coward', icon: 'ghost', color: '#ffd23d', spd: 1.1, touch: false, bombs: 1, weak: 'Runs away but is harmless to touch - corner it.', models: ['Green_Blob', 'Alien', 'KK_Skeleton_Rogue'] },
  bomber: { name: 'Bomber', icon: 'bomb', color: '#ff9a3d', spd: 1.0, touch: true, bombs: 2, weak: 'Smart bomber - bait its bomb, then punish it.', models: ['Blue_Demon', 'Demon', 'KK_Skeleton_Mage'] },
  flyer: { name: 'Flyer', icon: 'wing', color: '#59d8ff', spd: 1.05, touch: true, bombs: 0, flying: true, weak: 'Flies over bricks. Blast it when it hovers in a lane.', models: ['Ghost', 'Bat', 'Ghost_Skull', 'Dragon'] },
  charger: { name: 'Charger', icon: 'dash', color: '#ff7ad0', spd: 0.9, touch: true, bombs: 0, weak: 'Dashes in straight lines, then gets dizzy against a wall.', models: ['Orc', 'Alien_Tall', 'KK_Skeleton_Warrior'] }
};

/* ---------------- bosses (one per world) ---------------- */
export const BOSSES = {
  grass: { name: 'Mushroom King', model: 'Mushroom_King', hp: 3, pattern: 'lob', color: '#ff7a7a', scale: 1.5 },
  desert: { name: 'Cactus Colossus', model: 'Cactoro_Boss', hp: 4, pattern: 'charge', color: '#8bd450', scale: 1.5 },
  ice: { name: 'Frost Yeti', model: 'Yeti_Boss', hp: 4, pattern: 'ring', color: '#9fe4ff', scale: 1.55 },
  lava: { name: 'Magma Dragon', model: 'Dragon_Evolved', hp: 5, pattern: 'beam', color: '#ff7a3a', scale: 1.6 },
  ocean: { name: 'Kraken Fish', model: 'Fish_Boss', hp: 5, pattern: 'summon', color: '#4fd8e0', scale: 1.5 },
  space: { name: 'Alien Overlord', model: 'Alien_Boss', hp: 6, pattern: 'teleport', color: '#ff6ae0', scale: 1.5 },
  haunt: { name: 'Demon Lord', model: 'Demon_Boss', hp: 7, pattern: 'rain', color: '#b0ff5a', scale: 1.6 },
  city: { name: 'Mecha Titan', model: 'Mech_Boss', hp: 8, pattern: 'beam', color: '#ffb02e', scale: 1.95 },
  candy: { name: 'Sugar King', model: 'GreenDemon', hp: 9, pattern: 'rain', color: '#ff7eb6', scale: 1.9 }
};

/* ---------------- stages (32 = 8 worlds x 4, every 4th is a boss) ----------------
   w,h grid size (odd). shape: rect|cross|donut. pil: pillar style. pat: brick pattern.
   gim: gimmicks [{t,n}]. mission: clear|timed|coins|survive|defend. par: seconds for 3rd star. */
const st = (world, name, o) => ({ world, name, w: 13, h: 11, shape: 'rect', pil: 'grid', pat: 'classic', dens: 0.7, n: 1, types: ['chaser'], spd: 3, shr: 60, mission: 'clear', par: 90, gim: [], ...o });

export const STAGES = [
  // 1 Sunny Meadow
  st(0, 'Sunny Start', { w: 11, h: 9, pat: 'classic', dens: 0.55, n: 1, types: ['chaser'], spd: 2.8, shr: 70, par: 70 }),
  st(0, 'Meadow Maze', { pat: 'lanes', dens: 0.62, n: 2, types: ['chaser', 'coward'], spd: 3.0, shr: 60, mission: 'coins', goal: 8, par: 80 }),
  st(0, 'Garden Gates', { pat: 'rings', dens: 0.66, n: 2, types: ['chaser', 'trapper'], spd: 3.2, shr: 60, mission: 'timed', limit: 100, shr: 0, par: 70, gim: [{ t: 'gate', n: 4 }] }),
  st(0, 'Mushroom King', { pat: 'classic', dens: 0.6, n: 2, types: ['coward', 'chaser'], spd: 3.3, shr: 0, boss: true, par: 110 }),
  // 2 Dusty Dunes
  st(1, 'Dune Run', { pat: 'zig', dens: 0.66, n: 2, types: ['chaser', 'coward'], spd: 3.4, shr: 55, par: 85, gim: [{ t: 'sand', n: 16 }] }),
  st(1, 'Cactus Canyon', { w: 15, h: 11, shape: 'cross', pat: 'lanes', dens: 0.7, n: 3, types: ['chaser', 'charger', 'coward'], spd: 3.5, shr: 55, par: 95, gim: [{ t: 'sand', n: 14 }] }),
  st(1, 'Oasis Defense', { pat: 'diamond', dens: 0.55, n: 3, types: ['chaser', 'flyer'], spd: 3.0, mission: 'defend', limit: 60, shr: 0, par: 60, goalKills: 4, gim: [{ t: 'sand', n: 10 }] }),
  st(1, 'Cactus Colossus', { pat: 'rings', dens: 0.6, n: 2, types: ['charger', 'coward'], spd: 3.6, shr: 0, boss: true, par: 120 }),
  // 3 Frost Peaks
  st(2, 'Slippery Start', { pat: 'classic', dens: 0.68, n: 2, types: ['chaser', 'trapper'], spd: 3.7, shr: 55, par: 85, gim: [{ t: 'ice', n: 4 }] }),
  st(2, 'Frozen Lake', { w: 15, h: 13, shape: 'donut', pat: 'lanes', dens: 0.7, n: 3, types: ['chaser', 'flyer', 'trapper'], spd: 3.8, shr: 50, par: 100, gim: [{ t: 'ice', n: 5 }] }),
  st(2, 'Blizzard Rush', { pat: 'diamond', dens: 0.7, n: 3, types: ['charger', 'chaser'], spd: 3.9, mission: 'timed', limit: 85, shr: 0, par: 60, gim: [{ t: 'ice', n: 4 }] }),
  st(2, 'Frost Yeti', { pat: 'zig', dens: 0.62, n: 2, types: ['trapper', 'flyer'], spd: 4.0, shr: 0, boss: true, par: 130, gim: [{ t: 'ice', n: 3 }] }),
  // 4 Magma Forge
  st(3, 'Ember Road', { pat: 'lanes', dens: 0.72, n: 3, types: ['chaser', 'bomber', 'flyer'], spd: 4.1, shr: 50, par: 100, gim: [{ t: 'lava', n: 12 }] }),
  st(3, 'Forge Floor', { w: 15, h: 13, pat: 'rings', dens: 0.72, n: 3, types: ['bomber', 'trapper', 'charger'], spd: 4.2, shr: 50, par: 115, gim: [{ t: 'lava', n: 14 }] }),
  st(3, 'Molten Coins', { pat: 'zig', dens: 0.62, n: 3, types: ['chaser', 'flyer', 'coward'], spd: 4.2, mission: 'coins', goal: 12, shr: 0, par: 90, gim: [{ t: 'lava', n: 14 }] }),
  st(3, 'Magma Dragon', { pat: 'classic', dens: 0.6, n: 2, types: ['bomber', 'chaser'], spd: 4.3, shr: 0, boss: true, par: 140, gim: [{ t: 'lava', n: 10 }] }),
  // 5 Pirate Bay
  st(4, 'Harbor Drift', { pat: 'classic', dens: 0.7, n: 3, types: ['chaser', 'bomber', 'trapper'], spd: 4.4, shr: 48, par: 100, gim: [{ t: 'current', n: 3 }] }),
  st(4, 'Pirate Deck', { w: 15, h: 11, shape: 'cross', pat: 'lanes', dens: 0.74, n: 3, types: ['bomber', 'flyer', 'charger'], spd: 4.5, shr: 48, par: 110, gim: [{ t: 'current', n: 4 }] }),
  st(4, 'Tide Defense', { pat: 'diamond', dens: 0.55, n: 3, types: ['chaser', 'flyer', 'trapper'], spd: 4.0, mission: 'defend', limit: 70, shr: 0, par: 70, goalKills: 5, gim: [{ t: 'current', n: 2 }] }),
  st(4, 'Kraken Fish', { pat: 'rings', dens: 0.62, n: 2, types: ['coward', 'trapper'], spd: 4.5, shr: 0, boss: true, par: 140, gim: [{ t: 'current', n: 3 }] }),
  // 6 Neon Orbit
  st(5, 'Launch Pad', { pat: 'zig', dens: 0.7, n: 3, types: ['chaser', 'bomber', 'flyer'], spd: 4.6, shr: 45, par: 105, gim: [{ t: 'tele', n: 2 }] }),
  st(5, 'Orbit Ring', { w: 15, h: 13, shape: 'donut', pat: 'rings', dens: 0.72, n: 4, types: ['bomber', 'charger', 'trapper', 'flyer'], spd: 4.7, shr: 45, par: 125, gim: [{ t: 'tele', n: 2 }] }),
  st(5, 'Comet Rush', { pat: 'lanes', dens: 0.64, n: 3, types: ['charger', 'flyer', 'chaser'], spd: 4.8, mission: 'coins', goal: 14, limit: 100, shr: 0, par: 80, gim: [{ t: 'tele', n: 3 }] }),
  st(5, 'Alien Overlord', { pat: 'classic', dens: 0.6, n: 2, types: ['flyer', 'bomber'], spd: 4.8, shr: 0, boss: true, par: 150, gim: [{ t: 'tele', n: 2 }] }),
  // 7 Haunted Mire
  st(6, 'Foggy Gate', { pat: 'classic', dens: 0.74, n: 3, types: ['trapper', 'flyer', 'chaser'], spd: 4.9, shr: 42, par: 110, gim: [{ t: 'poison', n: 14 }, { t: 'gate', n: 4 }] }),
  st(6, 'Crypt Maze', { w: 15, h: 13, pat: 'zig', dens: 0.76, n: 4, types: ['bomber', 'trapper', 'charger', 'flyer'], spd: 5.0, shr: 42, par: 130, gim: [{ t: 'poison', n: 16 }] }),
  st(6, 'Ghost Wave', { pat: 'diamond', dens: 0.58, n: 3, types: ['flyer', 'chaser', 'bomber'], spd: 4.8, mission: 'survive', limit: 75, shr: 0, par: 75, goalKills: 8, gim: [{ t: 'poison', n: 10 }] }),
  st(6, 'Demon Lord', { pat: 'rings', dens: 0.64, n: 3, types: ['bomber', 'flyer', 'trapper'], spd: 5.0, shr: 0, boss: true, par: 170, gim: [{ t: 'poison', n: 8 }, { t: 'gate', n: 4 }] }),
  // 8 Neon City
  st(7, 'Main Street', { w: 15, h: 11, pat: 'lanes', dens: 0.72, n: 4, types: ['chaser', 'bomber', 'charger'], spd: 5.0, shr: 45, par: 115, gim: [{ t: 'current', n: 3 }] }),
  st(7, 'Rush Hour', { w: 15, h: 13, pat: 'zig', dens: 0.74, n: 4, types: ['charger', 'flyer', 'trapper', 'bomber'], spd: 5.1, mission: 'coins', goal: 16, limit: 120, shr: 0, par: 95, gim: [{ t: 'tele', n: 2 }] }),
  st(7, 'City Siege', { w: 15, h: 13, pat: 'diamond', dens: 0.56, n: 4, types: ['chaser', 'flyer', 'bomber'], spd: 4.6, mission: 'defend', limit: 80, shr: 0, par: 80, goalKills: 8, gim: [{ t: 'gate', n: 4 }] }),
  st(7, 'Mecha Titan', { w: 15, h: 13, pat: 'rings', dens: 0.62, n: 3, types: ['bomber', 'charger', 'flyer'], spd: 5.1, shr: 0, boss: true, par: 180, gim: [{ t: 'tele', n: 2 }] }),
  // 9 Candy Kingdom
  st(8, 'Sugar Path', { pat: 'zig', dens: 0.68, n: 3, types: ['chaser', 'coward', 'flyer'], spd: 4.7, shr: 48, par: 105, gim: [{ t: 'ice', n: 4 }] }),
  st(8, 'Lollipop Loop', { w: 15, h: 13, shape: 'donut', pat: 'rings', dens: 0.7, n: 4, types: ['charger', 'trapper', 'flyer', 'chaser'], spd: 4.8, shr: 48, par: 125, gim: [{ t: 'tele', n: 2 }] }),
  st(8, 'Candy Coins', { w: 15, h: 13, pat: 'rings', dens: 0.74, n: 3, types: ['coward', 'charger', 'bomber'], spd: 4.9, mission: 'coins', goal: 15, limit: 110, shr: 0, par: 90, gim: [{ t: 'ice', n: 5 }] }),
  st(8, 'Sugar King', { w: 15, h: 13, pat: 'diamond', dens: 0.58, n: 3, types: ['bomber', 'flyer', 'charger'], spd: 5.1, shr: 0, boss: true, par: 190, gim: [{ t: 'ice', n: 3 }] })
];
export const NS = STAGES.length;
export const stageWorld = i => WORLDS[STAGES[i].world];
export const stageInWorld = i => i - STAGES.findIndex(s => s.world === STAGES[i].world);

/* ---------------- heroes ---------------- */
// stats are additive on top of base: spd 4.2, bombs 1, range 2, shield 0, fuse 2.3s
const h = (id, name, model, rar, unlock, o) => ({ id, name, model, rar, unlock, color: '#ffffff', spd: 0, bomb: 0, range: 0, shield: 0, fuse: 0, coin: 0, kick: false, hover: false, immune: [], remote: 0, passive: 'Balanced fighter', ...o });
/* what each hero leaves behind while running: [shape, colour, second colour, rises] */
export const TRAILS = {
  shiba: ['heart', '#ff9a5c', '#ffd9b0'], fox: ['leaf', '#ffa94d', '#ffe0b0'], wolf: ['snow', '#e8fbff', '#9fb4d8'], stag: ['leaf', '#9be06a', '#ffd9a0'],
  mushroom: ['flower', '#ff6a6a', '#fff0d0'], frog: ['leaf', '#c2ff3a', '#f4ffd0'], birb: ['note', '#6ab7ff', '#cfe6ff', 1],
  pigeon: ['flower', '#b8c2e0', '#ffffff'], pinkblob: ['bubble', '#ff8ad0', '#ffd6f0', 1], ninja: ['star', '#8f9ad0', '#d8deff'], wizard: ['star', '#c08cff', '#ffd23d', 1],
  dino: ['flame', '#8cf04a', '#eaff7a', 1], cactoro: ['flower', '#ff6ab0', '#7be04a'], monkroose: ['star', '#ffcf3a', '#ffb07a'], alpaking: ['star', '#ffe07a', '#ffffff', 1],
  armabee: ['flower', '#ffd23d', '#ffffff'], glub: ['bubble', '#6fd3ff', '#d8f4ff', 1], squidle: ['bubble', '#c06aff', '#ff9ad0', 1], rogue: ['leaf', '#e8ff5a', '#ffffff'],
  barbarian: ['flame', '#ff7a2a', '#ffd23d', 1], knight: ['bolt', '#8fd0ff', '#ffffff'], mage: ['flame', '#a78bfa', '#6fd3ff', 1], shadow: ['flame', '#5a5f80', '#a45cff', 1], hywirl: ['bolt', '#c08cff', '#7dfff0', 1]
};
export const HEROES = [
  h('shiba', 'Shiba', 'Shiba', 'common', { t: 'free' }, { color: '#ffb35c', passive: '' }),
  h('fox', 'Fox', 'RedFox', 'common', { t: 'free' }, { color: '#ff7a3d', passive: '' }),
  h('wolf', 'Wolf', 'Wolf', 'rare', { t: 'coins', n: 300 }, { color: '#9fb4d8', passive: '' }),
  h('stag', 'Stag', 'Stag', 'rare', { t: 'coins', n: 400 }, { color: '#d9a066', passive: '' }),
  h('mushroom', 'Mushroom', 'Mushroom', 'common', { t: 'coins', n: 100 }, { color: '#ff7a7a', passive: '' }),
  h('frog', 'Frog', 'Frog', 'common', { t: 'coins', n: 180 }, { color: '#6ee07a', immune: ['sand', 'poison'], passive: 'Ignores sand and poison' }),
  h('birb', 'Birb', 'Birb', 'common', { t: 'coins', n: 200 }, { color: '#6ab7ff', passive: '' }),
  h('pigeon', 'Pigeon', 'Pigeon', 'common', { t: 'coins', n: 200 }, { color: '#a7b0c8', immune: ['ice'], passive: 'Never slides on ice' }),
  h('pinkblob', 'Pink Blob', 'Pink_Blob', 'common', { t: 'coins', n: 220 }, { color: '#ff8ad0', passive: '' }),
  h('ninja', 'Ninja', 'Ninja', 'rare', { t: 'coins', n: 300 }, { color: '#4a4f66', passive: '' }),
  h('wizard', 'Wizard', 'Wizard', 'rare', { t: 'coins', n: 320 }, { color: '#a45cff', remote: 12, passive: 'Remote bombs for the first 12s' }),
  h('dino', 'Dino', 'Dino', 'rare', { t: 'coins', n: 350 }, { color: '#7be04a', passive: '' }),
  h('cactoro', 'Cactoro', 'Cactoro', 'rare', { t: 'coins', n: 380 }, { color: '#59c26a', immune: ['lava'], passive: 'Immune to lava' }),
  h('monkroose', 'Monkroose', 'Monkroose', 'rare', { t: 'coins', n: 400 }, { color: '#ffb07a', passive: '' }),
  h('alpaking', 'Alpaking', 'Alpaking', 'epic', { t: 'coins', n: 600 }, { color: '#ffd9a0', hover: true, passive: 'Flies over sand and poison' }),
  h('armabee', 'Armabee', 'Armabee', 'epic', { t: 'stars', n: 20 }, { color: '#ffd23d', hover: true, passive: 'Flies over sand and poison' }),
  h('glub', 'Glub', 'Glub', 'epic', { t: 'coins', n: 700 }, { color: '#6fd3ff', hover: true, passive: 'Flies over sand and poison' }),
  h('squidle', 'Squidle', 'Squidle', 'epic', { t: 'stars', n: 35 }, { color: '#ff7ab0', hover: true, passive: 'Flies over sand and poison' }),
  h('rogue', 'Rogue', 'KK_Rogue', 'common', { t: 'free' }, { color: '#4cc38a', passive: '' }),
  h('barbarian', 'Barbarian', 'KK_Barbarian', 'rare', { t: 'coins', n: 450 }, { color: '#e07a3f', passive: '' }),
  h('knight', 'Knight', 'KK_Knight', 'epic', { t: 'coins', n: 650 }, { color: '#8fb4ff', kick: true, passive: 'Can always kick bombs' }),
  h('mage', 'Mage', 'KK_Mage', 'epic', { t: 'coins', n: 750 }, { color: '#a78bfa', remote: 12, passive: 'Remote bombs for the first 12s' }),
  h('shadow', 'Shadow', 'KK_Rogue_Hooded', 'legend', { t: 'stars', n: 50 }, { color: '#64748b', passive: '' }),
  h('hywirl', 'Hywirl', 'Hywirl', 'legend', { t: 'ach', id: 'allbosses' }, { color: '#c08cff', hover: true, kick: true, passive: 'Flies over sand and poison, kicks bombs' })
];

/* ---------------- hero powers: the buttons beside the bomb. cd = seconds until it can be used again ---------------- */
export const SKILLS = {
  dash: { name: 'Dash', rm: 'Daur', cd: 10, desc: 'Run very fast for 3s', rmDesc: '3 second bohot tez daur', color: '#2fbf58' },
  shield: { name: 'Shield', rm: 'Shield', cd: 35, desc: 'Blocks the next hit', rmDesc: 'Agli chot se bachata hai', color: '#8e4fe0' },
  freeze: { name: 'Freeze', rm: 'Jamao', cd: 30, desc: 'Freezes every enemy for 3s', rmDesc: 'Saare dushman 3 second jam jate hain', color: '#1fa8e0' },
  remote: { name: 'Remote', rm: 'Remote', cd: 25, desc: '8s: press bomb again to blow it up', rmDesc: '8 second: bomb button dobara dabao to phate', color: '#e0458c' },
  kick: { name: 'Kick', rm: 'Laat', cd: 22, desc: '12s: walk into a bomb to kick it', rmDesc: '12 second: bomb ki taraf chalo to woh door jaye', color: '#c9712c' },
  leap: { name: 'Leap', rm: 'Chhalang', cd: 10, desc: 'Jumps over a crate or block', rmDesc: 'Saamne ke dabbe ya block ke upar se chhalang', color: '#2f7de0' },
  ghost: { name: 'Ghost', rm: 'Bhoot', cd: 30, desc: '4s: walk through crates', rmDesc: '4 second dabbon ke andar se guzro', color: '#5b6b8c' },
  pierce: { name: 'Pierce', rm: 'Aar paar', cd: 30, desc: '8s: blasts go through crates', rmDesc: '8 second dhamaka dabbon ke paar jata hai', color: '#d6443a' },
  mega: { name: 'Mega', rm: 'Bara bomb', cd: 20, desc: 'Next bomb blasts 3 tiles further', rmDesc: 'Agla bomb 3 khane zyada door tak phatta hai', color: '#e06a1f' },
  throw: { name: 'Throw', rm: 'Phenko', cd: 25, desc: '12s: press bomb on your bomb to throw it', rmDesc: '12 second: apne bomb par dobara bomb dabao to door girega', color: '#d99a17' },
  line: { name: 'Line', rm: 'Qatar', cd: 25, desc: '10s: press bomb twice for a row of bombs', rmDesc: '10 second: do baar dabao to bombon ki qatar', color: '#3f9e9a' },
  magnet: { name: 'Magnet', rm: 'Magnet', cd: 25, desc: '10s: pulls items to you', rmDesc: '10 second cheezen khud khinch aati hain', color: '#d4552f' },
  decoy: { name: 'Decoy', rm: 'Nakal', cd: 30, desc: 'Leaves a copy that enemies chase', rmDesc: 'Aik nakal chhorta hai jis ke peeche dushman jate hain', color: '#a547c4' },
  rain: { name: 'Bomb Rain', rm: 'Bomb barish', cd: 45, desc: 'Bombs fall on enemies (safe for you)', rmDesc: 'Dushmanon par bomb barste hain (aap ko nuqsan nahi)', color: '#3c57c9' }
};
export const HERO_SKILLS = {
  shiba: ['dash'], fox: ['decoy'], wolf: ['freeze', 'dash'], stag: ['kick', 'shield'], mushroom: ['freeze'], frog: ['leap'], birb: ['magnet'], pigeon: ['throw'], pinkblob: ['shield'],
  ninja: ['leap', 'decoy'], wizard: ['remote', 'freeze'], dino: ['mega'], cactoro: ['pierce'], monkroose: ['line'], alpaking: ['magnet', 'shield'], armabee: ['dash', 'rain'], glub: ['freeze', 'shield'], squidle: ['ghost', 'decoy'],
  rogue: ['dash'], barbarian: ['mega', 'kick'], knight: ['shield', 'kick'], mage: ['remote', 'rain'], shadow: ['ghost', 'leap'], hywirl: ['leap', 'rain']
};
for (const x of HEROES) x.skills = HERO_SKILLS[x.id] || ['dash'];

export const RARITY = { common: { name: 'Common', color: '#9fb0d0' }, rare: { name: 'Rare', color: '#5aa8ff' }, epic: { name: 'Epic', color: '#c070ff' }, legend: { name: 'Legend', color: '#ffb02e' } };
/* coats: color = body, light = belly / trim, dark = manes, ears, horns */
export const TINTS = [
  { id: 'none', name: 'Original', color: null, price: 0 },
  { id: 'red', name: 'Chestnut', color: '#9c5431', light: '#e8c6a0', dark: '#47251a', price: 120 },
  { id: 'blue', name: 'Blue Grey', color: '#7f8fa6', light: '#e4e9ef', dark: '#3a4452', price: 120 },
  { id: 'mint', name: 'Forest', color: '#61734a', light: '#d3d3aa', dark: '#2c3421', price: 150 },
  { id: 'gold', name: 'Golden Honey', color: '#d99c3f', light: '#f8e6bd', dark: '#70491a', price: 300 },
  { id: 'violet', name: 'Cocoa', color: '#6d4737', light: '#d0b095', dark: '#2f1e17', price: 200 },
  { id: 'pink', name: 'Cream', color: '#dcc298', light: '#f9efda', dark: '#8d6d46', price: 200 },
  { id: 'shadow', name: 'Midnight', color: '#32343f', light: '#9b9ea9', dark: '#17181e', price: 400 },
  { id: 'season', name: 'Arctic White', color: '#e4e9f1', light: '#ffffff', dark: '#8e98a9', price: 0, season: 7 }
];
/* auras: the glowing ring under your hero */
export const AURAS = [
  { id: 'hero', name: 'Hero colour', color: null, price: 0 },
  { id: 'cyan', name: 'Sapphire', color: '#3f8cff', price: 80 },
  { id: 'lime', name: 'Emerald', color: '#21c58a', price: 80 },
  { id: 'orange', name: 'Amber', color: '#ffae38', price: 100 },
  { id: 'magenta', name: 'Rose', color: '#f0507c', price: 100 },
  { id: 'white', name: 'Pearl', color: '#f3eee3', price: 150 },
  { id: 'season', name: 'Ember', color: '#ff6a24', price: 0, season: 4 },
  { id: 'gold', name: 'Royal Gold', color: '#f5c451', price: 250 }
];

/* ---------------- boosters: bought with coins, one of each switched-on booster is used when a stage starts ---------------- */
export const BOOSTS = [
  { id: 'life', name: 'Extra Life', icon: 'heart', color: '#ff4f6a', price: 150, desc: '+1 life' },
  { id: 'shield', name: 'Shield', icon: 'shield', color: '#a45cff', price: 100, desc: 'Blocks 1 hit' },
  { id: 'bomb', name: 'Extra Bomb', icon: 'bomb', color: '#3d8bff', price: 120, desc: '+1 bomb' },
  { id: 'range', name: 'Big Blast', icon: 'flame', color: '#ff5a3d', price: 120, desc: '+1 fire range' },
  { id: 'speed', name: 'Fast Boots', icon: 'bolt', color: '#2ecc71', price: 80, desc: 'Run faster' },
  { id: 'remote', name: 'Remote', icon: 'remote', color: '#ff4f9a', price: 140, desc: 'Remote bombs 20s' },
  { id: 'magnet', name: 'Magnet', icon: 'magnet', color: '#ff8a5a', price: 60, desc: 'Pulls items 30s' }
];
/* which offline modes boosters work in (ranked modes stay equal for everyone; online.js handles online matches) */
export const BOOST_MODES = ['campaign', 'coop'];
export function applyBoost(p, id) {
  if (id === 'shield') p.sh += 1;
  else if (id === 'bomb') p.maxB += 1;
  else if (id === 'range') p.range += 1;
  else if (id === 'speed') p.spd += 0.6;
  else if (id === 'remote') p.remote = Math.max(p.remote, 20);
  else if (id === 'magnet') p.magnet = Math.max(p.magnet, 30);
}

/* ---------------- power upgrades (bought with coins, shown as dots) ---------------- */
// every hero starts with 1 dot in every power; each bought dot adds `step` to the hero stat `k`
export const POWERS = [
  { k: 'spd', label: 'speed', max: 5, step: 0.3, show: n => (4.2 + n).toFixed(1) },
  { k: 'bomb', label: 'bombs', max: 5, step: 1, show: n => '' + (1 + n) },
  { k: 'range', label: 'range', max: 5, step: 1, show: n => '' + (2 + n) },
  { k: 'shield', label: 'shield', max: 3, step: 1, show: n => '' + n },
  { k: 'fuse', label: 'fuse', max: 5, step: 0.2, show: n => (2.3 - n).toFixed(1) + 's' },
  { k: 'coin', label: 'coinBonus', max: 5, step: 20, show: n => '+' + n + '%' }
];
const POWER_PRICE = [60, 120, 200, 300, 450]; // by the dot being bought
export const powerDots = (p, upg) => 1 + Math.max(0, Math.min((upg && upg[p.k]) || 0, p.max - 1));
export const powerPrice = dots => POWER_PRICE[Math.max(0, Math.min(POWER_PRICE.length - 1, dots - 1))];
export const powerBonus = (p, upg) => Math.round((powerDots(p, upg) - 1) * p.step * 100) / 100;
export const upgradedHero = (h, upg) => {
  const o = { ...h };
  for (const p of POWERS) o[p.k] = powerBonus(p, upg);
  return o;
};

/* ---------------- items ---------------- */
export const ITEMS = {
  B: { name: 'Bomb+', icon: 'bomb', color: '#3d8bff', w: 10, desc: '+1 bomb at a time' },
  F: { name: 'Fire+', icon: 'flame', color: '#ff5a3d', w: 10, desc: '+1 blast range' },
  S: { name: 'Speed', icon: 'bolt', color: '#2ecc71', w: 8, desc: 'Run faster' },
  H: { name: 'Shield', icon: 'shield', color: '#a45cff', w: 5, desc: 'Absorbs one hit' },
  K: { name: 'Kick', icon: 'boot', color: '#ffa31a', w: 4, desc: 'Kick bombs away' },
  R: { name: 'Remote', icon: 'remote', color: '#ff4f9a', w: 3, dur: 15, desc: 'Remote bombs: press bomb again to detonate' },
  P: { name: 'Pierce', icon: 'pierce', color: '#ffd23d', w: 3, dur: 15, desc: 'Blasts pierce bricks' },
  N: { name: 'Bomb Rain', icon: 'rain', color: '#5ad0ff', w: 2, desc: 'Bombs rain on your enemies' },
  Z: { name: 'Freeze', icon: 'snow', color: '#9fe8ff', w: 3, desc: 'Freezes enemies for 5s' },
  G: { name: 'Ghost', icon: 'ghost', color: '#d8e0ff', w: 2, dur: 8, desc: 'Walk through bricks' },
  M: { name: 'Magnet', icon: 'magnet', color: '#ff6a6a', w: 3, dur: 12, desc: 'Pulls power-ups and coins' },
  L: { name: 'Life', icon: 'heart', color: '#ff4f6a', w: 1, desc: '+1 life' },
  C: { name: 'Coin', icon: 'coin', color: '#ffd23d', w: 13, desc: '+10 coins' },
  X: { name: 'Slow', icon: 'snail', color: '#7a8a6a', w: 3, dur: 6, bad: true, desc: 'Bad: slows you down' },
  V: { name: 'Reverse', icon: 'reverse', color: '#b06aff', w: 2, dur: 6, bad: true, desc: 'Bad: controls reversed' },
  T: { name: 'Throw', icon: 'glove', color: '#19c9a3', w: 3, dur: 15, desc: 'Press bomb on your own bomb to throw it over walls' },
  Q: { name: 'Line Bomb', icon: 'line', color: '#ff8a3d', w: 3, dur: 15, desc: 'Press bomb twice to lay a row of bombs' },
  D: { name: 'Decoy', icon: 'decoy', color: '#e879f9', w: 3, dur: 7, desc: 'Leaves a double that enemies chase' },
  U: { name: 'Short Fuse', icon: 'fuse', color: '#c0c070', w: 3, dur: 10, bad: true, desc: 'Bad: bombs explode in 1s' }
};
export const ITEM_KEYS = Object.keys(ITEMS);

/* ---------------- daily ---------------- */
export const DAILY_MODS = [
  { id: 'fast', name: 'Speedy bots', desc: 'Enemies run 15% faster' },
  { id: 'blast', name: 'Big blasts', desc: 'Everyone starts with +2 range' },
  { id: 'shrink', name: 'Quick shrink', desc: 'The arena closes sooner' },
  { id: 'rain', name: 'Item rain', desc: 'Bricks drop many more items' },
  { id: 'dark', name: 'Night mode', desc: 'Lights out! Fog is thick' }
];
export const DAILY_REWARDS = [50, 75, 100, 150, 200, 300, 500];
export const DAILY_MISSIONS = [
  { id: 'bricks', name: 'Break {n} bricks', n: 40, key: 'bricks', reward: 40 },
  { id: 'kills', name: 'Defeat {n} enemies', n: 8, key: 'kills', reward: 50 },
  { id: 'items', name: 'Collect {n} power-ups', n: 6, key: 'items', reward: 40 },
  { id: 'wins', name: 'Win {n} stages', n: 2, key: 'wins', reward: 60 },
  { id: 'plays', name: 'Play {n} matches', n: 3, key: 'plays', reward: 30 },
  { id: 'coins', name: 'Pick up {n} coins', n: 5, key: 'coinPick', reward: 40 }
];

/* ---------------- achievements ---------------- */
export const ACHIEVEMENTS = [
  { id: 'firstwin', name: 'First Blood', desc: 'Win your first stage', key: 'wins', n: 1, reward: 30 },
  { id: 'win10', name: 'On a Roll', desc: 'Win 10 stages', key: 'wins', n: 10, reward: 80 },
  { id: 'win50', name: 'Veteran', desc: 'Win 50 stages', key: 'wins', n: 50, reward: 250 },
  { id: 'bricks100', name: 'Demolition', desc: 'Break 100 bricks', key: 'bricks', n: 100, reward: 40 },
  { id: 'bricks1000', name: 'Wrecking Ball', desc: 'Break 1000 bricks', key: 'bricks', n: 1000, reward: 200 },
  { id: 'kills10', name: 'Hunter', desc: 'Defeat 10 enemies', key: 'kills', n: 10, reward: 40 },
  { id: 'kills100', name: 'Exterminator', desc: 'Defeat 100 enemies', key: 'kills', n: 100, reward: 200 },
  { id: 'combo3', name: 'Combo Master', desc: 'Get a x3 combo', key: 'maxCombo', n: 3, reward: 60 },
  { id: 'boss1', name: 'Boss Slayer', desc: 'Defeat a boss', key: 'bossWins', n: 1, reward: 80 },
  { id: 'allbosses', name: 'Legend', desc: 'Win 8 boss fights', key: 'bossWins', n: 8, reward: 500 },
  { id: 'items50', name: 'Collector', desc: 'Collect 50 power-ups', key: 'items', n: 50, reward: 60 },
  { id: 'coins500', name: 'Rich', desc: 'Earn 500 coins', key: 'coinsEarned', n: 500, reward: 50 },
  { id: 'stars15', name: 'Star Seeker', desc: 'Collect 15 stars', key: 'stars', n: 15, reward: 80 },
  { id: 'stars50', name: 'Star Hunter', desc: 'Collect 50 stars', key: 'stars', n: 50, reward: 200 },
  { id: 'stars84', name: 'Perfectionist', desc: 'Collect all 96 stars', key: 'stars', n: 96, reward: 600 },
  { id: 'nohit', name: 'Untouchable', desc: 'Win 5 stages without taking damage', key: 'noHit', n: 5, reward: 100 },
  { id: 'speed', name: 'Speed Demon', desc: 'Earn 5 speed stars', key: 'speedStars', n: 5, reward: 100 },
  { id: 'daily3', name: 'Daily Player', desc: 'Clear 3 daily challenges', key: 'dailyWins', n: 3, reward: 80 },
  { id: 'streak7', name: 'Dedicated', desc: 'Reach a 7 day streak', key: 'bestStreak', n: 7, reward: 200 },
  { id: 'wave10', name: 'Survivor', desc: 'Reach wave 10 in Survival', key: 'waveBest', n: 10, reward: 150 },
  { id: 'battle', name: 'Arena Champion', desc: 'Win 3 Battle matches', key: 'battleWins', n: 3, reward: 100 },
  { id: 'coop', name: 'Team Work', desc: 'Win a Co-op stage', key: 'coopWins', n: 1, reward: 60 },
  { id: 'tele', name: 'Portal Hopper', desc: 'Use teleporters 20 times', key: 'teleUses', n: 20, reward: 60 },
  { id: 'shop', name: 'Shopper', desc: 'Buy something in the shop', key: 'purchases', n: 1, reward: 30 }
];

export const TIPS = [
  'Break bricks to find power-ups.',
  'Shields absorb one hit - collect them!',
  'Bombs chain react. Plan your blast!',
  'Watch the red tiles: they explode soon.',
  'Ghost lets you walk through bricks.',
  'Coins are never destroyed by blasts.'
];

/* model files: every model is a self-contained .glb. (OLD_GLTF: names that are still .gltf + _Texture.png) */
export const OLD_GLTF = [];
/* Quaternius animals: long four-legged bodies, so they are sized by height like the other heroes */
export const ANIMALS = new Set(['Shiba', 'RedFox', 'Wolf', 'Stag']);
/* pieces only the candy world asks for (listed so that "download for offline" gets them too) */
const CANDY_PIECES = ['CandyBrick', 'CandyWall', 'CandyCoin', 'CandyArch', 'Cupcake', 'LollyTree'];
export const allModelNames = () => [...new Set([...CANDY_PIECES, ...HEROES.map(h => h.model), ...Object.values(ENEMY_TYPES).flatMap(e => e.models), ...Object.values(BOSSES).map(b => b.model)])];
export const modelFiles = n => OLD_GLTF.includes(n) ? ['models/' + n + '.gltf', 'models/' + n + '_Texture.png'] : ['models/' + n + '.glb'];
