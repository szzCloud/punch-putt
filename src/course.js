// The current map, and every question the physics asks about it.
import { MAPS } from './maps.js';
export { MAPS };
export const WALL_H = 0.6, WATER_Y = -0.4, CUP_R = 0.5;
const LISTS = ['roads', 'ponds', 'ramps', 'humps', 'sand', 'pipes', 'boosts', 'walkers', 'pendulums', 'sliders', 'crushers', 'windmills', 'arches', 'bumpers', 'spinners', 'trees', 'props'];
export const KINDS = { // half-length, half-width, height
  car: [2.1, 1, 1.5], taxi: [2.1, 1, 1.7], van: [2.5, 1.1, 2.3], icecream: [2.4, 1.1, 2.5], bus: [4.6, 1.25, 3], rickshaw: [1.6, 0.85, 2.1], scooter: [1.1, 0.4, 1.9],
  minecart: [1.4, 0.9, 1.3], hearse: [2.8, 1, 1.6], rover: [1.9, 1.2, 1.7], saucer: [1.8, 1.6, 1.6], train: [11, 1.4, 3.4], doubledecker: [4.4, 1.3, 4.2], victoria: [2.9, 0.9, 2.2], handcart: [1.9, 0.8, 1.9], mixer: [3.3, 1.2, 3], cow: [1.5, 0.6, 1.7],
};
export const rowDone = {}; // checkpoints I have already had a power from this round, for drawing
export const boxTaken = {}; // mystery box number -> match time it comes back
export let map = null, WALLS = [], solids = [], fixedBoxes = [];
let flow = null, memoT = NaN, memo = null;

export const ell = (e, x, z) => ((x - e.x) / e.rx) ** 2 + ((z - e.z) / e.rz) ** 2;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const across = (r, x, z) => Math.abs((r.axis === 'x' ? z : x) - r.at);
export const inLane = (x, z) => { for (const r of map.lanes) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true; return false; };
export const laneDist = (x, z) => { let d = 1e9; for (const r of map.lanes) d = Math.min(d, Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))); return d; };
export const onRoad = (x, z) => map.roads.some(r => across(r, x, z) < r.half);
export const pondAt = (x, z, k = 1.05) => map.ponds.find(p => ell(p, x, z) < k);
const openEdge = (x, z) => onRoad(x, z) || !!pondAt(x, z, 1.1);
export const walled = (x, z) => !inLane(x, z) && !openEdge(x, z);
export const inSand = (x, z) => map.sand.some(s => ell(s, x, z) < 1);
const nearRoad = (x, z) => map.roads.some(r => across(r, x, z) < r.half + 0.8);
export const inWater = (x, z, y) => y < WATER_Y && (!!pondAt(x, z) || !!map.deep && !nearRoad(x, z) && laneDist(x, z) > 1.2);
export const boostAt = (x, z) => map.boosts.find(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);

// Ground including the ramps that stand on it
export function height(x, z) { let y = ground(x, z); for (const k of map.kicks) { const s = (x - k.x) * k.ux + (z - k.z) * k.uz; if (s >= 0 && s <= k.L && Math.abs((z - k.z) * k.ux - (x - k.x) * k.uz) <= k.W / 2) y += k.h * s / k.L; } return y; }
export function ground(x, z) {
  let y = 0;
  for (const h of map.humps) { const d = Math.abs(z - h.z); if (d < h.half) y += h.h * Math.cos(d / h.half * Math.PI / 2) ** 2 * smooth(h.x0 - 3, h.x0, x) * (1 - smooth(h.x1, h.x1 + 3, x)); }
  for (const r of map.ramps) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) y += r.h * (r.z1 - z) / (r.z1 - r.z0);
  for (const p of map.ponds) { const e = ell(p, x, z); if (e < 1.05) y -= 2.4 * (1 - smooth(0.45, 1.05, e)); }
  const edge = laneDist(x, z);
  if (map.deep) { if (edge > 1.2) { let k = smooth(1.2, 3, edge); for (const r of map.roads) k *= smooth(r.half + 0.3, r.half + 1.6, across(r, x, z)); y -= 2.6 * k; } }
  else if (edge > 7) { let k = smooth(7, 15, edge); for (const r of map.roads) k *= smooth(r.half, r.half + 5, across(r, x, z)); y += k * (1.1 + 0.9 * Math.sin(x * 0.3) * Math.cos(z * 0.23)); }
  return y;
}
export function normal(x, z) {
  const e = 0.08, nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), ny = 2 * e, l = Math.hypot(nx, ny, nz);
  return { x: nx / l, y: ny / l, z: nz / l };
}

function outline() { // merged straight walls around the lane, with gaps where roads and ponds cut in
  const out = [], b = map.lanes.reduce((a, r) => ({ x0: Math.min(a.x0, r.x0), x1: Math.max(a.x1, r.x1), z0: Math.min(a.z0, r.z0), z1: Math.max(a.z1, r.z1) }));
  const run = (n0, n1, m0, m1, at, push) => { for (let m = m0; m <= m1; m++) { let s = null, side = 0; for (let n = n0; n <= n1; n++) { const w = n < n1 ? at(n, m) : 0; if (s !== null && w !== side) { push(s, n, m, side); s = null; } if (w && s === null) { s = n; side = w; } } } };
  const sgn = (a, b) => a === b ? 0 : a ? 1 : -1; // which side the lane is on: +1 means the wall sits towards larger coordinates
  run(b.x0, b.x1, b.z0, b.z1, (x, z) => openEdge(x + .5, z) ? 0 : sgn(inLane(x + .5, z - .5), inLane(x + .5, z + .5)), (a, c, z, s) => out.push({ x0: a, x1: c, z0: z, z1: z, s }));
  run(b.z0, b.z1, b.x0, b.x1, (z, x) => openEdge(x, z + .5) ? 0 : sgn(inLane(x - .5, z + .5), inLane(x + .5, z + .5)), (a, c, x, s) => out.push({ x0: x, x1: x, z0: a, z1: c, s }));
  return out;
}

export function useMap(i) {
  map = MAPS[i] || MAPS[0]; for (const k of LISTS) map[k] ||= []; map.kicks ||= []; map.index = MAPS.indexOf(map); map.gravity ||= 20;
  if (!map.ready) {
    map.ready = true; map.bumpers = map.bumpers.map(([x, z]) => ({ x, z, r: 0.75, h: 1.1 })); map.spinners.forEach(s => { s.r = 0.5; s.h = 2; });
    map.trees = map.trees.map(([x, z], i) => ({ x, z, r: 0.5, h: 5.2 + (i * 37 % 5) * 0.6, kind: map.treeKinds[i % map.treeKinds.length] }));
  }
  solids = [...map.trees, ...map.props, ...map.bumpers, ...map.spinners];
  // A windmill fills the lane except for an opening in the middle.
  fixedBoxes = map.windmills.flatMap(w => [[w.x0, w.x - 1.5], [w.x + 1.5, w.x1]].map(([a, b]) => ({ x: (a + b) / 2, z: w.z, hx: (b - a) / 2, hz: 1.2, h: 3, y: 0, vx: 0, vz: 0 })));
  for (const w of map.arches) for (const [a, b] of [[w.x0, w.x - 2.5], [w.x + 2.5, w.x1]]) fixedBoxes.push({ x: (a + b) / 2, z: w.z, hx: (b - a) / 2, hz: 1.8, h: 3, y: 0, vx: 0, vz: 0 });
  WALLS = outline(); flow = null; memoT = NaN; for (const k in boxTaken) delete boxTaken[k]; if (!map.rows) { placeRows(); placeKicks(); placeCops(); } solids.push(...map.cops); flow = null; return map;
}

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// Everything that moves depends only on the shared match clock, so every screen agrees.
export function moving(T) {
  if (T === memoT) return memo;
  const boxes = [], circles = [], beams = [], traffic = [];
  map.roads.forEach((r, ri) => r.lanes.forEach((l, li) => {
    const b = map.bounds, lo = (r.axis === 'x' ? b.x0 : b.z0) - 42, hi = (r.axis === 'x' ? b.x1 : b.z1) + 42, span = hi - lo, last = Math.floor(T / l.period), n0 = Math.floor((T - span / l.speed) / l.period) - 1;
    for (let n = n0; n <= last; n++) {
      const d = (T - (n + hash(n + li * 9 + ri * 31) * 0.3) * l.period) * l.speed; if (d < 0 || d > span) continue;
      const kind = l.kinds[((n % l.kinds.length) + l.kinds.length) % l.kinds.length], [L, W, h] = KINDS[kind], p = l.dir > 0 ? lo + d : hi - d, q = r.at + l.off, X = r.axis === 'x', y = kind === 'saucer' ? 0.1 : 0;
      const o = { id: `${ri}.${li}.${n}`, kind, tint: Math.floor(hash(n * 3 + li) * 6), x: X ? p : q, z: X ? q : p, hx: X ? L : W, hz: X ? W : L, h, y, vx: X ? l.dir * l.speed : 0, vz: X ? 0 : l.dir * l.speed, yaw: X ? (l.dir > 0 ? 0 : Math.PI) : -l.dir * Math.PI / 2, vehicle: true };
      boxes.push(o); traffic.push(o);
    }
  }));
  const wave = o => { const a = T * o.speed + (o.phase || 0), d = Math.sin(a) * o.amp, v = Math.cos(a) * o.amp * o.speed, X = o.axis === 'x'; return { x: o.x + (X ? d : 0), z: o.z + (X ? 0 : d), vx: X ? v : 0, vz: X ? 0 : v }; };
  for (const s of map.sliders) boxes.push({ ...wave(s), hx: s.hx, hz: s.hz, h: s.h, y: 0, kind: s.kind, push: true });
  for (const c of map.crushers) {
    const u = (((T + c.phase) / c.period) % 1 + 1) % 1, y = u < 0.5 ? 3.2 : u < 0.56 ? 3.2 * (1 - ((u - 0.5) / 0.06) ** 2) : u < 0.8 ? 0 : 3.2 * (u - 0.8) / 0.2;
    boxes.push({ x: c.x, z: c.z, hx: c.hx, hz: c.hz, h: 2.2, y, vx: 0, vz: 0, kind: 'crusher', push: y < 0.05, slam: u >= 0.5 && u < 0.6 });
  }
  for (const w of map.windmills) {
    const a = T * w.speed, m = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), off = Math.min(m, Math.PI / 2 - m);
    boxes.push({ x: w.x, z: w.z + 1.45, hx: 1.5, hz: 0.22, h: off < 0.3 ? 1.2 : 0, y: 0, vx: 0, vz: 0, kind: 'blade', push: true, angle: a });
  }
  for (const p of map.pendulums) circles.push({ ...wave(p), r: p.r, h: 2.2, kind: 'pendulum', look: p.kind, force: 15 });
  for (const p of map.walkers) circles.push({ ...wave(p), r: p.r, h: 1.7, kind: p.kind, force: 8 });
  for (const s of map.spinners) for (let i = 0; i < s.arms / 2; i++) beams.push({ ...s, a: T * s.speed + i * Math.PI / 2 });
  memoT = T; return memo = { boxes, circles, beams, traffic };
}

// ---------- Route to the flag, for AI players and the camera's aim help ----------
const clear = (x, z, m = 0.45) => {
  if (!inLane(x, z) || pondAt(x, z, 1.35)) return false;
  for (const s of solids) if (Math.hypot(x - s.x, z - s.z) < s.r + m) return false;
  for (const b of fixedBoxes) if (Math.abs(x - b.x) < b.hx + m && Math.abs(z - b.z) < b.hz + m) return false;
  return true;
};
function buildFlow() { // walking distance to the cup from every half-metre square of lane
  const S = 0.5, key = (i, j) => i * 4096 + j, cost = new Map(), next = new Map(), done = new Set(), heap = [], b = map.bounds, I = x => Math.round((x - b.x0) / S), J = z => Math.round((z - b.z0) / S), X = i => i * S + b.x0, Z = j => j * S + b.z0;
  const push = (c, i, j, from) => { const k = key(i, j); if (c >= (cost.get(k) ?? 1e9)) return; cost.set(k, c); next.set(k, from); heap.push([c, i, j]); let n = heap.length - 1; while (n) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let n = 0; for (;;) { let c = 2 * n + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[n][0] <= heap[c][0]) break; [heap[n], heap[c]] = [heap[c], heap[n]]; n = c; } } return t; };
  push(0, I(map.cup.x), J(map.cup.z), null);
  while (heap.length) {
    const [c, i, j] = pop(), k = key(i, j); if (done.has(k)) continue; done.add(k);
    for (let a = -1; a <= 1; a++) for (let d = -1; d <= 1; d++) if ((a || d) && clear(X(i + a), Z(j + d))) push(c + Math.hypot(a, d) * S * (inSand(X(i + a), Z(j + d)) ? 1.6 : 1) * (clear(X(i + a), Z(j + d), 1.1) && inLane(X(i + a) - 1, Z(j + d)) && inLane(X(i + a) + 1, Z(j + d)) && inLane(X(i + a), Z(j + d) - 1) && inLane(X(i + a), Z(j + d) + 1) ? 1 : 1.7), i + a, j + d, k);
    // AI players rarely trust a pipe: it stays a shortcut for people
    for (const p of map.pipes) if (I(p.tx) === i && J(p.tz) === j) push(c + 90, I(p.x), J(p.z), 'pipe');
  }
  const at = (x, z) => { let i = I(x), j = J(z); for (let r = 0; r < 9; r++) for (let a = -r; a <= r; a++) for (let d = -r; d <= r; d++) if (Math.max(Math.abs(a), Math.abs(d)) === r && cost.has(key(i + a, j + d))) return key(i + a, j + d); return null; };
  flow = { cost, next, at, pos: k => ({ x: X(Math.floor(k / 4096)), z: Z(k % 4096) }) };
}
// Checkpoints: a row of up to five mystery boxes across the lane at each quarter of the route, wherever there is open floor.
const by = (o, x, z, r) => { const X = o.axis === 'x'; return Math.abs((X ? x - o.x : z - o.z)) < o.amp + r && Math.abs(X ? z - o.z : x - o.x) < r; };
// Open, flat, quiet floor
const free = (x, z) => clear(x, z, 1.1) && !onRoad(x, z) && Math.abs(height(x, z)) < 0.25 && !inSand(x, z) && !map.spinners.some(s => Math.hypot(x - s.x, z - s.z) < s.len + 1.3) && !map.crushers.some(c => Math.abs(x - c.x) < c.hx + 1.2 && Math.abs(z - c.z) < c.hz + 1.8) && !map.boosts.some(b => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1)
    && !map.walkers.some(o => by(o, x, z, o.r + 1.4)) && !map.pendulums.some(o => by(o, x, z, o.r + 1.4)) && !map.sliders.some(o => by(o, x, z, Math.max(o.hx, o.hz) + 1.4)) && !map.pipes.some(p => Math.hypot(x - p.tx, z - p.tz) < 3) && ![...map.windmills, ...map.arches].some(w => Math.abs(z - w.z) < 4) && Math.hypot(x - map.cup.x, z - map.cup.z) > 6;
function placeRows() {
  buildFlow(); map.rows = []; map.boxes = []; const P = []; for (let k = flow.at(0, 0); k !== null && k !== undefined && k !== 'pipe'; k = flow.next.get(k)) P.push(flow.pos(k));
  for (const f of [0.17, 0.42, 0.66, 0.88]) for (let o = 0; o < 26; o++) {
    const i = Math.round(P.length * f) + (o % 2 ? -1 : 1) * (o + 1 >> 1), p = P[i], a = P[i - 5], b = P[i + 5]; if (!a || !b) continue; const X = Math.abs(b.x - a.x) > Math.abs(b.z - a.z), [ux, uz] = X ? [0, 1] : [1, 0];
    let lo = 0, hi = 0; while (lo > -12 && inLane(p.x + ux * (lo - 0.5), p.z + uz * (lo - 0.5))) lo -= 0.5; while (hi < 12 && inLane(p.x + ux * (hi + 0.5), p.z + uz * (hi + 0.5))) hi += 0.5; const w = hi - lo; if (w < 8 || w > 17) continue;
    const c = (lo + hi) / 2, row = { x: p.x + ux * c, z: p.z + uz * c, w, X }, spread = n => Array.from({ length: n }, (_, k) => { const u = (k - (n - 1) / 2) * w * (n > 3 ? 0.76 : 0.6) / (n - 1); return { x: row.x + ux * u, z: row.z + uz * u }; }), spots = [5, 4, 3].map(spread).find(l => l.every(s => free(s.x, s.z))); if (map.rows.some(r => Math.hypot(r.x - row.x, r.z - row.z) < 16) || !spots) continue;
    map.rows.push(row); for (const s of spots) map.boxes.push({ ...s, i: map.boxes.length, row: map.rows.length - 1 }); break;
  }
}
// Ramps to jump off: up to three a map, pointing along the route with a run-up, a clear landing, and ideally something to fly over.
function placeKicks() {
  const pick = []; for (const [L, W, h, room, gap] of [[4.6, 4, 1.15, 11, 20], [3.8, 3.2, 0.9, 9, 18], [3.4, 2.8, 0.75, 7, 14]]) if (pick.length < 2) kicksOf(L, W, map.gravity < 15 ? h * 0.65 : h, room, gap, pick); map.kicks = pick;
}
function kicksOf(L, W, h, room, gap, pick) {
  const P = [], C = [], g = 20 / map.gravity, over = (x, z) => onRoad(x, z) || !!pondAt(x, z, 1); for (let k = flow.at(0, 0); k !== null && k !== undefined && k !== 'pipe'; k = flow.next.get(k)) P.push(flow.pos(k));
  const things = [...map.spinners, ...map.walkers, ...map.pendulums, ...map.sliders, ...map.bumpers];
  for (let i = 20; i < P.length - 14; i += 2) {
    const a = P[i - 7], b = P[i + 7], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, X = Math.abs(dx) > Math.abs(dz); if (Math.max(Math.abs(dx), Math.abs(dz)) / d < 0.9) continue; const ux = X ? Math.sign(dx) : 0, uz = X ? 0 : Math.sign(dz);
    for (const off of [0, 2, -2, 3.5, -3.5]) {
      const x = P[i].x - uz * off, z = P[i].z + ux * off, at = (s, t) => [x + ux * s - uz * t, z + uz * s + ux * t]; let ok = Math.hypot(x, z) > 11 && Math.hypot(x - map.cup.x, z - map.cup.z) > 15;
      for (let s = -3; ok && s <= L; s += 0.8) for (const t of [-W / 2 - 0.4, 0, W / 2 + 0.4]) { const q = at(s, t); if (!(s < 0 ? clear(q[0], q[1], 0.4) && !onRoad(...q) : free(...q) && Math.abs(height(...q)) < 0.08) || nearRoad(...q) || map.boxes.some(o => Math.hypot(o.x - q[0], o.z - q[1]) < 1.7) || map.ramps.some(r => q[0] > r.x0 - 3 && q[0] < r.x1 + 3 && q[1] > r.z0 - 3 && q[1] < r.z1 + 5)) { ok = false; break; } }
      let far = L; while (ok && far < L + 26 && [-1.2, 1.2].every(t => inLane(...at(far + 1, t)) || over(...at(far + 1, t)))) far++; if (!ok || far - L < room * Math.sqrt(g)) continue; for (let s = L + room - 5; ok && s < L + room - 1; s++) ok = clear(...at(s, 0), 0.5) || over(...at(s, 0)); if (!ok || !clear(...at(L + room - 2, 0), 0.5)) continue;
      let v = (far - L) * 0.12 - Math.abs(off) * 0.15; for (let s = L + 0.5; s < L + 7; s += 0.5) if (over(...at(s, 0))) { v += 6; break; } if (things.some(o => { const s = (o.x - x) * ux + (o.z - z) * uz, t = (o.z - z) * ux - (o.x - x) * uz; return s > L + 1 && s < L + 7 && Math.abs(t) < 4; })) v += 3; C.push({ x, z, ux, uz, L, W, h, v });
    }
  }
  C.sort((a, b) => b.v - a.v); for (const c of C) if (pick.length < 3 && !pick.some(k => Math.hypot(k.x - c.x, k.z - c.z) < gap)) pick.push(c);
}
// Police stand just inside the wall. A ball that rolls into their circle is seized, but there is always room to putt past.
export const COP_R = 2.7, COPS = ['Hawaldar Golu', 'Inspector Moochh', 'Constable Chutney'];
function placeCops() {
  map.cops = []; const P = []; for (let k = flow.at(0, 0); k !== null && k !== undefined && k !== 'pipe'; k = flow.next.get(k)) P.push(flow.pos(k));
  const quiet = (x, z, m) => clear(x, z, m) && !map.roads.some(r => across(r, x, z) < r.half + 1.5) && Math.abs(height(x, z)) < 0.2 && !inSand(x, z) && !map.boosts.some(b => x > b.x0 - 1.5 && x < b.x1 + 1.5 && z > b.z0 - 1.5 && z < b.z1 + 1.5) && !map.spinners.some(s => Math.hypot(x - s.x, z - s.z) < s.len + 0.8) && !map.crushers.some(c => Math.abs(x - c.x) < c.hx + 1 && Math.abs(z - c.z) < c.hz + 1.5)
    && ![...map.walkers, ...map.pendulums].some(o => by(o, x, z, o.r + 0.8)) && !map.sliders.some(o => by(o, x, z, Math.max(o.hx, o.hz) + 0.8)) && !map.pipes.some(p => Math.hypot(x - p.tx, z - p.tz) < 3 || Math.hypot(x - p.x, z - p.z) < 3) && !map.boxes.some(b => Math.hypot(x - b.x, z - b.z) < 2.6);
  for (const [n, f] of [0.3, 0.55, 0.78].entries()) search: for (let o = 0; o < 44; o++) for (const side of n % 2 ? [1, -1] : [-1, 1]) {
    const i = Math.round(P.length * f) + (o % 2 ? -1 : 1) * (o + 1 >> 1), p = P[i], a = P[i - 5], b = P[i + 5]; if (!a || !b) continue; const X = Math.abs(b.x - a.x) > Math.abs(b.z - a.z), [ux, uz] = X ? [0, side] : [side, 0];
    let d = 0; while (d < 14 && inLane(p.x + ux * (d + 0.5), p.z + uz * (d + 0.5))) d += 0.5; const x = p.x + ux * (d - 1.3), z = p.z + uz * (d - 1.3), ox = x - ux * (COP_R + 0.9), oz = z - uz * (COP_R + 0.9);
    if (Math.hypot(x, z) < 14 || Math.hypot(x - map.cup.x, z - map.cup.z) < 10 || map.cops.some(c => Math.hypot(c.x - x, c.z - z) < 18) || !quiet(x, z, 0.8) || !quiet(ox, oz, 0.6)) continue;
    map.cops.push({ x, z, r: 0.55, h: 2.9, i: map.cops.length, name: COPS[n], ux: -ux, uz: -uz, yaw: Math.atan2(-ux, -uz), ox, oz }); break search;
  }
}
// Where to walk next so that nobody cuts a corner across open sea.
const laneOf = (x, z) => { let b = 0, bd = 1e9; map.lanes.forEach((r, i) => { const d = Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)); if (d < bd) { bd = d; b = i; } }); return b; };
export function wayTo(x, z, tx, tz) {
  if (!map.deep) return null; const i = laneOf(x, z), j = laneOf(tx, tz); if (i === j) return null;
  const a = map.lanes[i], b = map.lanes[i + Math.sign(j - i)], mid = (p, q, r, s) => (Math.max(p, r) + Math.min(q, s)) / 2, touchZ = a.z0 >= b.z1 || a.z1 <= b.z0; // lanes share an edge
  return touchZ ? { x: mid(a.x0, a.x1, b.x0, b.x1), z: a.z0 >= b.z1 ? b.z1 - 2.5 : b.z0 + 2.5 } : { x: a.x0 >= b.x1 ? b.x1 - 2.5 : b.x0 + 2.5, z: mid(a.z0, a.z1, b.z0, b.z1) };
}
export const backOnLane = (x, z) => { const r = map.lanes[laneOf(x, z)]; return { x: Math.min(r.x1 - 1.5, Math.max(r.x0 + 1.5, x)), z: Math.min(r.z1 - 1.5, Math.max(r.z0 + 1.5, z)) }; };
// For dragging a runaway leader back: the way from (x, z) back towards the tee until the flag is `to` metres away,
// starting `ahead` metres on the flag side. It ends on open, flat ground where a ball can be played.
export function wayBack(x, z, to, ahead = 0) {
  if (!flow) buildFlow(); const on = [], k0 = flow.at(x, z), here = k0 === null ? 0 : flow.cost.get(k0), walk = (k, fn) => { while (k !== null && k !== undefined && k !== 'pipe' && fn(flow.pos(k), flow.cost.get(k))) k = flow.next.get(k); };
  if (ahead) { walk(k0, (p, c) => here - c < ahead && on.push(p)); on.reverse(); } on.push({ x, z }); const tee = []; walk(flow.at(0, 0), (p, c) => c > here + 3 && tee.push({ ...p, c })); tee.reverse();
  const fine = p => clear(p.x, p.z, 0.8) && !nearRoad(p.x, p.z) && !inSand(p.x, p.z) && Math.abs(height(p.x, p.z)) < 0.25 && !boostAt(p.x, p.z) && !map.cops.some(c => Math.hypot(p.x - c.x, p.z - c.z) < COP_R + 0.6) && !map.crushers.some(c => Math.abs(p.x - c.x) < c.hx + 1 && Math.abs(p.z - c.z) < c.hz + 1); let end = -1;
  tee.forEach((p, i) => { if (fine(p) && (end < 0 || Math.abs(p.c - to) < Math.abs(tee[end].c - to))) end = i; }); if (end < 0) return null;
  const P = [...on, ...tee.slice(0, end + 1)], n = P.length; return P.map((p, i) => { if (i === n - 1) return { x: p.x, z: p.z }; let sx = 0, sz = 0, w = 0; const r = Math.min(5, i, n - 1 - i); for (let j = i - r; j <= i + r; j++) { sx += P[j].x; sz += P[j].z; w++; } return { x: sx / w, z: sz / w }; }); // smoothed, so nobody turns on the spot
}
const sees = (x, z, tx, tz) => { const d = Math.hypot(tx - x, tz - z), n = Math.ceil(d / 0.4); let y = height(x, z); for (let i = 1; i <= n; i++) { const px = x + (tx - x) * i / n, pz = z + (tz - z) * i / n, h = height(px, pz); if (h - y > 0.35 || !clear(px, pz, 0.3) && i * 0.4 > 0.9) return false; y = h; } return true; }; // a step up is the side of a ramp
export function toFlag(x, z) { if (!flow) buildFlow(); const k = flow.at(x, z); return k === null ? 999 : flow.cost.get(k); }
// The farthest point along the route that can be reached in a straight line.
export function nextTarget(x, z) {
  if (!flow) buildFlow(); if (sees(x, z, map.cup.x, map.cup.z)) return { ...map.cup, last: true };
  let k = flow.at(x, z), best = null, steps = 0; const from = { x, z };
  while (k !== null && k !== undefined && steps++ < 400) { const p = flow.pos(k); if (Math.hypot(p.x - from.x, p.z - from.z) > 52) break; if (!nearRoad(p.x, p.z) && sees(x, z, p.x, p.z)) best = p; const n = flow.next.get(k); if (n === 'pipe') { if (best && Math.hypot(best.x - p.x, best.z - p.z) < 1) best = { ...p, pipe: true }; break; } k = n; }
  return best && Math.hypot(best.x - x, best.z - z) > 0.3 ? best : { ...map.cup };
}
useMap(0);
