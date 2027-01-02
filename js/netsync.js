/* Online matches: the host runs the real engine; the other phones hold a copy of the same arena (same seed) and
   are updated from small snapshots. Nothing here talks to the network or the screen. */
const TIMERS = ['deathT', 'inv', 'sh', 'frozen', 'stun', 'hp', 'hpMax', 'maxB', 'range', 'spd', 'kick', 'remote', 'pierce', 'ghost', 'magnet', 'slow', 'rev', 'shortf', 'throwT', 'lineT', 'haste', 'kickT', 'mega', 'cd0', 'cd1', 'rush', 'slide', 'lock', 'warp'];
const META = ['human', 'type', 'name', 'model', 'color', 'tint', 'scale', 'hover', 'flying', 'ai', 'hero'];
const r2 = v => Math.round(v * 100) / 100;
const num = v => typeof v === 'boolean' ? (v ? 1 : 0) : r2(v || 0);

export function newSender(g) { return { base: g.nextId, grid: '', items: '', gim: '', n: 0 }; }

export function snapshot(g, mem, events) {
  const s = { n: ++mem.n, time: r2(g.time), sc: g.score, res: g.result, why: g.reason, win: g.winner == null ? -1 : g.winner, coins: g.coinPickCount || 0, wave: g.wave, sh: g.shrinkIdx, door: g.door.shown ? 1 : 0, ev: events };
  s.ps = g.ps.map(p => {
    const m = p.mv, a = [p.id, p.cx, p.cy, m ? m.x : -1, m ? m.y : -1, m ? r2(m.t) : 0, m ? r2(g.speedOf(p) * m.f) : 0, p.dir, p.alive ? 1 : 0, TIMERS.map(k => num(p[k]))];
    if (p.id >= mem.base) { const meta = {}; for (const k of META) meta[k] = p[k]; meta.boss = !!p.boss; meta.etype = p.etype ? p.type : null; a.push(meta); } // spawned during the match
    return a;
  });
  s.bombs = g.bombs.map(b => [b.id, b.x, b.y, r2(b.t), b.r, b.o ? b.o.id : 0, b.remote ? 1 : 0, b.pierce ? 1 : 0, b.hop ? [b.hop.x, b.hop.y, r2(b.hop.t), b.hop.d] : 0]);
  s.fl = g.flames.map(f => [f.x, f.y, r2(f.t)]);
  s.tg = g.telegraphs.map(t => ({ c: t.cells, t: r2(t.t), k: t.kind }));
  if (g.core) s.core = g.core.hp;
  if (g.decoy) s.decoy = [g.decoy.cx, g.decoy.cy, g.decoy.model, r2(g.decoy.t)];
  // the arena itself is only sent when it changed, plus now and then as a safety net
  const all = mem.n % 30 === 1;
  const grid = g.grid.map(r => r.join('')).join('|'), items = [];
  for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) if (g.items[y][x]) items.push([x, y, g.items[y][x]]);
  const it = JSON.stringify(items);
  if (all || grid !== mem.grid) { mem.grid = grid; s.grid = grid; }
  if (all || it !== mem.items) { mem.items = it; s.items = items; }
  return s;
}

/* apply a snapshot to the copy. enemyTypes is ENEMY_TYPES from the config (for enemies spawned mid-match) */
export function applySnapshot(g, s, enemyTypes) {
  if (s.n <= (g.netN || 0)) return false;
  g.netN = s.n;
  Object.assign(g, { time: s.time, score: s.sc, reason: s.why, coinPickCount: s.coins, wave: s.wave, shrinkIdx: s.sh });
  g.winner = s.win < 0 ? null : s.win;
  if (s.res && !g.result) { g.result = s.res; g.endT = 1.3; }
  g.door.shown = !!s.door;
  if (s.grid) s.grid.split('|').forEach((row, y) => { for (let x = 0; x < row.length; x++) { const v = +row[x]; g.grid[y][x] = v; if (v === 3) g.gim[y][x] = null; /* closed by the shrinking arena */ } });
  if (s.items) { for (const r of g.items) r.fill(null); for (const [x, y, k] of s.items) g.items[y][x] = k; }
  const byId = new Map(g.ps.map(p => [p.id, p])), list = [];
  for (const a of s.ps) {
    const [id, cx, cy, mx, my, mt, v, dir, alive, t, meta] = a;
    let p = byId.get(id);
    if (!p) {
      if (!meta) continue;
      p = { id, i: 0, imm: new Set(), deathT: 0, ...meta, boss: null, etype: meta.etype ? enemyTypes[meta.etype] : null };
      if (meta.boss) p.boss = {};
    }
    const mine = g.own != null && p.human === g.own, warp = p.warp || 0, slide = p.slide;
    let keep = mine && !!alive && p.alive && t[TIMERS.indexOf('warp')] === warp;
    if (keep) { // our hero is ahead of the host; only give way if we stand still and still disagree
      if (!p.mv && mx < 0 && (p.cx !== cx || p.cy !== cy)) { p.off = p.off || s.time; if (s.time - p.off > 1.5) keep = false; }
      else p.off = 0;
    }
    p.alive = !!alive; p.netV = v;
    if (!keep) { p.cx = cx; p.cy = cy; p.dir = dir; p.off = 0; p.mv = mx >= 0 ? { x: mx, y: my, t: mt, f: 1 } : null; }
    TIMERS.forEach((k, i) => { p[k] = t[i]; });
    if (keep) p.slide = slide;
    p.kick = !!p.kick; p.rush = !!p.rush; p.slide = !!p.slide;
    list.push(p);
  }
  g.ps.length = 0; g.ps.push(...list);
  const bombs = new Map(g.bombs.map(b => [b.id, b]));
  g.bombs = s.bombs.map(([id, x, y, t, r, o, remote, pierce, hop]) => Object.assign(bombs.get(id) || { id }, { x, y, t, r, o: g.ps.find(p => p.id === o), remote: !!remote, pierce: !!pierce, hop: hop ? { x: hop[0], y: hop[1], t: hop[2], d: hop[3] } : null }));
  const fl = new Map(g.flames.map(f => [f.x + ',' + f.y, f]));
  g.flames = s.fl.map(([x, y, t]) => Object.assign(fl.get(x + ',' + y) || { x, y }, { t }));
  g.telegraphs = s.tg.map(t => ({ cells: t.c, t: t.t, kind: t.k }));
  if (g.core && s.core != null) g.core.hp = s.core;
  g.decoy = s.decoy ? Object.assign(g.decoy || {}, { cx: s.decoy[0], cy: s.decoy[1], model: s.decoy[2], t: s.decoy[3] }) : null;
  if (s.ev) g.events.push(...s.ev);
  return true;
}

/* between two snapshots: keep things moving so the picture stays smooth */
export function predict(g, dt) {
  g.an += dt; g.time += dt;
  for (const p of g.ps) {
    if (!p.alive) { p.deathT += dt; continue; }
    if (g.own != null && p.human === g.own) { g.localStep(p, dt); continue; }
    if (!p.mv) continue;
    p.mv.t += dt * (p.netV || 0);
    if (p.mv.t >= 1) { p.cx = p.mv.x; p.cy = p.mv.y; p.mv.t = 1; }
  }
  for (const b of g.bombs) { if (!b.remote) b.t = Math.max(0.01, b.t - dt); if (b.hop) b.hop.t = Math.max(0, b.hop.t - dt); }
  for (const f of g.flames) f.t = Math.max(0.01, f.t - dt);
  if (g.endT > 0) { g.endT -= dt; if (g.endT <= 0) { g.endT = 0; g.done = true; } }
  g.refreshHazards();
}
