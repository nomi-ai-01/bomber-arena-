// every hero power does what its button says
import { Game } from '../js/engine.js';
import { HEROES, SKILLS } from '../js/config.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const mk = id => {
  const hero = HEROES.find(h => h.id === id);
  const g = new Game({ mode: 'campaign', stage: 0, heroes: [{ hero }], salt: 1, diff: 1 });
  g.tutorial = false; const p = g.ps[0]; p.cd0 = p.cd1 = 0;
  for (let y = 1; y < g.H - 1; y++) for (let x = 1; x < g.W - 1; x++) if (g.grid[y][x] === 2) g.grid[y][x] = 0;
  return [g, p];
};
for (const h of HEROES) ok(h.skills.length >= 1 && h.skills.length <= 2 && h.skills.every(s => SKILLS[s]), h.id + ' has powers');
for (const id of Object.keys(SKILLS)) {
  const h = HEROES.find(x => x.skills.includes(id)); ok(h, id + ' belongs to a hero'); if (!h) continue;
  const [g, p] = mk(h.id), k = h.skills.indexOf(id); 
  p.dir = 1; const before = { x: p.cx, y: p.cy, sh: p.sh };
  g.skillReq.push([0, k]); g.update(0.016);
  ok(p['cd' + k] > SKILLS[id].cd - 0.1, id + ' starts its cooldown');
  ok(g.events.some(e => e.k === 'power' && e.id === id), id + ' tells the screen');
  const did = { dash: () => p.haste > 2, shield: () => p.sh === before.sh + 1, freeze: () => g.enemies().every(e => e.frozen > 0), remote: () => p.remote > 7, kick: () => p.kickT > 11, leap: () => p.cx !== before.x || p.cy !== before.y,
    ghost: () => p.ghost > 3, pierce: () => p.pierce > 7, mega: () => p.mega === 1, throw: () => p.throwT > 11, line: () => p.lineT > 9, magnet: () => p.magnet > 9, decoy: () => !!g.decoy, rain: () => g.bombs.length > 0 }[id];
  ok(did(), id + ' works');
  const cd = p['cd' + k]; g.skillReq.push([0, k]); g.update(0.016); ok(p['cd' + k] < cd, id + ' cannot be used while cooling down');
  for (let i = 0; i < 50 * 47; i++) { p.inv = 9; g.result = ''; g.update(0.02); }
  ok(p['cd' + k] === 0, id + ' is ready again');
}
{ // mega bomb reaches further, once
  const [g, p] = mk('dino'); g.useSkill(p, 0); g.placeBomb(p); ok(g.bombs[0].r === p.range + 3, 'mega range'); g.bombs = []; g.placeBomb(p); ok(g.bombs[0].r === p.range, 'only one mega bomb');
}
{ // a hero's own rain never hurts him
  const [g, p] = mk('armabee'); g.ps.length = 1; g.useSkill(p, 1);
  for (let i = 0; i < 200; i++) { for (const b of g.bombs) { b.x = p.cx; b.y = p.cy; } g.update(0.02); }
  ok(p.alive, 'rain is safe for its owner');
}
console.log('PASS', pass, 'FAIL', fail);
