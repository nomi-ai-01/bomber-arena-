/* The place around the arena: landmarks, far mountains and the menu diorama. One entry per world.
 * Everything is static and gets merged by the renderer, so a whole location costs only a few draw calls. */
import { prop } from './scenery.js';

const M = 'm__', H = 'h__', D = 'd__', S = 's__', C = 'c__';
/* back: the row right behind the arena, left to right. far: the horizon. corner: towers on the two back corners.
 * front: low things below the arena. Each entry is [model, height, max width]. */
const PLACES = {
  grass: { tint: '#ffffff', corner: [M + 'building_tower_A_blue', 1.7], flag: M + 'flag_blue',
    back: [[M + 'building_windmill_blue', 3, 2.6], [M + 'building_home_A_red', 1.6, 2], [M + 'building_castle_blue', 3.6, 3.8], [M + 'building_market_yellow', 1.5, 2], [M + 'building_tower_A_red', 2.8, 1.8]],
    far: [[M + 'mountain_A_grass_trees', 4.5, 8], [M + 'hills_A_trees', 2.2, 6], [M + 'mountain_A_grass_trees', 5, 8]],
    front: [[M + 'fence_wood_straight', 0.55, 2], [M + 'building_well_blue', 0.9, 1.2], [M + 'trees_A_small', 0.9, 1.8], [M + 'wheelbarrow', 0.5, 1], [M + 'fence_wood_straight', 0.55, 2]] },
  desert: { tint: '#ffd9a0', corner: [M + 'building_tower_B_yellow', 1.7], flag: M + 'flag_red',
    back: [[M + 'building_market_yellow', 1.8, 2.4], [M + 'building_home_A_yellow', 1.7, 2], [M + 'building_castle_red', 3.4, 3.8], [M + 'tent', 1.5, 2], [M + 'building_tower_A_red', 2.6, 1.8]],
    far: [[M + 'mountain_B', 4, 8], [M + 'hill_single_A', 2, 6], [M + 'mountain_C', 4.5, 8]],
    front: [[M + 'sack', 0.6, 1], [M + 'tent', 0.8, 1.6], [M + 'rock_single_E', 0.6, 1.4], [M + 'crate_A_big', 0.6, 1]] },
  ice: { tint: '#c4e4ff', corner: [M + 'building_tower_A_blue', 1.7], flag: M + 'flag_blue',
    back: [[M + 'building_tower_A_blue', 3, 1.8], [M + 'building_home_A_blue', 1.7, 2], [M + 'building_castle_blue', 3.8, 4], [M + 'building_church_yellow', 2.6, 2.4], [M + 'building_tower_A_blue', 2.6, 1.8]],
    far: [[M + 'mountain_A_grass_trees', 6, 8], [M + 'mountain_C', 5, 7], [M + 'mountain_B', 6.5, 8]],
    front: [[M + 'rock_single_C', 0.6, 1.4], [M + 'trees_A_small', 0.9, 1.8], [M + 'rock_single_A', 0.5, 1.2], [M + 'fence_stone_straight', 0.5, 2]] },
  lava: { tint: '#b07a6c', corner: [D + 'pillar_decorated', 1.6], flag: D + 'torch_lit', glow: '#ff7a2e',
    back: [[D + 'wall_broken', 2, 2.4], [D + 'wall_arched', 2.6, 2.6], [M + 'building_castle_red', 4, 4], [D + 'wall_arched', 2.6, 2.6], [M + 'building_tower_catapult_green', 2.6, 2]],
    far: [[M + 'mountain_B', 6, 8], [M + 'mountain_C', 7, 8], [M + 'mountain_B', 5, 7]],
    front: [[D + 'rubble_large', 0.6, 1.6], [D + 'torch_lit', 0.9, 1], [D + 'rubble_large', 0.5, 1.4], [D + 'torch_lit', 0.9, 1]] },
  ocean: { tint: '#ffffff', corner: [M + 'building_tower_A_red', 1.7], flag: M + 'flag_red',
    back: [[M + 'building_watermill_blue', 2.6, 2.6], [M + 'building_home_B_red', 1.8, 2], [M + 'building_tavern_red', 2.8, 3], [D + 'box_stacked', 1.4, 1.6], [M + 'building_tower_A_red', 3, 1.8]],
    far: [[M + 'mountain_A_grass_trees', 3, 6], [M + 'cloud_big', 1.4, 4], [M + 'hills_A_trees', 1.8, 5]],
    front: [[D + 'barrel_large', 0.8, 1], [M + 'waterlily_A', 0.15, 1.2], [D + 'chest_gold', 0.6, 1], [M + 'waterplant_A', 0.6, 1], [D + 'keg', 0.7, 1]] },
  space: { tint: '#c8ccff', corner: [S + 'structure_tall', 1.8], flag: S + 'lights', glow: '#ff4fd8',
    back: [[S + 'windturbine_tall', 3.4, 2], [S + 'basemodule_A', 1.8, 2.4], [S + 'basemodule_garage', 2.6, 3.4], [S + 'cargodepot_A', 1.8, 2.4], [S + 'lander_A', 2.4, 2]],
    far: [[S + 'basemodule_C', 2.6, 5], [S + 'structure_tall', 4, 3], [S + 'basemodule_B', 2.6, 5]],
    front: [[S + 'spacetruck', 0.8, 1.8], [S + 'rocks_A', 0.4, 1.2], [S + 'landingpad_large', 0.2, 2.2], [S + 'containers_A', 0.6, 1.4]] },
  city: { tint: '#ffffff', corner: [C + 'watertower', 1.7], flag: C + 'streetlight', glow: '#ffe9a0',
    back: [[C + 'building_B', 3.2, 2.4], [C + 'building_C', 2.6, 2.4], [C + 'building_H', 4.4, 2.8], [C + 'building_E', 3, 2.4], [C + 'building_F', 3.4, 2.4]],
    far: [[C + 'building_G', 6, 5], [C + 'building_H', 7.5, 5], [C + 'building_D', 5.5, 5]],
    front: [[C + 'car_taxi', 0.7, 1.8], [C + 'bench', 0.5, 1.2], [C + 'car_police', 0.7, 1.8], [C + 'dumpster', 0.7, 1.4], [C + 'car_hatchback', 0.7, 1.8]] },
  haunt: { tint: '#b8b8d8', corner: [H + 'shrine_candles', 1.5], flag: H + 'lantern_standing', glow: '#9bff4f',
    back: [[H + 'tree_dead_large', 3, 2.4], [H + 'crypt', 2.4, 2.8], [M + 'building_church_yellow', 3.8, 3.4], [H + 'arch', 2.4, 2.6], [H + 'tree_pine_orange_large', 3, 2]],
    far: [[M + 'mountain_C', 4.5, 8], [M + 'building_destroyed', 2.4, 4], [M + 'mountain_B', 5, 8]],
    front: [[H + 'fence', 0.6, 2], [H + 'grave_A', 0.7, 1], [H + 'skull', 0.35, 0.8], [H + 'gravestone', 0.7, 1], [H + 'fence', 0.6, 2]] }
};
PLACES.candy = PLACES.grass;

const put = (group, o, x, y, z, ry = 0) => { if (o) { o.position.set(x, y, z); o.rotation.y = ry; group.add(o); } return o; };

/* landmarks around a W x H arena; `ground` is the height of the land below the arena */
export function buildLandmarks(group, worldId, W, H0, ground, full, sprite) {
  const P = PLACES[worldId], taken = [];
  if (!P) return taken;
  const cx = (W - 1) / 2, span = Math.max(W, 11) + 2;
  const add = (e, x, z, ry) => { const o = put(group, prop(e[0], e[1], P.tint, e[2]), x, ground, z, ry); if (o) taken.push([x, z]); return o; };
  P.back.forEach((e, i) => add(e, cx + (i / (P.back.length - 1) - 0.5) * span, -2.5 - (i % 2) * 0.5, (i - 2) * -0.12));
  P.front.forEach((e, i) => add(e, cx + (i / (P.front.length - 1) - 0.5) * (span - 3), H0 + 1.1 + (i % 2) * 0.9, i * 0.7));
  if (!full) return taken;
  P.far.forEach((e, i) => add(e, cx + (i - 1) * span * 0.62, -8.5 - (i % 2) * 2, i * 1.1));
  for (const x of [0, W - 1]) {
    const t = put(group, prop(P.corner[0], P.corner[1], P.tint, 1), x, 1, 0, 0);
    if (t && P.glow) { const s = sprite(P.glow); s.position.y = t.userData.h; s.scale.setScalar(1); t.add(s); }
    put(group, prop(P.flag, 0.8, P.tint, 0.7), x, 0.3, H0 - 1);
  }
  return taken;
}

/* the scene behind the hero in the menus (hero stands at x, z) */
export function buildDiorama(group, worldId, x, z, sprite) {
  const P = PLACES[worldId];
  if (!P) return;
  const at = (e, dx, dz, k = 1, ry = 0) => put(group, prop(e[0], e[1] * k, P.tint, e[2] && e[2] * k), x + dx, 0, z + dz, ry);
  const b = P.back, f = P.front;
  at(b[2], 0, -6.2, 0.95); at(b[0], -2.7, -4.6, 0.8, 0.35); at(b[4], 2.7, -4.6, 0.8, -0.35);
  at(b[1], -4.6, -6.5, 1, 0.5); at(b[3], 4.6, -6.5, 1, -0.5);
  at(P.far[0], -6.5, -12, 1.1); at(P.far[2], 6.5, -12, 1.1);
  at(f[0], -1.9, -1.2, 1, 0.5); at(f[1], 1.95, -1.4, 1, -0.6); at(f[2], -2.2, 0.9, 1, 0.3); at(f[3], 2.3, 0.6, 1, -0.3);
  if (P.glow) for (const dx of [-1.7, 1.7]) { const s = sprite(P.glow); s.position.set(x + dx, 1.3, z - 2); s.scale.setScalar(0.9); group.add(s); }
}
