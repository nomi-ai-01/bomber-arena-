/* Visual effect state shared by both renderers: particles, floating texts, shockwave rings. Pure data + simulation. */
import { ITEMS, HEROES, TRAILS } from './config.js';

const TRAIL_BY_MODEL = new Map(HEROES.map(h => [h.model, TRAILS[h.id]]));
const SCORCH_LIFE = 7;

export class FX {
  constructor() { this.parts = []; this.texts = []; this.rings = []; this.scorch = new Map(); this.shake = 0; this.density = 1; this.calm = false; this.theme = { brick: '#c4673a' }; }
  clear() { this.parts.length = 0; this.texts.length = 0; this.rings.length = 0; this.scorch.clear(); this.shake = 0; this.clock = 0; this.partyT = 0; }
  add(x, z, y, n, c, o = {}) {
    n = Math.max(0, Math.round(n * this.density));
    for (let i = 0; i < n && this.parts.length < 600; i++) {
      const a = Math.random() * 6.283, sp = (o.sp || 2.2) * (0.35 + Math.random());
      this.parts.push({ wx: x + (Math.random() - 0.5) * (o.spread || 0.2), wy: y, wz: z + (Math.random() - 0.5) * (o.spread || 0.2), ux: Math.cos(a) * sp, uz: Math.sin(a) * sp, uy: (o.up == null ? 2.2 : o.up) * (0.4 + Math.random()), g: o.g == null ? 9 : o.g, t: (o.life || 0.7) * (0.6 + Math.random() * 0.6), m: o.life || 0.7, c, s: o.size || 1, sh: o.shape });
    }
  }
  text(x, z, s, c, y = 0.9) { if (this.texts.length < 24) this.texts.push({ wx: x, wy: y, wz: z, s, c: c || '#fff', t: s.length > 12 ? 1.6 : 1, m: s.length > 12 ? 1.6 : 1 }); }
  ring(x, z, c, r1 = 2, life = 0.5) { if (this.rings.length < 12) this.rings.push({ x, z, c, r1, t: life, m: life }); }
  handle(e, g) {
    switch (e.k) {
      case 'place': this.add(e.x, e.y, 0.1, 4, '#c8b89a', { sp: 0.8, up: 0.8, life: 0.4 }); break;
      case 'explode': this.add(e.x, e.y, 0.5, 16, '#ffae3a', { sp: 3.4, up: 2.6, life: 0.7 }); this.add(e.x, e.y, 0.5, 8, '#fff2a0', { sp: 2, up: 2, life: 0.5 }); this.add(e.x, e.y, 0.6, 6, '#666a78', { sp: 1, up: 1.4, g: -1, life: 1.1, size: 1.6 }); this.ring(e.x, e.y, '#ffb347', e.r + 0.6); this.shake = Math.max(this.shake, this.calm ? 0 : 0.22); break;
      case 'brick': this.add(e.x, e.y, 0.5, 9, this.theme.brick, { sp: 2.4, up: 3, life: 0.9, size: 1.5 }); this.add(e.x, e.y, 0.5, 4, '#d9cbb0', { sp: 1, up: 1, g: -1, life: 0.8 }); break;
      case 'kill': this.add(e.x, e.y, 0.6, e.boss ? 40 : 20, e.c || '#fff', { sp: 4, up: 3.5, life: 1.0, size: 1.4 }); this.ring(e.x, e.y, e.c || '#fff', e.boss ? 4 : 2.2, 0.7); this.shake = Math.max(this.shake, this.calm ? 0 : e.boss ? 0.5 : 0.3); break;
      case 'item': this.add(e.x, e.y, 0.5, 10, (ITEMS[e.it] || { color: '#fff' }).color, { sp: 2, up: 3, life: 0.7 }); this.ring(e.x, e.y, '#ffffff', 1.1, 0.35); break;
      case 'shield': this.add(e.x, e.y, 0.6, 12, '#c9a0ff', { sp: 3, up: 2, life: 0.6 }); this.ring(e.x, e.y, '#c9a0ff', 1.6, 0.45); break;
      case 'bosshit': this.add(e.x, e.y, 0.9, 16, '#ff8a8a', { sp: 3, up: 3, life: 0.7 }); this.shake = Math.max(this.shake, this.calm ? 0 : 0.3); break;
      case 'tele_in': case 'tele_out': this.add(e.x, e.y, 0.5, 14, '#d27aff', { sp: 1.6, up: 4, g: 2, life: 0.8 }); this.ring(e.x, e.y, '#d27aff', 1.4, 0.5); break;
      case 'spawn': this.add(e.x, e.y, 0.5, 10, e.c || '#fff', { sp: 2, up: 3, life: 0.7 }); this.ring(e.x, e.y, e.c || '#fff', 1.5, 0.5); break;
      case 'door': this.add(e.x, e.y, 0.5, 18, '#7dffb0', { sp: 2.5, up: 4, life: 1 }); this.ring(e.x, e.y, '#7dffb0', 2, 0.7); break;
      case 'shrink': this.add(e.x, e.y, 0.3, 4, '#a9a0b8', { sp: 1, up: 1.5, life: 0.5 }); break;
      case 'freeze': this.ring(e.x, e.y, '#9fe8ff', 8, 0.8); this.add(e.x, e.y, 0.8, 24, '#bdf0ff', { sp: 5, up: 2, life: 0.9 }); break;
      case 'rain': this.ring(e.x, e.y, '#5ad0ff', 3, 0.6); break;
      case 'beam': this.shake = Math.max(this.shake, this.calm ? 0 : 0.35); break;
      case 'lob': { const c = e.boss ? '#c46bff' : '#ffb347'; this.ring(e.tx, e.ty, c, 1.1, 0.9); this.add(e.x, e.y, 0.9, 6, c, { sp: 1.4, up: 3, life: 0.45 }); break; }
      case 'boss_attack': this.ring(e.x, e.y, '#ff5d73', 3, 0.7); break;
      case 'core': this.add(e.x, e.y, 0.8, 12, '#ff8a8a', { sp: 2.5, up: 3, life: 0.6 }); break;
      case 'kick': this.add(e.x, e.y, 0.2, 5, '#fff', { sp: 1.5, up: 1, life: 0.3 }); break;
      case 'dash': case 'dizzy': this.add(e.x, e.y, 0.9, 6, '#ffe27a', { sp: 1.4, up: 2, life: 0.6 }); break;
      case 'note': this.text(e.x, e.y, e.s, e.c); break;
      case 'win': this.shake = 0; this.confetti(g); break;
      case 'wave': for (const q of g.humans()) this.ring(q.cx, q.cy, '#ffd23d', 3.5, 0.8); break;
      case 'alarm': for (const q of g.humans()) this.ring(q.cx, q.cy, '#ff5d73', 2.4, 0.7); break;
      case 'gate': if (e.x !== undefined) this.add(e.x, e.y, 0.2, 6, '#c9c2d8', { sp: 1.2, up: 1.6, life: 0.5 }); break;
      default: break;
    }
    void g;
  }
  confetti(g) {
    const colors = ['#ff5d73', '#ffd23d', '#4ade80', '#5ad0ff', '#c46bff'];
    for (const q of g.humans()) for (const c of colors) this.add(q.cx, q.cy, 1.2, 12, c, { sp: 3.2, up: 4.5, g: 5, life: 1.6, size: 1.3 });
  }
  /* small effects that come from what is happening rather than from one event: footsteps, charges, sliding bombs, protection, ice */
  ambient(g, dt) {
    // wherever fire is burning the ground stays black for a while
    for (const f of g.flames) { const k = f.x + f.y * 100, m = this.scorch.get(k); if (m) m.t = SCORCH_LIFE; else if (this.scorch.size < 90) this.scorch.set(k, { x: f.x, z: f.y, t: SCORCH_LIFE, r: ((f.x * 7 + f.y * 13) % 12) / 12 * 6.283 }); }
    this.clock = (this.clock || 0) + dt;
    if (this.clock < 0.11 || this.calm) return;
    this.clock = 0;
    for (const p of g.ps) {
      if (!p.alive) continue;
      const [x, y] = g.pos(p);
      if (p.mv && !p.flying && !p.hover) this.add(x, y, 0.08, p.rush ? 5 : 1, p.rush ? '#e8d3a0' : '#d8d2bc', { sp: p.rush ? 1.6 : 0.5, up: 0.7, g: 1, life: 0.35, spread: 0.25 });
      if (p.human >= 0 && p.mv) this.trail(p.model, x, y);
      if (p.frozen > 0) this.add(x, y, 0.9, 1, '#d8f6ff', { sp: 0.5, up: 0.4, g: 1.5, life: 0.6, spread: 0.5 });
      if (p.human >= 0 && p.inv > 0.2) this.add(x, y, 0.5, 1, '#fff2a0', { sp: 0.8, up: 1.4, g: 0, life: 0.45, spread: 0.45 });
    }
    for (const b of g.bombs) if (b.sl !== undefined) this.add(b.x, b.y, 0.15, 3, '#ffd23d', { sp: 1, up: 0.8, life: 0.35 });
  }
  /* one puff of a hero's own trail, behind the feet and up to shoulder height */
  trail(model, x, z) {
    const tr = TRAIL_BY_MODEL.get(model); if (!tr) return;
    const [shape, a, b, up] = tr; this.flip = !this.flip;
    this.add(x, z, 0.2 + Math.random() * 0.45, 1, this.flip ? a : b, { shape, sp: 0.35, up: up ? 1.1 : 0.5, g: up ? -0.001 : 1.2, life: 0.85, size: 2.5, spread: 0.35 });
  }
  /* while the winner dances, confetti keeps coming */
  party(g, dt) {
    if (this.calm) return;
    this.partyT = (this.partyT || 0) + dt; if (this.partyT < 0.55) return; this.partyT = 0;
    const colors = ['#ff5d73', '#ffd23d', '#4ade80', '#5ad0ff', '#c46bff'];
    for (const q of g.humans()) if (q.alive) for (const c of colors) this.add(q.cx, q.cy, 2.2, 3, c, { sp: 2.6, up: 1.2, g: 3.5, life: 1.5, size: 1.2, shape: 'star' });
  }
  update(dt) {
    for (const [k, m] of this.scorch) if ((m.t -= dt) <= 0) this.scorch.delete(k);
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t -= dt;
      if (p.t <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
      p.wx += p.ux * dt; p.wz += p.uz * dt; p.wy += p.uy * dt; p.uy -= p.g * dt;
      if (p.wy < 0.04) { p.wy = 0.04; p.uy *= -0.3; p.ux *= 0.7; p.uz *= 0.7; }
    }
    for (const t of this.texts) { t.t -= dt; t.wy += 0.7 * dt; }
    this.texts = this.texts.filter(t => t.t > 0);
    for (const r of this.rings) r.t -= dt;
    this.rings = this.rings.filter(r => r.t > 0);
    this.shake = Math.max(0, this.shake - dt * 1.4);
  }
}
