/* 3D scenery from props/props.glb (KayKit by Kay Lousberg, CC0). One small file, one material per pack and tint.
 * Everything here is optional: until the file has loaded (or if it fails) the simple built-in shapes are used. */
import * as THREE from '../lib/three.module.min.js';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';

let parts = null, pending = null;
const mats = new Map();

/* own, tightly packed float copy (the loader may hand out interleaved buffers) */
function plain(a) {
  const n = a.itemSize, out = new Float32Array(a.count * n), get = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a[get[k]](i);
  return new THREE.BufferAttribute(out, n);
}

export function loadScenery() {
  return pending || (pending = Promise.all(['props/props.glb', 'props/game.glb'].map(loadPack)).then(packs => {
    if (packs.some(p => !p)) { pending = null; return false; }
    parts = Object.assign({}, ...packs); return true;
  }));
}
function loadPack(file) {
  return new Promise(res => {
    new GLTFLoader().load(file, g => {
      const out = {};
      g.scene.updateMatrixWorld(true);
      for (const holder of g.scene.children) {
        const list = [], box = new THREE.Box3();
        holder.traverse(o => {
          if (!o.isMesh) return;
          const geo = new THREE.BufferGeometry();
          for (const a of ['position', 'normal', 'uv']) if (o.geometry.attributes[a]) geo.setAttribute(a, plain(o.geometry.attributes[a]));
          if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
          geo.setIndex(o.geometry.index.clone()); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox();
          box.union(geo.boundingBox); list.push({ geo, map: o.material.map, color: o.material.color.clone() });
        });
        if (!list.length) continue;
        const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
        list.forEach(p => p.geo.translate(-c.x, -box.min.y, -c.z)); // stands on the ground, centred
        out[holder.name] = { list, size };
      }
      res(out);
    }, undefined, () => res(null));
  });
}
export const sceneryReady = () => !!parts;

function material(map, tint, base) {
  const key = (map ? map.uuid : '') + tint + (base ? base.getHexString() : '');
  if (!mats.has(key)) { const m = new THREE.MeshLambertMaterial({ map, color: tint }); if (base) m.color.multiply(base); mats.set(key, m); }
  return mats.get(key);
}

/* per world: [model, height, weight, glow colour]. '@' means the built-in shape of that world (cactus, crystal). */
const SETS = {
  grass: { tint: '#ffffff', list: [['m__tree_single_A', 2.1, 5], ['m__tree_single_B', 2.1, 4], ['m__trees_A_small', 1.8, 2], ['c__bush', 0.6, 4], ['m__rock_single_C', 0.5, 2], ['m__tent', 1.1, 1], ['m__flag_blue', 1.5, 1], ['m__barrel', 0.8, 1]] },
  desert: { tint: '#ffe6b8', list: [['@', 0, 5], ['m__rock_single_A', 0.55, 3], ['m__rock_single_E', 0.8, 3], ['h__tree_dead_medium', 1.6, 2], ['m__tent', 1.2, 1], ['m__sack', 0.7, 2], ['m__flag_red', 1.5, 1]] },
  ice: { tint: '#cfeaff', list: [['@', 0, 4], ['m__tree_single_A', 2.1, 4], ['m__tree_single_B', 2, 3], ['m__rock_single_C', 0.7, 3], ['m__rock_single_E', 0.9, 2]] },
  lava: { tint: '#a8847c', list: [['d__torch_lit', 1.3, 5, '#ff7a2e'], ['d__pillar', 2, 2], ['d__column', 1.5, 2], ['d__rubble_large', 0.7, 3], ['m__rock_single_E', 0.9, 3], ['h__tree_dead_large', 1.9, 2], ['d__banner_red', 1.6, 1]] },
  ocean: { tint: '#ffffff', list: [['d__barrel_large', 1, 3], ['d__barrel_small_stack', 1, 2], ['d__keg', 0.9, 2], ['d__box_stacked', 1.2, 2], ['d__chest_gold', 0.8, 1], ['d__trunk_large_A', 0.7, 1], ['m__flag_red', 1.8, 2], ['m__rock_single_C', 0.6, 2]] },
  space: { tint: '#c8ccff', list: [['s__containers_A', 0.9, 2], ['s__containers_B', 0.9, 2], ['s__cargo_A_stacked', 1.1, 2], ['s__solarpanel', 1, 3], ['s__lights', 1.5, 3, '#ff4fd8'], ['s__rocks_A', 0.5, 3], ['s__drill_structure', 1.7, 1], ['s__windturbine_low', 2, 2], ['s__lander_A', 1.7, 1]] },
  city: { tint: '#ffffff', list: [['c__streetlight', 1.9, 4, '#ffe9a0'], ['c__bush', 0.6, 4], ['c__bench', 0.5, 2], ['c__dumpster', 0.7, 2], ['c__firehydrant', 0.5, 2], ['c__car_taxi', 0.7, 2], ['c__car_sedan', 0.7, 2], ['c__trafficlight_A', 1.7, 1]] },
  haunt: { tint: '#d0d0e8', list: [['h__grave_A', 0.9, 3], ['h__grave_B', 0.9, 3], ['h__gravestone', 0.8, 2], ['h__tree_dead_large', 2.2, 3], ['h__tree_dead_medium', 1.7, 2], ['h__pumpkin_orange_jackolantern', 0.6, 3, '#ffa23a'], ['h__lantern_standing', 0.8, 2, '#9bff4f'], ['h__post_skull', 1.3, 2], ['h__coffin', 0.5, 1]] }
};
SETS.candy = SETS.grass;

/* returns a function (random, scale) -> Object3D for one prop, or null if the models are not there yet */
export function sceneryMaker(worldId, builtIn, sprite) {
  const set = SETS[worldId];
  if (!parts || !set) return null;
  const list = set.list.filter(e => e[0] === '@' || parts[e[0]]), total = list.reduce((s, e) => s + e[2], 0);
  return (R, limit) => {
    let n = R() * total, e = list[0];
    for (const x of list) { n -= x[2]; if (n <= 0) { e = x; break; } }
    if (e[0] === '@') { const o = builtIn(R); o.scale.multiplyScalar(limit); return o; }
    const p = parts[e[0]], h = e[1] * (0.85 + R() * 0.3) * limit, o = new THREE.Group();
    // flat things are limited by their width so they do not become huge
    const k = Math.min(h / p.size.y, 1.7 / Math.max(p.size.x, p.size.z));
    for (const part of p.list) { const m = new THREE.Mesh(part.geo, material(part.map, set.tint, part.color)); m.scale.setScalar(k); o.add(m); }
    if (e[3]) { const s = sprite(e[3]); s.position.y = p.size.y * k; s.scale.setScalar(0.9); o.add(s); }
    return o;
  };
}

/* destructible blocks: one instanced model per world, fitted into a unit cube */
/* wooden crates and barrels stand out clearly against the stone walls of every world */
const CRATES = {
  city: ['c__box_A', '#ffffff'], grass: ['m__crate_A_big', '#ffffff'], desert: ['d__barrel_large', '#ffffff'], ice: ['m__crate_A_big', '#ffffff'],
  lava: ['m__crate_A_big', '#ff9a70'], ocean: ['d__barrel_large', '#ffffff'], space: ['s__cargo_A', '#e0a8ff'], haunt: ['m__crate_A_big', '#d8b890']
};
CRATES.candy = CRATES.grass;
const unit = new Map();
export function crate(worldId) {
  const c = CRATES[worldId];
  if (!parts || !c || !parts[c[0]]) return null;
  const p = parts[c[0]];
  if (!unit.has(c[0])) unit.set(c[0], p.list[0].geo.clone().translate(0, -p.size.y / 2, 0).scale(1 / p.size.x, 1 / p.size.y, 1 / p.size.z));
  return { geo: unit.get(c[0]), mat: material(p.list[0].map, c[1], p.list[0].color) };
}

let coin = null;
export function coinShape() {
  if (coin || !parts || !parts.d__coin) return coin;
  const p = parts.d__coin, g = p.list[0].geo.clone().translate(0, -p.size.y / 2, 0);
  if (p.size.y < p.size.z) g.rotateX(Math.PI / 2); // stand it up so it can spin
  const d = Math.max(p.size.x, p.size.y, p.size.z); g.scale(0.6 / d, 0.6 / d, 0.6 / d);
  return (coin = { geo: g, mat: new THREE.MeshLambertMaterial({ map: p.list[0].map, emissive: '#6a4a00' }) });
}

/* one model scaled to a height (optionally limited in width), standing on y=0; null until loaded */
export function prop(name, height, tint = '#ffffff', maxW = 0) {
  const p = parts && parts[name];
  if (!p) return null;
  let k = height / p.size.y;
  if (maxW) k = Math.min(k, maxW / Math.max(p.size.x, p.size.z));
  const o = new THREE.Group();
  for (const part of p.list) { const m = new THREE.Mesh(part.geo, material(part.map, tint, part.color)); m.scale.setScalar(k); o.add(m); }
  o.userData.h = p.size.y * k;
  return o;
}

/* average colour of a model (linear), so a grey model can be painted to any world's colour */
function average(part) {
  if (part.avg) return part.avg;
  const out = part.color.clone(), img = part.map && part.map.image;
  if (img) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const data = x.getImageData(0, 0, c.width, c.height).data, uv = part.geo.attributes.uv, one = new THREE.Color(), sum = new THREE.Color(0, 0, 0);
    for (let i = 0; i < uv.count; i++) {
      const u = ((uv.getX(i) % 1) + 1) % 1, v = ((uv.getY(i) % 1) + 1) % 1, o = (Math.min(c.height - 1, v * c.height | 0) * c.width + Math.min(c.width - 1, u * c.width | 0)) * 4;
      sum.add(one.setRGB(data[o] / 255, data[o + 1] / 255, data[o + 2] / 255, THREE.SRGBColorSpace));
    }
    out.multiply(sum.multiplyScalar(1 / uv.count));
  }
  return (part.avg = out);
}
/* colour factor that makes a model look like 'target' */
export function paintFactor(name, target) {
  const p = parts && parts[name], t = new THREE.Color(target);
  if (!p) return t;
  const a = average(p.list[0]);
  return t.setRGB(Math.min(8, t.r / Math.max(0.02, a.r)), Math.min(8, t.g / Math.max(0.02, a.g)), Math.min(8, t.b / Math.max(0.02, a.b)));
}

const units = new Map();
/* a model stretched into a 1 x 1 x 1 box; top: true puts its upper face at y = 0 (floor tiles), otherwise it is centred */
export function tile(name, top) {
  const p = parts && parts[name];
  if (!p) return null;
  const key = name + (top ? '^' : '');
  if (!units.has(key)) units.set(key, p.list[0].geo.clone().translate(0, -p.size.y / (top ? 1 : 2), 0).scale(1 / p.size.x, 1 / p.size.y, 1 / p.size.z));
  return { geo: units.get(key), map: p.list[0].map };
}

const pieces = new Map();
/* a model centred on its own middle, scaled so its longest side is 'size' */
export function piece(name, size) {
  const p = parts && parts[name];
  if (!p) return null;
  const key = name + '|' + size;
  if (!pieces.has(key)) {
    const k = size / Math.max(p.size.x, p.size.y, p.size.z);
    pieces.set(key, { geo: p.list[0].geo.clone().translate(0, -p.size.y / 2, 0).scale(k, k, k), map: p.list[0].map, color: p.list[0].color });
  }
  return pieces.get(key);
}
