/* DOM user interface: menus, HUD, modals, toasts. Talks to the rest of the game only through `UI.app` callbacks. */
import * as juice from './juice.js';
import { svg } from './icons.js';
import { t, getLang } from './i18n.js';
import { WORLDS, STAGES, NS, HEROES, TINTS, AURAS, RARITY, ENEMY_TYPES, BOSSES, ITEMS, ACHIEVEMENTS, DAILY_MISSIONS, DAILY_REWARDS, DAILY_MODS, TIPS, VERSION, POWERS, powerDots, powerPrice, powerBonus, BOOSTS, SKILLS } from './config.js';
import { S, persist, totalStars, rollDaily, streakStatus, cleanName, fetchTop, dayKey } from './storage.js';
import { } from './stages.js';
import { tierReached, claimable, TIERS } from './season.js';
import { play as sfx } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const MISSION_ICON = { clear: 'skull', timed: 'clock', coins: 'coin', survive: 'heart', defend: 'tower', survival: 'flame', battle: 'modes' };
const stageMission = s => s.boss ? 'm_boss' : 'm_' + s.mission;

/* the power buttons a hero gets, with their pictures */
const skillChips = h => `<div class="skchips">${h.skills.map(id => { const k = SKILLS[id]; return `<span class="skchip" title="${esc(k.desc)}"><img src="ui/pw/${id}.webp" alt=""><span><b>${k.name}</b><small>${k.desc}</small></span></span>`; }).join('')}</div>${h.passive ? `<p class="mut small pas">${esc(h.passive)}</p>` : ''}`;
export const UI = {
  app: null, stack: [], cur: null, curName: '', hudKey: '', hudSlow: 0,

  init(app) {
    this.app = app; this.root = $('screens');
    $('bPause').innerHTML = svg('pause'); $('bCam').innerHTML = svg('camera'); $('bSnd').innerHTML = svg('sound'); $('bombBtn').innerHTML = svg('bomb'); $('bombBtn2').innerHTML = svg('bomb');
    $('bZin').innerHTML = svg('plus'); $('bZout').innerHTML = svg('minus'); $('bView').innerHTML = svg('target'); $('bCtrl').innerHTML = svg('gamepad');
    // every kind of tap has its own sound; buying, equipping and claiming play theirs where they happen
    document.body.addEventListener('click', e => {
      const el = e.target.closest('.btn, .ib, .sq, .card, .hcard, .stg, .wtab, .stab, .tgl, .seg button, .mode'); if (!el) return;
      const a = el.dataset.a || '';
      if (/^(equip|equipItem|buyHero|buyItem|buyBoost|power|claimStreak|claimM)$/.test(a)) return;
      if (a === 'pick' && el.dataset.h) sfx('voice', el.dataset.h);
      else sfx(a === 'back' ? 'back' : /^(tab|stab|rtab|slot|world)$/.test(a) || el.matches('.wtab') ? 'tab' : /^(tgl|togBoost|muteT|segv)$/.test(a) ? 'toggle' : a === 'play' ? 'start' : /^(closeM|confirmNo|nameNo)$/.test(a) ? 'close' : 'click');
    }, true);
  },

  /* ---------- screen stack ---------- */
  screen(name, params = {}, opts = {}) {
    const prev = this.cur;
    if (!opts.replace && this.curName && this.curName !== 'home' && prev && !opts.noPush) this.stack.push({ name: this.curName, params: this.curParams });
    if (name === 'home') this.stack = [];
    // same screen redrawn (toggle, tab): swap at once, keep the scroll place, no entrance animation
    const same = !!prev && this.curName === name, top = same ? (prev.querySelector('.scroll') || {}).scrollTop || 0 : 0;
    this.curName = name; this.curParams = params;
    const el = document.createElement('div'); el.className = 'screen ' + (R[name].cls || '');
    el.innerHTML = R[name](params);
    this.root.appendChild(el); this.cur = el;
    if (same) { prev.remove(); el.style.animation = 'none'; const sc = el.querySelector('.scroll'); if (sc && this.curTab === params.tab) sc.scrollTop = top; }
    else if (prev) { prev.classList.add('out'); setTimeout(() => prev.remove(), 210); }
    this.curTab = params.tab;
    el.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a && A[a.dataset.a]) A[a.dataset.a](a, params, e); });
    el.addEventListener('input', e => { const a = e.target.closest('[data-i]'); if (a && A[a.dataset.i]) A[a.dataset.i](a, params, e); });
    if (R[name].post) R[name].post(el, params);
    if (this.app.onScreen) this.app.onScreen(name, params);
    return el;
  },
  back() {
    const p = this.stack.pop();
    if (p) this.screen(p.name, p.params, { noPush: true }); else this.screen('home');
  },
  refresh() { if (this.curName) this.screen(this.curName, this.curParams, { replace: true, noPush: true }); },
  clear() { this.root.innerHTML = ''; this.cur = null; this.curName = ''; this.stack = []; },
  hideScreens() { const c = this.cur; this.cur = null; this.curName = ''; if (c) { c.classList.add('out'); setTimeout(() => c.remove(), 210); } },

  /* ---------- modal / toast ---------- */
  modal(html, center = false) {
    const m = $('modal'); m.className = center ? 'center' : ''; m.innerHTML = '<div class="sheet">' + html + '</div>'; if (m.hidden) sfx('open'); m.hidden = false;
    m.onclick = e => { if (e.target === m) this.closeModal(); const a = e.target.closest('[data-a]'); if (a && A[a.dataset.a]) A[a.dataset.a](a, this.curParams, e); };
    m.oninput = e => { const a = e.target.closest('[data-i]'); if (a && A[a.dataset.i]) A[a.dataset.i](a, this.curParams, e); };
    return m;
  },
  closeModal() { const m = $('modal'); m.hidden = true; m.innerHTML = ''; },
  /* While `collect` is an array, messages are gathered for the result card instead of popping up over it. */
  collect: null, tq: [],
  toast(msg, kind = '', icon = '') {
    if (this.collect) { this.collect.push({ msg, icon }); return; }
    this.tq.push({ msg, kind, icon }); this.pumpToasts();
  },
  pumpToasts() {
    const box = $('toasts');
    while (this.tq.length && box.children.length < ($('hud').hidden && $('modal').hidden ? 2 : 1)) {
      const { msg, kind, icon } = this.tq.shift(), d = document.createElement('div'); d.className = 'toast ' + (kind || 'info');
      const pr = /^(.*?)\s*\+(\d+)$/.exec(msg), ic = icon || { good: 'check', bad: 'close', gold: 'gift' }[kind] || 'info';
      const head = ic === 'trophy' ? L('Achievement!', 'Kamyabi!') : kind === 'gold' && ic !== 'check' ? L('Reward!', 'Inaam!') : kind === 'bad' ? L('Oops!', 'Ruko!') : kind === 'good' || ic === 'check' ? L('Done!', 'Ho gaya!') : L('Notice', 'Khabar');
      d.innerHTML = '<span class="tico">' + svg(ic) + '</span><span class="ttx"><small>' + head + '</small><b>' + esc(pr ? pr[1] || L('Coins added', 'Coins mil gaye') : msg) + '</b></span>' + (pr ? '<span class="tpay">' + svg('coin') + '<b>+' + pr[2] + '</b></span>' : '');
      box.appendChild(d); setTimeout(() => { d.remove(); this.pumpToasts(); }, this.tq.length ? 2000 : 3100);
    }
  },
  confirm(msg, onYes) {
    this.modal(emblem('info') + '<h2>' + esc(msg) + '</h2><div class="row" style="margin-top:14px"><button class="btn bad grow" data-a="confirmYes">' + t('yes') + '</button><button class="btn grow" data-a="confirmNo">' + t('no') + '</button></div>', true);
    this._yes = onYes;
  },
  askName(cb) {
    this.modal(emblem('hero') + '<h2>' + t('yourName') + '</h2><p class="mut small" style="margin-bottom:10px">A-Z, 0-9, max 12</p><input id="nmi" class="txtin" maxlength="12" autocomplete="off" value="' + esc(S().name) + '" placeholder="Player"><div class="row" style="margin-top:14px"><button class="btn pri grow" data-a="nameOk">' + t('save') + '</button><button class="btn grow" data-a="nameNo">' + t('skip') + '</button></div>', true);
    this._nameCb = cb; setTimeout(() => { const i = $('nmi'); if (i) { i.focus(); i.onkeydown = e => { if (e.key === 'Enter') A.nameOk(); }; } }, 60);
  },

  /* ---------- HUD ---------- */
  hud: {
    show(on) { $('hud').hidden = !on; if (!on) { $('bossBar').hidden = true; UI.hudKey = ''; } },
    setup(g, run) {
      UI.hudKey = ''; UI.g = g; UI.run = run;
      $('bCam').hidden = false;
    },
    update(g, run, force) {
      const now = performance.now(); if (!force && now - UI.hudSlow < 90) return; UI.hudSlow = now;
      const hum = g.ps.filter(p => p.human >= 0 && (!g.online || p.human === g.local)), p = hum[0];
      const en = g.enemies().filter(e => e.type !== 'rival' || true).length;
      let c = '';
      if (run.livesOn) c += '<span class="chip">' + svg('heart') + (run.lives) + '</span>';
      c += '<span class="chip">' + svg('trophy') + Math.floor(g.score) + '</span>';
      const lim = g.def.limit;
      const tm = (g.mission === 'timed' || g.mission === 'survive' || g.mission === 'defend' || (g.mission === 'coins' && lim)) ? Math.max(0, lim - g.time) : g.time;
      c += '<span class="chip ' + (lim && lim - g.time < 10 ? 'bad' : '') + '">' + svg('clock') + fmtTime(tm) + '</span>';
      if (g.mission !== 'coins' && g.coinGot > 0) c += '<span class="chip hcoin">' + svg('coin') + g.coinGot + '</span>';
      if (g.mission === 'coins') c += '<span class="chip hcoin">' + svg('coin') + (g.coinPickCount || 0) + '/' + g.coinGoal + '</span>';
      else if (g.mission === 'defend' && g.core) c += '<span class="chip ' + (g.core.hp <= 3 ? 'bad' : '') + '">' + svg('tower') + g.core.hp + '/' + g.core.max + '</span>';
      else if (g.mission === 'survival') c += '<span class="chip">' + svg('flame') + t('wave') + ' ' + g.wave + '</span><span class="chip">' + svg('skull') + en + '</span>';
      else c += '<span class="chip">' + svg('skull') + en + '</span>';
      let s = '';
      for (const h of hum) {
        const pre = hum.length > 1 ? '<span class="chip s">P' + (h.human + 1) + '</span>' : '';
        s += pre + '<span class="chip s">' + svg('bomb') + h.maxB + '</span><span class="chip s">' + svg('flame') + h.range + '</span><span class="chip s">' + svg('bolt') + Math.round((h.spd - 3.7) / 0.5) + '</span>';
        if (h.sh > 0) s += '<span class="chip s">' + svg('shield') + h.sh + '</span>';
        if (h.kick || h.kickT > 0) s += '<span class="chip s">' + svg('boot') + '</span>';
        for (const [k, key, bad] of [['R', 'remote'], ['P', 'pierce'], ['G', 'ghost'], ['M', 'magnet'], ['T', 'throwT'], ['Q', 'lineT'], ['X', 'slow', 1], ['V', 'rev', 1], ['U', 'shortf', 1]]) if (h[key] > 0) s += '<span class="chip s ' + (bad ? 'bad' : 't') + '">' + svg(ITEMS[k].icon) + Math.ceil(h[key]) + '</span>';
        if (hum.length === 1 && h.alive === false) s += '';
      }
      const key = c + '|' + s; let moved = false;
      if (key !== UI.hudKey) { UI.hudKey = key; $('chips').innerHTML = c; $('status').innerHTML = s; moved = true; }
      // power buttons: picture, name and the cooldown sweep
      for (let i = 0; i < 2; i++) {
        const h = hum[i];
        for (let k = 0; k < 2; k++) {
          const el = $('sk' + i + k), id = h && h.pw && h.pw[k], S = id && SKILLS[id];
          el.hidden = !S; if (!S) continue;
          if (el.dataset.id !== id) { el.dataset.id = id; el.querySelector('img').src = 'ui/pw/' + id + '.webp'; el.querySelector('small').textContent = S.name; el.setAttribute('aria-label', S.name); }
          const left = h.alive ? h['cd' + k] : S.cd, f = Math.min(1, left / S.cd);
          el.querySelector('i').style.setProperty('--p', f.toFixed(3)); el.querySelector('b').textContent = left > 0 ? Math.ceil(left) : ''; el.classList.toggle('ready', left <= 0);
        }
      }
      // boss bar
      const b = g.ps.find(q => q.boss && q.alive);
      if ($('bossBar').hidden === !!b) { $('bossBar').hidden = !b; moved = true; } if (b) { $('bossName').textContent = b.name; $('bossFill').style.width = Math.max(0, b.hp / b.hpMax * 100) + '%'; }
      // the camera keeps the arena below the counters, so tell it when they change size
      if (moved) { const hh = UI.hud.height(); if (hh !== UI.hudH) { UI.hudH = hh; UI.app.relayout(); } }
      // hint
      const hint = $('hint'); let txt = '', warn = false;
      if (g.result) txt = '';
      else if (g.shrinkOn && g.time > g.def.shr && g.shrinkIdx < g.shrinkList.length) { txt = t('shrinking'); warn = true; }
      else if (g.mission === 'clear' || g.mission === 'timed') txt = g.enemies().length ? (g.ps.some(q => q.boss && q.alive) ? t('hintBoss') : t('hintEnemies')) : g.door.shown ? t('hintExit') : t('hintBricks');
      else if (g.mission === 'coins') txt = t('hintCoins'); else if (g.mission === 'survive') txt = t('hintSurvive'); else if (g.mission === 'defend') txt = t('hintDefend'); else if (g.mission === 'battle') txt = t('m_battle'); else txt = t('hintBricks');
      if (hint._t !== txt || hint._w !== warn) { hint._t = txt; hint._w = warn; hint.textContent = txt; hint.className = warn ? 'warn' : '';
        clearTimeout(UI.hintT); if (!warn) UI.hintT = setTimeout(() => hint.classList.add('gone'), 4500); }
    },
    setSound(muted) { $('bSnd').innerHTML = svg(muted ? 'mute' : 'sound'); },
    height() { if ($('hud').hidden) return 0; const boss = innerHeight > innerWidth && !$('bossBar').hidden; return Math.ceil($(boss ? 'bossBar' : 'row3').getBoundingClientRect().bottom); } // the hint fades out, so it does not reserve room
  },

  banner(text, opts = {}) {
    const b = $('banner'); if (!text) { b.hidden = true; return; }
    b.hidden = false; b.innerHTML = esc(text) + (opts.skip ? '<button class="skip" data-skip="1">' + t('skip') + '</button>' : '');
    b.querySelectorAll('[data-skip]').forEach(x => { x.onclick = () => UI.app.skipTutorial(); });
  },

  /* ---------- result ---------- */
  result(r) { this.screen('result', r, { replace: true, noPush: true }); },
  pauseScreen() { this.screen('pause', {}, { noPush: true }); }
};

/* ---------- helpers ---------- */
const BAR_PIC = { modes: 'modes', daily: 'daily', awards: 'awards', ranks: 'ranks', event: 'event', season: 'season', shop: 'shop' };
function topbar(title, o = {}) {
  const bp = BAR_PIC[UI.curName] ? '<img class="barpic" src="ui/' + BAR_PIC[UI.curName] + '.webp" alt="">' : '';
  return '<div class="bar">' + (o.back === false ? '' : '<button class="ib" data-a="back" aria-label="' + t('back') + '">' + svg('back') + '</button>') + bp + '<h1>' + esc(title) + '</h1>' + (o.coins === false ? '' : '<span class="chip coinchip">' + svg('coin') + S().coins + '</span>') + (o.extra || '') + '</div>';
}
const hero = id => HEROES.find(h => h.id === id) || HEROES[0];
const stageStars = i => (S().stages[i] && S().stages[i].stars) || 0;
function starsHtml(n, big) { let h = ''; for (let i = 0; i < 3; i++) h += svg('star', i < n ? 'on' : ''); return '<span class="stars">' + h + '</span>'; }
function worldUnlocked(w) { return w * 4 < S().unlocked; }
function powerRows(h, owned) {
  const upg = S().upg[h.id], short = { coin: t('coins') };
  return '<div class="powers">' + POWERS.map(p => {
    const n = powerDots(p, upg), price = powerPrice(n);
    const dots = '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(p.max - n);
    const btn = !owned ? '' : n >= p.max ? '<span class="pmax">' + L('MAX', 'FULL') + '</span>' : `<button class="btn gold sm ${S().coins >= price ? '' : 'dis'}" data-a="power" data-k="${p.k}" aria-label="${t(p.label)} +1">${svg('coin')}${price}</button>`;
    return `<div class="pow"><span class="pname">${short[p.k] || t(p.label)} <b>${p.show(powerBonus(p, upg))}</b></span><span class="dots">${dots}</span>${btn}</div>`;
  }).join('') + '</div>';
}
/* redraw the heroes / shop screen without jumping back to the top of the panel */
function keepScroll(draw) {
  const q = () => document.querySelector('.screen.hs:not(.out) > .glass'), y = q() ? q().scrollTop : 0;
  draw(); const el = q(); if (el) el.scrollTop = y;
}
function unlockText(h) {
  if (h.unlock.t === 'coins') return h.unlock.n + ' ' + t('coins');
  if (h.unlock.t === 'stars') return t('needStars', { n: h.unlock.n });
  if (h.unlock.t === 'ach') { const a = ACHIEVEMENTS.find(x => x.id === h.unlock.id); return t('needAch', { n: a ? a.name : h.unlock.id }); }
  return '';
}
const own = id => S().ownHeroes.includes(id);
function dailyInfo() { // deterministic daily summary (matches main.js)
  const d = dayKey(), w = (d * 7 + 3) % WORLDS.length, mod = DAILY_MODS[(d * 5 + 1) % DAILY_MODS.length], pool = [];
  for (let i = 0; i < NS; i++) if (!STAGES[i].boss && STAGES[i].mission !== 'survive' && STAGES[i].mission !== 'defend') pool.push(i);
  return { day: d, world: w, mod, stage: pool[(d * 11 + 5) % pool.length], salt: (d * 13) % 97 };
}
export { dailyInfo };

/* ---------- screen renderers ---------- */
const R = {};

/* 3D rendered button pictures (made from the game's own models) */
const pic = n => `<img class="ic3" src="ui/${n}.webp" alt="">`;
R.home = () => {
  const h = hero(S().hero), st = streakStatus(), canDaily = st.canClaim || S().daily.missions.some(id => { const m = DAILY_MISSIONS.find(x => x.id === id); return (S().daily.progress[id] || 0) >= m.n && !S().daily.claimed[id]; });
  return `<div class="row" style="justify-content:space-between"><span class="chip coinchip">${svg('coin')}${S().coins}</span><span class="chip">${svg('star')}${totalStars()}</span><button class="ib" data-a="settings" aria-label="${t('settings')}">${svg('settings')}</button></div>
  <div class="logo"><span class="l1">BOMBER</span><span class="l2">ARENA</span><span class="l3">3D</span></div>
  <div class="spacer grow" id="spinzone"></div>
  <div class="homebtns">
    <div class="herotag">${esc(h.name)} <span class="rar-${h.rar} small">${RARITY[h.rar].name}</span></div>
    <div class="playrow"><button class="btn pri big" data-a="play">${svg('play')} ${t('play')}</button><button class="btn gold big" data-a="netOpen">${svg('globe')} ${t('online')}</button></div>
    <div class="grid6 g4">
      <button class="sq" data-a="modes">${pic('modes')}${t('modes')}</button>
      <button class="sq" data-a="heroes"><img class="ic3" src="thumbs/knight.webp" alt="">${t('heroes')}</button>
      <button class="sq" data-a="shop">${pic('shop')}${t('shop')}</button>
      <button class="sq" data-a="daily">${pic('daily')}${t('daily')}${canDaily ? '<i class="dot"></i>' : ''}</button>
      <button class="sq" data-a="ranks">${pic('ranks')}${t('leaderboard')}</button>
      <button class="sq" data-a="awards">${pic('awards')}${t('achievements')}</button>
      <button class="sq" data-a="event">${pic('event')}${t('event')}</button>
      <button class="sq" data-a="season">${pic('season')}${t('season')} ${tierReached()}/${TIERS.length}${claimable() ? '<i class="dot"></i>' : ''}</button>
    </div>
    <button class="btn sm guidebtn" data-a="guide">${svg('info')} ${L('Game guide', 'Game guide')}</button>
  </div>`;
};
R.home.cls = 'home';

R.modes = () => {
  const M = [['campaign', 'map', 'season'], ['dailyChallenge', 'daily', 'daily'], ['survival', 'survival', 'event'], ['battle', 'battle', 'awards'], ['coop', 'coop', 'modes'], ['online', 'online', 'ic/globe'], ['timeattack', 'timeattack', 'ranks'], ['event', 'event', 'shop'], ['bossRush', 'rush', 'boss_lava'], ['editor', 'editor', 'world_grass']];
  return topbar(t('modes')) + '<div class="scroll">' + M.map(([k, a, ic]) => `<button class="card glass mode" data-a="mode_${a}"><span class="mi">${pic(ic)}</span><span class="grow"><h3>${t(k)}</h3><span class="mut small">${t(k === 'dailyChallenge' ? 'dailyD' : k + 'D')}</span></span>${svg('play')}</button>`).join('') + '</div>';
};
R.worlds = (p) => {
  const mode = p.mode || 'campaign', w = p.world != null ? p.world : S().lastWorld, W = WORLDS[w];
  const title = mode === 'coop' ? t('coop') : mode === 'timeattack' ? t('timeattack') : t('campaign');
  let tabs = WORLDS.map((x, i) => `<button class="wtab ${i === w ? 'on' : ''} ${worldUnlocked(i) ? '' : 'lk'}" style="--wc:${x.accent}" data-a="world" data-w="${i}">${worldUnlocked(i) ? '' : svg('lock') + ' '}${x.name}</button>`).join('');
  let list = '';
  for (let k = 0; k < 4; k++) {
    const i = w * 4 + k, s = STAGES[i], unlocked = i < S().unlocked, best = S().stages[i];
    list += `<button class="stg ${unlocked ? '' : 'lk'} ${S().newUnlock === i ? 'new' : ''}" data-a="stage" data-i="${i}"><img class="sth" src="ui/stage_${i}.webp" alt="" loading="lazy"><span class="num">${i + 1}</span><span class="grow"><h3>${esc(s.name)}</h3><span class="mut small">${svg(MISSION_ICON[s.boss ? 'clear' : s.mission])} ${t(stageMission(s), { n: s.goal || '' })}</span><br>${unlocked ? starsHtml(stageStars(i)) : svg('lock')}</span>${s.boss ? '<span class="bossb">' + svg('crown') + '</span>' : ''}</button>`;
  }
  return topbar(title) + `<div class="wtabs">${tabs}</div><div class="scroll"><div class="wpic" style="background-image:url(ui/world_${W.id}.webp)"><div><b>${W.name}</b><br><span class="small">${W.blurb}</span></div></div>${list}</div>`;
};
R.worlds.post = (el, p) => {
  const w = p.world != null ? p.world : S().lastWorld; S().newUnlock = -1; persist();
  const on = el.querySelector('.wtab.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (UI.app.preview) UI.app.preview(w);
};
R.mode_picker = () => '';

/* 3D world map: the islands are drawn by the renderer behind this screen */
R.map = () => {
  const w = S().lastWorld, W = WORLDS[w], open = worldUnlocked(w);
  let got = 0; for (let k = 0; k < 4; k++) got += stageStars(w * 4 + k);
  const pads = [0, 1, 2, 3].map(k => { const i = w * 4 + k, ok = i < S().unlocked; return `<button class="mpad ${ok ? '' : 'lk'}" data-a="mapStage" data-i="${i}">${ok ? i + 1 : svg('lock')}${STAGES[i].boss ? svg('crown') : ''}</button>`; }).join('');
  return topbar(t('campaign')) + `<div class="mapzone" id="mapzone"></div><div class="glass pad mapcard" style="--wc:${W.accent}"><div class="row"><button class="ib" data-a="mapGo" data-d="-1" aria-label="previous">${svg('left')}</button><div class="grow" style="text-align:center"><h2>${open ? '' : svg('lock') + ' '}${esc(W.name)}</h2><div class="small mut">${w + 1} / ${WORLDS.length} · ${svg('star', 'on')} ${got}/12</div></div><button class="ib" data-a="mapGo" data-d="1" aria-label="next">${svg('right')}</button></div><div class="mpads">${pads}</div><button class="btn sm" style="width:100%" data-a="mapList">${L('Stage list', 'Stage ki list')}</button></div>`;
};
R.map.cls = 'mapscr';
R.map.post = el => {
  const zone = el.querySelector('#mapzone'); let x0 = null, y0 = 0;
  zone.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
  zone.addEventListener('pointerup', e => {
    if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { A.mapGo({ dataset: { d: dx < 0 ? 1 : -1 } }); return; }
    const i = UI.app.mapPick(e.clientX, e.clientY); if (i >= 0) A.stage({ dataset: { i } }, { mode: 'campaign' });
  });
  if (UI.app.showMap) UI.app.showMap(S().lastWorld);
};

R.heroes = (p) => heroPanel(p, false);
R.heroes.cls = 'hs';
R.heroes.post = (el, p) => heroPost(el, p);
R.shop = (p) => heroPanel(p, true);
R.shop.cls = 'hs';
R.shop.post = (el, p) => heroPost(el, p);

function heroPanel(p, shop) {
  const tab = p.tab || 'heroes', slot = p.slot || 0, sel = p.sel || (slot ? S().hero2 : S().hero), h = hero(sel), owned = own(h.id);
  const tabs = shop ? `<div class="seg" style="margin-bottom:8px"><button class="${tab === 'heroes' ? 'on' : ''}" data-a="tab" data-t="heroes">${t('heroes')}</button><button class="${tab === 'tint' ? 'on' : ''}" data-a="tab" data-t="tint">${t('tint')}</button><button class="${tab === 'aura' ? 'on' : ''}" data-a="tab" data-t="aura">${t('aura')}</button><button class="${tab === 'boost' ? 'on' : ''}" data-a="tab" data-t="boost">${t('boosts')}</button></div>` : '';
  const slots = shop ? '' : `<div class="seg slots"><button class="${slot === 0 ? 'on' : ''}" data-a="slot" data-s="0">P1</button><button class="${slot === 1 ? 'on' : ''}" data-a="slot" data-s="1">P2</button></div>`;
  let body = '';
  if (tab === 'heroes') {
    const cards = HEROES.map(x => `<button class="hcard ${x.id === sel ? 'sel' : ''} ${own(x.id) ? '' : 'lk'}" data-a="pick" data-h="${x.id}"><div class="av" style="background-color:${x.color};background-image:url(thumbs/${x.id}.webp)"></div>${esc(x.name)}${own(x.id) ? '' : svg('lock', 'lockic')}</button>`).join('');
    const equipped = (slot ? S().hero2 : S().hero) === h.id;
    let act = '';
    if (owned) act = equipped ? `<button class="btn dis grow">${svg('check')} ${t('equipped')}</button>` : `<button class="btn pri grow" data-a="equip">${t('equip')}</button>`;
    else if (h.unlock.t === 'coins') act = `<button class="btn gold grow ${S().coins >= h.unlock.n ? '' : 'dis'}" data-a="buyHero">${svg('coin')} ${t('buy')} ${h.unlock.n}</button>`;
    else act = `<button class="btn dis grow">${svg('lock')} ${esc(unlockText(h))}</button>`;
    body = `<div class="hbody"><div class="row"><div class="grow"><h2 style="margin:0">${esc(h.name)} <span class="small rar-${h.rar}">${RARITY[h.rar].name}</span></h2>${skillChips(h)}</div>${slots}</div><div class="row act">${act}</div>${powerRows(h, owned)}<div class="hrow" style="margin-top:10px">${cards}</div></div>`;
  } else if (tab === 'boost') {
    body = `<p class="mut small bnote">${L('Used once when a Campaign, Co-op or Online stage starts (Extra Life: not online).', 'Campaign, Co-op ya Online khel shuru hote hi aik dafa lagta hai (Extra Life online nahi).')}</p><div class="boosts">` + BOOSTS.map(b => { const n = S().boost[b.id] || 0, on = !S().boostOff[b.id]; return `<div class="card boost"><span class="bic" style="background:${b.color}">${svg(b.icon)}</span><span class="grow"><b>${b.name}</b><small>${b.desc} · <em>x${n}</em></small></span><span class="bbtns"><button class="btn gold sm ${S().coins >= b.price ? '' : 'dis'}" data-a="buyBoost" data-id="${b.id}">${svg('coin')}${b.price}</button>${n ? `<button class="btn sm ${on ? 'pri' : ''}" data-a="togBoost" data-id="${b.id}" aria-pressed="${on}">${on ? L('ON', 'ON') : L('OFF', 'OFF')}</button>` : ''}</span></div>`; }).join('') + '</div>';
  } else {
    const list = tab === 'tint' ? TINTS : AURAS, ownList = tab === 'tint' ? S().ownTints : S().ownAuras, cur = tab === 'tint' ? S().tint : S().aura;
    const pv = list.find(x => x.id === (p.pv && p.pv[tab])) || list.find(x => x.id === cur) || list[0];
    let act;
    if (ownList.includes(pv.id)) act = cur === pv.id ? `<button class="btn dis grow">${svg('check')} ${t('equipped')}</button>` : `<button class="btn pri grow" data-a="equipItem">${t('equip')}</button>`;
    else if (pv.season) act = `<button class="btn dis grow">${svg('lock')} ${t('season')} ${t('tier')} ${pv.season}</button>`;
    else act = `<button class="btn gold grow ${S().coins >= pv.price ? '' : 'dis'}" data-a="buyItem">${svg('coin')} ${t('buy')} ${pv.price}</button>`;
    body = `<div class="row act"><b class="grow">${pv.name}</b>${act}</div><div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">` + list.map(x => { const o = ownList.includes(x.id), col = x.color || h.color; return `<button class="card ${pv.id === x.id ? 'sel' : ''}" data-a="item" data-id="${x.id}"><div class="row"><span class="swatch" style="${x.light ? `background-image:linear-gradient(135deg,${x.color} 0 55%,${x.light} 55% 80%,${x.dark} 80%)` : 'background-color:' + col}"></span><span><b>${x.name}</b><br><span class="small ${o ? 'mut' : 'gold'}">${o ? (cur === x.id ? t('equipped') : t('owned')) : x.season ? t('season') + ' ' + t('tier') + ' ' + x.season : x.price + ' ' + t('coins')}</span></span></div></button>`; }).join('') + '</div>';
  }
  return topbar(shop ? t('shop') : t('heroes')) + '<div class="spin grow" id="spinzone"></div><div class="glass pad herop">' + tabs + body + '</div>';
}
function heroPost(el, p) {
  const tab = p.tab || 'heroes', slot = p.slot || 0, sel = p.sel || (slot ? S().hero2 : S().hero), h = hero(sel);
  const pv = p.pv || {};
  UI.app.showHero(h, pv.tint && tab === 'tint' ? pv.tint : S().tint, pv.aura && tab === 'aura' ? pv.aura : S().aura);
  const hr = el.querySelector('.hrow'); const on = el.querySelector('.hcard.sel'); if (on && hr) hr.scrollLeft = on.offsetLeft - 120;
}

/* shared 3D pieces: a big icon medal, a "claimed" plate and a thick progress bar */
export const emblem = icon => '<div class="emblem">' + svg(icon) + '</div>';
export const claimedTag = () => '<span class="tag ok">' + svg('check') + '<b>' + t('claimed') + '</b></span>';
export const meter = (v, n) => '<div class="pb"><i style="width:' + Math.round(Math.min(1, v / n) * 100) + '%"></i><em>' + Math.min(v, n) + ' / ' + n + '</em></div>';
export const reward = n => '<span class="tag coin">' + svg('coin') + '<b>' + n + '</b></span>';
const MIS_ICON = { bricks: 'boom', kills: 'skull', items: 'gift', wins: 'trophy', plays: 'gamepad', coins: 'coin' };
const ACH_ICON = { wins: 'trophy', bricks: 'boom', kills: 'skull', maxCombo: 'flame', bossWins: 'crown', items: 'gift', coinsEarned: 'coin', stars: 'star', noHit: 'shield', speedStars: 'bolt', dailyWins: 'daily', bestStreak: 'medal', waveBest: 'tower', battleWins: 'modes', coopWins: 'heroes', teleUses: 'refresh', purchases: 'cart' };

R.daily = () => {
  rollDaily(); const D = S().daily, info = dailyInfo(), st = streakStatus(), W = WORLDS[info.world];
  const k = !st.canClaim && st.count && st.count % 7 === 0 ? 7 : st.count % 7;
  const days = DAILY_REWARDS.map((r, i) => { const done = i < k, cur = i === k; return `<div class="day ${cur ? 'cur' : ''} ${done ? 'done' : ''} ${i === 6 ? 'last' : ''}"><small>${cur && st.canClaim ? t('today') : L('Day', 'Din') + ' ' + (i + 1)}</small><span class="dpic">${i === 6 ? svg('gift') : i > 2 ? '<img src="ui/daily.webp" alt="">' : svg('coin')}${done ? svg('check', 'dok') : ''}</span><b>+${r}</b></div>`; }).join('');
  const ms = D.missions.map(id => { const m = DAILY_MISSIONS.find(x => x.id === id), pr = Math.min(m.n, D.progress[id] || 0), done = pr >= m.n, cl = D.claimed[id]; return `<div class="glass ach ${done ? 'done' : ''} ${cl ? 'got' : ''}"><span class="ai">${svg(MIS_ICON[m.id] || 'target')}</span><span class="grow"><b>${m.name.replace('{n}', m.n)}</b>${meter(pr, m.n)}</span>${cl ? claimedTag() : done ? `<button class="btn gold sm claim" data-a="claimM" data-id="${id}">${svg('coin')} +${m.reward}</button>` : reward(m.reward)}</div>`; }).join('');
  return topbar(t('daily')) + `<div class="scroll"><div class="glass pad" style="margin-bottom:10px"><h2>${t('dailyChallenge')}</h2><p><b style="color:${W.accent}">${W.name}</b> · ${esc(info.mod.name)}</p><p class="mut small">${esc(info.mod.desc)}</p><div class="row" style="margin-top:10px"><button class="btn pri grow" data-a="playDaily">${svg('play')} ${t('play')}</button></div>${D.done ? '<p class="small gold" style="margin-top:6px">' + svg('check') + ' ' + t('cleared') + '</p>' : ''}</div>
  <div class="glass pad" style="margin-bottom:10px"><h2>${svg('gift')} ${t('streak')}: ${st.count}</h2><div class="days">${days}</div>${st.canClaim ? `<button class="btn gold big claim" style="width:100%;margin-top:10px" data-a="claimStreak">${svg('gift')} ${t('claim')} +${DAILY_REWARDS[st.count % 7]}</button>` : `<div class="claimbar">${svg('check')}<span><b>${t('claimed')}</b><small>${L('Come back tomorrow for', 'Kal aayein aur lein')} +${DAILY_REWARDS[st.count % 7]}</small></span>${svg('gift')}</div>`}</div>
  <div class="glass pad" style="margin-bottom:10px"><h2>${svg('target')} ${L('Lucky spin', 'Qismat ka chakkar')}</h2><p class="mut small">${L('One free spin every day.', 'Rozana ek muft chakkar.')}</p>${S().spinDay === dayKey() ? `<div class="claimbar wait">${svg('clock')}<span><b>${L('Done for today', 'Aaj ho gaya')}</b><small>${L('Come back tomorrow', 'Kal phir aayein')}</small></span>${svg('gift')}</div>` : `<button class="btn pri big claim" style="width:100%;margin-top:8px" data-a="spin">${svg('refresh')} ${L('Spin', 'Ghumayein')}</button>`}</div>
  <h2>${t('dailyMissions')}</h2>${ms}</div>`;
};
R.awards = () => {
  const stats = { ...S().stats, stars: totalStars() }, done = ACHIEVEMENTS.filter(a => S().ach[a.id]).length;
  return topbar(t('achievements')) + `<div class="scroll"><div class="glass pad hero3d"><img src="ui/awards.webp" alt=""><div class="grow"><h2>${done} / ${ACHIEVEMENTS.length}</h2>${meter(done, ACHIEVEMENTS.length)}</div></div>` + ACHIEVEMENTS.map(a => { const v = Math.min(a.n, stats[a.key] || 0), d = !!S().ach[a.id]; return `<div class="glass ach ${d ? 'done got' : 'locked'}"><span class="ai">${svg(ACH_ICON[a.key] || 'medal')}${d ? '' : svg('lock', 'lk')}</span><span class="grow"><b>${esc(a.name)}</b><br><span class="mut small">${esc(a.desc)}</span>${d ? '' : meter(v, a.n)}</span>${d ? '<span class="tag ok col">' + svg('medal') + '<b>+' + a.reward + '</b></span>' : reward(a.reward)}</div>`; }).join('') + '</div>';
};
R.ranks = (p) => {
  const tab = p.tab || 'local';
  return topbar(t('leaderboard')) + `<div class="seg" style="align-self:flex-start;margin-bottom:8px"><button class="${tab === 'local' ? 'on' : ''}" data-a="rtab" data-t="local">${t('local')}</button><button class="${tab === 'week' ? 'on' : ''}" data-a="rtab" data-t="week">${t('weekly')}</button><button class="${tab === 'world' ? 'on' : ''}" data-a="rtab" data-t="world">${t('worldTop')}</button></div><div class="scroll" id="lbbody"><p class="mut">${t('loading')}</p></div>`;
};
R.ranks.post = async (el, p) => {
  const body = el.querySelector('#lbbody'), tab = p.tab || 'local';
  const top = (x, i) => x ? `<div class="pod p${i}">${svg(i ? 'medal' : 'crown')}<b>${esc(x.n)}</b><span>${svg('star')}${x.s}</span><i>${i + 1}</i></div>` : '<div></div>';
  const rows = a => a.length ? `<div class="podium">${top(a[1], 1)}${top(a[0], 0)}${top(a[2], 2)}</div>` + a.slice(3).map((x, i) => `<div class="lbrow"><span class="rk">${i + 4}</span><span class="grow">${esc(x.n)}</span><span class="gold">${svg('star')} ${x.s}</span></div>`).join('') : `<div class="glass pad" style="text-align:center"><img src="ui/ranks.webp" alt="" style="width:110px;height:110px;object-fit:contain"><p>${L('No scores yet. Play a game to get on the list!', 'Abhi koi score nahi. Game khelo aur list mein aao!')}</p></div>`;
  if (tab === 'local') { const a = (S().lb || []).slice().sort((x, y) => y.s - x.s).slice(0, 10); body.innerHTML = rows(a); return; }
  const a = await fetchTop(tab === 'week'); if (UI.curName !== 'ranks') return;
  body.innerHTML = a ? rows(a) : '<p class="mut">' + t('onlineSoon') + '</p>' + rows([]);
};
const L = (en, rm) => getLang() === 'rm' ? rm : en;
R.guide = (p) => {
  const rm = (p.lang || 'rm') === 'rm', g = (a, b) => rm ? b : a;
  const card = (title, rows) => `<div class="glass pad gcard"><h3>${title}</h3>${rows.map(r => `<p>${r}</p>`).join('')}</div>`;
  const pair = (a, b) => `<b>${a}</b> ${b}`;
  const ITEM_RM = { B: 'Ek waqt mein aik bomb zyada', F: 'Dhamaka 1 khana lamba', S: 'Tez daur', H: 'Ek chot se bachata hai', K: 'Bomb ko laat maro', R: 'Bomb button dobara dabao to phate', P: 'Dhamaka eenton ke paar jata hai', N: 'Dushmanon par bomb barste hain', Z: 'Dushman 5 second jam jate hain', G: 'Eenton ke andar se guzro', M: 'Cheezen khud khinch aati hain', L: '1 zindagi zyada', C: '10 coins', X: 'Buri cheez: raftaar kam', V: 'Buri cheez: controls ulte', T: 'Apne bomb par dobara bomb dabao, deewar ke paar phenko', Q: 'Do baar dabao, bombon ki line', D: 'Aik nakal chhor do, dushman us ke peeche jayein', U: 'Buri cheez: bomb 1 second mein phatta hai' };
  const BOOST_RM = { life: '1 zindagi zyada', shield: '1 chot se bachao', bomb: '1 bomb zyada', range: 'Dhamaka 1 khana lamba', speed: 'Tez daur', remote: '20 second remote bomb', magnet: '30 second cheezen khud khinchein' };
  const SKILL_RM = [[/Flies over sand and poison, kicks/, 'Ret aur zeher ke upar urta hai, bomb ko laat marta hai'], [/kick bombs/, 'Hamesha bomb ko laat maar sakta hai'], [/Immune to lava/, 'Lava se nuqsan nahi'], [/Ignores sand/, 'Ret aur zeher ka asar nahi'], [/slides on ice/, 'Barf par phisalta nahi'], [/Remote bombs/, 'Shuru ke 12 second remote bomb'], [/Flies over/, 'Ret aur zeher ke upar urta hai']];
  const skill = h => h.skills.map(id => SKILLS[id][rm ? 'rm' : 'name']).join(' + ') + (h.passive ? ', ' + (rm ? (SKILL_RM.find(x => x[0].test(h.passive)) || [0, h.passive])[1] : h.passive) : '');
  const how = h => h.unlock.t === 'free' ? g('free', 'free') : h.unlock.t === 'coins' ? h.unlock.n + ' coins' : unlockText(h);
  const FOE_RM = { chaser: 'Peecha karta hai. Seedhi gali mein bomb rakho.', trapper: 'Bohat bomb girata hai. Seedhi line se bacho.', coward: 'Bhagta hai, chhune se nuqsan nahi. Kone mein gher lo.', bomber: 'Bomb rakhta hai. Us ke bomb ke baad maro.', flyer: 'Eenton ke upar urta hai. Gali mein aaye to udao.', charger: 'Seedha jhapatta marta hai, deewar se takra kar ruk jata hai.' };
  return topbar(g('Game guide', 'Game guide')) + `<div class="scroll guide"><div class="seg"><button class="${rm ? 'on' : ''}" data-a="guideLang" data-l="rm">Roman Urdu</button><button class="${rm ? '' : 'on'}" data-a="guideLang" data-l="en">English</button></div>`
    + card(g('How to play', 'Kaise khelein'), [
      g('Arrows or joystick move. The round button drops a bomb.', 'Arrows ya joystick se chalo. Gol button se bomb rakho.'),
      g('A bomb blasts in a + shape. Step around a corner before it goes off, your own bomb hurts too.', 'Bomb + ki shakal mein phatta hai. Phatne se pehle mor kar chup jao, apna bomb bhi marta hai.'),
      g('Break brown crates to find power-ups. Grey blocks never break.', 'Bhoore dabbe todo, andar se power-ups milte hain. Safed-neele blocks nahi toot-te.')])
    + card(g('How to win', 'Jeet kaise hoti hai'), [
      pair(g('Fight stages:', 'Larai wale stage:'), g('defeat every enemy. You win at once.', 'saare dushman maro, foran jeet.')),
      pair(g('Coin stages:', 'Coin wale stage:'), g('pick up all the coins.', 'saare coins jama karo.')),
      pair(g('Survive / defend:', 'Survive / defend:'), g('stay alive, or keep the tower safe, until time ends.', 'waqt khatam hone tak zinda raho ya tower bachao.')),
      pair(g('Boss:', 'Boss:'), g('hit it with several blasts.', 'kai baar dhamake se maro.'))])
    + card(g('Items inside crates', 'Dabbon se milne wali cheezen'), Object.entries(ITEMS).map(([k, i]) => pair(i.name + ':', rm ? ITEM_RM[k] || i.desc : i.desc)))
    + card(g('Power dots (Heroes page)', 'Power dots (Heroes page)'), [
      g('Every hero starts with 1 dot. Each dot you buy with coins works in every offline game:', 'Har hero 1 dot se shuru hota hai. Coins se khareeda har dot offline game mein lagta hai:'),
      g('Speed = faster. Bombs = more at once. Range = longer blast. Shield = takes a hit. Fuse = bomb goes off sooner. Coins = earn more.', 'Speed = tez. Bombs = zyada bomb. Range = lamba dhamaka. Shield = chot se bachao. Fuse = bomb jaldi phate. Coins = zyada kamai.'),
      g('Online matches use base power, so they stay fair.', 'Online match mein asal power chalti hai, taake muqabla barabar ho.')])
    + card(g('Boosters (Shop)', 'Boosters (Shop)'), [g('Buy them with coins. Each switched-on booster is used once when a Campaign, Co-op or Online match starts. Extra Life stays for Campaign and Co-op.', 'Coins se khareedein. Jo booster ON ho woh Campaign, Co-op ya Online match shuru hote hi aik dafa lagta hai. Extra Life sirf Campaign aur Co-op mein.'), ...BOOSTS.map(b => pair(b.name + ':', rm ? BOOST_RM[b.id] : b.desc))])
    + card(g('Hero powers', 'Hero ki taqatein'), [g('Every hero has one or two buttons beside the bomb. After use, the button counts down before it works again.', 'Har hero ke bomb ke saath aik ya do button hain. Istemal ke baad ginti khatam hone par dobara chalte hain.'), ...Object.values(SKILLS).map(k => pair(k[rm ? 'rm' : 'name'] + ':', (rm ? k.rmDesc : k.desc) + ' <span class="mut">(' + k.cd + 's)</span>'))])
    + card('Heroes', HEROES.map(h => pair(h.name + ':', skill(h) + ' <span class="mut">(' + how(h) + ')</span>')))
    + card(g('Enemies', 'Dushman'), Object.entries(ENEMY_TYPES).map(([k, e]) => pair(e.name + ':', rm ? FOE_RM[k] || e.weak : e.weak)))
    + '</div>';
};
R.settings = (p) => {
  const c = S().cfg, tab = p.tab || 'audio';
  const tg = (k, label, note) => `<div class="set"><label>${label}${note ? '<small>' + note + '</small>' : ''}</label><button class="tgl ${c[k] ? 'on' : ''}" data-a="tgl" data-k="${k}" role="switch" aria-checked="${!!c[k]}" aria-label="${label}"></button></div>`;
  const seg = (k, label, opts) => `<div class="set wrapset"><label>${label}</label><div class="seg">` + opts.map(([v, l]) => `<button class="${String(c[k]) === String(v) ? 'on' : ''}" data-a="segv" data-k="${k}" data-v="${v}">${l}</button>`).join('') + '</div></div>';
  const rg = (k, label, min, max) => `<div class="set"><label>${label}</label><input type="range" min="${min}" max="${max}" value="${Math.round(c[k] * 100)}" data-i="rng" data-k="${k}" aria-label="${label}"><output>${Math.round(c[k] * 100)}${k === 'tilt' ? '' : '%'}</output></div>`;
  const act = (a, label, btn, cls = '') => `<div class="set"><label>${label}</label><button class="btn sm ${cls}" data-a="${a}">${btn}</button></div>`;
  const sec = (icon, title, body) => `<div class="glass pad sbox"><h3><span class="badge3d">${svg(icon)}</span>${title}</h3>${body}</div>`;
  const TABS = [['audio', 'sound', L('Sound', 'Awaaz')], ['graphics', 'star', L('Graphics', 'Graphics')], ['camera', 'camera', L('Camera', 'Camera')], ['controls', 'gamepad', L('Controls', 'Controls')], ['game', 'bomb', L('Game', 'Game')], ['more', 'settings', L('More', 'Mazeed')]];
  let body = '';
  if (tab === 'audio') body = sec('sound', L('Sound', 'Awaaz'),
    `<div class="set"><label>${L('All sound', 'Sari awaaz')}</label><button class="tgl ${c.muted ? '' : 'on'}" data-a="muteT" aria-label="sound"></button></div>` + rg('master', L('Master volume', 'Kul awaaz'), 0, 100) + rg('music', t('music'), 0, 100) + rg('sfx', t('sfx'), 0, 100) + seg('tune', L('Menu music', 'Menu ka music'), [['menu', 'Adventure'], ['menu2', 'Arcade'], ['menu3', 'Village'], ['menu4', 'Calm']]) + tg('vib', t('vibration')));
  else if (tab === 'graphics') body = sec('star', t('quality'),
    seg('quality', t('quality'), [['auto', t('qAuto')], ['low', t('qLow')], ['medium', t('qMed')], ['high', t('qHigh')]]) + rg('bright', L('Brightness', 'Roshni'), 70, 140) + seg('fxq', L('Effects', 'Effects'), [['low', t('qLow')], ['normal', L('Normal', 'Darmiyana')], ['high', t('qHigh')]]) +
    tg('shadows', L('Shadows', 'Saaye'), L('Needs High graphics', 'High graphics mein')) + tg('scenery', L('Buildings around arena', 'Arena ke gird imaratein')) + tg('weather', L('Weather (snow, dust...)', 'Mausam (barf, dhool...)')))
    + sec('clock', L('Speed', 'Raftaar'), tg('limit30', L('Battery saver (30 FPS)', 'Battery bachao (30 FPS)')) + tg('fps', L('Show FPS', 'FPS dikhao')) + tg('fs', t('fullscreen')) + tg('awake', L('Keep screen on', 'Screen jagti rahe')));
  else if (tab === 'camera') body = sec('camera', t('camera'),
    seg('cam', t('camera'), [['auto', t('camAuto')], ['angled', t('camAngled')], ['top', t('camTop')], ['chase', t('camChase')]]) + rg('zoom', L('Zoom', 'Zoom'), 70, 220) + rg('tilt', L('Camera height', 'Camera ki unchai'), -25, 25) + tg('shake', L('Blast shake', 'Dhamake ka jhatka')) + tg('camBtns', L('Zoom buttons on screen', 'Screen par zoom buttons')) + act('camReset', L('Reset camera', 'Camera wapas'), svg('refresh')));
  else if (tab === 'controls') body = sec('gamepad', t('controls'),
    seg('ctrl', t('controls'), [['dpad', t('cDpad')], ['joy', t('cJoy')], ['swipe', t('cSwipe')]]) + rg('ctrlSize', t('ctrlSize'), 70, 140) + rg('bombSize', L('Bomb button size', 'Bomb button ka size'), 70, 140) + rg('btnAlpha', L('Button visibility', 'Buttons kitne nazar aayen'), 35, 100) + tg('left', t('leftHand')))
    + sec('info', L('Keyboard / gamepad', 'Keyboard / gamepad'), `<p class="mut small">${L('Move: arrows or WASD · Bomb: Space · Pause: P · Camera: C · Zoom: + and − · Reset view: 0 · Sound: M · Full screen: F', 'Chalna: arrows ya WASD · Bomb: Space · Rokna: P · Camera: C · Zoom: + aur − · View wapas: 0 · Awaaz: M · Poori screen: F')}</p>`);
  else if (tab === 'game') body = sec('bomb', L('Game', 'Game'),
    seg('diff', t('difficulty'), [[0, 'Easy'], [1, 'Normal'], [2, 'Hard'], [3, 'Insane']]) + tg('danger', L('Red warning tiles', 'Laal khatre wale tiles')) + tg('badges', L('Power-up name badges', 'Power-up ke nishaan')) + tg('popups', L('Floating score text', 'Score wale lafz')) + tg('hints', L('Mission hints', 'Mission ke ishare')) + tg('tags', L('Off-screen enemy dots', 'Bahar wale dushman ke nishaan')) + tg('story', L('Story talks', 'Kahani')) + act('storyReset', L('Watch the story again', 'Kahani dobara dekho'), svg('refresh')) + tg('autoPause', L('Pause when app is hidden', 'App band ho to ruk jao')) + act('tutorial', L('Play tutorial again', 'Tutorial dobara'), svg('play')));
  else body = sec('info', t('language'), seg('lang', t('language'), [['en', 'English'], ['rm', 'Roman Urdu']]) + tg('cb', t('colorblind')) + tg('rm', t('reduceMotion')))
    + sec('hero', t('name'), act('setName', esc(S().name) || 'Player', L('Change', 'Badlein')) + `<div class="set"><label>${t('saveCode')}</label><button class="btn sm" data-a="exp">${t('export')}</button><button class="btn sm" data-a="imp">${t('import')}</button></div>`)
    + sec('download', 'App', act('offline', t('offline'), svg('download')) + (UI.app.canInstall && UI.app.canInstall() ? act('install', t('install'), svg('plus'), 'pri') : '') + act('resetCfg', L('Default settings', 'Asal settings wapas'), svg('refresh')) + act('resetAll', t('reset'), svg('close'), 'bad') + act('credits', L('Credits', 'Shukriya / credits'), svg('info')))
    + `<p class="mut small" style="text-align:center">Bomber Arena 3D v${VERSION} · <a href="privacy.html" style="color:#8fe3ff">Privacy</a></p>`;
  return topbar(t('settings'), { coins: false }) + '<div class="stabs">' + TABS.map(([k, ic, l]) => `<button class="stab ${k === tab ? 'on' : ''}" data-a="stab" data-t="${k}">${svg(ic)}<span>${l}</span></button>`).join('') + `</div><div class="scroll">${body}</div>`;
};
R.pause = () => `<div class="res glass" style="margin:auto"><h1>${t('paused')}</h1><div class="btns pbtns"><button class="btn pri big" data-a="resume">${svg('play')} ${t('resume')}</button><button class="btn" data-a="restart">${svg('refresh')} ${t('restart')}</button><button class="btn" data-a="settings">${svg('settings')} ${t('settings')}</button><button class="btn" id="proEdit">${svg('gamepad')} ${L('Move buttons', 'Button hilayein')}</button><button class="btn bad" data-a="toHome">${svg('home')} ${t('home')}</button></div></div>`;
R.pause.cls = 'dim center';
R.result = (r) => {
  const win = r.result === 'win';
  const title = r.title || (win ? t('victory') : r.result === 'draw' ? t('draw') : r.gameOver ? t('gameOver') : t('defeat'));
  const ri = { [t('time')]: 'clock', [t('kills')]: 'skull', [t('score')]: 'star', [t('lives')]: 'heart', [t('coins')]: 'coin', XP: 'bolt', [t('bossRush')]: 'crown', [t('wavesReached')]: 'flame' };
  const rows = (r.rows || []).map(([k, v]) => `<div class="stat">${svg(ri[k] || 'info')}<span class="mut">${k}</span><span>${v}</span></div>`).join('');
  const stars = r.stars != null ? `<div class="bigstars">${[0, 1, 2].map(i => svg('star', i < r.stars ? 'on' : '').replace('class="ic', `style="animation-delay:${0.4 + i * 0.35}s" class="ic`)).join('')}</div>` : '';
  return `<div class="res glass"><h1 style="color:${win ? 'var(--gold)' : 'var(--bad)'}">${esc(title)}</h1>${r.sub ? '<p class="mut">' + esc(r.sub) + '</p>' : ''}${stars}${(r.awards || []).length ? '<div class="resawards">' + r.awards.slice(0, 4).map(a => '<span class="chip gold">' + (a.icon ? svg(a.icon) : '') + ' ' + esc(a.msg) + '</span>').join('') + (r.awards.length > 4 ? '<span class="chip gold">+' + (r.awards.length - 4) + '</span>' : '') + '</div>' : ''}<div class="stats">${rows}<div class="stat purse">${svg('coin')}<span class="mut">${t('coins')}</span><span class="gold">+<b id="coinCount">0</b></span></div></div><div class="btns">${(r.buttons || []).map(b => `<button class="btn ${b.cls || ''}" data-a="${b.a}">${b.icon ? svg(b.icon) : ''} ${b.label}</button>`).join('')}</div></div>`;
};
R.result.cls = 'dim bottom';
R.result.post = (el, r) => {
  const c = el.querySelector('#coinCount'), target = r.coins || 0; let n = 0; const t0 = performance.now();
  if (r.stars) for (let i = 0; i < r.stars; i++) setTimeout(() => sfx('star'), 400 + i * 350);
  if (target > 0 && !S().cfg.rm) setTimeout(() => { if (c.isConnected) { const b = el.getBoundingClientRect(); juice.coinFly(b.left + b.width / 2, b.top + 30, c.parentNode, Math.min(10, 3 + Math.round(target / 20))); } }, 420);
  const tick = () => { const k = Math.min(1, (performance.now() - t0) / 900); n = Math.round(target * k); if (c.isConnected) { c.textContent = n; if (k < 1) requestAnimationFrame(tick); } };
  tick();
};

/* coins leave the tapped button and land in the balance at the top (call the result after the screen is redrawn) */
function coinsAt(el) {
  const had = S().coins, r = el && el.getBoundingClientRect();
  return () => { if (r && S().coins > had && !S().cfg.rm) juice.coinFly(r.left + r.width / 2, r.top + r.height / 2, document.querySelector('.coinchip'), 8); };
}

/* ---------- actions ---------- */
const SPIN = [[20, 24], [40, 22], [60, 18], [30, 16], [100, 9], [50, 6], [150, 4], [250, 1]]; // coins, chance in 100
const A = {
  spin() {
    if (S().spinDay === dayKey()) return;
    let roll = Math.random() * SPIN.reduce((n, x) => n + x[1], 0), i = 0;
    while (i < SPIN.length - 1 && roll >= SPIN[i][1]) roll -= SPIN[i++][1];
    const win = SPIN[i][0];
    S().spinDay = dayKey(); S().coins += win; S().stats.coinsEarned += win; persist(true);
    UI.refresh();
    const still = S().cfg.rm;
    UI.modal(`${emblem('gift')}<h2>${L('Lucky spin', 'Qismat ka chakkar')}</h2><div class="wheelbox"><i class="wpin"></i><div class="wheel" id="wheel">${SPIN.map((x, k) => `<span style="transform:rotate(${k * 45 + 22.5}deg)"><b>${x[0]}</b></span>`).join('')}</div></div><p class="wres" id="wres">&nbsp;</p><button class="btn pri big" style="width:100%" data-a="closeM">OK</button>`, true);
    const turn = 360 * (still ? 0 : 5) - (i * 45 + 22.5);
    const done = () => { const el = $('wres'); if (el && !el.dataset.won) { el.dataset.won = 1; el.textContent = L('You won ', 'Aap ne jeete ') + win + ' ' + t('coins') + '!'; sfx('buy'); if (!still) { const r = el.getBoundingClientRect(); juice.coinFly(r.left + r.width / 2, r.top + r.height / 2, document.querySelector('.coinchip'), 8); } } };
    requestAnimationFrame(() => requestAnimationFrame(() => { const w = $('wheel'); if (w) w.style.transform = 'rotate(' + turn + 'deg)'; }));
    setTimeout(done, still ? 100 : 3300);
  },
  back() { UI.back(); },
  play() { UI.screen('map'); },
  mapGo(a) { const w = (S().lastWorld + +a.dataset.d + WORLDS.length) % WORLDS.length; S().lastWorld = w; persist(); UI.screen('map', {}, { replace: true, noPush: true }); },
  mapList() { UI.screen('worlds', { mode: 'campaign' }); },
  mapStage(a) { A.stage(a, { mode: 'campaign' }); },
  modes() { UI.screen('modes'); }, heroes() { UI.screen('heroes', {}); }, shop() { UI.screen('shop', {}); }, daily() { UI.screen('daily'); }, ranks() { UI.screen('ranks', {}); }, awards() { UI.screen('awards'); }, settings() { UI.screen('settings'); },
  guide() { UI.screen('guide', {}); }, guideLang(a) { UI.screen('guide', { lang: a.dataset.l }, { replace: true, noPush: true }); },
  mode_map() { UI.screen('map'); },
  mode_coop() { UI.screen('worlds', { mode: 'coop' }); },
  mode_timeattack() { UI.screen('worlds', { mode: 'timeattack' }); },
  mode_daily() { UI.screen('daily'); },
  mode_event() { UI.screen('event'); }, mode_editor() { UI.screen('editor'); },
  mode_rush() { UI.app.startMode('rush', {}); },
  mode_survival() { worldPicker('survival'); }, mode_battle() { worldPicker('battle'); },
  world(a, p) { const w = +a.dataset.w; S().lastWorld = w; persist(); UI.screen('worlds', { ...p, world: w }, { replace: true, noPush: true }); },
  stage(a, p) {
    const i = +a.dataset.i; if (i >= S().unlocked) { UI.toast(t('locked'), 'bad', 'lock'); sfx('locked'); return; }
    const s = STAGES[i], mode = p.mode || 'campaign', b = S().stages[i] || {};
    const types = [...new Set(s.types)].map(k => { const e = ENEMY_TYPES[k]; return `<div class="etype"><span class="ei" style="background:${e.color}">${svg(e.icon)}</span><span class="grow"><b>${e.name}</b><br><span class="mut small">${t('weak')}: ${e.weak}</span></span></div>`; }).join('');
    const boss = s.boss ? (() => { const B = BOSSES[WORLDS[s.world].id]; return `<div class="etype"><span class="ei" style="background:${B.color}">${svg('crown')}</span><span class="grow"><b>${B.name}</b><br><span class="mut small">${B.hp} HP · ${B.pattern}</span></span></div>`; })() : '';
    UI.modal(`<div class="row"><img class="thumbbig" style="width:46%" src="ui/stage_${i}.webp" alt=""><div class="grow"><h2 style="margin:0">${i + 1}. ${esc(s.name)}</h2>${starsHtml(stageStars(i))}<p class="small mut" style="margin-top:6px">${svg(MISSION_ICON[s.boss ? 'clear' : s.mission])} ${t(stageMission(s), { n: s.goal || '' })}</p><p class="small mut">${t('par')}: ${fmtTime(s.par)}${b.bestTime ? ' · ' + t('bestTime') + ': ' + fmtTime(b.bestTime) : ''}${b.best ? ' · ' + t('best') + ': ' + b.best : ''}</p></div></div><div style="margin:10px 0 6px">${boss}${types}</div><button class="btn pri big" style="width:100%" data-a="startStage" data-i="${i}" data-m="${mode}">${svg('play')} ${t('start')}</button>`);
  },
  startStage(a) { UI.closeModal(); UI.app.playStage(+a.dataset.i, a.dataset.m); },
  pickWorld(a) { UI.closeModal(); UI.app.startMode(a.dataset.mode, { world: +a.dataset.w }); },
  tab(a, p) { UI.screen('shop', { ...p, tab: a.dataset.t }, { replace: true, noPush: true }); },
  slot(a, p) { UI.screen('heroes', { slot: +a.dataset.s }, { replace: true, noPush: true }); },
  pick(a, p) { UI.screen(UI.curName, { ...p, sel: a.dataset.h }, { replace: true, noPush: true }); },
  equip(a, p) { const sel = p.sel || (p.slot ? S().hero2 : S().hero); if (p.slot) S().hero2 = sel; else S().hero = sel; persist(); sfx('equip'); sfx('voice', sel); UI.app.equipped(); },
  buyHero(a, p) { const h = hero(p.sel || S().hero); if (S().coins < h.unlock.n) { UI.toast(t('notEnough'), 'bad'); sfx('error'); return; } S().coins -= h.unlock.n; S().ownHeroes.push(h.id); S().stats.purchases++; persist(true); sfx('buy'); UI.app.cheer(); UI.toast(h.name + ' ' + t('owned'), 'gold', 'check'); UI.app.afterBuy(); UI.refresh(); },
  item(a, p) { const tab = p.tab; keepScroll(() => UI.screen('shop', { ...p, pv: { ...p.pv, [tab]: a.dataset.id } }, { replace: true, noPush: true })); },
  equipItem(a, p) {
    const tint = p.tab === 'tint', id = (p.pv && p.pv[p.tab]) || '';
    if (!(tint ? S().ownTints : S().ownAuras).includes(id)) return;
    if (tint) S().tint = id; else S().aura = id; persist(true); sfx('equip'); UI.app.equipped();
  },
  buyItem(a, p) {
    const tint = p.tab === 'tint', it = (tint ? TINTS : AURAS).find(x => x.id === (p.pv && p.pv[p.tab])), ol = tint ? S().ownTints : S().ownAuras;
    if (!it || it.season || ol.includes(it.id)) return;
    if (S().coins < it.price) { UI.toast(t('notEnough'), 'bad'); sfx('error'); return; }
    S().coins -= it.price; ol.push(it.id); S().stats.purchases++; persist(true); sfx('buy'); UI.toast(it.name + ' ' + t('owned'), 'gold', 'check'); UI.app.afterBuy(); keepScroll(() => UI.refresh());
  },
  buyBoost(a) {
    const b = BOOSTS.find(x => x.id === a.dataset.id); if (!b) return;
    if (S().coins < b.price) { UI.toast(t('notEnough'), 'bad'); sfx('error'); return; }
    if ((S().boost[b.id] || 0) >= 99) return;
    S().coins -= b.price; S().boost[b.id] = (S().boost[b.id] || 0) + 1; S().stats.purchases++; persist(true); sfx('buy'); UI.app.afterBuy(); keepScroll(() => UI.refresh());
  },
  togBoost(a) { const id = a.dataset.id; S().boostOff[id] = !S().boostOff[id]; persist(true); keepScroll(() => UI.refresh()); },
  power(a, p) {
    const h = hero(p.sel || (p.slot ? S().hero2 : S().hero)), pw = POWERS.find(x => x.k === a.dataset.k);
    if (!pw || !own(h.id)) return;
    const n = powerDots(pw, S().upg[h.id]); if (n >= pw.max) return;
    const price = powerPrice(n);
    if (S().coins < price) { UI.toast(t('notEnough'), 'bad'); sfx('error'); return; }
    S().coins -= price; const u = S().upg[h.id] || (S().upg[h.id] = {}); u[pw.k] = n; S().stats.purchases++;
    persist(true); sfx('upgrade'); UI.app.cheer(); UI.app.afterBuy(); keepScroll(() => UI.refresh());
  },
  playDaily() { UI.app.startMode('daily', {}); },
  claimStreak(a) { const at = coinsAt(a); UI.app.claimStreak(); UI.refresh(); at(); },
  claimM(a) { const at = coinsAt(a); UI.app.claimMission(a.dataset.id); UI.refresh(); at(); },
  rtab(a, p) { UI.screen('ranks', { tab: a.dataset.t }, { replace: true, noPush: true }); },
  tgl(a) { const k = a.dataset.k; S().cfg[k] = !S().cfg[k]; persist(); UI.app.cfgChanged(k); UI.refresh(); },
  segv(a) { const k = a.dataset.k; let v = a.dataset.v; if (k === 'diff') v = +v; S().cfg[k] = v; persist(); UI.app.cfgChanged(k); UI.refresh(); },
  rng(a) { const k = a.dataset.k, v = +a.value / 100; S().cfg[k] = v; persist(); UI.app.cfgChanged(k); const o = a.parentNode.querySelector('output'); if (o) o.textContent = a.value + (k === 'tilt' ? '' : '%'); },
  stab(a, p) { UI.screen('settings', { ...p, tab: a.dataset.t }, { replace: true, noPush: true }); },
  muteT() { S().cfg.muted = !S().cfg.muted; persist(); UI.app.cfgChanged('muted'); UI.refresh(); },
  camReset() { Object.assign(S().cfg, { cam: 'auto', zoom: 1, tilt: 0 }); persist(); UI.app.cfgChanged('cam'); UI.refresh(); },
  storyReset() { S().seen = {}; persist(true); UI.toast(L('The story will play again', 'Kahani phir se chalegi'), 'good', 'check'); },
  tutorial() { S().tutorialDone = false; persist(true); UI.toast(L('Tutorial starts on stage 1', 'Tutorial stage 1 par chalega'), 'good', 'check'); },
  resetCfg() { UI.confirm(L('Restore default settings?', 'Asal settings wapas karein?'), () => { UI.app.resetCfg(); UI.refresh(); }); },
  credits() { UI.modal(`${emblem('info')}<h2>Credits</h2><p class="small">3D models: <b>KayKit</b> (Kay Lousberg, kaylousberg.com), <b>Quaternius</b> (quaternius.com; also the animal heroes), <b>Kenney</b> (kenney.nl). CC0.<br>Sounds: <b>Kenney</b>, OpenGameArt and Freesound authors (CC0). Music: <b>Pixel-boy</b> (Sparklin Labs), <b>Juhani Junkala</b>, <b>cynicmusic</b>. CC0.<br>Icons: original, made for Bomber Arena. 3D letters: <b>Helvetiker</b> font (see lib/fonts/LICENSE).<br>3D engine: three.js (MIT).</p><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="closeM">OK</button></div>`, true); },
  setName() { UI.askName(n => { if (n) { S().name = n; persist(true); } UI.refresh(); }); },
  nameOk() { const n = cleanName(($('nmi') || {}).value) || 'Player'; UI.closeModal(); if (UI._nameCb) UI._nameCb(n); },
  nameNo() { UI.closeModal(); if (UI._nameCb) UI._nameCb(null); },
  exp() { const code = UI.app.exportCode(); UI.modal(`${emblem('share')}<h2>${t('saveCode')}</h2><textarea class="txtin" readonly id="codebox">${esc(code)}</textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="copyCode">${t('copied').replace('!', '')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true); },
  copyCode() { const b = $('codebox'); b.select(); try { navigator.clipboard.writeText(b.value); } catch (e) { document.execCommand('copy'); } UI.toast(t('copied'), 'good'); },
  imp() { UI.modal(`${emblem('download')}<h2>${t('saveCode')}</h2><textarea class="txtin" id="codein" placeholder="..."></textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="doImport">${t('import')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true); },
  doImport() { const ok = UI.app.importCode($('codein').value); UI.closeModal(); UI.toast(t(ok ? 'imported' : 'invalid'), ok ? 'good' : 'bad'); if (ok) UI.app.cfgChanged('all'); UI.refresh(); },
  closeM() { UI.closeModal(); },
  offline() { UI.app.offline(); },
  install() { UI.app.install(); },
  resetAll() { UI.confirm(t('confirmReset'), () => { UI.app.resetAll(); UI.screen('home'); }); },
  confirmYes() { UI.closeModal(); if (UI._yes) UI._yes(); },
  confirmNo() { UI.closeModal(); },
  resume() { UI.app.resume(); },
  restart() { UI.app.restart(); },
  toHome() { UI.app.toHome(); },
  next() { UI.app.next(); },
  evNext() { UI.app.evNext(); },
  toEditor() { UI.app.toEditor(); },
  retry() { UI.app.restart(); },
  toMap() { UI.app.toMap(); }
};
function worldPicker(mode) {
  const chips = WORLDS.map((w, i) => `<button class="btn sm ${worldUnlocked(i) ? '' : 'dis'}" style="margin:3px;border-color:${w.accent}" data-a="pickWorld" data-mode="${mode}" data-w="${i}">${worldUnlocked(i) ? '' : svg('lock')}${w.name}</button>`).join('');
  UI.modal(`${emblem('map')}<h2>${t(mode)}</h2><p class="mut small" style="margin-bottom:8px">${t('world')}</p><div class="row wrap">${chips}</div>`);
}
export { R as screens, A as actions, TIPS };
