/* Custom levels: data format, validation, share codes. Pure functions (no DOM). */
import { DIRS, WORLDS } from './config.js';
import { WALL, BRICK } from './stages.js';

export const LW = 13, LH = 11;
export const FOES = ['chaser', 'trapper', 'coward', 'bomber', 'flyer', 'charger']; // cell chars '1'..'6'
const GIMS = { i: 'ice', s: 'sand', p: 'poison', l: 'lava' };
export const CHARS = '.#bcispl P123456'.replace(' ', '');
const MAX_FOES = 6;

export const isEdge = (x, y) => x === 0 || y === 0 || x === LW - 1 || y === LH - 1;
export function blankLevel() {
  const g = [];
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) g.push(isEdge(x, y) || (x % 2 === 0 && y % 2 === 0) ? '#' : '.');
  g[LW + 1] = 'P'; g[(LH - 2) * LW + LW - 2] = '1';
  for (const [x, y] of [[4, 1], [3, 2], [5, 3], [6, 5], [7, 3], [8, 7], [9, 6], [3, 7], [5, 9], [9, 2]]) g[y * LW + x] = 'b';
  return { n: 'My level', world: 0, m: 'clear', r: g.join('') };
}

/* makes any input safe: fixed size, known characters only, closed border, one spawn at most */
export function sanitize(o) {
  if (!o || typeof o.r !== 'string' || o.r.length !== LW * LH) return null;
  let spawn = false, foes = 0;
  const r = [...o.r].map((c, i) => {
    if (isEdge(i % LW, (i / LW) | 0)) return '#';
    if (!CHARS.includes(c)) return '.';
    if (c === 'P') { if (spawn) return '.'; spawn = true; }
    if (c >= '1' && c <= '6' && ++foes > MAX_FOES) return '.';
    return c;
  }).join('');
  const n = String(o.n || '').replace(/[^\w .\-]/g, '').trim().slice(0, 20) || 'My level';
  const world = Math.min(WORLDS.length - 1, Math.max(0, o.world | 0));
  return { n, world, m: o.m === 'coins' ? 'coins' : 'clear', r };
}

/* returns '' when playable, otherwise the i18n key of the problem */
export function problem(L) {
  const p = L.r.indexOf('P'); if (p < 0) return 'edNoSpawn';
  const foes = [...L.r].map((c, i) => [c, i]).filter(([c]) => c >= '1' && c <= '6');
  if (L.m === 'clear' && !foes.length) return 'edNoFoe';
  if (L.m === 'coins' && !L.r.includes('c')) return 'edNoCoin';
  const seen = new Set([p]), q = [p];
  for (let k = 0; k < q.length; k++) for (const [dx, dy] of DIRS) {
    const i = q[k] + dx + dy * LW;
    if (!seen.has(i) && L.r[i] !== '#') { seen.add(i); q.push(i); }
  }
  if ([...L.r].some((c, i) => c === 'c' && !seen.has(i))) return 'edBlocked';
  if (foes.some(([c, i]) => c !== '5' && !seen.has(i))) return 'edBlocked';
  if (foes.some(([, i]) => Math.abs(i % LW - p % LW) + Math.abs(((i / LW) | 0) - ((p / LW) | 0)) < 4)) return 'edTooClose';
  return '';
}

/* same shape as buildStage() plus the list of enemies */
export function toLayout(L) {
  const grid = [], gim = [], coinCells = [], foes = [], open = [];
  const p = Math.max(0, L.r.indexOf('P')), spawn = [p % LW, (p / LW) | 0];
  for (let y = 0; y < LH; y++) {
    grid.push(new Array(LW).fill(0)); gim.push(new Array(LW).fill(null));
    for (let x = 0; x < LW; x++) {
      const c = L.r[y * LW + x];
      if (c === '#') grid[y][x] = WALL;
      else if (c === 'b') grid[y][x] = BRICK;
      else if (c === 'c') coinCells.push([x, y]);
      else if (GIMS[c]) gim[y][x] = c === 'l' ? { t: 'lava', ph: ((x + y) % 3) * 1.3 } : { t: GIMS[c] };
      else if (c >= '1' && c <= '6') foes.push({ type: FOES[+c - 1], sp: [x, y] });
      if (c === 'b' || c === '.') open.push({ x, y, brick: c === 'b', d: Math.abs(x - spawn[0]) + Math.abs(y - spawn[1]) });
    }
  }
  // the exit hides under the brick farthest from the start (or appears on a far free tile)
  const far = list => list.sort((a, b) => b.d - a.d)[0];
  const door = L.m === 'clear' ? far(open.filter(o => o.brick)) || far(open) : null;
  return { w: LW, h: LH, grid, gim, coinCells, foes, spawns: [spawn, spawn, spawn, spawn], door: door ? { x: door.x, y: door.y } : null, core: null };
}

export function encode(L) { return 'BA1.' + btoa(JSON.stringify(L)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function decode(code) {
  try {
    const m = String(code).match(/BA1\.([A-Za-z0-9_\-]{20,2000})/); if (!m) return null;
    return sanitize(JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))));
  } catch (e) { return null; }
}
