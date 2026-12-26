/* Weekly event and season pass. Pure logic on top of the save object. */
import { S, persist, dayKey, weekKey } from './storage.js';
import { STAGES, NS, WORLDS } from './config.js';

export const SEASON_DAYS = 28, TIER_XP = 250;
export const TIERS = [{ coins: 100 }, { coins: 150 }, { coins: 200 }, { aura: 'season' }, { coins: 200 }, { coins: 250 }, { tint: 'season' }, { coins: 300 }, { coins: 300 }, { coins: 400 }, { coins: 400 }, { coins: 1000 }];

export const seasonNo = () => Math.floor(dayKey() / SEASON_DAYS);
export const seasonDaysLeft = () => SEASON_DAYS - (dayKey() % SEASON_DAYS);
export function season() {
  const s = S();
  if (!s.season || s.season.n !== seasonNo()) s.season = { n: seasonNo(), xp: 0, claimed: {} };
  return s.season;
}
export const tierReached = () => Math.min(TIERS.length, Math.floor(season().xp / TIER_XP));
export const claimable = () => { const s = season(); let n = 0; for (let i = 0; i < tierReached(); i++) if (!s.claimed[i]) n++; return n; };
export function addXp(n) { const s = season(); s.xp += n; persist(); return n; }
export function claimTier(i) {
  const s = season(), r = TIERS[i];
  if (!r || i >= tierReached() || s.claimed[i]) return null;
  s.claimed[i] = 1;
  if (r.coins) { S().coins += r.coins; S().stats.coinsEarned += r.coins; }
  if (r.aura && !S().ownAuras.includes(r.aura)) S().ownAuras.push(r.aura);
  if (r.tint && !S().ownTints.includes(r.tint)) S().ownTints.push(r.tint);
  persist(true); return r;
}

export const EVENT_REWARD = 300, EVENT_XP = 200;
const MODS = [{ id: 'blast', name: 'Big Blast Week' }, { id: 'rain', name: 'Item Rain Week' }, { id: 'fast', name: 'Turbo Week' }, { id: 'dark', name: 'Night Week' }, { id: 'shrink', name: 'Squeeze Week' }];
/* three stages picked from the week number, the same for every player */
export function eventInfo() {
  const week = +weekKey().slice(1), pool = [];
  for (let i = 0; i < NS; i++) if (!STAGES[i].boss && !['survive', 'defend'].includes(STAGES[i].mission)) pool.push(i);
  const stages = [0, 1, 2].map(k => pool[(week * 7 + k * Math.floor(pool.length / 3)) % pool.length]);
  const daysLeft = 7 - ((dayKey() + 3) % 7);
  return { week, mod: MODS[week % MODS.length], world: (week * 3) % WORLDS.length, stages, daysLeft };
}
export function eventState() {
  const s = S(), week = eventInfo().week;
  if (!s.event || s.event.week !== week) s.event = { week, step: 0, done: false };
  return s.event;
}
