// Friends connect straight to the host's browser; the PeerJS service only introduces them.
// Where a home or mobile network blocks direct links, traffic goes through Open Relay (metered.ca), a free public relay.
import { Peer } from 'peerjs';
export const VERSION = 6, MAX = 6;
const PREFIX = 'punchgolf-v6-', ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const q = new URLSearchParams(location.search);
// ?broker=host:port points at your own PeerServer (used for local testing).
const broker = q.get('broker');
const opts = broker ? { host: broker.split(':')[0], port: +broker.split(':')[1] || 9000, path: '/', secure: false, config: { iceServers: [] } } : { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], iceTransportPolicy: q.has('relay') ? 'relay' : 'all' } }; // ?relay forces the relay, for testing it
// Open Relay publishes this key for everyone: the login is an expiry time, the password is that time signed with the key.
if (!broker) (async () => { try {
  const user = String(Math.floor(Date.now() / 1000) + 86400), b = s => new TextEncoder().encode(s), key = await crypto.subtle.importKey('raw', b('openrelayprojectsecret'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']), pass = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, b(user))))), at = 'staticauth.openrelay.metered.ca';
  opts.config.iceServers.push({ urls: [`turn:${at}:80`, `turn:${at}:443`, `turn:${at}:443?transport=tcp`, `turns:${at}:443?transport=tcp`], username: user, credential: pass });
} catch {} })();
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => ALPHA[n % ALPHA.length]).join('');
export const cleanCode = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

const MSG = {
  'peer-unavailable': 'No room has that code. Check it with your host, and make sure they still have the game open.',
  'browser-incompatible': 'This browser can’t connect to other players. Try Chrome, Edge, Firefox or Safari.',
  network: 'Couldn’t reach the matchmaking service. Check your internet and try again.',
};
const explain = e => MSG[e.type] || (/server|socket/.test(e.type) ? MSG.network : 'Connection problem: ' + (e.type || e.message));

export function hostRoom({ onOpen, onError, onMessage, onLeave }, tries = 0) {
  const code = newCode(), conns = new Map(), peer = new Peer(PREFIX + code, opts);
  let opened = false, next = 1, timer;
  const drop = id => { const c = conns.get(id); if (!c) return; conns.delete(id); try { c.close(); } catch {} onLeave(id); };
  const net = {
    code, host: true, get size() { return conns.size; },
    send(id, m) { const c = conns.get(id); if (c && c.open) c.send(m); },
    all(m, except) { for (const [id, c] of conns) if (id !== except && c.open) c.send(m); },
    drop, close() { clearInterval(timer); peer.destroy(); },
  };
  peer.on('open', () => { if (!opened) { opened = true; onOpen(net); } });
  peer.on('connection', c => {
    const id = next++; c.seen = Date.now();
    c.on('open', () => { conns.set(id, c); });
    c.on('data', m => { c.seen = Date.now(); if (conns.has(id) && m && typeof m === 'object') onMessage(id, m); });
    c.on('close', () => drop(id)); c.on('error', () => drop(id));
  });
  // Losing the introduction service doesn't affect players already in; reconnect so more can join.
  peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
  peer.on('error', e => {
    if (e.type === 'unavailable-id' && !opened && tries < 4) { net.close(); hostRoom({ onOpen, onError, onMessage, onLeave }, tries + 1); }
    else if (!opened) { net.close(); onError(explain(e)); }
  });
  timer = setInterval(() => { for (const [id, c] of conns) if (Date.now() - c.seen > 15000) drop(id); }, 2000);
  return net;
}

export function joinRoom(code, { onOpen, onError, onMessage, onLost }) {
  const peer = new Peer(opts); let open = false, dead = false, conn, seen = 0, watch;
  const fail = m => { if (dead) return; dead = true; clearTimeout(to); clearInterval(watch); peer.destroy(); (open ? onLost : onError)(m); };
  const to = setTimeout(() => fail('Found the room but couldn’t connect within 25 seconds. One of your networks may be blocking it. Switch between Wi-Fi and mobile data and try again, or let someone else host.'), 25000);
  const net = { code, host: false, send(_, m) { if (conn && conn.open) conn.send(m); }, all(m) { net.send(0, m); }, close() { dead = true; clearTimeout(to); clearInterval(watch); peer.destroy(); } };
  peer.on('open', () => {
    if (conn) return;
    conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
    conn.on('open', () => {
      open = true; clearTimeout(to); seen = Date.now(); onOpen(net);
      watch = setInterval(() => { if (Date.now() - seen > 15000) fail('Lost the connection to the host.'); }, 2000);
    });
    conn.on('data', m => { seen = Date.now(); if (!dead && m && typeof m === 'object') onMessage(m); });
    conn.on('close', () => fail('The host left, so the room closed.'));
  });
  peer.on('error', e => { if (!open) fail(explain(e)); });
  return net;
}
