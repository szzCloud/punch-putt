// Player profiles without a server. Your scores live on this device under a private code. Everyone you play with also
// keeps a copy (filed under a fingerprint of the code, never the code itself) and hands it back when you turn up on a new phone.
// Each device counts its own rounds, so copies from several phones can be merged in any order without counting twice.
import { MAPS } from './maps.js';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', rand = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => ALPHA[v % ALPHA.length]).join('');
export const COUNTS = ['rounds', 'wins', 'aiWins', 'putts', 'over', 'done', 'hits', 'falls', 'deals']; // over: putts above par in finished rounds; done: finished rounds
let mem = {}; const disk = (() => { try { localStorage.setItem('pp-try', '1'); localStorage.removeItem('pp-try'); return true; } catch { return false; } })();
export const canSave = disk;
const get = k => { try { return JSON.parse(disk ? localStorage.getItem('pp-' + k) : mem[k] ?? null); } catch { return null; } }, set = (k, v) => { const s = JSON.stringify(v); if (!disk) { mem[k] = s; return; } try { localStorage.setItem('pp-' + k, s); } catch {} };
export const tidy = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), pretty = c => c.slice(0, 4) + '-' + c.slice(4);
const finger = c => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of 'punchputt' + c) { a = Math.imul(a ^ ch.charCodeAt(0), 2654435761); b = Math.imul(b ^ ch.charCodeAt(0), 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

const blank = () => ({ name: '', at: 0, d: {}, best: {}, log: [] }), int = (v, hi = 1e6) => Number.isFinite(v) ? Math.max(-hi, Math.min(hi, Math.round(v))) : 0;
// Keeps only what a score sheet should hold, whatever arrives from another device or a pasted backup.
export function clean(s) {
  const o = blank(); if (!s || typeof s !== 'object') return o; o.name = String(s.name || '').slice(0, 14); o.at = int(s.at, 1e10);
  for (const [k, v] of Object.entries(s.d || {}).slice(0, 12)) if (/^[A-Z0-9]{4}$/.test(k) && Array.isArray(v)) o.d[k] = COUNTS.map((_, i) => int(v[i]));
  for (const m of MAPS) { const v = s.best?.[m.id]; if (Number.isFinite(v) && v > 0 && v < 999) o.best[m.id] = int(v); }
  if (Array.isArray(s.log)) o.log = s.log.filter(r => Array.isArray(r) && r.length === 5 && r.every(Number.isFinite) && MAPS[r[1]]).slice(-20).map(r => r.map(v => int(v, 1e10))); return o;
}
export function merge(a, b) {
  const o = clean(a); b = clean(b); if (b.at > o.at || !o.name) { o.name = b.name || o.name; } o.at = Math.max(o.at, b.at);
  for (const [k, v] of Object.entries(b.d)) if (!o.d[k] || v[0] > o.d[k][0]) o.d[k] = v; for (const [k, v] of Object.entries(b.best)) o.best[k] = Math.min(v, o.best[k] ?? 999);
  const seen = new Set(o.log.map(r => r[0])); o.log = [...o.log, ...b.log.filter(r => !seen.has(r[0]))].sort((x, y) => x[0] - y[0]).slice(-20); return o;
}
export function totals(s) { const t = Object.fromEntries(COUNTS.map((k, i) => [k, Object.values(s.d).reduce((n, v) => n + v[i], 0)])); t.avg = t.done ? t.putts / t.done : null; t.vsPar = t.done ? t.over / t.done : null; return t; }
export const parText = v => v === null ? '–' : (v = Math.round(v * 10) / 10) === 0 ? 'Par' : (v > 0 ? '+' : '−') + Math.abs(v);

let me = get('profile'), dev = get('device'); if (!/^[A-Z0-9]{4}$/.test(dev || '')) set('device', dev = rand(4));
if (!me || tidy(me.code).length !== 8) me = { code: rand(8), s: blank() }; me.s = clean(me.s); set('profile', me);
let vault = get('friends'); if (!vault || typeof vault !== 'object') vault = {};
const save = () => set('profile', me);
export const profile = { get code() { return pretty(me.code); }, get id() { return finger(me.code); }, get s() { return me.s; } };
export const setName = n => { if (n && n !== me.s.name) { me.s.name = n; me.s.at = Math.floor(Date.now() / 1000); save(); } };
// r: { map, strokes, par, holed, place, of, friends, hits, falls, deals }
export function record(r) {
  const v = me.s.d[dev] ||= COUNTS.map(() => 0), add = (k, n) => { v[COUNTS.indexOf(k)] += n; }, id = MAPS[r.map].id, now = Math.floor(Date.now() / 1000), was = me.s.best[id];
  add('rounds', 1); add('hits', r.hits); add('falls', r.falls); add('deals', r.deals); if (r.holed && r.place === 1 && r.of > 1) add(r.friends ? 'wins' : 'aiWins', 1);
  if (r.holed) { add('done', 1); add('putts', r.strokes); add('over', r.strokes - r.par); me.s.best[id] = Math.min(was ?? 999, r.strokes); }
  me.s.at = now; me.s.log = [...me.s.log, [now, r.map, r.holed ? r.strokes : 0, r.place, r.of]].slice(-20); save(); return r.holed && was !== undefined && r.strokes < was;
}
export const gotBack = s => { const before = totals(me.s).rounds; me.s = merge(me.s, s); save(); return totals(me.s).rounds - before; };
// Friends' sheets, newest 40
export function keep(id, s) { if (typeof id !== 'string' || !/^[a-z0-9]{6,16}$/.test(id) || id === profile.id) return; s = merge(vault[id] || blank(), s); vault[id] = s; const all = Object.entries(vault).sort((a, b) => b[1].at - a[1].at).slice(0, 40); vault = Object.fromEntries(all); set('friends', vault); }
export const copyOf = id => Object.hasOwn(vault, id) ? vault[id] : null;
export const friends = () => Object.values(vault).map(clean).filter(s => totals(s).rounds);
// A backup carries the code and every score, for moving to another phone without waiting for a friend.
export const backup = () => 'PUNCH1.' + btoa(unescape(encodeURIComponent(JSON.stringify(me)))).replace(/=+$/, '');
export function restore(text) { // takes a short code or a backup. Returns what happened.
  text = String(text).trim(); const m = text.match(/PUNCH1\.([A-Za-z0-9+/]+)/);
  if (m) { try { const o = JSON.parse(decodeURIComponent(escape(atob(m[1])))), code = tidy(o.code); if (code.length !== 8) return 'bad'; me = { code, s: code === me.code ? merge(me.s, o.s) : clean(o.s) }; save(); return 'full'; } catch { return 'bad'; } }
  const code = tidy(text); if (code.length !== 8 || text.replace(/[^a-z0-9]/gi, '').length !== 8) return 'bad'; if (code === me.code) return 'same';
  const s = Object.hasOwn(vault, finger(code)) ? vault[finger(code)] : null; me = { code, s: s ? clean(s) : blank() }; save(); return s ? 'full' : 'code';
}
