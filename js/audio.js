/* Recorded CC0 sound effects and music (see sounds/CREDITS.txt), played through Web Audio. */
let ac = null, master, musBus, sfxBus, muted = false, want = null, cur = null, src = null, srcGain = null, loading = null;
const vol = { mus: 0.7, sfx: 0.9 };
const BASE = new URL('../sounds/', import.meta.url).href;
const FILES = ['achieve', 'alarm', 'amb_bell', 'amb_bird1', 'amb_bird2', 'amb_city', 'amb_crow', 'amb_fire', 'amb_gull', 'amb_night', 'amb_owl', 'amb_sea', 'amb_space', 'amb_wind', 'back', 'bad', 'beam', 'begin', 'boom', 'boss', 'bossdie', 'bosshit', 'brick', 'buy', 'cash', 'claim', 'click', 'close', 'coin', 'core', 'die', 'dizzy', 'door', 'equip', 'error', 'explode1', 'explode2', 'explode3', 'freeze', 'gate', 'hit', 'hv_alpaking', 'hv_armabee', 'hv_barbarian', 'hv_birb', 'hv_cactoro', 'hv_dino', 'hv_fox', 'hv_frog', 'hv_glub', 'hv_hywirl', 'hv_knight', 'hv_mage', 'hv_monkroose', 'hv_mushroom', 'hv_ninja', 'hv_pigeon', 'hv_pinkblob', 'hv_rogue', 'hv_shadow', 'hv_shiba', 'hv_squidle', 'hv_stag', 'hv_wizard', 'hv_wolf', 'it_B', 'it_D', 'it_F', 'it_G', 'it_H', 'it_K', 'it_L', 'it_M', 'it_N', 'it_P', 'it_Q', 'it_R', 'it_S', 'it_T', 'it_U', 'it_V', 'it_X', 'it_Z', 'kick', 'kill', 'kill1', 'kill2', 'kill3', 'lob', 'locked', 'lose', 'open', 'place', 'power', 'power2', 'rain', 'revive', 'roar1', 'roar2', 'roar3', 'roar4', 'shield', 'shrink', 'sk_dash', 'sk_decoy', 'sk_freeze', 'sk_ghost', 'sk_kick', 'sk_leap', 'sk_line', 'sk_magnet', 'sk_mega', 'sk_pierce', 'sk_rain', 'sk_remote', 'sk_shield', 'sk_throw', 'spawn', 'star', 'start', 'step_grass1', 'step_grass2', 'step_snow1', 'step_snow2', 'step_soft1', 'step_soft2', 'step_stone1', 'step_stone2', 'step_wood1', 'step_wood2', 'tab', 'tele', 'tick', 'toggle', 'upgrade', 'wave', 'win'];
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
const pickOne = list => list[Math.random() * list.length | 0];
/* footsteps and background life of each world */
const GROUND = { grass: 'grass', desert: 'soft', ice: 'snow', lava: 'stone', ocean: 'wood', space: 'stone', haunt: 'wood', city: 'stone', candy: 'soft' };
const AMBIENCE = { grass: ['bird1', 'bird2'], desert: ['wind'], ice: ['wind', 'bell'], lava: ['fire'], ocean: ['sea', 'gull'], space: ['space'], haunt: ['night', 'owl', 'crow'], city: ['city'], candy: ['bell', 'bird1'] };
const ROAR = { grass: 1, desert: 2, ice: 3, lava: 4, ocean: 1, space: 4, haunt: 3, city: 2, candy: 1 };

export const SFX = {
  click() { fx('click', 0.6); },
  back() { fx('back', 0.7); },
  tab() { fx('tab', 0.6); },
  toggle() { fx('toggle', 0.7); },
  open() { fx('open', 0.5); },
  close() { fx('close', 0.6); },
  start() { fx('start', 0.8); },
  equip() { fx('equip', 0.9); },
  upgrade() { fx('cash', 0.6); fx('upgrade', 0.8, 1, 0.15); },
  claim() { fx('claim', 0.9); fx('cash', 0.5, 1, 0.18); },
  achieve() { fx('achieve', 0.8); },
  locked() { fx('locked', 0.7); },
  skill(id) { fx('sk_' + id, 0.9); },
  voice(id) { fx('hv_' + id, 0.75); },
  lob() { fx('lob', 0.7, vary()); },
  core() { fx('core', 0.9); },
  shrink() { fx('shrink', 0.7, vary()); },
  bosshit() { fx('bosshit', 1, vary()); },
  die() { fx('die', 0.9); },
  bossdie() { fx('bossdie', 1); fx('roar1', 0.7, 0.7); },
  roar(w) { fx('roar' + (ROAR[w] || 1), 0.9); },
  spawn() { fx('spawn', 0.55, vary()); },
  begin(w, hero) { fx('begin', 0.55); if (hero) fx('hv_' + hero, 0.7, 1, 0.5); },
  revive() { fx('revive', 0.9); },
  step(w) { fx('step_' + (GROUND[w] || 'stone') + pickOne([1, 2]), 0.22, vary()); },
  ambient(w) { fx('amb_' + pickOne(AMBIENCE[w] || ['wind']), 0.22, vary()); },
  combo(n = 2) { fx('star', 0.9, 0.85 + Math.min(n, 5) * 0.12); fx('power', 0.6, 0.9 + Math.min(n, 5) * 0.12, 0.08); if (n > 2) fx('win', 0.35, 1.5, 0.16); },
  thunder() { fx('explode1', 0.4, 0.42); fx('boom', 0.35, 0.5, 0.18); },
  place() { fx('place', 0.8, vary()); },
  explode() { fx('explode' + (1 + (Math.random() * 3 | 0)), 0.9, vary()); fx('boom', 0.55, vary()); },
  brick() { fx('brick', 0.55, vary()); },
  tick() { fx('tick', 0.35); },
  kick() { fx('kick', 0.7, vary()); },
  shield() { fx('shield', 0.8); },
  hit() { fx('hit', 0.9, vary()); },
  kill() { fx(pickOne(['kill', 'kill1', 'kill2', 'kill3']), 0.9, vary()); },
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
  buy() { fx('cash', 0.9); fx('buy', 0.5, 1, 0.12); },
  error() { fx('error', 0.7); },
  star() { fx('star', 0.8); },
  win() { fx('win', 1); },
  lose() { fx('lose', 1); },
  coin() { fx('coin', 0.8, vary()); },
  pick(k) { fx(buf['it_' + k] ? 'it_' + k : 'power', 0.85); }
};
export function play(name, arg, extra) { if (SFX[name]) SFX[name](arg, extra); }

/* ---------- music: one recorded track per world, plus menu and boss ---------- */
let tune = 'menu'; // which menu tune the player picked in Settings
export function setTune(t) {
  const next = /^menu[234]?$/.test(t) ? t : 'menu'; if (next === tune) return;
  const inMenu = want === 'm_' + tune; tune = next; if (inMenu) music('menu');
}
const trackName = id => 'm_' + (typeof id === 'number' ? 'w' + (id % 8) : id === 'menu' ? tune : id);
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
