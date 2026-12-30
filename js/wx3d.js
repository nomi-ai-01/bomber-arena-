/* Effects the 3D renderer adds on top of a world: shaped trail pieces, burnt ground, stronger weather and lightning.
   Everything is real geometry, drawn with instancing so one kind costs one draw call. */
import * as THREE from '../lib/three.module.min.js';

const mulberry = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/* darker sides than faces, baked into the vertices, so flat colours still read as solid shapes */
function shade(g) {
  g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals();
  const n = g.attributes.normal, col = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const v = Math.max(0.45, Math.min(1, 0.55 + 0.45 * Math.abs(n.getZ(i)) + 0.22 * n.getY(i) - 0.08 * n.getX(i))); col.fill(v, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const solid = (shape, depth = 0.45) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -depth / 2); return shade(g); };
const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const ringPts = (n, f) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + Math.PI / 2, r = f(i, a); return [Math.cos(a) * r, Math.sin(a) * r]; });

export function trailShapes() {
  const heart = new THREE.Shape(); heart.moveTo(0, -0.95); heart.bezierCurveTo(-1.35, -0.1, -0.95, 1.05, 0, 0.4); heart.bezierCurveTo(0.95, 1.05, 1.35, -0.1, 0, -0.95);
  const leaf = new THREE.Shape(); leaf.moveTo(0, -1.1); leaf.quadraticCurveTo(-0.95, 0, 0, 1.1); leaf.quadraticCurveTo(0.95, 0, 0, -1.1);
  const note = poly([[-0.1, -0.5], [-0.1, 1], [0.75, 0.65], [0.75, 0.25], [0.18, 0.48], [0.18, -0.75], [-0.3, -1], [-0.75, -0.8], [-0.6, -0.45]]);
  const flame = new THREE.Shape(); flame.moveTo(0, 1.25); flame.bezierCurveTo(0.25, 0.55, 0.85, 0.3, 0.7, -0.3); flame.bezierCurveTo(0.55, -1.05, -0.55, -1.05, -0.7, -0.3); flame.bezierCurveTo(-0.8, 0.2, -0.35, 0.3, -0.3, 0.65); flame.bezierCurveTo(-0.12, 0.45, -0.05, 0.75, 0, 1.25);
  return {
    star: solid(poly(ringPts(10, i => i % 2 ? 0.48 : 1.15))),
    flower: solid(poly(ringPts(30, (i, a) => 0.62 + 0.45 * Math.abs(Math.cos((a - Math.PI / 2) * 2.5))))),
    heart: solid(heart, 0.55),
    leaf: solid(leaf, 0.3),
    note: solid(note, 0.4),
    flame: solid(flame, 0.5),
    bolt: solid(poly([[0.2, 1.2], [-0.65, -0.05], [-0.08, -0.05], [-0.25, -1.2], [0.65, 0.2], [0.06, 0.2]]), 0.4),
    snow: solid(poly(ringPts(12, i => i % 2 ? 0.34 : 1.1)), 0.3),
    bubble: shade(new THREE.IcosahedronGeometry(0.85, 1))
  };
}

/* ---------- burnt ground: a dark blot with cracks, plus a few charred lumps ---------- */
function scorchTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), R = mulberry(7);
  const blot = (cx, cy, r, a) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(30,20,12,' + a + ')'); g.addColorStop(0.6, 'rgba(36,24,14,' + a * 0.6 + ')'); g.addColorStop(1, 'rgba(40,28,16,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  blot(64, 64, 50, 0.6);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R() * 0.5, r = 24 + R() * 14; blot(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 12 + R() * 12, 0.45); }
  for (let i = 0; i < 14; i++) { const a = R() * 6.283, r = R() * 28; x.fillStyle = i % 3 ? 'rgba(14,9,6,.6)' : 'rgba(255,150,50,.75)'; x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + R() * 1.6, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Scorch {
  constructor(parent) {
    const N = this.N = 90, plane = new THREE.PlaneGeometry(1.18, 1.18); plane.rotateX(-Math.PI / 2);
    this.decal = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ map: scorchTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), N);
    this.lump = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#4a3a30', flatShading: true }), N * 3);
    for (const m of [this.decal, this.lump]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; parent.add(m); }
    this.decal.renderOrder = 1; this.o = new THREE.Object3D();
  }
  sync(marks, g, lumps) {
    const o = this.o; let n = 0, k = 0;
    for (const m of marks.values()) {
      if (n >= this.N) break; if (g.grid[m.z][m.x] !== 0) continue;
      const fade = Math.min(1, m.t / 2); // the mark heals by shrinking away
      o.position.set(m.x, 0.045, m.z); o.rotation.set(0, m.r, 0); o.scale.setScalar(0.45 + 0.55 * fade); o.updateMatrix(); this.decal.setMatrixAt(n++, o.matrix);
      if (lumps) for (let i = 0; i < 3; i++) { const a = m.r * 3 + i * 2.2, r = 0.22 + i * 0.07; o.position.set(m.x + Math.cos(a) * r, 0.06, m.z + Math.sin(a) * r); o.rotation.set(a, i, m.r); o.scale.setScalar((0.03 + i * 0.008) * fade); o.updateMatrix(); this.lump.setMatrixAt(k++, o.matrix); }
    }
    this.decal.count = n; this.lump.count = k; this.decal.instanceMatrix.needsUpdate = this.lump.instanceMatrix.needsUpdate = true;
  }
  clear() { this.decal.count = this.lump.count = 0; }
}

/* ---------- the second weather layer of each world, and lightning ---------- */
const WX = {
  grass: { kind: 'petal', n: 36, color: '#ffb3d1', v: [0.5, -0.45, 0.15] },
  candy: { kind: 'petal', n: 44, color: '#ffffff', v: [0.4, -0.5, 0.15] },
  desert: { kind: 'streak', n: 70, color: '#f3d9a4', v: [6.5, -0.15, 0.6], low: true, alpha: 0.65 },
  ice: { kind: 'flake', n: 170, color: '#ffffff', v: [0.9, -1.4, 0.3] },
  lava: { kind: 'ash', n: 80, color: '#6a5a58', v: [0.35, -0.6, 0.1] },
  ocean: { kind: 'rain', n: 230, color: '#eef9ff', v: [1.1, -9, 0.2], alpha: 0.72, splash: true },
  space: { kind: 'meteor', n: 7, color: '#bfe0ff', v: [-7, -4.5, 1.2], alpha: 0.9 },
  haunt: { kind: 'rain', n: 130, color: '#cfeedb', v: [0.5, -7, 0.2], alpha: 0.6, splash: true, storm: true },
  city: { kind: 'rain', n: 260, color: '#e6efff', v: [1.6, -10, 0.3], alpha: 0.72, splash: true, storm: true }
};
function wxGeo(kind) {
  if (kind === 'rain') { const g = new THREE.BoxGeometry(0.03, 0.62, 0.03); g.rotateZ(0.12); return g; }
  if (kind === 'streak') return new THREE.BoxGeometry(0.6, 0.022, 0.03);
  if (kind === 'meteor') { const g = new THREE.ConeGeometry(0.07, 1.5, 6); g.rotateZ(-2.14); return g; } // the point trails behind
  if (kind === 'petal') { const g = new THREE.IcosahedronGeometry(0.085, 0); g.scale(1, 0.22, 0.62); return g; }
  if (kind === 'ash') { const g = new THREE.TetrahedronGeometry(0.08, 0); g.scale(1, 0.4, 1); return g; }
  return new THREE.IcosahedronGeometry(0.065, 0);
}
export class Weather {
  constructor(parent) { this.parent = parent; this.mesh = null; this.bolt = null; this.def = null; this.flash = 0; this.next = 7; this.o = new THREE.Object3D(); this.R = mulberry(23); this.hemi = null; this.thunderIn = 0; this.splashT = 0; }
  /* level: 0 off, 1 half, 2 full */
  setup(world, W, H, level) {
    this.dispose();
    const d = this.def = level ? WX[world] : null; if (!d) return;
    const n = this.n = Math.max(3, Math.round(d.n * (level === 1 ? 0.5 : 1))), R = this.R;
    this.box = { cx: (W - 1) / 2, cz: (H - 1) / 2, hx: W / 2 + 3, hz: H / 2 + 3, h: d.low ? 1.6 : 7 };
    this.mesh = new THREE.InstancedMesh(wxGeo(d.kind), new THREE.MeshBasicMaterial({ color: d.color, transparent: d.alpha != null, opacity: d.alpha == null ? 1 : d.alpha, depthWrite: d.alpha == null }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.parent.add(this.mesh);
    this.pos = new Float32Array(n * 3); this.k = new Float32Array(n);
    const b = this.box;
    for (let i = 0; i < n; i++) { this.pos[i * 3] = b.cx + (R() - 0.5) * b.hx * 2; this.pos[i * 3 + 1] = 0.15 + R() * b.h; this.pos[i * 3 + 2] = b.cz + (R() - 0.5) * b.hz * 2; this.k[i] = 0.7 + R() * 0.6; }
    this.next = 4 + R() * 5;
    this.move(0, 0);
  }
  dispose() {
    this.endFlash();
    for (const m of [this.mesh, this.bolt]) if (m) { this.parent.remove(m); m.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    this.mesh = this.bolt = null; this.def = null; this.thunderIn = 0;
  }
  move(dt, t) {
    const d = this.def, b = this.box, p = this.pos, o = this.o, spin = d.kind === 'petal' || d.kind === 'ash' || d.kind === 'flake';
    for (let i = 0; i < this.n; i++) {
      const k = this.k[i];
      let x = p[i * 3] + d.v[0] * k * dt, y = p[i * 3 + 1] + d.v[1] * k * dt, z = p[i * 3 + 2] + d.v[2] * k * dt;
      if (spin) x += Math.sin(t * 1.3 + i) * 0.006;
      if (y < 0.08) { y += b.h; x = b.cx + (this.R() - 0.5) * b.hx * 2; }
      if (x > b.cx + b.hx) x -= b.hx * 2; if (x < b.cx - b.hx) x += b.hx * 2; if (z > b.cz + b.hz) z -= b.hz * 2; if (z < b.cz - b.hz) z += b.hz * 2;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      o.position.set(x, y, z); if (spin) o.rotation.set(t * 1.6 + i, t * 1.1 + i * 2, i); else o.rotation.set(0, 0, 0); o.scale.setScalar(k); o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /* a jagged bolt made of solid segments, with one side branch */
  makeBolt(x, z) {
    const grp = new THREE.Group(), R = this.R, core = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }), halo = new THREE.MeshBasicMaterial({ color: '#8fb8ff', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const seg = (a, b, w) => { const v = b.clone().sub(a), len = v.length(); for (const [m, s] of [[core, 1], [halo, 3.2]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(w * s * 0.6, w * s, len * 1.04, 5, 1, true), m); c.position.copy(a).addScaledVector(v, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); grp.add(c); } };
    let a = new THREE.Vector3(x + (R() - 0.5) * 2, 6.5, z - 0.5);
    for (let i = 1; i <= 7; i++) {
      const b = new THREE.Vector3(x + (R() - 0.5) * 1.1 * (1 - i / 8), 6.5 - i * 6.5 / 7, z + (R() - 0.5) * 0.5);
      seg(a, b, 0.085 - i * 0.007);
      if (i === 3) seg(b, b.clone().add(new THREE.Vector3((R() < 0.5 ? -1 : 1) * 1.1, -1.3, 0.2)), 0.035);
      a = b;
    }
    return grp;
  }
  endFlash() { if (this.hemi) { this.hemi.light.intensity = this.hemi.base; this.hemi = null; } this.flash = 0; if (this.bolt) this.bolt.visible = false; }
  update(dt, t, fx, light, hooks, at) {
    const d = this.def; if (!d) return;
    this.move(dt, t);
    const b = this.box;
    if (d.splash && fx) { this.splashT += dt; if (this.splashT > 0.09) { this.splashT = 0; for (let i = 0; i < 2; i++) fx.add(this.R() * (b.hx * 2 - 7), this.R() * (b.hz * 2 - 7), 0.07, 3, '#cfe9ff', { sp: 0.7, up: 0.8, life: 0.25, size: 0.55 }); } }
    if (!d.storm) return;
    if (this.thunderIn > 0 && (this.thunderIn -= dt) <= 0 && hooks.thunder) hooks.thunder();
    if (this.flash > 0) {
      this.flash -= dt;
      const on = this.flash > 0.26 || (this.flash > 0.06 && this.flash < 0.17); // two quick flickers
      if (this.bolt) this.bolt.visible = on;
      if (this.hemi) this.hemi.light.intensity = this.hemi.base * (on ? 2.2 : 1);
      if (this.flash <= 0) this.endFlash();
      return;
    }
    if ((this.next -= dt) > 0) return;
    this.next = 7 + this.R() * 9; this.flash = 0.36; this.thunderIn = 0.45;
    if (this.bolt) { this.parent.remove(this.bolt); this.bolt.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    const side = this.R() < 0.5 ? -1 : 1;
    const lx = at ? at.x : b.cx, lz = at ? at.z : b.cz;
    this.bolt = this.makeBolt(lx + side * (1.2 + this.R() * 1.8), Math.max(-1, lz - 4.5)); this.parent.add(this.bolt);
    this.hemi = { light, base: light.intensity };
    if (hooks.bolt) hooks.bolt();
  }
}
