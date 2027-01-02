/* Range preview, time-attack ghost, boss phase roar, button layout editor */
import * as THREE from 'three';
import { getLang } from './i18n.js';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } } };
let g = null, grp, tiles, ghost, rec, best, saved, ac;
function roar(muted) { // synthesized, so it is our own sound
  if (muted) return;
  try {
    ac = ac || new AudioContext(); ac.resume();
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.9);
    v.gain.setValueAtTime(0.25, t); v.gain.exponentialRampToValueAtTime(0.001, t + 1);
    o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + 1);
  } catch (e) { /* no audio */ }
}
function setup(main) {
  g = main.g; grp = new THREE.Group(); rec = []; saved = false;
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const geo = new THREE.PlaneGeometry(0.82, 0.82).rotateX(-Math.PI / 2), m = mat(0x35e8ff, 0.5);
  tiles = Array.from({ length: 48 }, () => { const t = new THREE.Mesh(geo, m); t.visible = false; grp.add(t); return t; });
  ghost = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), mat(0xbfe9ff, 0.45)), ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 24).rotateX(Math.PI / 2), mat(0x35e8ff, 0.8));
  body.position.y = 0.45; ring.position.y = 0.08; ghost.add(body, ring); ghost.visible = false; grp.add(ghost);
  if (g.world.id === 'candy') decorate(main.R, grp, g.W, g.H);
  best = main.run && main.run.mode === 'timeattack' ? store.get('ba-ghost-' + g.cfg.stage) : null;
}
/* cupcakes and candy arches standing around the candy arena */
function decorate(R, into, W, H) {
  const place = (name, size, spots) => R.loadModel(name).then(m => {
    if (!m) return;
    const box = new THREE.Box3().setFromObject(m.scene), k = size / Math.max(...box.getSize(new THREE.Vector3()).toArray());
    for (const [x, z, turn] of spots) { const o = m.scene.clone(true); o.scale.setScalar(k); o.position.set(x, -0.45 - box.min.y * k, z); o.rotation.y = turn; into.add(o); }
  });
  place('LollyTree', 2.4, [[-2, -1.5, 0], [W + 1, -1.5, 0], [-2, H + 0.5, 0], [W + 1, H + 0.5, 0]]);
  place('CandyArch', 3, [[(W - 1) / 2, -2.2, 0], [(W - 1) / 2, H + 1.8, 0]]);
  place('Cupcake', 1.5, [[1, -1.8, 0.3], [W - 2, -1.8, -0.3], [-1.8, H / 3, 0.6], [-1.8, H * 0.8, 0.9], [W + 0.8, H / 3, -0.6], [W + 0.8, H * 0.8, -0.9]]);
}
export function tick(main, muted) {
  if (edit && main.state !== 'pause') stopEdit();
  if (!main.g || !main.R || !main.R.gameG) return; // the flat (no-WebGL) renderer has no 3D scene to add to
  if (main.g !== g) setup(main);
  if (grp.parent !== main.R.gameG) main.R.gameG.add(grp);
  if (g.phaseUp) { g.phaseUp = false; roar(muted); }
  const p = g.ps.find(q => q.human === 0), live = main.state === 'play' && p && p.alive;
  const cells = live ? g.cellsOf({ x: p.cx, y: p.cy, r: p.range, pierce: p.pierce > 0 }) : [];
  tiles.forEach((t, i) => { t.visible = i < cells.length; if (t.visible) t.position.set(cells[i][0], 0.045, cells[i][1]); });
  if (!main.run || main.run.mode !== 'timeattack' || !p) return;
  if (live && (!rec.length || g.time - rec[rec.length - 1][0] >= 0.1)) { const [x, y] = g.pos(p); rec.push([+g.time.toFixed(2), +x.toFixed(2), +y.toFixed(2)]); }
  const at = best && best.path.find(s => s[0] >= g.time);
  ghost.visible = !!(live && at); if (ghost.visible) ghost.position.set(at[1], Math.sin(g.time * 6) * 0.05, at[2]);
  if (g.done && g.result === 'win' && !saved) { saved = true; if (!best || g.time < best.time) store.set('ba-ghost-' + g.cfg.stage, { time: g.time, path: rec }); }
}

/* ---------- button layout editor ---------- */
const IDS = ['dpad', 'bombBtn'];
let edit = null;
/* the hero power buttons sit around the bomb button, so they travel with it */
const group = el => el.id === 'bombBtn' ? [el, ...['sk00', 'sk01'].map(i => document.getElementById(i)).filter(Boolean)] : [el];
function apply() {
  const all = store.get('ba-layout') || {};
  for (const id of IDS) { const el = document.getElementById(id), o = all[id]; const move = o ? (o[0] * innerWidth) + 'px ' + (o[1] * innerHeight) + 'px' : ''; for (const e of group(el)) e.style.translate = move; }
}
function stopEdit() {
  edit.abort.abort(); edit.bar.remove(); edit = null;
  const touch = document.getElementById('touch'); touch.style.zIndex = ''; touch.hidden = true;
  document.getElementById('screens').style.visibility = '';
}
function startEdit() {
  const touch = document.getElementById('touch'), abort = new AbortController(), bar = document.createElement('div');
  document.getElementById('screens').style.visibility = 'hidden'; touch.hidden = false; touch.style.zIndex = 90;
  bar.style.cssText = 'position:fixed;z-index:95;top:30%;left:0;right:0;text-align:center';
  bar.innerHTML = '<p style="color:#fff">' + (getLang() === 'rm' ? 'D-pad aur bomb button ko kheench kar hilayein' : 'Drag the D-pad and bomb button') + '</p><button class="btn pri" id="proDone">' + (getLang() === 'rm' ? 'Ho gaya' : 'Done') + '</button> <button class="btn" id="proReset">Reset</button>';
  document.body.appendChild(bar); edit = { abort, bar };
  let drag = null;
  const on = (ev, fn) => addEventListener(ev, fn, { capture: true, signal: abort.signal });
  on('pointerdown', e => {
    const el = e.target.closest('#dpad, #bombBtn'); if (!el) return;
    e.stopPropagation(); e.preventDefault();
    const boxes = group(el).map(x => x.getBoundingClientRect()).filter(b => b.width);
    const r = { left: Math.min(...boxes.map(b => b.left)), top: Math.min(...boxes.map(b => b.top)), right: Math.max(...boxes.map(b => b.right)), bottom: Math.max(...boxes.map(b => b.bottom)) }, o = (store.get('ba-layout') || {})[el.id] || [0, 0];
    drag = { el, x: e.clientX, y: e.clientY, o, r };
  });
  on('pointermove', e => {
    if (!drag) return;
    const { r, o } = drag, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const dx = clamp(e.clientX - drag.x, -r.left, innerWidth - r.right), dy = clamp(e.clientY - drag.y, -r.top, innerHeight - r.bottom);
    const all = store.get('ba-layout') || {}; all[drag.el.id] = [o[0] + dx / innerWidth, o[1] + dy / innerHeight]; store.set('ba-layout', all); apply();
  });
  on('pointerup', () => { drag = null; }); on('pointercancel', () => { drag = null; });
}
addEventListener('click', e => {
  const id = e.target.closest && e.target.closest('button') && e.target.closest('button').id;
  if (id === 'proEdit' && !edit) startEdit();
  else if (id === 'proDone' && edit) stopEdit();
  else if (id === 'proReset') { store.set('ba-layout', {}); apply(); }
});
addEventListener('resize', apply); apply();
