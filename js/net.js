/* Supabase: login, profile, rooms and the live channel of a match. The library is loaded only when online is used.
   The two values below are public by design (the database is protected by the rules in supabase/schema.sql). */
export const SUPABASE_URL = 'https://swifpqtfqpenhwsfhhpm.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_x7gMQ4o0xnqqXzyADuBJsg_40Yn4TTT';

let client = null, loading = null;
function loadLib() {
  if (window.supabase) return Promise.resolve();
  return loading || (loading = new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'lib/supabase.js'; s.onload = ok; s.onerror = () => { loading = null; s.remove(); fail(new Error('offline')); };
    document.head.appendChild(s);
  }));
}
export async function connect() {
  if (client) return client;
  await loadLib();
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey: 'bomber-auth' },
    realtime: { params: { eventsPerSecond: 40 } }
  });
  return client;
}

/* plain words for the usual setup mistakes: [English, Roman Urdu] */
export function explain(e) {
  const m = String((e && (e.message || e.error_description || e.code)) || e || '');
  if (/anonymous/i.test(m) && /disabled|not enabled/i.test(m)) return ['Guest login is turned off in Supabase (turn on anonymous sign-ins).', 'Supabase mein Guest login band hai (Anonymous sign-ins on karein).'];
  if (/provider is not enabled|unsupported provider/i.test(m)) return ['Google login is not set up yet. Use Guest.', 'Google login abhi set nahi hua. Guest se khelein.'];
  if (/PGRST20[245]|42703|42P01|column|does not exist|schema cache|permission denied/i.test(m + ((e && e.code) || ''))) return ['The database is not ready: run schema.sql in Supabase.', 'Database tayyar nahi: Supabase mein schema.sql chalayein.'];
  if (/offline|fetch|network|Failed to/i.test(m)) return ['No connection. Check your internet.', 'Internet se rabta nahi ho raha.'];
  return ['Something went wrong: ' + m.slice(0, 80), 'Masla aa gaya: ' + m.slice(0, 80)];
}
const must = r => { if (r.error) throw r.error; return r.data; };

export async function currentUser() { const c = await connect(); const s = must(await c.auth.getSession()).session; return s ? s.user : null; }
export async function signInGuest() { const c = await connect(); return must(await c.auth.signInAnonymously()).user; }
export async function signInGoogle() {
  const c = await connect();
  must(await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }));
}
export async function signOut() { const c = await connect(); await c.auth.signOut(); }

export async function getProfile(id) { const c = await connect(); return must(await c.from('profiles').select('*').eq('id', id).maybeSingle()); }
const PROFILE = ['name', 'hero', 'wins', 'games', 'trophies', 'week', 'week_trophies'];
export async function saveProfile(id, fields) {
  const c = await connect(), row = { id };
  for (const k of PROFILE) if (fields[k] !== undefined) row[k] = fields[k]; // columns an older database lacks are never sent
  must(await c.from('profiles').upsert(row));
}
/* week: 'w123' for this week's table, or null for all time */
export async function topPlayers(week) {
  const c = await connect();
  let q = c.from('profiles').select('name,wins,games,trophies,week_trophies').gt('games', 0);
  if (week) q = q.eq('week', week);
  return must(await q.order(week ? 'week_trophies' : 'trophies', { ascending: false }).order('wins', { ascending: false }).limit(10));
}
/* rooms open to strangers, newest first */
export async function quickRooms(me) {
  const c = await connect(), since = new Date(Date.now() - 30 * 60000).toISOString();
  return must(await c.from('rooms').select('code,host').eq('public', true).eq('status', 'waiting').neq('host', me).gt('created_at', since).order('created_at', { ascending: false }).limit(5));
}
export async function deleteAccount() {
  const c = await connect();
  must(await c.rpc('delete_account'));
  await c.auth.signOut({ scope: 'local' });
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 5);
export async function createRoom(isPublic) {
  const c = await connect();
  for (let tries = 0; ; tries++) {
    const code = Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    const r = await c.from('rooms').insert(isPublic ? { code, public: true } : { code });
    if (!r.error) return code;
    if (r.error.code !== '23505' || tries > 4) throw r.error; // 23505 = the code is already taken
  }
}
export async function findRoom(code) { const c = await connect(); return must(await c.from('rooms').select('code,status,host').eq('code', code).maybeSingle()); }
export async function setRoom(code, status) { const c = await connect(); await c.from('rooms').update({ status }).eq('code', code); }
export async function dropRoom(code) { const c = await connect(); await c.from('rooms').delete().eq('code', code); }

/* live channel of one room. on.members(list) whenever people come or go, on.msg(event, payload) for messages */
export async function openChannel(code, me, on) {
  const c = await connect();
  const ch = c.channel('room:' + code, { config: { broadcast: { self: false, ack: false }, presence: { key: me.uid } } });
  ch.on('presence', { event: 'sync' }, () => on.members(Object.values(ch.presenceState()).map(a => a[a.length - 1]).filter(Boolean)));
  ch.on('broadcast', { event: '*' }, m => on.msg(m.event, m.payload));
  await new Promise((ok, fail) => {
    const to = setTimeout(() => fail(new Error('network timeout')), 10000);
    ch.subscribe(status => {
      if (status === 'SUBSCRIBED') { clearTimeout(to); ok(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(to); fail(new Error('network ' + status)); }
    });
  });
  await ch.track(me);
  return {
    send(event, payload) { ch.send({ type: 'broadcast', event, payload }); },
    track(data) { return ch.track(data); },
    leave() { c.removeChannel(ch); }
  };
}
