/* Screens added in 3.2: level editor, weekly event, season pass. */
import { UI, screens as R, actions as A } from './ui.js';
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
function drawCell(x, c, px, py, w, world, odd) {
  x.fillStyle = odd ? world.floorA : world.floorB; x.fillRect(px, py, w, w);
  const mid = [px + w / 2, py + w / 2];
  const dot = (col, r, label, ink) => { x.fillStyle = col; x.beginPath(); x.arc(mid[0], mid[1], w * r, 0, 7); x.fill(); if (label) { x.fillStyle = ink || '#10141f'; x.font = 'bold ' + w * 0.45 + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, mid[0], mid[1] + 1); } };
  if (c === '#') { x.fillStyle = world.wall; x.fillRect(px, py, w, w); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(px, py, w, w * 0.2); x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeRect(px + 0.5, py + 0.5, w - 1, w - 1); }
  else if (c === 'b') { x.fillStyle = world.brick; x.fillRect(px + 1, py + 1, w - 2, w - 2); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(px + 1, py + w * 0.48, w - 2, 2); x.fillRect(px + w * 0.5, py + 1, 2, w * 0.47); x.fillRect(px + w * 0.25, py + w * 0.5, 2, w * 0.45); }
  else if (c === 'c') dot('#ffd23d', 0.3, '$');
  else if (c === 'P') dot('#ffffff', 0.4, 'P');
  else if (c >= '1' && c <= '6') { const e = ENEMY_TYPES[FOES[+c - 1]]; dot(e.color, 0.4, e.name.slice(0, 2)); }
  else if (FILL[c]) { x.fillStyle = FILL[c]; x.fillRect(px + 2, py + 2, w - 4, w - 4); }
}
function paintBoard(cv) {
  const L = draft(), x = cv.getContext('2d'), w = cv.width / LW;
  for (let i = 0; i < LW * LH; i++) { const cx = i % LW, cy = (i / LW) | 0; drawCell(x, L.r[i], cx * w, cy * w, w, WORLDS[L.world], (cx + cy) % 2); }
}
R.editor = () => {
  const L = draft();
  const pal = TOOLS.map(tl => `<button class="tool ${tool === tl[0] ? 'on' : ''}" data-a="edTool" data-c="${tl[0]}"><canvas data-tc="${tl[0]}" width="56" height="56"></canvas><span>${esc(toolLabel(tl))}</span></button>`).join('');
  const worlds = WORLDS.map((w, i) => `<button class="wtab ${i === L.world ? 'on' : ''}" style="--wc:${w.accent}" data-a="edWorld" data-w="${i}">${w.name}</button>`).join('');
  return bar(t('editor')) + `<div class="scroll ed"><canvas id="board" width="${LW * 56}" height="${LH * 56}"></canvas>
  <div class="palette">${pal}</div>
  <div class="row" style="margin:8px 0"><input id="edName" class="txtin" maxlength="20" value="${esc(L.n)}" data-i="edName" aria-label="${t('name')}"></div>
  <div class="seg" style="margin-bottom:8px"><button class="${L.m === 'clear' ? 'on' : ''}" data-a="edMission" data-m="clear">${t('edKill')}</button><button class="${L.m === 'coins' ? 'on' : ''}" data-a="edMission" data-m="coins">${t('edCollect')}</button></div>
  <div class="wtabs">${worlds}</div>
  <div class="btns3"><button class="btn pri" data-a="edTest">${svg('play')} ${t('play')}</button><button class="btn" data-a="edSave">${svg('check')} ${t('save')}</button><button class="btn" data-a="edShare">${svg('share')} ${t('share')}</button>
  <button class="btn" data-a="edMine">${svg('list')} ${t('edMine')}</button><button class="btn" data-a="edImport">${svg('download')} ${t('import')}</button><button class="btn bad" data-a="edClear">${svg('close')} ${t('reset')}</button></div></div>`;
};
R.editor.post = el => {
  const cv = el.querySelector('#board'); paintBoard(cv);
  el.querySelectorAll('canvas[data-tc]').forEach(c => drawCell(c.getContext('2d'), c.dataset.tc, 0, 0, 56, WORLDS[draft().world], 0));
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
  UI.modal(`<h2>${t('share')}</h2><textarea class="txtin" id="codebox" readonly>${esc(url)}</textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="copyCode">${t('copy')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true);
}
const myLevels = () => S().levels || (S().levels = []);
function mineModal() {
  const rows = myLevels().map((L, i) => `<div class="etype"><span class="grow"><b>${esc(L.n)}</b><br><span class="mut small">${WORLDS[L.world].name}</span></span><button class="btn sm pri" data-a="edLoad" data-i="${i}">${t('edOpen')}</button><button class="btn sm bad" data-a="edDel" data-i="${i}" aria-label="delete">${svg('close')}</button></div>`).join('') || `<p class="mut">${t('edNone')}</p>`;
  UI.modal(`<h2>${t('edMine')}</h2>${rows}<button class="btn" style="width:100%;margin-top:10px" data-a="closeM">${t('back')}</button>`);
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
  edImport() { UI.modal(`<h2>${t('import')}</h2><textarea class="txtin" id="codein" placeholder="BA1..."></textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="edDoImport">${t('import')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true); },
  edDoImport() { const L = decode($('codein').value); UI.closeModal(); if (!L) { UI.toast(t('invalid'), 'bad'); return; } S().draft = L; redraw(); UI.toast(t('imported'), 'good'); },
  edClear() { UI.confirm(t('edConfirmClear'), () => { S().draft = blankLevel(); redraw(); }); },
  edPlayShared() { UI.closeModal(); UI.app.startCustom(sanitize(draft())); }
});
export function openShared(code) {
  const L = decode(code); if (!L) { UI.toast(t('invalid'), 'bad'); return; }
  S().draft = L; persist(); UI.screen('editor');
  if (!problem(L)) UI.modal(`<h2>${esc(L.n)}</h2><p class="mut">${t('edShared')}</p><div class="row" style="margin-top:14px"><button class="btn pri grow" data-a="edPlayShared">${svg('play')} ${t('play')}</button><button class="btn grow" data-a="closeM">${t('edOpen')}</button></div>`, true);
}

/* ---------- weekly event ---------- */
R.event = () => {
  const E = eventInfo(), s = eventState(), W = WORLDS[E.world];
  const steps = E.stages.map((i, k) => `<div class="glass ach ${k < s.step || s.done ? 'done' : ''}"><img class="sth sm" src="ui/stage_${i}.webp" alt=""><span class="ai">${svg(k < s.step || s.done ? 'check' : k === s.step ? 'play' : 'lock')}</span><span class="grow"><b>${k + 1}. ${esc(STAGES[i].name)}</b></span></div>`).join('');
  return bar(t('event')) + `<div class="scroll"><div class="wpic" style="background-image:url(ui/world_${W.id}.webp)"><div><b>${E.mod.name}</b></div></div><div class="glass pad" style="margin-bottom:10px"><p class="mut small">${t('evDesc')}</p><p class="small gold" style="margin-top:6px">${svg('coin')} ${EVENT_REWARD} + ${EVENT_XP} XP · ${t('daysLeft', { n: E.daysLeft })}</p></div>${steps}<button class="btn pri big" style="width:100%" data-a="playEvent">${svg('play')} ${s.done ? t('evAgain') : t('play')}</button></div>`;
};
/* ---------- season pass ---------- */
const rewardName = r => r.coins ? r.coins + ' ' + t('coins') : r.aura ? AURAS.find(x => x.id === r.aura).name + ' (' + t('aura') + ')' : TINTS.find(x => x.id === r.tint).name + ' (' + t('tint') + ')';
R.season = () => {
  const s = season(), got = tierReached(), into = got >= TIERS.length ? TIER_XP : s.xp % TIER_XP;
  const rows = TIERS.map((r, i) => `<div class="glass ach ${i < got ? 'done' : ''}"><span class="ai pic ${i < got ? '' : 'dimpic'}"><img src="ui/${s.claimed[i] ? 'awards' : r.coins ? 'daily' : 'shop'}.webp" alt=""></span><span class="grow"><b>${t('tier')} ${i + 1}</b><br><span class="mut small">${rewardName(r)}</span></span>${s.claimed[i] ? '<span class="mut small">' + t('claimed') + '</span>' : i < got ? `<button class="btn gold sm" data-a="claimTier" data-i="${i}">${t('claim')}</button>` : ''}</div>`).join('');
  return bar(t('season')) + `<div class="scroll"><div class="glass pad" style="margin-bottom:10px"><h2>${t('tier')} ${got}/${TIERS.length}</h2><div class="bar2"><i style="width:${into / TIER_XP * 100}%"></i></div><p class="mut small" style="margin-top:8px">${into}/${TIER_XP} XP · ${t('daysLeft', { n: seasonDaysLeft() })}<br>${t('seasonHow')}</p></div>${rows}</div>`;
};
Object.assign(A, {
  event() { UI.screen('event'); },
  season() { UI.screen('season'); },
  playEvent() { UI.app.startMode('event', {}); },
  claimTier(a) { const r = claimTier(+a.dataset.i); if (r) { sfx('buy'); UI.toast(rewardName(r), 'gold', 'gift'); UI.app.afterBuy(); UI.refresh(); } }
});
export const seasonBadge = claimable;
