/* Screen "juice" that sits above the 3D picture: big kill banners and flying coins. Pure DOM, no game logic. */
import { svg } from './icons.js';

const COMBO = [null, null, ['DOUBLE KILL!', 'c2'], ['TRIPLE KILL!', 'c3'], ['MEGA KILL!', 'c4'], ['UNSTOPPABLE!', 'c5']];

/* one big word in the middle of the screen; a new one replaces the old one */
export function banner(text, cls = 'c2', ms = 1400) {
  let el = document.getElementById('combo');
  if (!el) { el = document.createElement('div'); el.id = 'combo'; (document.getElementById('app') || document.body).appendChild(el); }
  el.innerHTML = ''; const b = document.createElement('b'); b.textContent = text; b.dataset.t = text; el.appendChild(b);
  el.className = ''; void el.offsetWidth; el.className = cls;
  // the winning word sits higher so it never hides the dancing hero
  if (text === 'VICTORY!') el.classList.add('high');
  clearTimeout(el._t); el._t = setTimeout(() => { el.className = ''; el.innerHTML = ''; }, ms);
}
export function combo(n) { const c = COMBO[Math.min(5, n)]; if (c) banner(c[0], c[1]); }
export function clearBanner() { const el = document.getElementById('combo'); if (el) { clearTimeout(el._t); el.className = ''; el.innerHTML = ''; } }

/* coins that arc from one point of the screen into a counter, turning over as they go */
export function coinFly(x, y, target, n = 5, onArrive) {
  if (!target || !document.body.animate) return;
  const r = target.getBoundingClientRect(); if (!r.width) return;
  const tx = r.left + Math.min(r.width / 2, 18), ty = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i'); c.className = 'flycoin'; c.innerHTML = svg('coin'); document.body.appendChild(c);
    const sx = x + (Math.random() - 0.5) * 50, sy = y + (Math.random() - 0.5) * 30, mx = (sx + tx) / 2 + (Math.random() - 0.5) * 120, my = Math.min(sy, ty) - 40 - Math.random() * 60;
    const at = (px, py, s, turn) => ({ transform: 'translate(' + px + 'px,' + py + 'px) scale(' + s + ') rotateY(' + turn + 'deg)' });
    const a = c.animate([at(sx, sy, 0.4, 0), at(mx, my, 1.25, 360), at(tx, ty, 0.7, 720)], { duration: 620 + i * 45, delay: i * 55, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'both' });
    a.onfinish = () => { c.remove(); if (i === n - 1) { if (target.isConnected) target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 260 }); if (onArrive) onArrive(); } };
  }
}
