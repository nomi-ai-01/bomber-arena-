/* Save data (one JSON object), migration from v1/v2 keys, daily helpers and the leaderboard client. */
import { NS, HEROES, DAILY_MISSIONS, ACHIEVEMENTS, powerPrice } from './config.js';

export const TEST = typeof location !== 'undefined' && /[?&]test\b/.test(location.search);
const KEY = TEST ? 'bomber-save-test' : 'bomber-save-v3';
export const dayKey = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
export const weekKey = (d = new Date()) => { const day = dayKey(d); return 'w' + Math.floor((day + 3) / 7); };

const defaults = () => ({
  v: 3, coins: 0, hero: 'rogue', hero2: 'shiba', ownHeroes: ['rogue', 'shiba', 'fox'], ownTints: ['none'], ownAuras: ['hero'], tint: 'none', aura: 'hero', boost: {}, boostOff: {}, upg: {}, // heroId -> {spd, bomb, ...} bought power dots
  stages: {}, // index -> {stars, best, bestTime}
  unlocked: 1, lives: 3, best: 0, survivalBest: 0, tutorialDone: false,
  stats: { wins: 0, bricks: 0, kills: 0, items: 0, maxCombo: 0, bossWins: 0, coinsEarned: 0, noHit: 0, speedStars: 0, dailyWins: 0, bestStreak: 0, waveBest: 0, battleWins: 0, coopWins: 0, teleUses: 0, purchases: 0, plays: 0, coinPick: 0 },
  ach: {}, bosses: {},
  daily: { day: -1, missions: [], progress: {}, claimed: {}, done: false, bestScore: 0 },
  streak: { last: -1, count: 0, claimedDay: -1 },
  spinDay: -1,
  cfg: { tune: 'menu', muted: false, fs: true, music: 0.7, sfx: 0.9, vib: true, quality: 'auto', cam: 'auto', ctrl: 'dpad', ctrlSize: 1, zoom: 1, master: 1, shadows: true, scenery: true, weather: true, fxq: 'normal', bright: 1, tilt: 0, fps: false, limit30: false, awake: true, shake: true, btnAlpha: 1, bombSize: 1, camBtns: true, danger: true, popups: true, badges: true, hints: true, tags: true, autoPause: true, story: true, left: false, lang: 'en', cb: false, rm: false, diff: 1 },
  levels: [], draft: null, season: null, event: null, name: '', lastWorld: 0, newUnlock: -1, seen: {}, lb: []
});

let save = defaults();
const merge = (a, b) => { for (const k in b) { if (k === '__proto__') continue; if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; } return a; };

function migrate() {
  // v1/v2 localStorage keys
  const g = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const old = {};
  if (g('bomber-coins')) old.coins = +g('bomber-coins') || 0;
  if (g('bomber-unlocked')) old.unlocked = Math.min(NS, Math.max(1, +g('bomber-unlocked') || 1));
  if (g('bomber-best')) old.best = +g('bomber-best') || 0;
  if (g('bomber-name')) old.name = g('bomber-name');
  return old;
}

/* removed heroes: give back what was paid for them and for their power dots */
const GONE = { golem: 600, panda: 0, penguin: 0, pig: 0, chicken: 0, yeti: 120, deer: 120, crab: 150, cat: 150, bunny: 180 };
function dropRemoved(s) {
  for (const id of s.ownHeroes.filter(h => h in GONE)) {
    s.coins += GONE[id];
    for (const n of Object.values((s.upg && s.upg[id]) || {})) for (let i = 1; i <= n; i++) s.coins += powerPrice(i);
    if (s.upg) delete s.upg[id];
  }
  s.ownHeroes = s.ownHeroes.filter(h => !(h in GONE));
  for (const id of ['shiba', 'fox']) if (!s.ownHeroes.includes(id)) s.ownHeroes.push(id);
  if (s.hero in GONE) s.hero = 'shiba';
  if (s.hero2 in GONE) s.hero2 = 'shiba';
}
/* tester mode (?test in the address): its own save, every coin and stage, no leaderboard */
function testKit(s) {
  s.coins = 999999; s.unlocked = NS; s.tutorialDone = true;
  for (const h of HEROES) if ((h.unlock.t === 'stars' || h.unlock.t === 'ach') && !s.ownHeroes.includes(h.id)) s.ownHeroes.push(h.id);
}
export function load() {
  save = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) merge(save, JSON.parse(raw));
    else if (!TEST) merge(save, migrate());
  } catch (e) { /* private mode: keep defaults */ }
  // players coming from 3.0 get the new zoomed camera once
  if (!save.cam31) { if (save.cfg.cam === 'angled') save.cfg.cam = 'auto'; save.cam31 = true; }
  // 3.5: a full-body hero and on-screen arrow buttons for everyone (both can be changed back)
  if (!save.v35) { if (!save.ownHeroes.includes('rogue')) save.ownHeroes.push('rogue'); if (save.hero === 'panda') save.hero = 'rogue'; if (save.cfg.ctrl === 'joy') save.cfg.ctrl = 'dpad'; save.v35 = true; }
  // 3.6: players who had finished the old last stage get the new city world
  if (save.unlocked === 28 && save.stages[27] && save.stages[27].stars) save.unlocked = 29;
  if (save.unlocked === 32 && save.stages[31] && save.stages[31].stars) save.unlocked = 33;
  dropRemoved(save);
  if (!save.ownHeroes.includes(save.hero)) save.hero = save.ownHeroes[0];
  if (!HEROES.find(h => h.id === save.hero)) save.hero = 'rogue';
  if (TEST) testKit(save);
  return save;
}
let timer = 0;
export function persist(now) {
  const run = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } };
  if (now) { clearTimeout(timer); run(); } else { clearTimeout(timer); timer = setTimeout(run, 250); }
}
export const S = () => save;
export function resetCfg() { const lang = save.cfg.lang; save.cfg = defaults().cfg; save.cfg.lang = lang; persist(true); }
export function reset() { save = defaults(); if (TEST) testKit(save); persist(true); return save; }

export function exportCode() { try { return btoa(unescape(encodeURIComponent(JSON.stringify(save)))); } catch (e) { return ''; } }
export function importCode(code) {
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(String(code).trim()))));
    if (!o || typeof o !== 'object') return false;
    if (o.v === 3) { save = merge(defaults(), o); dropRemoved(save); }
    else { // old format: {"bomber-coins":..}
      const d = defaults();
      if (o['bomber-coins'] != null) d.coins = +o['bomber-coins'] || 0;
      if (o['bomber-unlocked'] != null) d.unlocked = Math.min(NS, Math.max(1, +o['bomber-unlocked'] || 1));
      if (o['bomber-best'] != null) d.best = +o['bomber-best'] || 0;
      save = d;
    }
    persist(true); return true;
  } catch (e) { return false; }
}

export const totalStars = () => Object.values(save.stats && save.stages).reduce((a, s) => a + (s.stars || 0), 0);

/* ---------- daily rollover: missions, streak ---------- */
export function rollDaily() {
  const today = dayKey();
  if (save.daily.day !== today) {
    const pool = DAILY_MISSIONS.map((m, i) => [m, ((today * 31 + i * 17) % 97)]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0].id);
    save.daily = { day: today, missions: pool, progress: {}, claimed: {}, done: false, bestScore: 0 };
  }
  if (save.streak.last !== today) {
    save.streak.count = save.streak.last === today - 1 ? save.streak.count : (save.streak.last < 0 ? 0 : 0);
  }
  persist();
}
export function streakStatus() {
  const today = dayKey();
  const alive = save.streak.last === today || save.streak.last === today - 1;
  return { count: alive ? save.streak.count : 0, canClaim: save.streak.claimedDay !== today, today };
}
export function claimStreak() {
  const today = dayKey(), st = streakStatus();
  if (!st.canClaim) return 0;
  const n = (st.count % 7);
  save.streak.count = st.count + 1; save.streak.last = today; save.streak.claimedDay = today;
  save.stats.bestStreak = Math.max(save.stats.bestStreak, save.streak.count);
  persist(); return n;
}
export function addProgress(key, n = 1) {
  rollDaily();
  const d = save.daily;
  for (const id of d.missions) { const m = DAILY_MISSIONS.find(x => x.id === id); if (m && m.key === key) d.progress[id] = (d.progress[id] || 0) + n; }
}

/* ---------- achievements ---------- */
export function checkAchievements() {
  const got = [];
  const stats = { ...save.stats, stars: totalStars() };
  for (const a of ACHIEVEMENTS) {
    if (!save.ach[a.id] && (stats[a.key] || 0) >= a.n) { save.ach[a.id] = Date.now(); save.coins += a.reward; got.push(a); }
  }
  if (got.length) persist();
  return got;
}

/* ---------- leaderboard (Firebase Realtime Database, public + validated by rules) ---------- */
const LB_URL = 'https://bomber-arena-default-rtdb.firebaseio.com';
export const LB_MAX = 60000, LB_GAP = 20000, LB_DAY = 12;
export const cleanName = n => String(n || '').replace(/[^\w .\-]/g, '').trim().slice(0, 12);
const qGet = () => { try { return JSON.parse(localStorage.getItem('bomber-queue3') || '[]'); } catch (e) { return []; } };
const qSet = a => { try { localStorage.setItem('bomber-queue3', JSON.stringify(a.slice(-10))); } catch (e) { /* ignore */ } };
let flushing = null; // one sender at a time, so a score is never posted twice
export function flushQueue() {
  if (flushing) return flushing;
  return (flushing = (async () => {
    if (!navigator.onLine) return;
    const q = qGet(); if (!q.length) return;
    const rest = [];
    for (const e of q) { try { const r = await fetch(LB_URL + '/scores.json', { method: 'POST', body: JSON.stringify(e) }); if (!r.ok) rest.push(e); } catch (x) { rest.push(e); } }
    const sent = new Set(q.map(e => e.t));
    qSet(rest.concat(qGet().filter(e => !sent.has(e.t)))); // keep scores added while sending
  })().finally(() => { flushing = null; }));
}
/* scores saved while offline are sent when the game starts again or the internet returns */
addEventListener('online', () => flushQueue());
setTimeout(flushQueue, 4000);
/* returns 'ok' | 'skipped' | 'needName' */
export async function submitScore(score) {
  if (TEST || score <= 0 || score > LB_MAX) return 'skipped';
  let last = 0, cnt = 0, day = '';
  try { last = +localStorage.getItem('bomber-lsub3') || 0; [day, cnt] = (localStorage.getItem('bomber-lday3') || '').split('|'); cnt = +cnt || 0; } catch (e) { /* ignore */ }
  const today = new Date().toDateString(); if (day !== today) cnt = 0;
  if (Date.now() - last < LB_GAP || cnt >= LB_DAY) return 'skipped';
  const name = cleanName(save.name); if (!name) return 'needName';
  try { localStorage.setItem('bomber-lsub3', String(Date.now())); localStorage.setItem('bomber-lday3', today + '|' + (cnt + 1)); } catch (e) { /* ignore */ }
  qSet(qGet().concat([{ n: name, s: Math.floor(score), t: Date.now(), w: weekKey() }]));
  await flushQueue(); return 'ok';
}
export async function fetchTop(weekly) {
  if (!navigator.onLine) return null;
  try {
    const url = weekly ? LB_URL + '/scores.json?orderBy="w"&equalTo="' + weekKey() + '"' : LB_URL + '/scores.json?orderBy="s"&limitToLast=30';
    let r = await fetch(url), o = await r.json();
    if (!r.ok || (o && o.error)) { r = await fetch(LB_URL + '/scores.json?orderBy="$key"&limitToLast=80'); o = await r.json(); }
    let a = Object.values(o || {}).filter(x => x && typeof x.s === 'number');
    if (weekly) a = a.filter(x => x.w === weekKey());
    return a.sort((x, y) => y.s - x.s).slice(0, 10).map(x => ({ n: cleanName(x.n) || 'Player', s: x.s }));
  } catch (e) { return null; }
}
