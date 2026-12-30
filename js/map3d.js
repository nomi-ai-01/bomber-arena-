/* The campaign world map: eight floating 3D islands built from the same downloaded models as the arenas.
 * Each island has its landmarks and four stage pads; the renderer flies the camera between them. */
import * as THREE from 'three';
import { prop, tile, paintFactor } from './scenery.js';
import { labelCanvas, toTex } from './textures.js';
import { WORLDS } from './config.js';
import { iconImg } from './icons.js';

export const ISLAND_GAP = 16;
export const islandPos = i => new THREE.Vector3(i * ISLAND_GAP, 0, (i % 2) * -2.5);
/* where the four stage pads stand on an island */
const PADS = [[-3.1, 2.1], [-1.1, 3.1], [1.1, 2.3], [3.0, 3.0]];

const M = 'm__', H = 'h__', D = 'd__', S = 's__', C = 'c__';
/* [model, x, z, height, max width, turn] */
const LAND = {
  grass: [[M + 'building_castle_blue', 0, -1.6, 3.4, 3.4], [M + 'building_windmill_blue', -3.2, -0.8, 2.8, 2.4, 0.4], [M + 'building_home_A_red', 3.1, -0.6, 1.6, 2, -0.5], [M + 'trees_A_small', -3.4, 0.9, 1.1, 1.8], [M + 'tree_single_A', 3.5, 0.9, 1.7, 1.4], [M + 'tree_single_B', 1.9, -2.5, 1.9, 1.4]],
  desert: [[M + 'building_castle_red', 0, -1.7, 3.2, 3.4], [M + 'building_market_yellow', -3.1, -0.5, 1.7, 2.2, 0.4], [M + 'tent', 3.2, -0.4, 1.6, 2, -0.5], [M + 'rock_single_E', -3.5, 1.1, 0.9, 1.4], [M + 'rock_single_A', 3.6, 1.1, 0.7, 1.4], [H + 'tree_dead_medium', 2.2, -2.4, 1.8, 1.4]],
  ice: [[M + 'mountain_C', -0.3, -2, 3.6, 4.4], [M + 'building_church_yellow', 2.9, -0.5, 2.5, 2.2, -0.5], [M + 'building_tower_A_blue', -3.1, -0.6, 2.8, 1.8], [M + 'tree_single_A', -3.6, 1.1, 1.6, 1.4], [M + 'rock_single_C', 3.6, 1.2, 0.7, 1.4]],
  lava: [[M + 'mountain_B', 0, -2, 3.8, 4.6], [D + 'wall_arched', -3, -0.4, 2.2, 2.2, 0.5], [M + 'building_tower_catapult_green', 3, -0.6, 2.5, 2, -0.5], [D + 'torch_lit', -3.5, 1.4, 1.2, 1], [D + 'torch_lit', 3.5, 1.4, 1.2, 1], [D + 'rubble_large', 1.8, 0.2, 0.6, 1.4]],
  ocean: [[M + 'building_tavern_red', 0, -1.6, 2.8, 3.2], [M + 'building_watermill_blue', -3.1, -0.5, 2.4, 2.4, 0.4], [M + 'building_home_B_red', 3, -0.5, 1.8, 2, -0.5], [D + 'barrel_large', -3.5, 1.3, 0.9, 1], [D + 'chest_gold', 3.5, 1.4, 0.7, 1], [D + 'box_stacked', 1.8, 0.1, 1.2, 1.4]],
  space: [[S + 'basemodule_garage', 0, -1.7, 2.6, 3.6], [S + 'windturbine_tall', -3.3, -0.8, 3.2, 2], [S + 'lander_A', 3, -0.5, 2.3, 2, -0.4], [S + 'spacetruck', -3.2, 1.3, 0.9, 1.8, 0.7], [S + 'containers_A', 3.5, 1.4, 0.8, 1.4], [S + 'lights', 1.8, 0.1, 1.4, 1]],
  haunt: [[H + 'crypt', 0, -1.6, 2.4, 3], [H + 'tree_dead_large', -3.1, -0.8, 2.8, 2.2], [H + 'arch', 3, -0.5, 2.3, 2.4, -0.4], [H + 'grave_A', -3.4, 1.2, 0.8, 1], [H + 'gravestone', 3.5, 1.3, 0.8, 1], [H + 'pumpkin_orange_jackolantern', 1.7, 0.2, 0.7, 1], [H + 'lantern_standing', -1.8, 0.2, 1, 1]],
  city: [[C + 'building_H', 0, -1.8, 4, 2.8], [C + 'building_B', -2.9, -1, 3, 2.4, 0.3], [C + 'building_E', 2.9, -1, 2.8, 2.4, -0.3], [C + 'car_taxi', -3.3, 1.2, 0.7, 1.7, 0.6], [C + 'streetlight', 3.6, 1.2, 2, 1], [C + 'bench', 1.7, 0.2, 0.5, 1.2]]
};
LAND.candy = LAND.grass;

/* one island's static parts as a plain group (the caller merges it); `open` = world unlocked */
export function islandScenery(i, open) {
  const w = WORLDS[i], g = new THREE.Group();
  const block = (name, color, sx, sy, sz, x, y, z) => {
    const t = tile(name), m = t ? new THREE.Mesh(t.geo, new THREE.MeshLambertMaterial({ map: t.map })) : new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial());
    m.material.color.copy(t ? paintFactor(name, color) : new THREE.Color(color)); if (!open) m.material.color.multiplyScalar(0.45);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m);
  };
  // layered floating island: a wide top, narrower rock below
  block('d__floor_foundation_allsides', w.edge, 9, 0.6, 8, 0, -0.62, 0.3);
  block('d__floor_foundation_allsides', w.wall, 7, 0.8, 6, 0, -1.4, 0.3);
  block('d__floor_foundation_allsides', w.edge, 4.4, 0.9, 3.8, 0, -2.28, 0.3);
  for (let x = 0; x < 9; x++) for (let z = 0; z < 8; z++) block('d__floor_tile_large', (x + z) % 2 ? w.floorB : w.floorA, 1, 0.12, 1, x - 4, -0.05, z - 3.2);
  const tint = open ? { desert: '#ffd9a0', ice: '#c4e4ff', lava: '#b0705a', space: '#c8ccff', haunt: '#b8b8d8' }[w.id] || '#ffffff' : '#5a6080';
  for (const [name, x, z, h, mw, ry] of LAND[w.id] || []) { const o = prop(name, h, tint, mw); if (o) { o.position.set(x, 0, z); o.rotation.y = ry || 0; g.add(o); } }
  return g;
}

/* one to three star pictures; the ones not earned are dimmed */
function starCanvas(n) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 64; const x = c.getContext('2d'), pic = iconImg('star');
  for (let i = 0; i < 3; i++) { x.globalAlpha = i < n ? 1 : 0.28; if (pic) x.drawImage(pic, i * 64 + 4, 4, 56, 56); }
  return c;
}
const sprite = (canvas, sx, sy) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTex(canvas), transparent: true, depthTest: false })); s.scale.set(sx, sy, 1); s.renderOrder = 20; return s; };

/* pads and labels of one island; returns [{stage, pos, group}] */
export function stagePads(i, unlocked, stars) {
  const w = WORLDS[i], base = islandPos(i), out = [];
  PADS.forEach(([x, z], k) => {
    const n = i * 4 + k, open = n < unlocked, st = stars(n), grp = new THREE.Group();
    grp.position.set(base.x + x, 0, base.z + z);
    const t = tile('d__floor_foundation_allsides'), col = !open ? '#565d7a' : st ? '#ffc93d' : n === unlocked - 1 ? '#4fe07a' : '#8fa0e8';
    const m = new THREE.Mesh(t ? t.geo : new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ map: t ? t.map : null }));
    m.material.color.copy(t ? paintFactor('d__floor_foundation_allsides', col) : new THREE.Color(col)); m.material.emissive = new THREE.Color(col).multiplyScalar(open ? 0.18 : 0);
    m.scale.set(1.1, 0.45, 1.1); grp.add(m);
    const num = sprite(labelCanvas(String(n + 1), open ? col : '#8890a8'), 2.2, 0.55); num.position.y = 1.55; grp.add(num);
    if (open && st) { const s = sprite(starCanvas(st), 1.5, 0.5); s.position.y = 1.18; grp.add(s); }
    const marker = prop(open ? (k === 3 ? 'd__sword_shield_gold' : 'a__smokebomb') : 'd__barrel_large', k === 3 ? 0.75 : 0.55, open ? '#ffffff' : '#666c88', 0.8);
    if (marker && !(open && k === 3)) { marker.position.y = 0.45; grp.add(marker); }
    out.push({ stage: n, boss: k === 3, open, current: n === unlocked - 1 && !st, grp, marker });
  });
  return out;
}
