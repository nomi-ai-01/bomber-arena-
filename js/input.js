/* Unified input: keyboard, gamepad and touch (joystick / d-pad / swipe). Produces held[] direction stacks and bomb requests. */
export const input = {
  held: [[], []], bomb: [0, 0], skill: [[0, 0], [0, 0]], coop: false, mode: 'joy', onAction: null, enabled: true, touchOn: false,
  onPress: null, onCam: null,
  press(pi, d) { if (this.onPress) this.onPress(pi, d); const h = this.held[pi]; const i = h.indexOf(d); if (i >= 0) h.splice(i, 1); h.push(d); },
  release(pi, d) { const h = this.held[pi]; const i = h.indexOf(d); if (i >= 0) h.splice(i, 1); },
  clearDirs() { this.held[0].length = 0; this.held[1].length = 0; this.sources = {}; down.clear(); for (const f of this.resets) f(); },
  resets: [],
  clear() { this.clearDirs(); this.bomb[0] = this.bomb[1] = 0; for (const s of this.skill) s[0] = s[1] = 0; },
  act(a) { if (this.onAction) this.onAction(a); }
};

const KEYMAP = { KeyW: [0, 0], KeyS: [0, 2], KeyA: [0, 3], KeyD: [0, 1], ArrowUp: [0, 0], ArrowDown: [0, 2], ArrowLeft: [0, 3], ArrowRight: [0, 1] };
const KEYMAP_COOP = { ...KEYMAP, ArrowUp: [1, 0], ArrowDown: [1, 2], ArrowLeft: [1, 3], ArrowRight: [1, 1] };
const down = new Map(); // physical key -> [player, direction] it pressed

export function initInput() {
  input.sources = {};
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) && input.enabled) e.preventDefault();
    if (e.repeat) return;
    if (k === 'Escape' || k === 'p') { input.act('pause'); return; }
    if (k === 'm') { input.act('mute'); return; }
    if (k === 'c') { input.act('camera'); return; }
    if (k === 'f') { input.act('fullscreen'); return; }
    if (k === '+' || k === '=') { input.act('zoomIn'); return; }
    if (k === '-') { input.act('zoomOut'); return; }
    if (k === '0') { input.act('view'); return; }
    if (!input.enabled) return;
    const map = (input.coop ? KEYMAP_COOP : KEYMAP)[e.code];
    if (map) { down.set(e.code, map); input.press(map[0], map[1]); return; }
    if (k === ' ' || k === 'b') { input.bomb[0]++; e.preventDefault(); return; }
    if (k === 'Enter') { if (input.coop) input.bomb[1]++; else input.act('enter'); return; }
    if (k === 'q' && input.coop) input.bomb[1]++;
    if (k === 'e') input.skill[0][0]++;
    if (k === 'r') input.skill[0][1]++;
    if (k === ',' && input.coop) input.skill[1][0]++;
    if (k === '.' && input.coop) input.skill[1][1]++;
  });
  addEventListener('keyup', e => {
    const map = down.get(e.code); if (!map) return;
    down.delete(e.code);
    if (![...down.values()].some(m => m[0] === map[0] && m[1] === map[1])) input.release(map[0], map[1]);
  });
  addEventListener('blur', () => { input.clear(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { input.clear(); input.act('hidden'); } });
}

/* ---------- touch controls ---------- */
const $ = id => document.getElementById(id);
function dirFromVec(dx, dy, dead) {
  if (Math.hypot(dx, dy) < dead) return -1;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
}
export function initTouch() {
  const joy = $('joy'), knob = $('joyKnob'), dpad = $('dpad'), bombBtn = $('bombBtn'), stage = $('stage');
  let joyId = null, ox = 0, oy = 0, curJ = -1, curK = -1, swId = null, sx = 0, sy = 0, curS = -1;
  const setDir = (pi, key, d) => { // replace the direction contributed by this source
    const prev = input.sources[key];
    if (prev === d) return;
    if (prev !== undefined && prev >= 0) input.release(pi, prev);
    input.sources[key] = d;
    if (d >= 0) input.press(pi, d);
  };
  /* floating joystick */
  joy.addEventListener('pointerdown', e => {
    if (input.mode !== 'joy' || (joyId !== null && !e.isPrimary)) return;
    if (joyId !== null) joyEnd({ pointerId: joyId }); // a first finger means the old one is gone
    joyId = e.pointerId; joy.setPointerCapture(joyId); const r = joy.getBoundingClientRect();
    ox = e.clientX; oy = e.clientY; knob.style.opacity = 1;
    knob.style.left = (ox - r.left) + 'px'; knob.style.top = (oy - r.top) + 'px'; $('joyBase').style.left = knob.style.left; $('joyBase').style.top = knob.style.top; $('joyBase').style.opacity = 1;
    e.preventDefault();
  });
  joy.addEventListener('pointermove', e => {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const m = 46, len = Math.hypot(dx, dy);
    // the stick follows the thumb, so changing direction never needs a long drag back
    if (len > m) { ox += dx * (1 - m / len); oy += dy * (1 - m / len); dx *= m / len; dy *= m / len; }
    const r = joy.getBoundingClientRect();
    knob.style.left = (ox + dx - r.left) + 'px'; knob.style.top = (oy + dy - r.top) + 'px';
    $('joyBase').style.left = (ox - r.left) + 'px'; $('joyBase').style.top = (oy - r.top) + 'px';
    let d = dirFromVec(dx, dy, 11), side = -1;
    if (d >= 0) {
      const ax = Math.abs(dx), ay = Math.abs(dy), horiz = d === 1 || d === 3;
      // small hysteresis stops the direction flickering near the diagonals
      if (curJ >= 0 && curJ !== d && (curJ === 1 || curJ === 3) !== horiz && Math.max(ax, ay) < Math.min(ax, ay) * 1.2 && (curJ === 1 ? dx > 0 : curJ === 3 ? dx < 0 : curJ === 2 ? dy > 0 : dy < 0)) d = curJ;
      const h2 = d === 1 || d === 3, minor = h2 ? ay : ax, major = h2 ? ax : ay;
      if (minor > major * 0.45) side = h2 ? (dy > 0 ? 2 : 0) : (dx > 0 ? 1 : 3);
    }
    if (d !== curJ || side !== curK) { curJ = d; curK = side; setDir(0, 'joy', -1); setDir(0, 'joy2', side); setDir(0, 'joy', d); }
  });
  const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; curJ = curK = -1; setDir(0, 'joy', -1); setDir(0, 'joy2', -1); knob.style.opacity = 0.35; $('joyBase').style.opacity = 0.35; knob.style.left = '50%'; knob.style.top = '50%'; $('joyBase').style.left = '50%'; $('joyBase').style.top = '50%'; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd); joy.addEventListener('lostpointercapture', joyEnd);
  input.resets.push(() => { curJ = curK = curS = -1; });
  /* arrow pad: the whole pad area steers by angle, so a thumb can slide or miss a button without stopping */
  const pad4 = (el, pi, key, active) => {
    const ids = new Set(), arrows = [...el.querySelectorAll('[data-d]')];
    const light = (a, b) => arrows.forEach(n => n.classList.toggle('on', +n.dataset.d === a || +n.dataset.d === b));
    const steer = e => {
      const r = el.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = dirFromVec(dx, dy, r.width * 0.09); let side = -1;
      if (d >= 0) { const h = d === 1 || d === 3, minor = Math.abs(h ? dy : dx), major = Math.abs(h ? dx : dy); if (minor > major * 0.85) side = h ? (dy > 0 ? 2 : 0) : (dx > 0 ? 1 : 3); }
      const k = key + e.pointerId;
      if (d === input.sources[k] && side === input.sources[k + 's']) return;
      setDir(pi, k, -1); setDir(pi, k + 's', side); setDir(pi, k, d); light(d, side);
    };
    input.resets.push(() => light(-2, -2));
    el.addEventListener('pointerdown', e => { if (!active()) return; el.setPointerCapture(e.pointerId); ids.add(e.pointerId); steer(e); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (ids.has(e.pointerId)) steer(e); });
    const end = e => { if (!ids.delete(e.pointerId)) return; setDir(pi, key + e.pointerId, -1); setDir(pi, key + e.pointerId + 's', -1); light(-2, -2); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
  };
  pad4(dpad, 0, 'dp', () => input.mode === 'dpad');
  /* swipe anywhere on the arena */
  stage.addEventListener('pointerdown', e => {
    if (input.mode !== 'swipe' || !input.enabled || e.target.closest('button, .screen, .touch, #hud')) return;
    swId = e.pointerId; sx = e.clientX; sy = e.clientY; curS = -1;
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId !== swId) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    const d = dirFromVec(dx, dy, 22);
    if (d >= 0) { if (d !== curS) { curS = d; setDir(0, 'sw', d); } sx = e.clientX - dx * 0.3; sy = e.clientY - dy * 0.3; }
  });
  const swEnd = e => { if (e.pointerId !== swId) return; swId = null; curS = -1; setDir(0, 'sw', -1); };
  stage.addEventListener('pointerup', swEnd); stage.addEventListener('pointercancel', swEnd);
  /* bomb buttons */
  const bombDown = pi => e => { input.bomb[pi]++; e.currentTarget.classList.add('on'); if (navigator.vibrate && input.vib) navigator.vibrate(8); e.preventDefault(); };
  const bombUp = e => e.currentTarget.classList.remove('on');
  bombBtn.addEventListener('pointerdown', bombDown(0)); bombBtn.addEventListener('pointerup', bombUp); bombBtn.addEventListener('pointercancel', bombUp); bombBtn.addEventListener('pointerleave', bombUp);
  /* player 2 pad (co-op on one touch screen) */
  const p2 = $('dpad2'), b2 = $('bombBtn2');
  pad4(p2, 1, 'q', () => true);
  b2.addEventListener('pointerdown', bombDown(1)); b2.addEventListener('pointerup', bombUp); b2.addEventListener('pointercancel', bombUp);
  /* hero power buttons */
  for (const b of document.querySelectorAll('.skill')) {
    b.addEventListener('pointerdown', e => { input.skill[+b.dataset.p][+b.dataset.s]++; b.classList.add('on'); if (navigator.vibrate && input.vib) navigator.vibrate(8); e.preventDefault(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('on'));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  /* camera: two fingers on the arena pinch to zoom and drag to look around; mouse wheel on desktop */
  const touches = new Map();
  const onArena = e => !e.target.closest('button, .screen, .touch .dpad, .joy, #hud, #modal');
  const two = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  let last = null;
  stage.addEventListener('pointerdown', e => { if (e.isPrimary && e.pointerType === 'touch') { touches.clear(); last = null; } }, true);
  stage.addEventListener('pointerdown', e => {
    if (!input.enabled || !onArena(e)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { last = two(); swId = null; curS = -1; setDir(0, 'sw', -1); }
  });
  stage.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size !== 2 || !last) return;
    const n = two(); if (input.onCam) input.onCam(last.d > 0 ? n.d / last.d : 1, n.x - last.x, n.y - last.y); last = n;
  });
  const lift = e => { touches.delete(e.pointerId); if (touches.size < 2) last = null; };
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) stage.addEventListener(ev, lift);
  stage.addEventListener('wheel', e => { if (input.enabled && input.onCam) input.onCam(e.deltaY < 0 ? 1.1 : 1 / 1.1, 0, 0); }, { passive: true });
  for (const el of [joy, dpad, bombBtn, p2, b2]) el.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- gamepad ---------- */
const pad = [0, 1].map(() => ({ dir: -1, a: false, start: false, s: [false, false] }));
input.resets.push(() => { pad[0].dir = pad[1].dir = -1; });
export function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 2; i++) {
    const gp = gps[i];
    if (!gp) { if (pad[i].dir >= 0) { input.release(input.coop ? i : 0, pad[i].dir); pad[i].dir = -1; } continue; } // unplugged while held
    const pi = input.coop ? i : 0; if (i === 1 && !input.coop) continue;
    let d = -1; const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.5) d = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0);
    if (gp.buttons[12] && gp.buttons[12].pressed) d = 0; if (gp.buttons[15] && gp.buttons[15].pressed) d = 1;
    if (gp.buttons[13] && gp.buttons[13].pressed) d = 2; if (gp.buttons[14] && gp.buttons[14].pressed) d = 3;
    if (d !== pad[i].dir) { if (pad[i].dir >= 0) input.release(pi, pad[i].dir); if (d >= 0) input.press(pi, d); pad[i].dir = d; }
    const a = !!((gp.buttons[0] && gp.buttons[0].pressed) || (gp.buttons[2] && gp.buttons[2].pressed));
    if (a && !pad[i].a && input.enabled) input.bomb[pi]++;
    pad[i].a = a;
    [1, 3].forEach((n, k) => { const on = !!(gp.buttons[n] && gp.buttons[n].pressed); if (on && !pad[i].s[k] && input.enabled) input.skill[pi][k]++; pad[i].s[k] = on; });
    const st = !!(gp.buttons[9] && gp.buttons[9].pressed);
    if (st && !pad[i].start) input.act('pause');
    pad[i].start = st;
  }
}
