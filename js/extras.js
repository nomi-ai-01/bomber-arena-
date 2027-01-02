/* Screens added in 3.2: level editor, weekly event, season pass. */
import { UI, screens as R, actions as A, emblem, claimedTag, meter } from './ui.js';
import { svg } from './icons.js';
import { t } from './i18n.js';
import { S, persist } from './storage.js';
import { WORLDS, STAGES, ENEMY_TYPES, TINTS, AURAS } from './config.js';
import { LW, LH, FOES, isEdge, blankLevel, sanitize, problem, encode, decode } from './levels.js';
import { season, seasonDaysLeft, tierReached, claimable, claimTier, TIERS, TIER_XP, eventInfo, eventState, EVENT_REWARD, EVENT_XP } from './season.js';
import { play as sfx } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bar = (title, back = true) => '<div class="bar">' + (back ? '<button class="ib" data-a="back" aria-label="' + t('back') + '">' + svg('back') + '</button>' : '') + '<h1>' + esc(title) + '</h1><span class="chip coinchip">' + svg('coin') + S().coins + '</span></div>';

/* ---------- level editor ---------- */
const TOOLS = [['.', 'edErase'], ['b', 'edBrick'], ['#', 'edWall'], ['P', 'edStart'], ['c', 'coins'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['i', 'edIce'], ['s', 'edSand'], ['p', 'edPoison'], ['l', 'edLava']];
const FILL = { i: '#e8f8ff', s: '#b99a5a', p: '#7aff4a', l: '#ff6a2e' };
let tool = 'b';
const draft = () => S().draft || (S().draft = blankLevel());
const toolLabel = ([c, key]) => key ? t(key) : ENEMY_TYPES[FOES[+c - 1]].name;
/* editor tiles are pictures rendered from the game's own 3D models (ui/ed) */
const PIC = {};
for (const n of ['floor', 'wall', 'box', 'coin', 'start', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6']) { const i = new Image(); i.src = 'ui/ed/' + n + '.webp'; PIC[n] = i; }
const loaded = () => Promise.all(Object.values(PIC).map(i => i.decode().catch(() => {})));
function drawCell(x, c, px, py, w, world, odd) {
  const put = (n, s = 1) => { const i = PIC[n]; if (i.complete && i.naturalWidth) x.drawImage(i, px + w * (1 - s) / 2, py + w * (1 - s) / 2, w * s, w * s); };
  const slab = (col, n) => { x.fillStyle = col; x.fillRect(px, py, w, w); x.globalCompositeOperation = 'multiply'; put(n); x.globalCompositeOperation = 'source-over'; };
  slab(FILL[c] || (c === '#' ? world.wall : odd ? world.floorA : world.floorB), c === '#' ? 'wall' : 'floor');
  if (c === 'b') put('box', 0.96);
  else if (c === 'c') put('coin', 0.7);
  else if (c === 'P') put('start', 1);
  else if (c >= '1' && c <= '6') put('e' + c, 1);
}
function paintBoard(cv) {
  const L = draft(), x = cv.getContext('2d'), w = cv.width / LW;
  for (let i = 0; i < LW * LH; i++) { const cx = i % LW, cy = (i / LW) | 0; drawCell(x, L.r[i], cx * w, cy * w, w, WORLDS[L.world], (cx + cy) % 2); }
}
R.editor = () => {
  const L = draft();
  const pal = TOOLS.map(tl => `<button class="tool ${tool === tl[0] ? 'on' : ''}" data-a="edTool" data-c="${tl[0]}"><canvas data-tc="${tl[0]}" width="112" height="112"></canvas><span>${esc(toolLabel(tl))}</span></button>`).join('');
  const worlds = WORLDS.map((w, i) => `<button class="wtab ${i === L.world ? 'on' : ''}" style="--wc:${w.accent}" data-a="edWorld" data-w="${i}">${w.name}</button>`).join('');
  return bar(t('editor')) + `<div class="scroll ed"><canvas id="board" width="${LW * 80}" height="${LH * 80}"></canvas>
  <div class="palette">${pal}</div>
  <div class="row" style="margin:8px 0"><input id="edName" class="txtin" maxlength="20" value="${esc(L.n)}" data-i="edName" aria-label="${t('name')}"></div>
  <div class="seg" style="margin-bottom:8px"><button class="${L.m === 'clear' ? 'on' : ''}" data-a="edMission" data-m="clear">${t('edKill')}</button><button class="${L.m === 'coins' ? 'on' : ''}" data-a="edMission" data-m="coins">${t('edCollect')}</button></div>
  <div class="wtabs">${worlds}</div>
  <div class="btns3"><button class="btn pri" data-a="edTest">${svg('play')} ${t('play')}</button><button class="btn" data-a="edSave">${svg('check')} ${t('save')}</button><button class="btn" data-a="edShare">${svg('share')} ${t('share')}</button>
  <button class="btn" data-a="edMine">${svg('list')} ${t('edMine')}</button><button class="btn" data-a="edImport">${svg('download')} ${t('import')}</button><button class="btn bad" data-a="edClear">${svg('close')} ${t('edClearBtn')}</button></div></div>`;
};
R.editor.post = el => {
  const cv = el.querySelector('#board');
  const paintAll = () => { paintBoard(cv); el.querySelectorAll('canvas[data-tc]').forEach(c => drawCell(c.getContext('2d'), c.dataset.tc, 0, 0, c.width, WORLDS[draft().world], 0)); };
  paintAll(); loaded().then(paintAll);
  let down = false;
  const paint = e => {
    const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * LW), y = Math.floor((e.clientY - r.top) / r.height * LH);
    if (x < 0 || y < 0 || x >= LW || y >= LH || isEdge(x, y)) return;
    const L = draft(), a = [...L.r], i = y * LW + x; if (a[i] === tool) return;
    if (tool === 'P') { const old = a.indexOf('P'); if (old >= 0) a[old] = '.'; }
    if (tool >= '1' && tool <= '6' && a.filter(c => c >= '1' && c <= '6').length >= 6 && !(a[i] >= '1' && a[i] <= '6')) { UI.toast(t('edMax'), 'bad'); return; }
    a[i] = tool; L.r = a.join(''); paintBoard(cv); persist();
  };
  cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); paint(e); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (down) paint(e); });
  cv.addEventListener('pointerup', () => { down = false; }); cv.addEventListener('pointercancel', () => { down = false; });
};
const redraw = () => { const s = document.querySelector('.screen:not(.out) .ed'), y = s ? s.scrollTop : 0; persist(); UI.refresh(); const n = document.querySelector('.screen:not(.out) .ed'); if (n) n.scrollTop = y; };
const check = L => { const p = problem(L); if (p) { UI.toast(t(p), 'bad'); sfx('error'); } return !p; };
export async function shareLevel(L) {
  const url = location.origin + location.pathname + '?lvl=' + encode(L);
  if (navigator.share) { try { await navigator.share({ title: 'Bomber Arena: ' + L.n, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  UI.modal(`${emblem('share')}<h2>${t('share')}</h2><textarea class="txtin" id="codebox" readonly>${esc(url)}</textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="copyCode">${t('copy')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true);
}
const myLevels = () => S().levels || (S().levels = []);
function mineModal() {
  const rows = myLevels().map((L, i) => `<div class="etype"><span class="grow"><b>${esc(L.n)}</b><br><span class="mut small">${WORLDS[L.world].name}</span></span><button class="btn sm pri" data-a="edLoad" data-i="${i}">${t('edOpen')}</button><button class="btn sm bad" data-a="edDel" data-i="${i}" aria-label="delete">${svg('close')}</button></div>`).join('') || `<p class="mut">${t('edNone')}</p>`;
  UI.modal(`${emblem('list')}<h2>${t('edMine')}</h2>${rows}<button class="btn" style="width:100%;margin-top:10px" data-a="closeM">${t('back')}</button>`);
}
Object.assign(A, {
  editor() { UI.screen('editor'); },
  edTool(a) { tool = a.dataset.c; a.parentNode.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b === a)); },
  edWorld(a) { draft().world = +a.dataset.w; redraw(); },
  edMission(a) { draft().m = a.dataset.m; redraw(); },
  edName(a) { draft().n = a.value; persist(); },
  edTest() { const L = sanitize(draft()); if (check(L)) UI.app.startCustom(L); },
  edSave() {
    const L = sanitize(draft()); if (!check(L)) return;
    const list = myLevels(), i = list.findIndex(x => x.n === L.n);
    if (i >= 0) list[i] = L; else list.unshift(L);
    S().levels = list.slice(0, 20); persist(true); UI.toast(t('edSaved'), 'good', 'check');
  },
  edShare() { const L = sanitize(draft()); if (check(L)) shareLevel(L); },
  edMine() { mineModal(); },
  edLoad(a) { S().draft = { ...myLevels()[+a.dataset.i] }; UI.closeModal(); redraw(); },
  edDel(a) { myLevels().splice(+a.dataset.i, 1); persist(true); mineModal(); },
  edImport() { UI.modal(`${emblem('download')}<h2>${t('import')}</h2><textarea class="txtin" id="codein" placeholder="BA1..."></textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="edDoImport">${t('import')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true); },
  edDoImport() { const L = decode($('codein').value); UI.closeModal(); if (!L) { UI.toast(t('invalid'), 'bad'); return; } S().draft = L; redraw(); UI.toast(t('imported'), 'good'); },
  edClear() { UI.confirm(t('edConfirmClear'), () => { S().draft = blankLevel(); redraw(); }); },
  edPlayShared() { UI.closeModal(); UI.app.startCustom(sanitize(draft())); }
});
export function openShared(code) {
  const L = decode(code); if (!L) { UI.toast(t('invalid'), 'bad'); return; }
  S().draft = L; persist(); UI.screen('editor');
  if (!problem(L)) UI.modal(`${emblem('gamepad')}<h2>${esc(L.n)}</h2><p class="mut">${t('edShared')}</p><div class="row" style="margin-top:14px"><button class="btn pri grow" data-a="edPlayShared">${svg('play')} ${t('play')}</button><button class="btn grow" data-a="closeM">${t('edOpen')}</button></div>`, true);
}

/* ---------- weekly event ---------- */
R.event = () => {
  const E = eventInfo(), s = eventState(), W = WORLDS[E.world];
  const steps = E.stages.map((i, k) => `<div class="glass ach ${k < s.step || s.done ? 'done' : ''}"><img class="sth sm" src="ui/stage_${i}.webp" alt=""><span class="ai">${svg(k < s.step || s.done ? 'check' : k === s.step ? 'play' : 'lock')}</span><span class="grow"><b>${k + 1}. ${esc(STAGES[i].name)}</b></span></div>`).join('');
  return bar(t('event')) + `<div class="scroll"><div class="wpic" style="background-image:url(ui/world_${W.id}.webp)"><div><b>${E.mod.name}</b></div></div><div class="glass pad" style="margin-bottom:10px"><p class="mut small">${t('evDesc')}</p><div class="tags"><span class="tag coin">${svg('coin')}<b>${EVENT_REWARD}</b></span><span class="tag off">${svg('bolt')}<b>+${EVENT_XP} XP</b></span><span class="tag off">${svg('clock')}<b>${t('daysLeft', { n: E.daysLeft })}</b></span></div></div>${steps}<button class="btn pri big" style="width:100%" data-a="playEvent">${svg('play')} ${s.done ? t('evAgain') : t('play')}</button></div>`;
};
/* ---------- season pass ---------- */
const rewardName = r => r.coins ? r.coins + ' ' + t('coins') : r.aura ? AURAS.find(x => x.id === r.aura).name + ' (' + t('aura') + ')' : TINTS.find(x => x.id === r.tint).name + ' (' + t('tint') + ')';
R.season = () => {
  const s = season(), got = tierReached(), into = got >= TIERS.length ? TIER_XP : s.xp % TIER_XP;
  const rows = TIERS.map((r, i) => { const open = i < got, cl = !!s.claimed[i], pic = r.coins ? '<img class="ic" src="ui/daily.webp" alt="">' : svg(r.aura ? 'flame' : 'gift'); return `<div class="glass ach tier ${open ? 'done' : 'locked'} ${cl ? 'got' : ''}"><span class="ai">${pic}${open ? '' : svg('lock', 'lk')}</span><span class="grow"><small class="tno">${t('tier')} ${i + 1}</small><br><b>${rewardName(r)}</b></span>${cl ? claimedTag() : open ? `<button class="btn gold sm claim" data-a="claimTier" data-i="${i}">${t('claim')}</button>` : '<span class="tag off">' + svg('lock') + '<b>' + (i + 1) * TIER_XP + ' XP</b></span>'}</div>`; }).join('');
  return bar(t('season')) + `<div class="scroll"><div class="glass pad" style="margin-bottom:10px"><div class="hero3d"><img src="ui/season.webp" alt=""><div class="grow"><h2>${t('tier')} ${got}/${TIERS.length}</h2>${meter(into, TIER_XP)}</div></div><p class="mut small" style="margin-top:8px">${t('daysLeft', { n: seasonDaysLeft() })}<br>${t('seasonHow')}</p></div>${rows}</div>`;
};
Object.assign(A, {
  event() { UI.screen('event'); },
  season() { UI.screen('season'); },
  playEvent() { UI.app.startMode('event', {}); },
  claimTier(a) { const r = claimTier(+a.dataset.i); if (r) { sfx('buy'); UI.toast(rewardName(r), 'gold', 'gift'); UI.app.afterBuy(); UI.refresh(); } }
});
export const seasonBadge = claimable;
