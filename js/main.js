/* Bomber Arena 3D - application orchestrator: boot, game loop, progression, tutorial, results. */
import * as juice from './juice.js';
import { Game } from './engine.js';
import { FX } from './fx.js';
import * as pro from './pro.js';
import { input, initInput, initTouch, pollGamepad } from './input.js';
import { UI, dailyInfo } from './ui.js';
import * as audio from './audio.js';
import { storyFor, playStory } from './story.js';
import { watch as watchText3d } from './text3d.js';
import { setLang, t, getLang, watchText } from './i18n.js';
import * as store from './storage.js';
import { TEST } from './storage.js';
import { icons_ok } from './selftest.js';
import { svg } from './icons.js';
import { openShared } from './extras.js';
import { online, init as initOnline } from './online.js';
import { addXp, eventInfo, eventState, EVENT_REWARD, EVENT_XP } from './season.js';
import { STAGES, NS, WORLDS, HEROES, TINTS, AURAS, ITEMS, DAILY_REWARDS, DAILY_MISSIONS, DAILY_MODS, ENEMY_TYPES, VERSION, BOSSES, upgradedHero, BOOSTS, BOOST_MODES, applyBoost } from './config.js';

const S = store.S;
const $ = id => document.getElementById(id);
const main = { state: 'boot', g: null, run: null, R: null, fx: new FX(), last: performance.now(), paused: false, tut: 0, installEvt: null };
window.bomber = main; // handy for debugging / tests

/* ---------- renderer ---------- */
async function makeRenderer() {
  const stage = $('stage');
  if (!location.search.includes('2d')) {
    try { const { Renderer3D } = await import('./render3d.js'); return new Renderer3D(stage); } catch (e) { console.warn('WebGL unavailable, using 2D renderer', e); }
  }
  const { Renderer2D } = await import('./render2d.js'); return new Renderer2D(stage);
}

/* ---------- configuration ---------- */
function applyCfg() {
  const c = S().cfg, b = document.body;
  setLang(c.lang);
  audio.setVolumes(c.music * c.master, c.sfx * c.master);
  audio.setTune(c.tune);
  audio.setMuted(!!c.muted);
  b.classList.toggle('cb', !!c.cb); b.classList.toggle('rm', !!c.rm); b.classList.toggle('left', !!c.left);
  b.style.setProperty('--cs', c.ctrlSize);
  b.style.setProperty('--bs', c.bombSize); b.style.setProperty('--ba', c.btnAlpha);
  b.classList.toggle('nocam', !c.camBtns); b.classList.toggle('nohints', !c.hints);
  $('fps').hidden = !c.fps; keepAwake();
  input.mode = c.ctrl; input.vib = c.vib;
  $('dpad').hidden = c.ctrl !== 'dpad'; $('joy').style.display = c.ctrl === 'joy' ? '' : 'none';
  if (main.R) {
    if (main.R.qSetting !== c.quality || !main.qDone) { main.qDone = true; main.R.setQuality(c.quality); }
    main.R.setCamMode(c.cam); main.R.cb = !!c.cb; main.R.rm = !!c.rm;
    if (main.R.setOptions) main.R.setOptions({ shadows: c.shadows, scenery: c.scenery, weather: c.weather, tilt: c.tilt, bright: c.bright, danger: c.danger, badges: c.badges, popups: c.popups, tags: c.tags, fx: { low: 0.45, normal: 1, high: 1.5 }[c.fxq] || 1 });
    if (main.R.resetView && main.state !== 'play') { main.R.resetView(); main.R.zoomBy(c.zoom || 1); }
  }
  main.fx.calm = !!c.rm || !c.shake;
  UI.hud.setSound(audio.isMuted());
}
const heroSpec = (h, tintId, auraId) => {
  const tint = TINTS.find(x => x.id === tintId), aura = AURAS.find(x => x.id === auraId);
  return { hero: upgradedHero(h, S().upg[h.id]), tint: tint && tint.color, aura: aura && aura.color };
};
const slotSpec = i => heroSpec(HEROES.find(h => h.id === (i ? S().hero2 : S().hero)) || HEROES[0], S().tint, S().aura);
if (TEST) document.body.insertAdjacentHTML('beforeend', '<div id="testtag">TEST MODE</div>');
function shiftFor() { return innerWidth > innerHeight * 1.15 ? (innerHeight <= 560 ? -0.25 : 0.22) : 0; }
function showcase(h, tintId, o = {}) {
  const hh = h || HEROES.find(x => x.id === S().hero) || HEROES[0], tint = TINTS.find(x => x.id === (tintId || S().tint));
  main.R.setShowcase({ model: hh.model, color: o.color || (AURAS.find(x => x.id === S().aura) || {}).color || hh.color, tint: tint && tint.color, hover: hh.hover }, S().lastWorld, { shiftX: o.shift != null ? o.shift : shiftFor(), shiftY: o.shiftY || 0, hide: !!o.hide });
}

/* ---------- loader ---------- */
const TIPS = [
  ['Bombs blow up in a plus shape. Hide around a corner.', 'Bomb + shakal mein phatta hai. Mor ke peeche chhupo.'],
  ['Break crates to find power-ups.', 'Dabbe torho, power-ups milenge.'],
  ['One bomb can set off another.', 'Ek bomb doosre ko bhi phaar deta hai.'],
  ['Pinch with two fingers to zoom the arena.', 'Do ungliyon se zoom karo.'],
  ['Every hero has a different skill. Try them all.', 'Har hero ki alag taqat hai. Sab azmao.']
];
function loaderOn(text, p) { const tip = TIPS[Math.floor(Math.random() * TIPS.length)]; $('ltip').textContent = tip[getLang() === 'rm' ? 1 : 0]; const l = $('loader'); l.classList.remove('off'); l.style.display = ''; $('ltxt').textContent = text || t('loading'); $('lfill').style.width = Math.round((p || 0.1) * 100) + '%'; }
function loaderOff() { const l = $('loader'); l.classList.add('off'); setTimeout(() => { if (l.classList.contains('off')) l.style.display = 'none'; }, 450); document.body.classList.remove('loading'); }

/* ---------- run lifecycle ---------- */
/* Boss Rush: every boss arena one after another, with three lives for the whole trip */
const bossStages = () => STAGES.map((s, i) => (s.boss ? i : -1)).filter(i => i >= 0);
function newRun(cfg) {
  const m = cfg.mode;
  return { cfg, mode: m, stage: cfg.stage, world: cfg.world, lives: 3, livesOn: ['campaign', 'coop', 'daily', 'timeattack', 'event', 'rush'].includes(m), total: 0, attempts: 0 };
}
async function startRun(run) {
  if (main.state === 'loading') return; // a double tap must not start two games
  main.run = run; main.state = 'loading'; UI.hideScreens(); UI.closeModal(); main.slow = 0; juice.clearBanner();
  loaderOn(t('loading'), 0.15);
  const cfg = run.online ? { ...run.cfg } : { ...run.cfg, diff: S().cfg.diff, heroes: [slotSpec(0), slotSpec(1)] };
  if (run.mode === 'battle' && !run.online) cfg.rivals = HEROES.filter(h => h.id !== S().hero).sort(() => Math.random() - 0.5).slice(0, 3);
  if (run.mode === 'daily') { const d = dailyInfo(); cfg.stage = d.stage; cfg.daily = { world: d.world, mod: d.mod.id, salt: d.salt }; cfg.salt = d.day; run.cfg.stage = d.stage; }
  if (run.mode === 'campaign' && run.stage === 0 && !S().tutorialDone) cfg.tutorial = true;
  if (run.mode === 'rush') { const b = bossStages(); run.step = run.step || 0; cfg.stage = run.cfg.stage = b[run.step]; run.world = STAGES[b[run.step]].world; }
  if (run.mode === 'event') { const E = eventInfo(), s = eventState(); if (s.done) s.step = 0; run.step = s.done ? 0 : s.step; cfg.stage = run.cfg.stage = E.stages[run.step]; cfg.daily = { world: E.world, mod: E.mod.id, salt: E.week % 97 }; cfg.salt = E.week * 3 + run.step; }
  run.revived = false;
  const g = new Game(cfg);
  // "get ready" time: enemies wait and heroes blink, so nobody is killed before they can react
  for (const p of g.ps) { if (p.ai) p.think = 2.2; else p.inv = 2.6; }
  if (!run.online) g.held = input.held; // the engine reads the live input stacks (online.js wires its own)
  input.onPress = (i, d) => { if (main.state !== 'play') return; if (!run.online) g.pressDir(i, d); else if (run.online.host) { if (!i) g.pressDir(0, d); } else online.press(d); };
  main.netWait = !!run.online;
  main.g = g; main.tut = g.tutorial ? 1 : 0; main.paused = false;
  const names = g.ps.map(p => p.model);
  loaderOn(t('loading'), 0.35);
  let done = 0; const tasks = [...new Set(names)].map(n => main.R.loadModel(n).then(() => { done++; $('lfill').style.width = Math.round(35 + 55 * done / names.length) + '%'; }));
  await Promise.race([Promise.all(tasks), new Promise(r => setTimeout(r, 9000))]);
  if (main.run !== run || main.state !== 'loading') { loaderOff(); return; } // left while it was loading
  main.fx.clear(); input.coop = g.mode === 'coop' && !run.online; input.clear(); input.enabled = true;
  main.R.startGame(g, main.fx); keepAwake(true); main.R.resetView(); main.R.zoomBy(S().cfg.zoom || 1); main.R.setCamMode(S().cfg.cam);
  UI.hud.show(true); UI.hud.setup(g, run); UI.hud.update(g, run, true); layout(); // fill the HUD first, then measure it
  document.body.classList.toggle('coop', g.mode === 'coop' && !run.online);
  $('touch').hidden = false; $('touch2').hidden = g.mode !== 'coop' || !!run.online;
  audio.resumeMusic(); audio.music(trackFor(g));
  audio.play('begin', g.world.id, S().hero);
  main.state = 'play'; main.last = performance.now(); loaderOff();
  layout(); guardBack();
  const boss = g.ps.find(p => p.type === 'boss');
  if (boss) startIntro(boss);
  if (run.online) UI.banner(t('loading'));
  if (run.mode !== 'custom' && !run.online) { S().stats.plays++; store.addProgress('plays'); store.persist(); }
  useBoosts(run, g);
  if (main.tut) tutorialStep(true);
}
/* one of every switched-on booster is spent when a stage starts */
function useBoosts(run, g) {
  if (run.online || !BOOST_MODES.includes(run.mode) || g.tutorial) return;
  const used = BOOSTS.filter(b => (S().boost[b.id] || 0) > 0 && !S().boostOff[b.id]);
  if (!used.length) return;
  for (const b of used) {
    S().boost[b.id]--;
    if (b.id === 'life') run.lives++;
    else for (const p of g.ps.filter(q => q.human >= 0)) applyBoost(p, b.id);
  }
  store.persist(true); UI.hud.update(g, run, true);
  UI.toast(t('boosts') + ': ' + used.map(b => b.name).join(', '), 'gold', 'check');
}
function layout() {
  if (!main.R) return;
  let top = ['play', 'pause', 'intro', 'revive'].includes(main.state) ? UI.hud.height() + 4 : 0;
  if (top && innerWidth > innerHeight * 1.15) top = Math.min(top, 52); // wide screens: the lower HUD chips sit beside the arena, not over it
  const portrait = innerHeight > innerWidth;
  const bottom = document.body.classList.contains('has-touch') && portrait && main.state !== 'menu' ? Math.round((document.body.classList.contains('coop') ? 216 : 196) * S().cfg.ctrlSize) : 0;
  main.R.setInsets(top, bottom);
}
addEventListener('resize', () => { layout(); if (main.state === 'menu') refreshShowcase(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else if (main.musicStarted) { audio.resumeMusic(); if (main.state === 'pause') audio.pauseMusic(); else if (main.state === 'menu') audio.music('menu'); } });
addEventListener('orientationchange', () => setTimeout(layout, 200));

function stopGame() { juice.clearBanner(); main.slow = 0;
  clearIntro(); main.low = false; document.body.classList.remove('lowtime');
  main.state = 'menu'; walk.at.clear(); main.g = null; main.paused = false; input.clear(); input.enabled = false;
  UI.hud.show(false); UI.banner(''); $('touch').hidden = true; $('touch2').hidden = true;
  main.R.stopGame(); main.fx.clear(); layout();
}

/* ---------- story talk before a world or a boss (campaign only, once each) ---------- */
function withStory(i, mode, go) {
  const st = (mode || 'campaign') === 'campaign' && S().cfg.story ? storyFor(i) : null;
  if (!st || S().seen[st.key]) return go();
  main.storyEnd = playStory($('story'), st, S().hero, () => { main.storyEnd = null; S().seen[st.key] = 1; store.persist(); go(); }, n => audio.play(n));
}

/* ---------- boss intro: the camera visits the boss before the fight; tap to skip ---------- */
function startIntro(boss) {
  main.state = 'intro'; main.introEnd = performance.now() + 3400; main.introFrom = performance.now();
  main.R.introP = boss;
  $('iname').textContent = boss.name; $('iskip').textContent = getLang() === 'rm' ? 'Chhorne ke liye tap karo' : 'Tap to skip'; $('intro').hidden = false;
  $('touch').style.visibility = $('touch2').style.visibility = 'hidden'; document.body.classList.add('intro');
  audio.play('boss'); if (main.g) audio.play('roar', main.g.world.id);
}
function endIntro() {
  if (main.state !== 'intro') return;
  main.state = 'play'; main.last = performance.now(); input.clear();
  clearIntro(); layout();
}
function clearIntro() { document.body.classList.remove('intro'); $('intro').hidden = true; $('touch').style.visibility = $('touch2').style.visibility = ''; if (main.R) main.R.introP = null; }

/* ---------- tutorial (first campaign stage) ---------- */
function tutorialStep(init) {
  const g = main.g; if (!g || !main.tut) return;
  const bomb = $('bombBtn'); let txt = '';
  if (main.tut === 1) { txt = t('tutorial1'); if (g.steps >= 4) main.tut = 2; }
  if (main.tut === 2) { txt = t('tutorial2'); bomb.classList.add('pulse'); if (g.bombsPlaced >= 1) { main.tut = 3; bomb.classList.remove('pulse'); } }
  if (main.tut === 3) { txt = t('tutorial3'); if (g.bricksBroken >= 1 && g.humans().length) { main.tut = 4; g.tutorial = false; S().tutorialDone = true; store.persist(); } }
  if (main.tut === 4) { txt = t('tutorial4'); if (g.time > (main.tutT || (main.tutT = g.time + 6))) { main.tut = 0; main.tutT = 0; UI.banner(''); return; } }
  if (init || UI._tut !== txt) { UI._tut = txt; UI.banner(txt, { skip: main.tut < 4 }); }
}
function skipTutorial() { main.tut = 0; if (main.g) main.g.tutorial = false; S().tutorialDone = true; store.persist(); $('bombBtn').classList.remove('pulse'); UI.banner(''); }

/* ---------- events -> fx / audio / haptics ---------- */
const lastSfx = {};
function throttle(k, ms) { const n = performance.now(); if (n - (lastSfx[k] || 0) < ms) return false; lastSfx[k] = n; return true; }
function vib(ms) { if (S().cfg.vib && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } }
function handleEvents(g) {
  for (const e of g.events) {
    main.fx.handle(e, g);
    switch (e.k) {
      case 'place': audio.play('place'); break;
      case 'explode': audio.play('explode'); break;
      case 'brick': if (throttle('brick', 60)) audio.play('brick'); break;
      case 'tick': if (throttle('tick', 150)) audio.play('tick'); break;
      case 'kill': audio.play(e.boss ? 'bossdie' : e.human ? 'die' : 'kill'); if (e.human) { vib(200); flash('hurt'); } else { vib(30); finale(g, e); } break;
      case 'shield': audio.play('shield'); if (e.human) { vib(90); flash('guard'); } main.R.flashAt(e.x, e.y); break;
      case 'bosshit': audio.play('bosshit'); main.R.flashAt(e.x, e.y); break;
      case 'core': audio.play('core'); break;
      case 'item': if (e.human && main.R.hop) main.R.hop(e.x, e.y); if (e.it === 'C') { audio.play('coin'); if (e.human) coinsFrom(g, e.x, e.y); } else audio.play('pick', e.it); if (e.human) vib(15); break;
      case 'door': audio.play('door'); flash('gold'); break;
      case 'alarm': audio.play('alarm'); break;
      case 'tele_in': audio.play('tele'); break;
      case 'power': audio.play('skill', e.id); main.R.flashAt(e.x, e.y); if (e.id === 'leap' && main.R.hop) main.R.hop(e.x, e.y); vib(20); break;
      case 'freeze': audio.play('freeze'); flash('ice'); break;
      case 'rain': audio.play('rain'); break;
      case 'beam': audio.play('beam'); break;
      case 'boss_attack': audio.play('roar', g.world.id); break;
      case 'dizzy': audio.play('dizzy'); break;
      case 'kick': audio.play('kick'); break;
      case 'gate': if (throttle('gate', 250)) audio.play('gate'); break;
      case 'wave': audio.play('wave'); break;
      case 'spawn': if (throttle('spawn', 250)) audio.play('spawn'); break;
      case 'lob': if (throttle('lob', 120)) audio.play('lob'); break;
      case 'shrink': if (throttle('shrink', 200)) audio.play('shrink'); break;
      case 'win': flash('gold'); break;
      case 'combo': juice.combo(e.n); audio.play('combo', e.n); if (main.R.punchNow && !S().cfg.rm) main.R.punchNow(); vib(40); break;
      default: break;
    }
  }
  g.events.length = 0;
}

/* soft footsteps under the players and the odd bird, wave or owl of the world */
const walk = { at: new Map(), step: 0, amb: 3 };
function liveSounds(g, dt) {
  let moving = false;
  for (const p of g.ps) { if (p.human < 0 || !p.alive) continue; const was = walk.at.get(p); if (was && Math.hypot(p.cx - was[0], p.cy - was[1]) > 0.012) moving = true; walk.at.set(p, [p.cx, p.cy]); }
  walk.step -= dt; walk.amb -= dt;
  if (moving && walk.step <= 0) { walk.step = 0.29; audio.play('step', g.world.id); }
  if (walk.amb <= 0) { walk.amb = 5 + Math.random() * 6; audio.play('ambient', g.world.id); }
}
const trackFor = g => g.def && g.def.boss ? 'boss' : g.world.music;
/* keep the phone screen on while playing (only where the browser supports it) */
let wake = null, waking = false;
async function keepAwake(playing) {
  const want = !!(S().cfg.awake && (playing || main.state === 'play' || main.state === 'pause'));
  if (!want) { if (wake) { wake.release().catch(() => {}); wake = null; } return; }
  if (wake || waking || !navigator.wakeLock) return;
  waking = true;
  try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch (e) { /* refused */ }
  waking = false;
}
let fpsN = 0, fpsT = 0;
function countFps(now) { fpsN++; if (now - fpsT >= 1000) { if (S().cfg.fps) $('fps').textContent = Math.round(fpsN * 1000 / (now - fpsT)) + ' FPS'; fpsN = 0; fpsT = now; } }

/* a short coloured flash at the edges of the screen */
function flash(kind) {
  if (S().cfg.rm) return;
  const el = $('flash'); el.className = ''; void el.offsetWidth; el.className = kind;
}
/* the last enemy or a boss goes down in slow motion (a match between phones keeps normal speed) */
function finale(g, e) {
  if (S().cfg.rm || g.online || (main.run && main.run.online) || ['survive', 'defend'].includes(g.def.mission)) return;
  if (!e.boss && g.ps.some(q => q.alive && q.human < 0)) return;
  if (performance.now() - (main.slowAt || 0) < 4000) return;
  main.slowAt = performance.now(); main.slow = e.boss ? 1.4 : 0.9;
  flash('slow'); if (e.boss) juice.banner('BOSS DOWN!', 'c4', 1600); if (main.R.punchNow) main.R.punchNow();
}
/* a picked up coin flies into the counter at the top */
function coinsFrom(g, x, y) {
  if (S().cfg.rm || !main.R.screenOf) return;
  const at = main.R.screenOf(x, y, 0.5); if (!at) return;
  UI.hud.update(g, main.run, true);
  juice.coinFly(at[0], at[1], document.querySelector('#chips .hcoin') || document.querySelector('#chips .chip'), 4);
}
/* the edges throb red in the last seconds of a timed stage */
function lowTime(g) { const on = !S().cfg.rm && g.def.limit > 0 && !['survive', 'defend'].includes(g.def.mission) && g.def.limit - g.time < 15 && !g.result; if (on !== main.low) { main.low = on; document.body.classList.toggle('lowtime', on); } }
/* every button answers a touch with a little burst */
addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('button, [data-a], [data-s]');
  if (!b || S().cfg.rm || b.closest('.dpad') || b.classList.contains('bombBtn')) return;
  const s = document.createElement('i'); s.className = 'tapfx'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
  document.body.appendChild(s); setTimeout(() => s.remove(), 500);
});

/* ---------- main loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - main.last) / 1000; main.last = now;
  let dt = Math.min(raw, 0.05);
  pollGamepad();
  const g = main.g;
  if (main.slow > 0 && main.state === 'play' && !main.paused) { main.slow -= dt; dt *= 0.35; }
  if (main.state === 'intro' && now >= main.introEnd) endIntro();
  const onl = main.run && main.run.online;
  if (main.state === 'play' && g && !main.paused && !main.netWait) {
    if (onl && !onl.host) online.guestFrame(g, dt);
    else {
      for (let i = 0; i < (onl ? 1 : 2); i++) { if (input.bomb[i]) { g.bombReq[i] += input.bomb[i]; input.bomb[i] = 0; }
        for (let k = 0; k < 2; k++) if (input.skill[i][k]) { input.skill[i][k] = 0; g.skillReq.push([i, k]); } }
      // a match between phones must not slow down for everyone when the host's screen stutters
      g.update(dt);
      if (onl) { for (let left = Math.min(0.25, raw) - dt; left > 0.001; left -= 0.05) g.update(Math.min(left, 0.05)); online.hostFrame(g, raw); }
    }
    if (g.livesGain) { if (main.run) main.run.lives += g.livesGain; g.livesGain = 0; }
    handleEvents(g);
    liveSounds(g, dt);
    main.fx.ambient(g, dt);
    main.fx.update(dt);
    lowTime(g);
    UI.hud.update(g, main.run);
    if (main.tut) tutorialStep();
    if (g.done) onFinished(g);
  } else if (g && main.state === 'result') { if (g.result === 'win') main.fx.party(g, dt); main.fx.update(dt); if (onl && onl.host) online.hostFrame(g, raw); g.events.length = 0; }
  else if (main.state !== 'pause') main.fx.update(dt);
  // save battery: menus draw at half rate, a paused game is not redrawn at all
  if (main.state === 'pause' && main.R.cw) return;
  if (main.state === 'menu' && (main.odd = !main.odd)) { main.skipped = dt; return; }
  // battery saver: the game still runs at full rate, only the picture is drawn half as often
  if (S().cfg.limit30 && main.state === 'play' && now - (main.drawn || 0) < 31) { main.held = (main.held || 0) + dt; return; }
  main.drawn = now; countFps(now);
  const extra = (main.state === 'menu' ? main.skipped || 0 : 0) + (main.held || 0); main.skipped = 0; main.held = 0;
  try { pro.tick(main, S().cfg.muted); } catch (e) { console.error(e); }
  try { main.R.frame(dt + extra, S().cfg.limit30 ? 0 : raw); } catch (e) { if (main.warned !== e.message) { main.warned = e.message; console.error(e); } }
}

/* ---------- progression ---------- */
function newStars(g, def) {
  let s = 1; if (!g.took) s++;
  const par = def.par || 90;
  if (def.mission === 'survive' || def.mission === 'defend') { if (g.kills >= (def.goalKills || 4)) s++; } else if (g.time <= par) s++;
  return s;
}
function mergeStats(g, won) {
  const st = S().stats, gs = g.stats;
  st.bricks += gs.bricks; st.kills += gs.kills; st.items += gs.items; st.coinPick += gs.coinPick; st.maxCombo = Math.max(st.maxCombo, gs.maxCombo); st.teleUses += gs.teleUses;
  store.addProgress('bricks', gs.bricks); store.addProgress('kills', gs.kills); store.addProgress('items', gs.items); store.addProgress('coinPick', gs.coinPick);
  if (won) { st.wins++; store.addProgress('wins', 1); }
}
function award(coins) {
  if (coins > 0) { S().coins += coins; S().stats.coinsEarned += coins; }
  syncHeroUnlocks();
  for (const a of store.checkAchievements()) { UI.toast(a.name + '  +' + a.reward, 'gold', 'trophy'); audio.play('achieve'); }
  syncHeroUnlocks(); store.persist(true);
}
function syncHeroUnlocks() {
  for (const h of HEROES) {
    if (S().ownHeroes.includes(h.id)) continue;
    const u = h.unlock; let ok = false;
    if (u.t === 'stars') ok = store.totalStars() >= u.n; else if (u.t === 'ach') ok = !!S().ach[u.id];
    if (ok) { S().ownHeroes.push(h.id); UI.toast(h.name + ' ' + t('unlocked'), 'gold', 'hero'); }
  }
}
function pushLocal(score, mode) {
  if (score <= 0) return; const lb = S().lb || (S().lb = []); lb.push({ n: S().name || 'You', s: Math.floor(score), m: mode, d: Date.now() }); lb.sort((a, b) => b.s - a.s); S().lb = lb.slice(0, 20);
}
async function submitRun(run) {
  if (!run || run.total <= 0 || run.submitted) return; run.submitted = true;
  pushLocal(run.total, run.mode);
  let r = await store.submitScore(run.total);
  if (r !== 'needName') return;
  const total = run.total; // the run object is reused by retry
  // ask only on a calm screen, so the box never replaces another popup (revive, stage card)
  setTimeout(() => { if (!['menu', 'result'].includes(main.state) || !$('modal').hidden) return; UI.askName(async n => { if (n) { S().name = n; store.persist(true); await store.submitScore(total); } }); }, 1600);
}

const REVIVE_COST = 60;
function canRevive(g) {
  const run = main.run;
  return g.result === 'lose' && g.reason === 'dead' && !run.revived && !['battle', 'timeattack'].includes(run.mode) && (run.mode === 'custom' || S().coins >= REVIVE_COST);
}
function offerRevive(g) {
  const cost = main.run.mode === 'custom' ? 0 : REVIVE_COST;
  main.state = 'revive'; input.enabled = false; input.clear(); UI.banner(''); $('touch').hidden = true; $('touch2').hidden = true;
  const m = UI.modal('<div class="emblem beat">' + svg('heart') + '</div><h2>' + t('reviveQ') + '</h2><p class="mut">' + t('reviveD') + '</p><div class="btns"><button class="btn gold big" id="rvYes">' + svg('heart') + ' ' + t('revive') + (cost ? ' <span class="cost">' + svg('coin') + cost + '</span>' : '') + '</button><button class="btn" id="rvNo">' + t('noThanks') + '</button></div>', true);
  m.onclick = null; // the choice must be made with one of the two buttons
  $('rvYes').onclick = () => {
    UI.closeModal(); main.run.revived = true; S().coins -= cost; store.persist(true);
    g.revive(); main.state = 'play'; $('touch').hidden = false; $('touch2').hidden = g.mode !== 'coop'; input.enabled = true; main.last = performance.now(); audio.play('revive');
  };
  $('rvNo').onclick = declineRevive;
}
function declineRevive() { if (main.state !== 'revive') return; UI.closeModal(); main.run.revived = true; main.state = 'play'; onFinished(main.g); }

function victory() { if (!S().cfg.rm) juice.banner('VICTORY!', 'c3', 1800); }
function onFinished(g) {
  const run = main.run, def = g.def, win = g.result === 'win';
  if (run.online) { main.state = 'result'; input.enabled = false; input.clear(); $('touch').hidden = true; UI.banner(''); if (g.winner === g.local || (g.mode !== 'battle' && win)) victory(); main.R.focusHero = true; audio.music(null); audio.play(g.winner === g.local || (g.mode !== 'battle' && win) ? 'win' : 'lose'); setTimeout(() => { if (main.run === run) online.finish(g); }, g.winner === g.local || (g.mode !== 'battle' && win) ? 1900 : 600); return; }
  if (canRevive(g)) { offerRevive(g); return; }
  main.state = 'result'; input.enabled = false; input.clear(); $('touch').hidden = true; $('touch2').hidden = true; UI.banner('');
  main.R.focusHero = true;
  audio.music(null); audio.play(win ? 'win' : 'lose'); if (win) victory();
  const custom = run.mode === 'custom';
  UI.collect = [];
  if (!custom) { run.total += Math.floor(g.score); mergeStats(g, win); }
  run.attempts++;
  const xp = custom ? 0 : addXp((win ? 100 : 20) + Math.min(100, g.kills * 5));
  const m = run.mode, rows = [], buttons = []; let coins = 0, stars = null, title = '', sub = '', gameOver = false;
  const retryBtn = { a: 'retry', label: t('retry'), icon: 'refresh', cls: 'pri' };
  if (custom) {
    rows.push([t('time'), Math.floor(g.time) + 's'], [t('kills'), g.kills]); sub = run.cfg.custom.n;
    buttons.push(retryBtn, { a: 'toEditor', label: t('editor'), icon: 'modes' }, { a: 'toHome', label: t('home'), icon: 'home' });
  } else if (m === 'event') {
    const s = eventState(); let extra = 0;
    rows.push([t('score'), Math.floor(g.score)], [t('kills'), g.kills]); sub = eventInfo().mod.name;
    coins = (win ? 40 : 10) + g.coinGot;
    if (win) {
      s.step = run.step + 1;
      if (s.step >= 3) { if (!s.done) { s.done = true; coins += EVENT_REWARD; extra = addXp(EVENT_XP); title = t('evDone'); } buttons.push({ a: 'toHome', label: t('home'), icon: 'home', cls: 'pri' }); }
      else { buttons.push({ a: 'evNext', label: t('next'), icon: 'play', cls: 'pri' }, { a: 'toHome', label: t('home'), icon: 'home' }); }
    } else {
      run.lives--; if (run.lives <= 0) { gameOver = true; run.lives = 3; s.step = 0; } else rows.push([t('lives'), run.lives]);
      buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' });
    }
    if (xp + extra) rows.push(['XP', '+' + (xp + extra)]);
    award(coins);
  } else if (m === 'rush') {
    const n = bossStages().length, last = run.step + 1 >= n;
    coins = (win ? 40 : 0) + Math.round(g.score / 40) + g.coinGot;
    if (win) {
      const d = STAGES[run.cfg.stage].world; S().bosses[d] = true; S().stats.bossWins = Object.keys(S().bosses).length;
      if (last) { coins += 300; title = t('rushDone'); run.step = 0; run.over = true; } else run.step++;
    } else { run.lives--; if (run.lives <= 0) { gameOver = true; run.over = true; run.lives = 3; run.step = 0; } else rows.push([t('lives'), run.lives]); }
    rows.push([t('bossRush'), (win && last ? n : run.step) + ' / ' + n], [t('score'), Math.floor(g.score)]);
    buttons.push(win && !last ? { a: 'evNext', label: t('next'), icon: 'play', cls: 'pri' } : retryBtn, { a: 'toHome', label: t('home'), icon: 'home' });
    award(coins);
  } else if (m === 'survival') {
    const wv = g.wave; S().stats.waveBest = Math.max(S().stats.waveBest, wv); S().survivalBest = Math.max(S().survivalBest, Math.floor(g.score));
    coins = Math.round(wv * 12 + g.score / 25 + g.coinGot); rows.push([t('wavesReached'), wv], [t('kills'), g.kills], [t('score'), Math.floor(g.score)]);
    title = t('gameOver'); buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' }); gameOver = true; run.over = true; run.cfg.world = run.world;
    award(coins);
  } else if (m === 'battle') {
    if (win) { S().stats.battleWins++; } coins = (win ? 50 : 10) + g.coinGot; rows.push([t('kills'), g.kills], [t('score'), Math.floor(g.score)]);
    buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' }); award(coins);
  } else {
    const idx = run.cfg.stage, rec = S().stages[idx] || (S().stages[idx] = { stars: 0, best: 0, bestTime: 0 });
    if (win) {
      const ns = newStars(g, def), gain = Math.max(0, ns - rec.stars); stars = ns;
      if (!g.took) S().stats.noHit++;
      if (ns >= 3 && rec.stars < 3 && !['survive', 'defend'].includes(def.mission)) S().stats.speedStars++;
      rec.stars = Math.max(rec.stars, ns); rec.best = Math.max(rec.best, Math.floor(g.score));
      const prevBest = rec.bestTime; if (!rec.bestTime || g.time < rec.bestTime) rec.bestTime = Math.round(g.time * 10) / 10;
      if (m !== 'daily') { if (idx + 2 > S().unlocked && idx + 1 < NS) { S().unlocked = idx + 2; S().newUnlock = idx + 1; } }
      if (def.boss) { S().bosses[def.world] = true; S().stats.bossWins = Object.keys(S().bosses).length; }
      if (m === 'coop') S().stats.coopWins++;
      coins = Math.round(g.score / 10) + 20 + 10 * gain + g.coinGot;
      if (m === 'daily') { if (!S().daily.done) { S().daily.done = true; S().stats.dailyWins++; coins += 100; } S().daily.bestScore = Math.max(S().daily.bestScore, Math.floor(g.score)); }
      rows.push([t('score'), Math.floor(g.score)], [t('time'), Math.floor(g.time / 60) + ':' + String(Math.floor(g.time % 60)).padStart(2, '0') + (prevBest && g.time < prevBest ? '  ' + t('newBest') : '')], [t('kills'), g.kills]);
      if (def.mission === 'coins') rows.push([t('coins'), g.coinGot]);
      sub = m === 'daily' ? DAILY_MODS.find(x => x.id === g.daily.mod).name : '';
      if (m === 'timeattack') { title = t('timeattack'); }
      if (m === 'daily') buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' });
      else {
        if (idx + 1 < NS) buttons.push({ a: 'next', label: t('next'), icon: 'play', cls: 'pri' });
        buttons.push({ a: 'retry', label: t('retry'), icon: 'refresh' }, { a: 'toMap', label: t('world'), icon: 'globe' });
      }
      if (idx === NS - 1 && m !== 'daily') { sub = t('allStars'); }
    } else {
      coins = Math.round(g.score / 40) + g.coinGot; rows.push([t('score'), Math.floor(g.score)], [t('time'), Math.floor(g.time) + 's']);
      if (g.reason === 'time') sub = t('time') + '!'; else if (g.reason === 'core') sub = t('m_defend');
      if (run.livesOn) { run.lives--; if (run.lives <= 0) { gameOver = true; run.over = true; run.lives = 3; } else rows.push([t('lives'), run.lives]); }
      buttons.push(retryBtn, m === 'daily' ? { a: 'toHome', label: t('home'), icon: 'home' } : { a: 'toMap', label: t('world'), icon: 'globe' });
    }
    award(coins);
  }
  const awards = UI.collect || []; UI.collect = null;
  if (xp && m !== 'event') rows.push(['XP', '+' + xp]);
  if (!win && !sub && g.ps[0] && !g.ps[0].alive) { const c = String(g.ps[0].cause || ''); sub = t(c === 'self' ? 'dSelf' : c.startsWith('enemy:') || c === 'player' ? 'dEnemy' : 'dHazard'); }
  const showRes = () => { UI.hud.show(false); UI.result({ result: g.result || 'lose', title, sub, stars, rows, coins, buttons, gameOver, awards }); };
  // a win leaves time to watch the hero dance before the card comes up
  setTimeout(() => { if (main.state === 'result' && main.run === run && main.g === g) showRes(); }, win && !S().cfg.rm ? 1900 : 250);
  if (!win && g.result === 'draw') { /* draw handled by title */ }
}

/* ---------- app callbacks used by the UI ---------- */
const app = {
  startCustom(level) { goFullscreen(); startRun(newRun({ mode: 'custom', stage: 0, world: level.world, custom: level })); },
  evNext() { startRun(main.run); },
  toEditor() { leave('editor'); },
  startStage(i, mode) {
    goFullscreen();
    const m = mode === 'coop' ? 'coop' : mode === 'timeattack' ? 'timeattack' : 'campaign';
    startRun(newRun({ mode: m, stage: i, world: STAGES[i].world }));
  },
  startMode(mode, o) {
    goFullscreen();
    if (mode === 'daily') startRun(newRun({ mode: 'daily', stage: 0, world: 0 }));
    else startRun(newRun({ mode, world: o.world || 0, stage: 0 }));
  },
  resume() { resume(); },
  restart() { restartRun(); },
  toHome() { leave('home'); },
  toMap() { leave('map'); },
  next() { const run = main.run, i = run.cfg.stage + 1; if (i >= NS || i >= S().unlocked) { leave('map'); return; } withStory(i, run.mode, () => { run.cfg = { ...run.cfg, stage: i, world: STAGES[i].world }; run.stage = i; run.submitted = false; startRun(run); }); },
  playStage(i, mode) { withStory(i, mode || 'campaign', () => app.startStage(i, mode)); },
  relayout() { layout(); },
  /* online: build the arena, then wait until everyone is ready */
  async netStart(cfg, info) {
    if (main.g) stopGame();
    main.state = 'menu';
    const run = newRun(cfg); run.online = info; run.livesOn = false;
    await startRun(run);
    return main.run === run ? main.g : null;
  },
  netGo() { if (!main.netWait) return; main.netWait = false; main.last = performance.now(); UI.banner(''); if (main.g) for (const p of main.g.ps) if (p.ai) p.think = 1.2; },
  netQuit() { stopGame(); UI.closeModal(); loaderOff(); UI.clear(); audio.resumeMusic(); audio.music('menu'); main.run = null; main.netWait = false; main.state = 'menu'; },
  cfgChanged(k) { applyCfg(); if (k === 'lang' || k === 'all') { UI.refresh(); } if (k === 'quality') layout(); },
  showHero(h, tintId, auraId) {
    const aura = AURAS.find(x => x.id === auraId);
    const land = innerWidth > innerHeight * 1.15 && innerWidth >= 560; let sy = 0;
    if (!land) { const panel = document.querySelector('.screen.hs:not(.out) > .glass'); if (panel) sy = Math.max(0, 0.56 - ((panel.offsetTop + 60) / 2) / innerHeight); }
    showcase(h, tintId, { shift: land ? 0.24 : 0, shiftY: sy, color: aura && aura.color });
  },
  cheer() { main.R.cheer(); },
  equipped() { app.toHome(); setTimeout(() => main.R.cheer(), 450); },
  spin(dx) { main.R.spin(dx); },
  preview(w) { S().lastWorld = w; showcase(null, null, { shift: 0, hide: true }); audio.music(WORLDS[w].music); },
  onScreen(name) {
    if (main.state !== 'menu') return;
    // the shop and heroes have their own tune; worlds and map play the world's track (see preview)
    if (main.musicStarted) { if (name === 'shop' || name === 'heroes') audio.music('shop'); else if (!['worlds', 'map', 'settings'].includes(name)) audio.music('menu'); }
    if (name === 'home') showcase(null, null, { shift: shiftFor(), shiftY: innerHeight > innerWidth ? 0.07 : innerHeight <= 560 ? -0.14 : 0 });
    else if (name !== 'heroes' && name !== 'shop' && name !== 'map') showcase(null, null, { shift: 0, hide: true });
    layout();
  },
  showMap(w) {
    if (!main.R || !main.R.showMap || main.state !== 'menu') return;
    main.R.showMap(w, { unlocked: S().unlocked, stars: i => (S().stages[i] && S().stages[i].stars) || 0, boss: i => BOSSES[WORLDS[i].id].model });
    audio.music(WORLDS[w].music);
  },
  mapPick: (x, y) => main.R && main.R.mapPick ? main.R.mapPick(x, y) : -1,
  afterBuy() { award(0); },
  claimStreak() { const n = store.claimStreak(); if (n >= 0 && S().streak.claimedDay === store.dayKey()) { const r = DAILY_REWARDS[n]; S().coins += r; S().stats.coinsEarned += r; UI.toast('+' + r, 'gold', 'coin'); audio.play('claim'); award(0); store.persist(true); } },
  claimMission(id) { const m = DAILY_MISSIONS.find(x => x.id === id), D = S().daily; if (!m || D.claimed[id] || (D.progress[id] || 0) < m.n) return; D.claimed[id] = 1; S().coins += m.reward; S().stats.coinsEarned += m.reward; UI.toast('+' + m.reward, 'gold', 'coin'); audio.play('claim'); award(0); },
  exportCode: () => store.exportCode(),
  importCode(c) { const ok = store.importCode(c); if (ok) { applyCfg(); } return ok; },
  resetCfg() { store.resetCfg(); applyCfg(); layout(); },
  resetAll() { store.reset(); store.rollDaily(); applyCfg(); showcase(); },
  skipTutorial,
  canInstall: () => !!main.installEvt,
  install() { if (main.installEvt) { main.installEvt.prompt(); main.installEvt = null; } },
  offline() {
    if (!('serviceWorker' in navigator)) { UI.toast(t('offlineFail'), 'bad'); return; }
    UI.toast(t('loading'), '', 'download'); fillAsked = true; fillOffline();
  }
};

/* save the whole game on the phone so it plays without internet */
let fillAsked = false;
const fillOffline = () => { if (navigator.onLine !== false) navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage('FILL')); else if (fillAsked) { fillAsked = false; UI.toast(t('offlineFail'), 'bad'); } };
function onFill(e) {
  const m = e.data; if (!m || m.type !== 'fill' || !m.end) return;
  let seen = false; try { seen = localStorage.getItem('ba-offline') === VERSION; if (!m.failed) localStorage.setItem('ba-offline', VERSION); } catch (x) { /* private window */ }
  if (fillAsked) UI.toast(t(m.failed ? 'offlineFail' : 'offlineOk'), m.failed ? 'bad' : 'good', 'check');
  else if (!m.failed && !seen && main.state === 'menu') UI.toast(t('offlineOk'), 'good', 'check');
  fillAsked = false;
}
function pause() {
  if (main.state !== 'play' || main.paused) return;
  if (main.run && main.run.online) { online.askLeave(); return; }
  main.paused = true; main.state = 'pause'; input.clear(); input.enabled = false; audio.pauseMusic(); UI.pauseScreen();
  $('touch').hidden = true; $('touch2').hidden = true; // the pause menu has the screen to itself
}
function resume() {
  if (main.state !== 'pause') return;
  UI.hideScreens(); UI.stack = []; main.paused = false; main.state = 'play'; $('touch').hidden = false; $('touch2').hidden = !(main.g && main.g.mode === 'coop'); input.enabled = true; main.last = performance.now(); audio.resumeMusic(); if (main.g) audio.music(trackFor(main.g));
}
function restartRun() {
  const run = main.run; if (!run) return; UI.hideScreens(); UI.closeModal();
  if (run.over) { submitRun(run); run.total = 0; run.submitted = false; run.over = false; }
  if (main.state === 'pause' && run.livesOn) { run.lives--; if (run.lives <= 0) { run.lives = 3; run.total = 0; if (run.mode === 'rush') run.step = 0; } }
  startRun(run);
}
function leave(where) {
  const run = main.run; if (run) submitRun(run);
  stopGame(); UI.clear(); audio.resumeMusic(); audio.music('menu');
  if (where === 'map' && run) { const w = run.cfg.stage != null && run.mode !== 'survival' && run.mode !== 'battle' ? STAGES[run.cfg.stage].world : S().lastWorld; S().lastWorld = w; UI.screen('worlds', { mode: run.mode === 'coop' || run.mode === 'timeattack' ? run.mode : 'campaign', world: w }); }
  else if (where === 'editor') { main.state = 'menu'; UI.screen('home'); UI.screen('editor'); }
  else UI.screen('home');
  main.run = null; main.state = 'menu';
}

/* ---------- global wiring ---------- */
input.onAction = a => {
  if (a === 'pause') { if (main.state === 'play') pause(); else if (main.state === 'pause') resume(); }
  else if (a === 'hidden') { if (main.state === 'play' && S().cfg.autoPause) pause(); audio.suspend(); }
  else if (a === 'mute') toggleMute();
  else if (a === 'camera') cycleCam();
  else if (a === 'zoomIn') zoom(1.2);
  else if (a === 'zoomOut') zoom(1 / 1.2);
  else if (a === 'view') { if (main.R) { main.R.resetView(); S().cfg.zoom = 1; store.persist(); UI.toast(t('viewReset'), '', 'target'); } }
  else if (a === 'fullscreen') toggleFs();
};
function zoom(k) { if (!main.R || main.state !== 'play') return; S().cfg.zoom = main.R.zoomBy(k); store.persist(); }
input.onCam = (k, dx, dy) => { if (!main.R || main.state !== 'play') return; if (k !== 1) zoom(k); if (dx || dy) main.R.panBy(dx, dy); };
for (const [id, a] of [['bZin', 'zoomIn'], ['bZout', 'zoomOut'], ['bView', 'view']]) $(id).addEventListener('click', () => input.act(a));
$('bCtrl').addEventListener('click', () => { const o = ['dpad', 'joy', 'swipe'], n = o[(o.indexOf(S().cfg.ctrl) + 1) % 3]; S().cfg.ctrl = n; store.persist(); input.clear(); applyCfg(); UI.toast(t('controls') + ': ' + t({ dpad: 'cDpad', joy: 'cJoy', swipe: 'cSwipe' }[n]), '', 'gamepad'); });
function toggleMute() { audio.setMuted(!audio.isMuted()); S().cfg.muted = audio.isMuted(); store.persist(); UI.hud.setSound(audio.isMuted()); }
function cycleCam() { const o = ['auto', 'angled', 'top', 'chase'], n = o[(o.indexOf(S().cfg.cam) + 1) % o.length]; S().cfg.cam = n; store.persist(); main.R.setCamMode(n); UI.toast(t('camera') + ': ' + t({ auto: 'camAuto', angled: 'camAngled', top: 'camTop', chase: 'camChase' }[n]), '', 'camera'); }
function toggleFs() { const d = document, e = d.documentElement; if (!d.fullscreenElement) (e.requestFullscreen || e.webkitRequestFullscreen || (() => {})).call(e); else (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d); }
function goFullscreen() {
  const d = document, e = d.documentElement;
  if (!S().cfg.fs || !document.body.classList.contains('has-touch') || d.fullscreenElement || !e.requestFullscreen) return;
  e.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
/* Android back button: close popup, pause or go back one screen instead of leaving the game */
function guardBack() { if (!history.state || !history.state.bomber) history.pushState({ bomber: 1 }, ''); }
function onBack() {
  let handled = true;
  if (main.storyEnd) main.storyEnd();
  else if (main.state === 'revive') declineRevive(); // must run before the popup check, or the game stays stuck without it
  else if (main.state === 'result' && main.run && main.run.online) actionsNetBack(); // closing this popup would strand the player
  else if (!$('modal').hidden) UI.closeModal();
  else if (main.state === 'menu' && UI.curName === 'lobby') { const b = document.querySelector('.screen:not(.out) [data-a="netBack"]'); if (b) b.click(); }
  else if (main.state === 'play') pause();
  else if (main.state === 'pause') { if (UI.curName === 'pause') resume(); else UI.back(); }
  else if (main.state === 'result') leave(main.run && main.run.mode === 'custom' ? 'editor' : 'home');
  else if (main.state === 'menu' && UI.curName && UI.curName !== 'home') UI.back();
  else if (main.state === 'intro') endIntro();
  else if (main.state !== 'loading') handled = false;
  if (handled) guardBack(); else history.back();
}
const actionsNetBack = () => { const b = document.querySelector('#modal [data-a="netLobby"]'); if (b) b.click(); };
function refreshShowcase() { if (main.R && main.state === 'menu') { if (UI.curName === 'home') showcase(null, null, { shift: shiftFor(), shiftY: innerHeight > innerWidth ? 0.07 : innerHeight <= 560 ? -0.14 : 0 }); else if (UI.curName === 'heroes' || UI.curName === 'shop') UI.refresh(); else if (UI.curName === 'map') app.showMap(S().lastWorld); else showcase(null, null, { shift: 0, hide: true }); } }

async function boot() {
  store.load(); store.rollDaily(); syncAfterLoad();
  document.body.classList.toggle('has-touch', matchMedia('(pointer: coarse)').matches || location.search.includes('touch'));
  main.R = await makeRenderer(); main.R.fx = main.fx; main.R.onThunder = () => { audio.play('thunder'); }; main.R.onBolt = () => flash('bolt');
  input.enabled = false; initInput(); initTouch();
  UI.init(app); applyCfg(); watchText(document.body); watchText3d(document.body);
  initOnline(app);
  addEventListener('popstate', onBack);
  addEventListener('pointerup', guardBack);
  $('intro').addEventListener('pointerdown', () => { if (performance.now() - main.introFrom > 500) endIntro(); });
  addEventListener('keydown', e => { if (main.state === 'intro' && !e.repeat) { e.stopImmediatePropagation(); e.preventDefault(); endIntro(); } }, true);
  $('bPause').onclick = pause; $('bCam').onclick = cycleCam; $('bSnd').onclick = toggleMute;
  $('stage').addEventListener('pointerdown', e => { audio.unlock(); main.spinX = e.clientX; });
  addEventListener('pointerdown', () => { audio.unlock(); if (!main.musicStarted) { main.musicStarted = true; audio.music(main.g && main.state !== 'menu' ? trackFor(main.g) : 'menu'); } }, { once: false });
  // drag to spin the hero on menu screens
  let drag = null;
  addEventListener('pointerdown', e => { if (e.target.closest('#spinzone')) drag = e.clientX; });
  addEventListener('pointermove', e => { if (drag != null) { main.R.spin((e.clientX - drag) * 0.012); drag = e.clientX; } });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); main.installEvt = e; });
  const upd = $('upd'); upd.textContent = t('update');
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { upd.textContent = t('update'); upd.hidden = false; upd.onclick = () => location.reload(); } });
    navigator.serviceWorker.addEventListener('message', onFill);
    const auto = () => { if (!(navigator.connection && navigator.connection.saveData)) fillOffline(); };
    navigator.serviceWorker.ready.then(() => setTimeout(auto, 2500)); addEventListener('online', auto);
    navigator.serviceWorker.register('sw.js').then(r => setInterval(() => r.update().catch(() => {}), 30 * 60 * 1000)).catch(() => {});
  }
  main.state = 'menu';
  UI.screen('home'); loaderOff();
  const q = location.search;
  const lvl = new URLSearchParams(q).get('lvl');
  if (lvl) { history.replaceState(null, '', location.pathname); setTimeout(() => openShared(lvl), 300); }
  if (/mode=daily/.test(q)) setTimeout(() => app.startMode('daily', {}), 400); else if (/mode=coop/.test(q)) setTimeout(() => UI.screen('worlds', { mode: 'coop' }), 300);
  main.last = performance.now(); requestAnimationFrame(frame);
}
function syncAfterLoad() { for (const h of HEROES) { const u = h.unlock; if (!S().ownHeroes.includes(h.id) && ((u.t === 'stars' && store.totalStars() >= u.n) || (u.t === 'ach' && S().ach[u.id]))) S().ownHeroes.push(h.id); } }

Object.assign(main, { S, store, UI, app, startRun, pause, resume, stopGame, applyCfg, showcase, layout, newRun });
boot().catch(e => { console.error(e); const l = $('ltxt'); if (l) l.textContent = 'Error: ' + e.message; });
void svg; void ITEMS; void ENEMY_TYPES; void icons_ok;
