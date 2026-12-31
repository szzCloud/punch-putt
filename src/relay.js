// The backup route for players whose network blocks direct links: game messages travel through free public MQTT
// message servers over a normal secure web connection. Everything is encrypted with a key made from the room code.
const q = new URLSearchParams(location.search), own = q.get('mq'); // ?mq=ws://host:port for local testing
// [address, ms between bundles, head start the others get]. EMQX drops everything past 10 messages a second, so it is only the spare.
const SERVERS = own ? own.split(',').map(u => [u, 50, 0]) : [['wss://broker.hivemq.com:8884/mqtt', 50, 0], ['wss://broker.emqx.io:8084/mqtt', 130, 5000]];
const enc = new TextEncoder(), dec = new TextDecoder(), hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const str = s => { const b = enc.encode(s); return cat([b.length >> 8, b.length & 255], b); };
const packet = (type, body) => { const l = []; let n = body.length; do { l.push((n % 128) | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); return cat([type], l, body); };
export const canRelay = !!(globalThis.crypto?.subtle && globalThis.WebSocket);

// The smallest MQTT 3.1.1 client that will do: connect, subscribe, publish, stay alive.
function mqtt(url, topic, { onReady, onData, onDown }) {
  let ws, ready = false, dead = false, buf = new Uint8Array(0), beat; const down = () => { if (dead) return; dead = true; clearInterval(beat); try { ws.close(); } catch {} onDown(); };
  try { ws = new WebSocket(url, 'mqtt'); } catch { setTimeout(down); return { pub() {}, close: down }; } ws.binaryType = 'arraybuffer';
  const slow = setTimeout(() => { if (!ready) down(); }, 9000);
  ws.onopen = () => ws.send(packet(0x10, cat(str('MQTT'), [4, 2, 0, 60], str('pp' + hex(crypto.getRandomValues(new Uint8Array(9))))))); ws.onclose = ws.onerror = down;
  ws.onmessage = e => { buf = cat(buf, new Uint8Array(e.data)); for (;;) {
    let n = 0, i = 1, k = 0; for (;; i++, k += 7) { if (i >= buf.length) return; n |= (buf[i] & 127) << k; if (!(buf[i] & 128)) break; } i++; if (buf.length < i + n) return;
    const t = buf[0] >> 4, b = buf.subarray(i, i + n), qos = buf[0] >> 1 & 3; buf = buf.slice(i + n);
    if (t === 2) { if (b[1]) return down(); ws.send(packet(0x82, cat([0, 1], str(topic), [0]))); beat = setInterval(() => ws.readyState === 1 && ws.send(new Uint8Array([0xc0, 0])), 25000); }
    else if (t === 9) { ready = true; clearTimeout(slow); onReady(); } else if (t === 3) { const l = b[0] << 8 | b[1]; onData(dec.decode(b.subarray(2, 2 + l)), b.slice(2 + l + (qos ? 2 : 0))); } } };
  return { pub(to, data) { if (ready && ws.readyState === 1 && ws.bufferedAmount < 2e5) ws.send(packet(0x30, cat(str(to), data))); }, close: () => { clearTimeout(slow); down(); } };
}
async function secrets(code) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), key = await crypto.subtle.importKey('raw', await h('punch-putt key ' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { room: 'pputt/' + hex((await h('punch-putt room ' + code)).subarray(0, 12)), async seal(m) { const iv = crypto.getRandomValues(new Uint8Array(12)); return cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(m))))); },
    async open(b) { try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); } catch { return null; } } };
}
// One player's link. Looks like a PeerJS connection. Messages are bundled and numbered, so repeats and strays are ignored.
function pipe(S, pub, to, every) {
  const on = {}, c = { open: true, seen: Date.now(), on(n, f) { (on[n] ||= []).push(f); }, send(m) { if (c.open) out.push(m); }, close(quiet) { if (!c.open) return; c.open = false; clearInterval(timer); if (!quiet) S.seal({ n: ++sent, bye: 1 }).then(b => pub(to, b)); on.close?.forEach(f => f()); },
    take(m) { if (!c.open || !(m.n > got)) return; got = m.n; if (m.bye) return c.close(true); for (const x of m.l || []) on.data?.forEach(f => f(x)); } };
  let out = [], sent = 0, got = 0, chain = Promise.resolve(); const timer = setInterval(() => { if (!out.length) return; const l = out; out = []; const n = ++sent; chain = chain.then(() => S.seal({ n, l })).then(b => pub(to, b)); }, every); return c;
}
// Host: wait on every server for players who can't get in directly.
export function relayHost(code, onConn) {
  let dead = false; const links = [], pipes = new Map();
  if (canRelay) secrets(code).then(S => SERVERS.forEach(([url, every, late], i) => { let chain = Promise.resolve();
    const start = () => { if (dead) return; links[i] = mqtt(url, S.room + '/h/#', { onReady() {}, onDown() { if (!dead) setTimeout(start, 6000); }, onData(t, b) { const id = t.split('/').pop(), k = i + id; if (!/^[0-9a-f]{12}$/.test(id)) return; chain = chain.then(() => S.open(b)).then(m => {
      if (!m || dead) return; if (m.hi) { if (!pipes.has(k) && pipes.size < 12) { const c = pipe(S, (to, d) => links[i].pub(to, d), `${S.room}/c/${id}`, every); pipes.set(k, c); onConn(c); c.on('close', () => pipes.delete(k)); } S.seal({ ok: 1 }).then(d => links[i].pub(`${S.room}/c/${id}`, d)); } else pipes.get(k)?.take(m); }); } }); }; start(); }));
  return () => { for (const c of [...pipes.values()]) c.close(); dead = true; setTimeout(() => links.forEach(l => l?.close()), 400); };
}
// Player: try each server until the host answers on one. onOpen gets the link; onFail runs if none works.
export function relayJoin(code, onOpen, onFail) {
  let done = false, left = SERVERS.length; const links = [], id = hex(crypto.getRandomValues(new Uint8Array(6))), stop = i => links.forEach((l, k) => k !== i && l?.close());
  secrets(code).then(S => SERVERS.forEach(([url, every, late], i) => { if (done) return; let c = null, hail, tries = 0, chain = Promise.resolve(), over = false; const lost = () => { if (over) return; over = true; clearInterval(hail); if (c) c.close(true); else if (!--left && !done) onFail(); };
    const begin = () => { if (done) return; links[i] = mqtt(url, `${S.room}/c/${id}`, { onReady() { const hi = () => { if (done || tries++ > 7) { links[i].close(); return; } S.seal({ hi: 1 }).then(b => links[i].pub(`${S.room}/h/${id}`, b)); }; hi(); hail = setInterval(hi, 1000); }, onDown: lost,
      onData(_, b) { chain = chain.then(() => S.open(b)).then(m => { if (!m) return; if (m.ok && !done) { done = true; clearInterval(hail); c = pipe(S, (to, d) => links[i].pub(to, d), `${S.room}/h/${id}`, every); stop(i); onOpen(c); } else c?.take(m); }); } }); }; if (late) setTimeout(begin, late); else begin(); }));
  return () => { done = true; stop(-1); };
}
