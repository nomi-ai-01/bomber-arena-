/* Recorded CC0 sound effects and music (see sounds/CREDITS.txt), played through Web Audio. */
let ac = null, master, musBus, sfxBus, muted = false, want = null, cur = null, src = null, srcGain = null, loading = null;
const vol = { mus: 0.7, sfx: 0.9 };
const BASE = new URL('../sounds/', import.meta.url).href;
const FILES = ['click', 'place', 'explode1', 'explode2', 'explode3', 'boom', 'brick', 'tick', 'kick', 'shield', 'hit', 'kill', 'door', 'alarm', 'tele', 'freeze', 'rain', 'beam', 'boss', 'dizzy', 'gate', 'wave', 'buy', 'error', 'star', 'win', 'lose', 'coin', 'power', 'power2', 'bad'];
const raw = {}, buf = {};
// download early (no audio permission needed), decode once the player has touched the screen
for (const n of FILES) raw[n] = fetch(BASE + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);

function decode(data) { return new Promise((ok, no) => { const p = ac.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(() => {}); }); }
function ctx() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ac = new C();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 18; comp.ratio.value = 5;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.95; master.connect(comp); comp.connect(ac.destination);
    musBus = ac.createGain(); musBus.gain.value = vol.mus * 0.6; musBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    for (const n of FILES) raw[n].then(d => d && decode(d)).then(b => { if (b) buf[n] = b; }).catch(() => {});
  }
  if (ac.state !== 'running' && !held) ac.resume();
  return ac;
}
let held = false;
function fx(name, gain = 1, rate = 1, delay = 0) {
  if (muted) return;
  try {
    const a = ctx(); if (!a || !buf[name]) return;
    const s = a.createBufferSource(), g = a.createGain();
    s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = gain;
    s.connect(g); g.connect(sfxBus); s.start(a.currentTime + delay);
  } catch (e) { /* ignore */ }
}
const vary = () => 0.93 + Math.random() * 0.14;
const PICK = { B: ['power', 1], F: ['power', 0.85], S: ['power', 1.2], H: ['power2', 0.9], K: ['power2', 1], R: ['power', 1.1], P: ['power2', 1.15], G: ['power2', 1.3], M: ['power', 0.9], L: ['star', 1], X: ['bad', 1], V: ['bad', 0.9], U: ['bad', 1.1], Z: ['freeze', 1], N: ['power', 0.75] };

export const SFX = {
  click() { fx('click', 0.6); },
  combo(n = 2) { fx('star', 0.9, 0.85 + Math.min(n, 5) * 0.12); fx('power', 0.6, 0.9 + Math.min(n, 5) * 0.12, 0.08); if (n > 2) fx('win', 0.35, 1.5, 0.16); },
  thunder() { fx('explode1', 0.4, 0.42); fx('boom', 0.35, 0.5, 0.18); },
  place() { fx('place', 0.8, vary()); },
  explode() { fx('explode' + (1 + (Math.random() * 3 | 0)), 0.9, vary()); fx('boom', 0.55, vary()); },
  brick() { fx('brick', 0.55, vary()); },
  tick() { fx('tick', 0.35); },
  kick() { fx('kick', 0.7, vary()); },
  shield() { fx('shield', 0.8); },
  hit() { fx('hit', 0.9, vary()); },
  kill() { fx('kill', 0.9, vary()); },
  door() { fx('door', 0.9); fx('star', 0.5, 1, 0.12); },
  alarm() { fx('alarm', 0.6); fx('alarm', 0.6, 1, 0.28); },
  tele() { fx('tele', 0.7); },
  freeze() { fx('freeze', 0.8); fx('freeze', 0.5, 1.4, 0.1); },
  rain() { fx('rain', 0.8); },
  beam() { fx('beam', 0.9, 0.85); },
  boss() { fx('boss', 0.9); },
  dizzy() { fx('dizzy', 0.7); },
  gate() { fx('gate', 0.7, vary()); },
  wave() { fx('wave', 0.8); },
  buy() { fx('buy', 0.9); fx('star', 0.5, 1.2, 0.1); },
  error() { fx('error', 0.7); },
  star() { fx('star', 0.8); },
  win() { fx('win', 1); },
  lose() { fx('lose', 1); },
  coin() { fx('coin', 0.8, vary()); },
  pick(k) { const p = PICK[k] || ['power', 1]; fx(p[0], 0.8, p[1]); }
};
export function play(name, arg) { if (SFX[name]) SFX[name](arg); }

/* ---------- music: one recorded track per world, plus menu and boss ---------- */
const trackName = id => 'm_' + (typeof id === 'number' ? 'w' + (id % 8) : id);
function stopTrack() {
  if (!src) return;
  const s = src, g = srcGain, t = ac.currentTime; src = null; cur = null;
  g.gain.setTargetAtTime(0, t, 0.12); try { s.stop(t + 0.6); } catch (e) { /* ignore */ }
}
/* MP3 files start and end with a little silence: loop only the part that has sound */
function loopPoints(b) {
  const d = b.getChannelData(0); let a = 0, z = d.length - 1;
  while (a < z && Math.abs(d[a]) < 0.002) a++;
  while (z > a && Math.abs(d[z]) < 0.002) z--;
  return [a / b.sampleRate, z / b.sampleRate];
}
async function startTrack(name) {
  if (loading === name || (cur === name && src)) return;
  loading = name;
  try {
    const r = await fetch(BASE + name + '.mp3'); if (!r.ok) throw new Error(name);
    const b = await decode(await r.arrayBuffer());
    if (want !== name || muted || !(vol.mus > 0)) return; // the player moved on while it loaded
    stopTrack();
    const s = ac.createBufferSource(), g = ac.createGain(), [a, z] = loopPoints(b);
    s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = z;
    g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, 0.2);
    s.connect(g); g.connect(musBus); s.start(0, a);
    src = s; srcGain = g; cur = name;
  } catch (e) { /* offline and not cached yet: stay quiet */ } finally {
    if (loading === name) loading = null;
    if (want && want !== cur && want !== name && !muted) startTrack(want);
  }
}
export function music(id) { // null = stop
  want = id == null ? null : trackName(id);
  if (!want || muted || !(vol.mus > 0)) { if (ac) stopTrack(); return; }
  if (ctx()) startTrack(want);
}
export function unlock() { held = false; ctx(); }
export function setVolumes(m, s) {
  const had = vol.mus > 0; vol.mus = m; vol.sfx = s;
  if (!ac) return;
  musBus.gain.setTargetAtTime(m * 0.6, ac.currentTime, 0.05); sfxBus.gain.setTargetAtTime(s, ac.currentTime, 0.05);
  if (!(m > 0)) stopTrack(); else if (!had && want && !muted) startTrack(want);
}
export function setMuted(m) {
  muted = m; if (!ac) return;
  master.gain.setTargetAtTime(m ? 0 : 0.95, ac.currentTime, 0.03);
  if (m) stopTrack(); else if (want && vol.mus > 0) startTrack(want);
}
export const isMuted = () => muted;
/* the whole sound engine sleeps while the app is hidden; music continues from the same place */
const duck = f => { if (ac) musBus.gain.setTargetAtTime(vol.mus * f, ac.currentTime, 0.1); };
export function pauseMusic() { duck(0.2); } // the pause menu keeps a quiet tune and click sounds
export function suspend() { held = true; if (ac && ac.state === 'running') ac.suspend(); }
export function resumeMusic() { held = false; if (ac && ac.state !== 'running') ac.resume(); duck(0.6); }
