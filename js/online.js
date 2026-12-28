/* Online play: login, rooms, and running a match between phones. The host's phone runs the game;
   the others send their controls and receive the picture's state. */
import { UI, screens, actions } from './ui.js';
import * as net from './net.js';
import { newSender, snapshot, applySnapshot, predict } from './netsync.js';
import { S, persist, cleanName } from './storage.js';
import { getLang } from './i18n.js';
import { input } from './input.js';
import { svg } from './icons.js';
import { STAGES, WORLDS, HEROES, TINTS, AURAS, ENEMY_TYPES, VERSION } from './config.js';

const L = (en, rm) => (getLang() === 'rm' ? rm : en);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SEND_EVERY = 0.1; // seconds between snapshots (the free server allows about 100 messages a second)

let app = null;
const O = { user: null, profile: null, room: null, match: null, busy: false };

/* ---------- account ---------- */
const fail = e => { console.warn('online', e); const [en, rm] = net.explain(e); UI.toast(L(en, rm), 'bad'); };
async function busy(job) {
  if (O.busy) return; O.busy = true; redraw();
  try { await job(); } catch (e) { fail(e); }
  O.busy = false; redraw();
}
const redraw = () => { if (UI.curName === 'online' || UI.curName === 'lobby') UI.refresh(); };
async function loadUser() {
  const user = await net.currentUser();
  if (!user) return;
  let profile = await net.getProfile(user.id);
  if (!profile) {
    const meta = user.user_metadata || {};
    const name = cleanName(S().name) || cleanName(String(meta.full_name || meta.name || '').split(' ')[0]) || 'Player' + Math.floor(100 + Math.random() * 900);
    profile = { name, hero: S().hero, wins: 0, games: 0 };
    await net.saveProfile(user.id, profile);
  }
  O.user = user; O.profile = profile; // only signed in once the database answered too
  S().name = profile.name; persist(true);
}
function me(isHost, at) {
  return { uid: O.user.id, name: O.profile.name, hero: S().hero, tint: S().tint, aura: S().aura, host: !!isHost, at, v: VERSION };
}

/* ---------- screens ---------- */
const bar = title => '<div class="bar"><button class="ib" data-a="netBack" aria-label="Back">' + svg('back') + '</button><h1>' + esc(title) + '</h1></div>';
const btn = (a, cls, label, icon) => `<button class="btn ${cls} big netbtn" data-a="${a}" ${O.busy ? 'disabled' : ''}>${icon ? svg(icon) + ' ' : ''}${label}</button>`;

screens.online = () => {
  if (!O.user) {
    return bar('Online') + `<div class="scroll"><div class="card glass netcard"><h3>${L('Sign in to play online', 'Online khelne ke liye login karein')}</h3>
      <p class="mut small">${L('Play with friends on their own phones.', 'Doston ke saath apne apne phone par khelein.')}</p>
      ${btn('netGoogle', 'gold', L('Sign in with Google', 'Google se login'), 'globe')}
      ${btn('netGuest', 'pri', L('Play as guest', 'Guest ban kar khelein'), 'hero')}
      ${O.busy ? '<p class="mut small">' + L('Please wait…', 'Intezar karein…') + '</p>' : ''}</div></div>`;
  }
  const p = O.profile;
  return bar('Online') + `<div class="scroll netlobby"><div class="netcol">
    <div class="card glass netcard"><h3>${esc(p.name)}</h3><p class="mut small">${L('Matches', 'Muqablay')}: ${p.games} · ${L('Wins', 'Jeet')}: ${p.wins}</p>
      <div class="row"><button class="btn sm grow" data-a="netName">${L('Change name', 'Naam badlein')}</button><button class="btn sm grow" data-a="netTop">${L('Top players', 'Behtareen khilari')}</button><button class="btn sm grow" data-a="netOut">${L('Sign out', 'Logout')}</button></div></div>
    <div class="card glass netcard">${btn('netCreate', 'pri', L('Create room', 'Room banayein'), 'plus')}</div></div><div class="netcol">
    <div class="card glass netcard"><h3>${L('Join a friend', 'Dost ke room mein jayein')}</h3>
      <input id="netcode" class="txtin netcode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE">
      ${btn('netJoin', 'gold', L('Join', 'Shamil hon'), 'play')}</div>
  </div></div>`;
};

screens.lobby = () => {
  const r = O.room; if (!r) return bar('Online');
  const rows = [0, 1, 2, 3].map(i => { const m = r.members[i]; return `<div class="netrow ${m ? '' : 'empty'}">${m ? `<img src="thumbs/${esc(HEROES.some(h => h.id === m.hero) ? m.hero : 'rogue')}.webp" alt=""><b>${esc(m.name)}</b>${m.host ? '<span class="chip s">' + svg('crown') + '</span>' : ''}${m.uid === O.user.id ? '<span class="chip s">' + L('You', 'Aap') + '</span>' : ''}` : `<span class="mut">${r.kind === 'battle' ? (r.bots ? 'Bot' : L('Empty', 'Khali')) : (i < 2 ? L('Waiting…', 'Intezar…') : '—')}</span>`}</div>`; });
  const seg = (a, cur, list) => '<div class="seg netseg">' + list.map(([v, label]) => `<button class="${v === cur ? 'on' : ''}" data-a="${a}" data-v="${v}" ${r.host ? '' : 'disabled'}>${label}</button>`).join('') + '</div>';
  const n = r.members.length, ready = r.kind === 'coop' ? n === 2 : n >= 2 || r.bots;
  const world = r.kind === 'battle'
    ? `<div class="row wrap networlds">${WORLDS.map((w, i) => `<button class="btn sm ${i === r.world ? 'pri' : ''}" data-a="netWorld" data-v="${i}" ${r.host ? '' : 'disabled'}>${w.name}</button>`).join('')}</div>`
    : `<div class="row netstage"><button class="ib" data-a="netStage" data-v="-1" ${r.host ? '' : 'disabled'}>${svg('left')}</button><b class="grow">${r.stage + 1}. ${esc(STAGES[r.stage].name)}</b><button class="ib" data-a="netStage" data-v="1" ${r.host ? '' : 'disabled'}>${svg('right')}</button></div>`;
  return bar(L('Room', 'Room')) + `<div class="scroll netlobby"><div class="netcol">
    <div class="card glass netcard"><span class="mut small">${L('Send this code to your friends', 'Yeh code doston ko bhejein')}</span><div class="bigcode">${r.code}</div><button class="btn sm" data-a="netShare">${svg('share')} ${L('Share', 'Bhejein')}</button></div>
    <div class="card glass netcard">${rows.join('')}</div></div><div class="netcol">
    <div class="card glass netcard">${seg('netKind', r.kind, [['battle', L('Battle', 'Muqabla')], ['coop', L('Co-op (2)', 'Mil kar (2)')]])}${world}
      ${r.kind === 'battle' ? seg('netBots', r.bots ? 'y' : 'n', [['y', L('With bots', 'Bots ke saath')], ['n', L('Friends only', 'Sirf dost')]]) : ''}</div>
    ${r.host ? `<button class="btn pri big netbtn" data-a="netStart" ${ready && !O.match ? '' : 'disabled'}>${svg('play')} ${L('Start', 'Shuru')}</button>${ready ? '' : '<p class="mut small netnote">' + L('Waiting for a friend to join…', 'Dost ke aane ka intezar…') + '</p>'}` : '<p class="mut small netnote">' + L('The host will start the match.', 'Host khel shuru karega.') + '</p>'}
  </div></div>`;
};

/* ---------- rooms ---------- */
async function enterRoom(code, isHost) {
  const r = O.room = { code, host: isHost, members: [], kind: 'battle', bots: true, world: 0, stage: 0, at: Date.now(), ch: null };
  r.ch = await net.openChannel(code, me(isHost, r.at), { members: list => onMembers(r, list), msg: (ev, p) => onMsg(r, ev, p) });
  UI.screen('lobby', {}, { replace: true, noPush: true });
}
function onMembers(r, list) {
  if (O.room !== r) return;
  list.sort((a, b) => (b.host - a.host) || (a.at - b.at) || (a.uid < b.uid ? -1 : 1));
  const hadHost = r.members.some(m => m.host);
  r.members = list.slice(0, 4);
  const full = !r.host && list.length > 4 && !r.members.some(m => m.uid === O.user.id);
  if (full) { UI.toast(L('The room is full', 'Room bhar chuka hai'), 'bad'); leaveRoom(); return; }
  if (r.host) sendSetup(r);
  if (!r.host && hadHost && !list.some(m => m.host)) { UI.toast(L('The host left', 'Host chala gaya'), 'bad'); leaveRoom(); return; }
  const m = O.match;
  if (m && m.host) for (const [uid, slot] of Object.entries(m.slots)) if (!list.some(x => x.uid === uid)) dropPlayer(m, +slot);
  if (UI.curName === 'lobby') UI.refresh();
}
const sendSetup = r => r.ch && r.ch.send('setup', { kind: r.kind, bots: r.bots, world: r.world, stage: r.stage });
async function leaveRoom(silent) {
  const r = O.room; if (!r) return;
  O.room = null;
  if (O.match) { O.match = null; app.netQuit(); }
  if (r.ch) r.ch.leave();
  if (r.host) net.dropRoom(r.code).catch(() => {});
  if (!silent) UI.screen('online', {}, { replace: true, noPush: true });
}

/* ---------- a match ---------- */
const spec = m => {
  const h = HEROES.find(x => x.id === m.hero) || HEROES[0], tint = TINTS.find(x => x.id === m.tint), aura = AURAS.find(x => x.id === m.aura);
  return { hero: h, tint: tint && tint.color, aura: aura && aura.color };
};
function matchConfig(r) {
  const people = r.kind === 'coop' ? r.members.slice(0, 2) : r.members;
  const cfg = { mode: r.kind, online: true, humans: people.length, salt: Math.floor(Math.random() * 90000) + 1, diff: S().cfg.diff, heroes: people.map(spec), names: people.map(p => p.name), stage: r.stage, world: r.kind === 'coop' ? STAGES[r.stage].world : r.world };
  if (r.kind === 'battle') {
    const used = new Set(people.map(p => p.hero));
    cfg.rivals = HEROES.filter(h => !used.has(h.id)).sort(() => Math.random() - 0.5).slice(0, 3);
    // makeRival(i) takes entry i-1, so line the bots up behind the people
    cfg.rivals = Array(people.length - 1).fill(cfg.rivals[0]).concat(cfg.rivals).slice(0, 3);
    cfg.noBots = !r.bots && people.length > 1;
  }
  const slots = {}; people.forEach((p, i) => { slots[p.uid] = i; });
  return { cfg, slots, id: Date.now() };
}
async function beginMatch(r, info) {
  const slot = info.slots[O.user.id];
  if (slot === undefined) { UI.toast(L('A match is running. Wait for the next one.', 'Khel jari hai. Agle ka intezar karein.'), ''); return; }
  const m = O.match = { id: info.id, host: r.host, slot, slots: info.slots, ready: new Set(), go: false, g: null, mem: null, pend: [], acc: 0, seen: {}, bombs: 0, sentKey: '', sentAt: 0, lastSnap: performance.now(), over: false, tapN: 0, tap: null };
  const cfg = { ...info.cfg, local: slot };
  const g = await app.netStart(cfg, { host: m.host, slot });
  if (O.match !== m || !g) return;
  m.g = g; m.lastSnap = performance.now();
  if (m.host) {
    m.mem = newSender(g);
    // the engine reads our own live controls in our slot; the friends' slots are filled from their messages
    g.held = [input.held[0], [], [], []];
    m.ready.add(O.user.id);
    checkGo(m);
    setTimeout(() => startNow(m), 9000); // never wait for ever on a slow phone
  } else r.ch.send('ready', { uid: O.user.id, id: m.id });
}
function checkGo(m) { if (Object.keys(m.slots).every(u => m.ready.has(u))) startNow(m); }
function startNow(m) {
  if (O.match !== m || m.go || !m.g) return;
  m.go = true; O.room.ch.send('go', { id: m.id }); net.setRoom(O.room.code, 'playing').catch(() => {}); app.netGo();
}
function dropPlayer(m, slot) {
  const g = m.g; if (!g) return;
  const p = g.ps.find(q => q.human === slot);
  if (p && p.alive && !g.result) { g.held[slot] = []; g.kill(p, null); UI.toast(p.name + ' ' + L('left the match', 'khel se chala gaya'), ''); }
}

function onMsg(r, ev, p) {
  if (O.room !== r || !p) return;
  const m = O.match;
  if (ev === 'setup' && !r.host) { Object.assign(r, { kind: p.kind === 'coop' ? 'coop' : 'battle', bots: !!p.bots, world: p.world % WORLDS.length | 0, stage: p.stage % STAGES.length | 0 }); if (UI.curName === 'lobby') UI.refresh(); }
  else if (ev === 'start' && !r.host && (!m || m.id !== p.id)) { if (m) { O.match = null; app.netQuit(); } beginMatch(r, p).catch(fail); }
  else if (!m || p.id !== m.id) return;
  else if (ev === 'ready' && m.host) { m.ready.add(p.uid); if (m.g) checkGo(m); }
  else if (ev === 'go' && !m.host) { m.go = true; m.lastSnap = performance.now(); app.netGo(); }
  else if (ev === 'in' && m.host && m.g) {
    const slot = m.slots[p.uid]; if (!slot) return;
    const last = m.seen[p.uid] || (m.seen[p.uid] = { b: 0, t: 0, n: 0 });
    if (p.n <= last.n) return; last.n = p.n;
    m.g.held[slot] = (p.d || []).filter(d => d >= 0 && d <= 3);
    if (p.t > last.t) { last.t = p.t; m.g.pressDir(slot, p.tp); }
    if (p.b > last.b) { m.g.bombReq[slot] += Math.min(3, p.b - last.b); last.b = p.b; }
  } else if (ev === 's' && !m.host && m.g) {
    m.lastSnap = performance.now(); if (!m.go) { m.go = true; app.netGo(); }
    applySnapshot(m.g, p.s, ENEMY_TYPES);
  }
}

/* ---------- called by the main loop ---------- */
export const online = {
  get match() { return O.match; },
  get running() { return !!(O.match && O.match.go); },
  /* host: the engine has just moved; send what happened */
  hostFrame(g, dt) {
    const m = O.match; if (!m || m.over) return;
    m.pend.push(...g.events);
    m.acc += dt;
    if (m.acc >= SEND_EVERY || g.done) {
      m.acc = 0;
      O.room.ch.send('s', { id: m.id, s: snapshot(g, m.mem, m.pend.splice(0)) });
    }
  },
  /* guest: advance the copy a little and send our own controls when they change */
  guestFrame(g, dt) {
    const m = O.match; if (!m) return;
    predict(g, dt);
    if (input.bomb[0]) { m.bombs += input.bomb[0]; input.bomb[0] = 0; }
    const d = input.held[0].slice(), key = d.join() + '/' + m.bombs + '/' + m.tapN, now = performance.now();
    if (key !== m.sentKey || now - m.sentAt > 700) {
      m.sentKey = key; m.sentAt = now; m.inN = (m.inN || 0) + 1;
      O.room.ch.send('in', { id: m.id, uid: O.user.id, n: m.inN, d, b: m.bombs, t: m.tapN, tp: m.tap });
    }
    const quiet = now - m.lastSnap;
    if (quiet > 20000) { UI.toast(L('Connection to the host was lost', 'Host se rabta toot gaya'), 'bad'); leaveRoom(); }
    else if (quiet > 3000 && !g.result) UI.banner(L('Waiting for the host…', 'Host ka intezar…'));
    else if (m.waiting) UI.banner('');
    m.waiting = quiet > 3000;
  },
  press(d) { const m = O.match; if (m && !m.host) { m.tapN++; m.tap = d; } },
  /* the match is over on this phone */
  finish(g) {
    const m = O.match; if (!m || m.over) return; m.over = true;
    const mine = g.ps.find(p => p.human === m.slot);
    const draw = g.mode === 'battle' && g.winner == null && !g.ps.some(p => p.alive);
    const won = g.mode === 'battle' ? g.winner === m.slot : g.result === 'win';
    const champ = g.mode === 'battle' ? g.ps.find(p => p.alive) : null;
    const coins = won ? 40 : 10;
    S().coins += coins; persist(true);
    if (O.profile) { O.profile.games++; if (won) O.profile.wins++; net.saveProfile(O.user.id, O.profile).catch(() => {}); }
    UI.hud.show(false);
    UI.modal(`<h2>${won ? L('You win!', 'Aap jeet gaye!') : draw ? L('Draw', 'Barabar') : L('You lose', 'Aap haar gaye')}</h2>
      <p class="mut">${champ && !won && champ !== mine ? esc(champ.name) + ' ' + L('won the match.', 'jeet gaya.') + ' ' : ''}+${coins} ${L('coins', 'sikkay')}</p>
      <div class="btns"><button class="btn pri big" data-a="netLobby">${L('Back to room', 'Room mein wapas')}</button><button class="btn" data-a="netLeave">${L('Leave', 'Niklein')}</button></div>`, true);
    $('modal').onclick = e => { const a = e.target.closest('[data-a]'); if (a) actions[a.dataset.a](a); };
    if (m.host) { O.room.ch.send('s', { id: m.id, s: snapshot(g, m.mem, []) }); net.setRoom(O.room.code, 'waiting').catch(() => {}); }
  },
  /* pause button / back button during an online match: the others keep playing, so only offer to leave */
  askLeave() { UI.confirm(L('Leave this match?', 'Khel chor dein?'), () => leaveRoom()); }
};

/* ---------- actions ---------- */
Object.assign(actions, {
  netBack() { if (UI.curName === 'lobby') { leaveRoom(); return; } UI.screen('home'); },
  netGuest() { busy(async () => { await net.signInGuest(); await loadUser(); }); },
  netGoogle() { busy(() => net.signInGoogle()); },
  netOut() { busy(async () => { await net.signOut(); O.user = O.profile = null; }); },
  netName() { UI.askName(n => { if (!n || !O.user) return; busy(async () => { await net.saveProfile(O.user.id, { ...O.profile, name: n }); O.profile.name = n; S().name = n; persist(true); }); }); },
  netTop() { busy(async () => { const list = await net.topPlayers(); UI.modal(`<h2>${L('Top players', 'Behtareen khilari')}</h2>${list.length ? list.map((p, i) => `<div class="netrow"><b>${i + 1}. ${esc(p.name)}</b><span class="chip s">${svg('trophy')}${p.wins | 0} / ${p.games | 0}</span></div>`).join('') : '<p class="mut">' + L('No matches yet.', 'Abhi koi muqabla nahi hua.') + '</p>'}<div class="btns"><button class="btn pri" data-a="closeM">OK</button></div>`, true); }); },
  netCreate() { busy(async () => { await enterRoom(await net.createRoom(), true); }); },
  netJoin() {
    const code = net.cleanCode(($('netcode') || {}).value);
    if (code.length !== 5) { UI.toast(L('Type the 5 letter code', '5 harf ka code likhein'), 'bad'); return; }
    busy(async () => {
      const room = await net.findRoom(code);
      if (!room) { UI.toast(L('No room with that code', 'Is code ka koi room nahi'), 'bad'); return; }
      await enterRoom(code, room.host === O.user.id);
    });
  },
  netShare() {
    const r = O.room; if (!r) return;
    const text = L('Play Bomber Arena with me! Room code: ', 'Mere saath Bomber Arena khelo! Room code: ') + r.code, url = location.origin + location.pathname;
    if (navigator.share) navigator.share({ text, url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => UI.toast(L('Copied', 'Copy ho gaya'), 'good'), () => {});
  },
  netKind(a) { set(r => { r.kind = a.dataset.v; }); },
  netBots(a) { set(r => { r.bots = a.dataset.v === 'y'; }); },
  netWorld(a) { set(r => { r.world = +a.dataset.v; }); },
  netStage(a) { set(r => { r.stage = (r.stage + +a.dataset.v + STAGES.length) % STAGES.length; }); },
  netStart() {
    const r = O.room; if (!r || !r.host || O.match) return;
    if (r.members.some(m => m.v !== VERSION)) { UI.toast(L('Everyone must reload to get the same version', 'Sab game reload karein taake version ek ho'), 'bad'); return; }
    const info = matchConfig(r);
    r.ch.send('start', info);
    beginMatch(r, info).catch(fail);
  },
  netLobby() { UI.closeModal(); O.match = null; app.netQuit(); if (O.room) UI.screen('lobby', {}, { replace: true, noPush: true }); else UI.screen('online'); },
  netLeave() { UI.closeModal(); if (O.room) leaveRoom(); else UI.screen('home'); },
  netOpen() { open(); },
  mode_online() { open(); }
});
function set(change) { const r = O.room; if (!r || !r.host) return; change(r); sendSetup(r); UI.refresh(); }

export async function open() {
  if (O.room) { UI.screen('lobby'); return; }
  UI.screen('online');
  if (!O.user) await busy(loadUser);
}
export function init(mainApp) {
  app = mainApp;
  addEventListener('pagehide', () => { if (O.room && O.room.host) net.dropRoom(O.room.code).catch(() => {}); });
  const q = location.search;
  if (/[?&](code|error)=/.test(q)) { // coming back from Google
    const err = new URLSearchParams(q).get('error_description');
    setTimeout(async () => {
      UI.screen('online'); await busy(loadUser); if (err) UI.toast(err.slice(0, 90), 'bad');
      history.replaceState(history.state, '', location.pathname);
    }, 300);
  }
}
