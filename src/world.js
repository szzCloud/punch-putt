import * as THREE from 'three';
import { map, ground as height, WALLS, WALL_H, WATER_Y, CUP_R, COP_R, inLane, laneDist, pondAt, moving, ell, boxTaken, rowDone } from './course.js';
import { Batch, box, cyl, sph, cone, ico, texMat, toonMat, inkMat, free } from './gfx.js';
import { model, TREE, PROP } from './models.js';
import { GROW } from './maps.js';
import { label } from './characters.js';
import { tex, tileSize, painted, picture, canvasTex, INKC } from './textures.js';
const H = Math.PI / 2;
let hemi, sun, sky, root = null, live = null;

export function initWorld(scene) {
  scene.fog = new THREE.Fog('#fff', 70, 210); hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 2); scene.add(hemi);
  sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 90 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  sky = new THREE.Mesh(new THREE.SphereGeometry(330, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; scene.add(sky);
}

function skyTex() {
  return canvasTex(2048, 1024, (g, w, h) => {
    g.scale(2, 2); w /= 2; h /= 2;
    const G = g.createLinearGradient(0, 60, 0, 262); G.addColorStop(0, map.sky[0]); G.addColorStop(1, map.sky[1]); g.fillStyle = G; g.fillRect(0, 0, w, h); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    if (map.night) { for (let i = 0; i < 150; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * w, r() * 235, 0.7 + r() * 1.5, 0, 7); g.fill(); } g.fillStyle = map.id === 'moon' ? '#6fc3ff' : '#fff3c4'; g.strokeStyle = INKC; g.lineWidth = 3; g.beginPath(); g.arc(300, 120, 30, 0, 7); g.fill(); g.stroke(); if (map.id === 'moon') { g.fillStyle = '#6fdc8c'; for (const [x, y, a] of [[290, 110, 11], [310, 128, 9], [298, 138, 6]]) { g.beginPath(); g.arc(x, y, a, 0, 7); g.fill(); } g.fillStyle = '#ffb562'; g.beginPath(); g.arc(760, 150, 22, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(760, 150, 42, 9, -0.3, 0, 7); g.stroke(); } }
    const cloud = (x, y, k) => { const P = [[0, 0, 20], [22, -10, 24], [48, -4, 20], [70, 2, 14], [-18, 4, 13]]; for (const pass of [0, 1]) { g.fillStyle = pass ? (map.night ? '#5a4a94' : '#ffffff') : INKC; for (const [a, b, q] of P) { g.beginPath(); g.arc(x + a * k, y + b * k, q * k + (pass ? 0 : 2), 0, 7); g.fill(); } } g.fillStyle = pass2(); g.fillRect(x - 30 * k, y + 13 * k, 115 * k, 12 * k); }, pass2 = () => 'rgba(0,0,0,0)';
    if (map.id !== 'moon' && (map.night || !painted('cloud1'))) for (let i = 0; i < 9; i++) cloud(40 + i * 115 + r() * 30, 120 + r() * 85, 0.3 + r() * 0.3);
  });
}
// A flat patch that follows the ground. pts(i,j) gives the corner positions.
function sheet(nx, nz, at, color, key, lift, B, vis = null) {
  const p = [], n = [], u = [], c = [], ix = [], ts = tileSize(key), C = new THREE.Color(color);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const [x, z, dy = 0] = at(i, j); p.push(x, height(x, z) + lift + dy, z); u.push(x / ts, -z / ts); c.push(C.r, C.g, C.b); n.push(0, 1, 0); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (vis && !vis(i, j)) continue; const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; ix.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
  B.add(g, color, 0, 0, 0, { t: key, uv: 'world', ink: false });
}
const ring = (o, k0, k1, color, lift, B, key = 'plain') => sheet(44, k0 ? 1 : 5, (i, j) => { const a = -i / 44 * Math.PI * 2, k = k0 + (k1 - k0) * (k0 ? j : j / 5); return [o.x + Math.cos(a) * o.rx * k, o.z + Math.sin(a) * o.rz * k]; }, color, key, lift, B, i => { const a = -(i + 0.5) / 44 * Math.PI * 2, x = o.x + Math.cos(a) * o.rx * k1, z = o.z + Math.sin(a) * o.rz * k1; return !(map.ramps.length && k0 === 1 && z > o.z); });
const disc = (x, z, r) => ({ x, z, rx: r, rz: r });

function ground(B) {
  const b = map.bounds, M = 12, X0 = b.x0 - M, X1 = b.x1 + M, Z0 = b.z0 - M, Z1 = b.z1 + M, [gk, gc] = map.ground;
  sheet(X1 - X0, Z1 - Z0, (i, j) => { const x = X0 + i, z = Z0 + j, o = Math.max(b.x0 - x, x - b.x1, b.z0 - z, z - b.z1, 0), h = height(x, z), d = inLane(x, z) && inLane(x - .5, z) && inLane(x + .5, z) && inLane(x, z - .5) && inLane(x, z + .5); return [x, z, -h + h * Math.max(0, 1 - o / 8) - (d ? (map.ramps.some(r => x > r.x0 - 2 && x < r.x1 + 2 && z > r.z0 - 2 && z < r.z1 + 2) ? 1.2 : 0.2) : 0)]; }, gc, gk, 0, B);
  // Beyond the map: a big frame of the same ground (or the sea), leaving a gap so it never covers ponds.
  const sea = map.id === 'beach' || map.sea, far = sea ? ['#2fb4e8', 'water'] : [gc, gk], F = 330, q = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-H); B.add(g, far[0], (x0 + x1) / 2, map.deep ? WATER_Y : sea ? -0.05 : -0.02, (z0 + z1) / 2, { t: far[1], uv: 'world', ink: false }); };
  if (map.deep) q(X0, X1, Z0, Z1);
  q(-F, F, Z1, F); q(-F, F, -F, Z0); q(-F, X0, Z0, Z1); q(X1, F, Z0, Z1);
  for (const r of map.lanes) sheet((r.x1 - r.x0 + 3) * 2, (r.z1 - r.z0 + 3) * 2, (i, j) => [r.x0 - 1.5 + i / 2, r.z0 - 1.5 + j / 2], map.rim, 'plain', 0.015, B, (i, j) => { const x = r.x0 - 1.25 + i / 2, z = r.z0 - 1.25 + j / 2; return !inLane(x, z) && !pondAt(x, z, 1.05); });
  map.lanes.forEach((r, i) => sheet((r.x1 - r.x0) * 2, (r.z1 - r.z0) * 2, (a, c) => [r.x0 + a / 2, r.z0 + c / 2], map.lane[i % map.lane.length], 'felt', 0.03, B));
  for (const s of map.sand) { ring(s, 0, 1.1, map.id === 'moon' ? '#7d6cb0' : '#e8b85c', 0.045, B); ring(s, 0, 1, map.id === 'moon' ? '#9a88cc' : '#ffe3a0', 0.055, B, 'sand'); }
  for (const p of map.ponds) { ring(p, 1.0, 1.16, p.kind === 'void' ? '#ffd34a' : p.kind === 'slime' ? '#5b4a7a' : p.kind === 'mud' ? '#8a7a68' : p.kind === 'soap' ? '#c9c2b4' : '#ffe9b0', 0.13, B); }
  for (const h of map.humps) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const x = (h.x0 + h.x1) / 2, z = h.z + 1.9 - k * 0.8; sheet(4, 1, (i, j) => { const q = s > 0 ? i : 4 - i; return [x + s * q * 0.35, z + q * 0.18 + j * 0.3]; }, '#ffffff', 'plain', 0.06, B, null); }
  for (const r of map.ramps) { for (let k = 0; k < 3; k++) for (const s of [-1, 1]) sheet(4, 1, (i, j) => { const q = s > 0 ? i : 4 - i; return [(r.x0 + r.x1) / 2 + s * q * 0.4, r.z1 - 1.4 - k * 1.1 + q * 0.2 + j * 0.35]; }, '#ffffff', 'plain', 0.06, B); }
  // Tee and cup
  sheet((map.lanes[0].x1 - map.lanes[0].x0) * 2, 1, (i, j) => [map.lanes[0].x0 + i / 2, -0.75 + j * 0.2], '#ffffff', 'plain', 0.05, B);
  const c = map.cup; [[3, '#ff4f9a'], [2.6, '#ffd43b'], [2.1, '#ffffff'], [1.7, map.lane[map.lanes.length - 1] || '#8ee04a']].forEach(([r, k], i) => ring(disc(c.x, c.z, r), 0, 1, k, 0.05 + i * 0.006, B)); ring(disc(c.x, c.z, CUP_R + 0.07), 0, 1, INKC, 0.08, B); ring(disc(c.x, c.z, CUP_R), 0, 1, '#0d0714', 0.09, B);
}
function roads(B) {
  const b = map.bounds;
  for (const r of map.roads) {
    const X = r.axis === 'x', lo = (X ? b.x0 : b.z0) - 60, hi = (X ? b.x1 : b.z1) + 60, n = Math.ceil((hi - lo) / 2), strip = (a0, a1, w0, w1, c, k, l) => sheet(Math.max(1, Math.ceil((a1 - a0) / 2)), 1, (i, j) => { const p = Math.min(a1, a0 + i * 2), q = r.at + w0 + (w1 - w0) * j, x = X ? p : q, z = X ? q : p; return [x, z, -height(x, z)]; }, c, k, l, B);
    const K = { road: ['#6f6a86', 'road', '#d5d1dd'], wetroad: ['#6a7390', 'wetroad', '#c9d3e6'], boards: ['#e0a560', 'wood', '#a86f35'], moonroad: ['#5f5590', 'moon', '#46e0e6'], rails: ['#9c8f86', 'gravel', '#6d625c'] }[r.look];
    strip(lo, hi, -r.half, r.half, K[0], K[1], 0.07); for (const s of [-1, 1]) strip(lo, hi, s * r.half - 0.16, s * r.half + 0.16, K[2], 'plain', 0.085);
    if (r.look === 'rails') { for (let x = Math.ceil(lo); x < hi; x += 1.6) B.add(box(0.5, 0.1, 3.4), '#a86f35', x, 0.09, r.at, { ink: false, t: 'wood' }); for (const s of [-1, 1]) B.add(box(hi - lo, 0.14, 0.14), '#dfe4ee', (lo + hi) / 2, 0.14, r.at + s * 1.05, { ink: false }); }
    else { if (r.lanes.length > 1) for (let x = lo; x < hi; x += 4) strip(x, x + 2, -0.1, 0.1, '#ffe04a', 'plain', 0.09);
      if (r.look === 'road' || r.look === 'wetroad') for (const l of map.lanes) if (r.at > l.z0 && r.at < l.z1) for (let x = l.x0 + 0.5; x < l.x1; x += 1.6) strip(x, x + 0.8, -r.half + 0.4, r.half - 0.4, '#ffffff', 'plain', 0.088); }
  }
}
function edges(B) { // what stops people wandering off
  const b = map.bounds, rnd = i => Math.abs(Math.sin(i * 12.9)), road = (x, z) => map.roads.some(r => Math.abs((r.axis === 'x' ? z : x) - r.at) < r.half + 0.8);
  const put = (x, z, l, ry, i) => { if (road(x, z)) return; const y = height(x, z); B.at(x, y, z, ry);
    if (map.edge === 'none') { /* open sea */ }
    else if (map.edge === 'seawall') { B.add(box(l, 0.8, 0.9), '#d9b074', 0, 0.35, 0, { t: 'basalt' }); for (const k of [-1, 1]) B.add(cyl(0.2, 0.26, 0.9, 8), '#e9c996', k * l / 4, 1.1, 0); B.add(box(l, 0.2, 0.5), '#e9c996', 0, 1.6, 0); }
    else if (map.edge === 'railing') { B.add(box(l, 0.35, 0.5), '#b9b2a6', 0, 0.15, 0, { t: 'stone' }); for (let k = 0; k < 6; k++) B.add(cyl(0.05, 0.05, 1.5, 5), '#2f4a6b', -l / 2 + (k + 0.5) * l / 6, 1, 0, { ink: false }), B.add(cone(0.1, 0.24, 5), '#ffd02e', -l / 2 + (k + 0.5) * l / 6, 1.85, 0, { ink: false }); for (const y of [0.55, 1.55]) B.add(box(l, 0.1, 0.1), '#2f4a6b', 0, y, 0); }
    else if (map.edge === 'wall') { B.add(box(l, 1.7, 0.5), i % 4 ? '#e4ddcd' : '#8fc7d8', 0, 0.8, 0, { t: 'brick' }); B.add(box(l, 0.2, 0.7), '#ffffff', 0, 1.7, 0); }
    else if (map.edge === 'barricade') { B.add(box(l - 0.15, 1.9, 0.18), i % 2 ? '#3b7fc4' : '#ffd02e', 0, 1.1, 0, { t: 'tin' }); for (const k of [-1, 1]) B.add(box(0.14, 0.2, 1.1), '#5d6480', k * l * 0.35, 0.1, 0); }
    else if (map.fence) { for (let k = 0; k < 4; k++) B.add(box(0.6, 1.4, 0.14), '#ffffff', -1.5 + k, 0.7, 0), B.add(cone(0.42, 0.35, 4), '#ffffff', -1.5 + k, 1.55, 0, { r: [0, Math.PI / 4, 0], s: [1, 1, 0.3] }); B.add(box(l, 0.18, 0.1), '#dfe6f2', 0, 0.9, 0.05, { ink: false }); }
    else if (map.id === 'beach') { B.add(cyl(0.2, 0.24, 1.7, 8), '#c98b4e', 0, 0.8, 0, { t: 'bark' }); B.add(cyl(0.05, 0.05, l, 5), '#fff3d6', l / 2, 1.3, 0, { r: [0, 0, H], ink: false }); if (i % 3 === 0) B.add(new THREE.TorusGeometry(0.42, 0.14, 8, 16), i % 2 ? '#ff4238' : '#ffffff', 0, 1, 0.26); }
    else if (map.id === 'fort') { B.add(box(l, 1.7, 1), '#8f88b5', 0, 0.8, 0, { t: 'stone' }); B.add(box(l * 0.45, 0.7, 1), '#8f88b5', 0, 2, 0, { t: 'stone' }); }
    else if (map.id === 'moon') { B.add(cyl(0.16, 0.22, 1.7, 8), '#eef2ff', 0, 0.8, 0); B.add(sph(0.26, 10, 8), i % 2 ? '#46e0e6' : '#ff7ad1', 0, 1.8, 0); B.add(box(l, 0.12, 0.08), '#46e0e6', l / 2, 1.1, 0, { ink: false }); }
    else if (map.id === 'local') B.add(box(l, 1.8, 0.6), '#c9684a', 0, 0.8, 0, { t: 'brick' }), B.add(box(l, 0.2, 0.8), '#fff3d6', 0, 1.8, 0);
    else B.add(box(l + 0.1, 1.5 + rnd(i) * 0.5, 1.4), ['#2fae5b', '#3cc26b', '#28a052'][i % 3], 0, 0.7, 0, { t: 'leaf' });
    B.pop(); };
  let i = 0; for (let x = b.x0 + 2; x <= b.x1 - 1; x += 4) { put(x, b.z0 - 1, 4, 0, i++); put(x, b.z1 + 1, 4, 0, i++); } for (let z = b.z0 + 2; z <= b.z1 - 1; z += 4) { put(b.x0 - 1, z, 4, H, i++); put(b.x1 + 1, z, 4, H, i++); }
}
function skyline(B) {
  const b = map.bounds, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, rx = (b.x1 - b.x0) / 2, rz = (b.z1 - b.z0) / 2, k = map.skyline, N = { flats: 34, houses: 22, castle: 22, space: 18, sea: 12, none: 0, coast: 26 }[k]; let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647, C = ['#ff9fbd', '#ffd97a', '#8fdcf5', '#c7b0ff', '#ffb489', '#a4e8bf', '#fff1cf'];
  for (let i = 0; i < N; i++) {
    const a = i / N * 6.283 + 0.1, R = 34 + r() * 26, x = cx + Math.cos(a) * (rx + R), z = cz + Math.sin(a) * (rz + R); if (map.roads.some(q => Math.abs(z - q.at) < 9)) continue; const face = Math.atan2(cx - x, cz - z);
    B.at(x, 0, z, k === 'flats' ? 0 : face); if (k === 'coast') { const h = 10 + r() * 30, w = 7 + r() * 5, [ox, oz] = [Math.cos(a) * 70, Math.sin(a) * 70]; if (Math.sin(a) < 0.35) B.pop().at(x + ox, -1, z + oz, 0).add(box(w, h, w), C[i % 7], 0, h / 2, 0, { t: 'flats' }); B.pop(); continue; }
    if (k === 'flats' && i % 4 === 2 && painted('shop')) { B.at(0, 0, 0, face); B.add(box(11, 11, 7), '#7fc8d4', 0, 5.5, 0); B.add(box(11.6, 0.7, 7.6), '#fff3d6', 0, 11, 0); const g = new THREE.PlaneGeometry(10.9, 11); B.add(g, ['#ffffff', '#ffe3ee', '#eaffd9'][i % 3], 0, 5.5, 3.56, { t: 'shop', uv: 'own', ink: false }); B.pop(); }
    else if (k === 'flats') { const h = 12 + r() * 24, w = 9 + r() * 4; B.add(box(w, h, w), C[i % 7], 0, h / 2, 0, { t: 'flats' }); B.add(box(w + 0.8, 0.8, w + 0.8), '#ffffff', 0, h, 0); B.add(cyl(1.2, 1.2, 2, 10), '#7a86a8', w * 0.2, h + 1.4, 0); }
    else if (k === 'houses') PROP.house(B.at(0, 0, 0, 0, 1.5), null, i), B.pop();
    else if (k === 'castle') { if (i % 3) { B.add(cone(12 + r() * 9, 16 + r() * 16, 6), i % 2 ? '#3b3170' : '#4a3d85', 0, 7, 0); } else PROP.tower(B.at(0, 0, 0, 0, 1.7)), B.pop(); }
    else if (k === 'space') { i % 4 === 1 ? (PROP.dome(B.at(0, 0, 0, 0, 1.6)), B.pop()) : B.add(cone(8 + r() * 9, 8 + r() * 12, 7), i % 2 ? '#7d6cb8' : '#6a59a6', 0, 3, 0, { t: 'moon' }); }
    else if (i % 2) { B.add(sph(9, 14, 8), '#ffdf94', 0, -5.4, 0, { s: [1.3, 0.8, 1.3], t: 'sand' }); TREE.palm(B.at(0, 1, 0, i, 1.3), { h: 6 }, i); B.pop(); } else { B.add(box(7, 1.5, 2.6), ['#ff5a4f', '#ffffff'][i / 2 % 2 | 0], 0, 0.6, 0, { r: [0, 1, 0] }); B.add(cyl(0.12, 0.12, 8, 6), '#c98b4e', 0, 5, 0); B.add(new THREE.CylinderGeometry(0, 3.4, 6, 3, 1), '#fff3d6', 0.4, 5.4, 0, { s: [1, 1, 0.1], r: [0, 1, 0] }); }
    B.pop();
  }
}
function fixtures(B) {
  WALLS.forEach((w, wi) => { const X = w.z0 === w.z1, L = X ? w.x1 - w.x0 : w.z1 - w.z0, n = Math.max(1, Math.round(L / 2)), l = L / n; for (let i = 0; i < n; i++) { const a = (i + 0.5) * l, x = X ? w.x0 + a : w.x0 + w.s * 0.17, z = X ? w.z0 + w.s * 0.17 : w.z0 + a, y0 = height(X ? x - l / 2 : x - w.s * 0.4, X ? z - w.s * 0.4 : z + l / 2), y1 = height(X ? x + l / 2 : x - w.s * 0.4, X ? z - w.s * 0.4 : z - l / 2), t = Math.atan2(y1 - y0, l); B.add(X ? box(l + (i === 0 || i === n - 1 ? 0.1 : 0), WALL_H + 0.1, 0.34) : box(0.34, WALL_H + 0.1, l + 0.02), map.wall[(i + wi) % 2], x, (y0 + y1) / 2 + WALL_H / 2 - 0.02, z, { r: X ? [0, 0, t] : [t, 0, 0] }); } });
  map.bumpers.forEach((b, i) => { const c = ['#ff3f8e', '#8a4be8', '#ff8a2b', '#f0372e'][i % 4];
    if (map.bump === 'drum') { B.add(cyl(b.r * 0.9, b.r * 0.9, 1.35, 14), ['#2f8fe0', '#1fae9a', '#ff8a2b', '#8a4be8'][i % 4], b.x, 0.66, b.z); for (const y of [0.25, 0.7, 1.15]) B.add(cyl(b.r * 0.97, b.r * 0.97, 0.1, 14), '#ffffff', b.x, y, b.z, { ink: false }); B.add(cyl(b.r * 0.72, b.r * 0.72, 0.06, 14), '#1d2438', b.x, 1.36, b.z, { ink: false }); }
    else if (map.bump === 'coconut') { for (let k = 0; k < 7; k++) B.add(ico(0.42, 1), k % 2 ? '#57b94c' : '#7fcf4e', b.x + (k < 5 ? Math.cos(k * 1.257) * 0.45 : 0), k < 5 ? 0.38 : 0.7 + (k - 5) * 0.5, b.z + (k < 5 ? Math.sin(k * 1.257) * 0.45 : 0)); }
    else if (map.id === 'local') { B.add(cyl(b.r * 0.92, b.r * 0.92, 1.3, 14), '#ff8a2b', b.x, 0.65, b.z); for (const y of [0.35, 0.95]) B.add(cyl(b.r, b.r, 0.16, 14), '#ffffff', b.x, y, b.z, { ink: false }); }
    else if (map.id === 'fort') { B.add(sph(0.82, 16, 10), '#ff8a2b', b.x, 0.62, b.z, { s: [1, 0.82, 1] }); B.add(cyl(0.08, 0.12, 0.4, 6), '#3f8f4f', b.x, 1.35, b.z); for (const s of [-1, 1]) B.add(cone(0.16, 0.24, 3), '#ffe27a', b.x + s * 0.28, 0.8, b.z + 0.72, { ink: false }); B.add(box(0.6, 0.12, 0.1), '#ffe27a', b.x, 0.48, b.z + 0.76, { ink: false }); }
    else { B.add(cyl(b.r, b.r, 0.8, 18), '#ffffff', b.x, 0.38, b.z); B.add(cyl(b.r * 1.1, b.r * 1.1, 0.26, 18), c, b.x, 0.5, b.z); B.add(sph(b.r * 0.95, 16, 10), c, b.x, 0.75, b.z, { s: [1, 0.5, 1] }); } });
  map.spinners.forEach(s => { B.add(cyl(s.r, s.r * 1.15, 1.5), '#8a4be8', s.x, 0.75, s.z); B.add(sph(0.6), '#ffc62e', s.x, 1.75, s.z); });
  map.trees.forEach((t, i) => { B.at(t.x, height(t.x, t.z) - 0.1, t.z, i * 1.7); TREE[t.kind](B, t, i); B.pop(); });
  map.props.forEach((p, i) => { B.at(p.x, height(p.x, p.z), p.z, p.yaw || 0, p.kind === 'pylon' ? GROW : 1); PROP[p.kind](B, p, i); B.pop(); });
  for (const w of map.arches) { B.at(w.x, 0, w.z, 0, GROW); PROP[w.style](B); B.pop(); }
  for (const w of map.windmills) {
    for (const [a, b] of [[w.x0, w.x - 1.5], [w.x + 1.5, w.x1]]) B.add(box(b - a, 3, 2.4), '#ffe3b8', (a + b) / 2, 1.5, w.z, { t: 'brick' });
    B.add(box(w.x1 - w.x0, 0.5, 2.7), '#c9684a', w.x, 3.1, w.z); B.add(box(4.6, 3.6, 2.4), '#ffe3b8', w.x, 5, w.z, { t: 'brick' }); B.add(new THREE.CylinderGeometry(0, 3.7, 2.4, 4, 1), '#e2574c', w.x, 8, w.z, { r: [0, Math.PI / 4, 0], s: [1.05, 1, 0.72] }); B.add(sph(0.4), '#ffd02e', w.x, 4.9, w.z + 1.5); B.add(box(0.9, 1, 0.1), '#8fd0ee', w.x + 1.5, 5.8, w.z + 1.22);
  }
  for (const p of map.pendulums) { const X = p.axis === 'x', L = 6.4 * GROW; B.add(box(X ? L * 2 : 0.5, 0.5, X ? 0.5 : L * 2), '#8a5a3a', p.x, 8.8, p.z, { t: 'wood' }); for (const s of [-1, 1]) B.add(box(0.55, 9, 0.55), '#8a5a3a', p.x + (X ? s * L : 0), 4.4, p.z + (X ? 0 : s * L), { t: 'wood' }); }
  for (const p of map.pipes) {
    ring(disc(p.x, p.z, 1), 0, 1, '#ff5ab0', 0.05, B); ring(disc(p.x, p.z, 0.74), 0, 1, '#0d0714', 0.06, B);
    const a = Math.atan2(p.dx, p.dz), bx = p.tx - p.dx * 1.3, bz = p.tz - p.dz * 1.3; B.at(bx, 0, bz, a); B.add(cyl(0.72, 0.72, 1.4, 16), '#ff5ab0', 0, 0.75, 0, { r: [H, 0, 0] }); B.add(cyl(0.9, 0.9, 0.4, 16), '#ff8fcb', 0, 0.75, 0.6, { r: [H, 0, 0] }); B.add(cyl(0.6, 0.6, 0.1, 16), '#0d0714', 0, 0.75, 0.8, { r: [H, 0, 0], ink: false }); B.pop();
  }
}

const boxMats = [];
const questionTex = c => canvasTex(128, 128, (g, w) => { g.fillStyle = c; g.fillRect(0, 0, w, w); g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.75)'; g.strokeRect(12, 12, w - 24, w - 24); g.font = '100px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = INKC; g.strokeText('?', 64, 70); g.fillStyle = '#fff'; g.fillText('?', 64, 70); });
export function loadMap(scene) {
  if (root) { root.removeFromParent(); free(root); live.sky.dispose(); }
  root = new THREE.Group(); scene.add(root); const st = new Batch(), gr = new Batch(), bg = new Batch(), n = map.night;
  scene.fog.color.set(map.sky[1]); scene.fog.near = n ? 60 : 75; const skyT = skyTex(); sky.material.map = skyT; sky.material.needsUpdate = true;
  if (!n) for (const c of [1, 2]) picture('cloud' + c, i => { const g = skyT.image.getContext('2d'); for (let k = 0; k < 5; k++) { const w = (c === 1 ? 80 : 120) + (k * 37 % 40), x = (k * 2 + c) * 102 - 60, y = 105 + (k * 53 + c * 31) % 75; g.drawImage(i, x, y, w, w * i.height / i.width); } skyT.needsUpdate = true; });
  hemi.color.set(n ? '#d9ccff' : '#ffffff'); hemi.groundColor.set(n ? '#b9a6e8' : '#fff0dc'); hemi.intensity = n ? 2.2 : 2.0; sun.color.set(n ? '#dcd2ff' : '#fff4dc'); sun.intensity = n ? 1.6 : 1.6;
  ground(gr); roads(gr); edges(st); fixtures(st); skyline(bg); root.add(gr.build(false), st.build(true), bg.build(false));
  const waters = map.ponds.map(p => { const v = p.kind === 'void', s = p.kind === 'slime', soap = p.kind === 'soap', mud = p.kind === 'mud', B = new Batch(); const g = new THREE.CircleGeometry(1, 40); g.rotateX(-H); g.scale(p.rx * 1.02, 1, p.rz * 1.02); B.add(g, v ? '#120b33' : s ? '#7be04a' : soap ? '#8fdcf2' : mud ? '#a98f6d' : '#38bdf2', p.x, 0, p.z, { t: v ? 'plain' : s ? 'slime' : 'water', uv: 'world', ink: false }); if (v) for (let i = 0; i < 26; i++) { const a = i * 2.4, k = Math.sqrt(i / 26) * 0.9; B.add(sph(0.06, 5, 4), ['#fff', '#ffd34a', '#46e0e6'][i % 3], p.x + Math.cos(a) * p.rx * k, 0.03, p.z + Math.sin(a) * p.rz * k, { ink: false }); } else if (soap) for (let i = 0; i < 22; i++) { const a = i * 2.4, k = Math.sqrt(i / 22) * 0.92; B.add(sph(0.2 + (i % 4) * 0.13, 8, 6), '#ffffff', p.x + Math.cos(a) * p.rx * k, 0, p.z + Math.sin(a) * p.rz * k, { s: [1, 0.6, 1] }); } else if (mud) for (const k of [0.35, 0.6, 0.85]) { const g = new THREE.TorusGeometry(1, 0.03, 4, 30); g.rotateX(H); B.add(g, '#e6d8c0', p.x + k, 0.03, p.z - k * 0.5, { s: [k * 1.4, 1, k * 1.1], ink: false }); } else if (!s) for (const [x, z] of [[-0.3, -0.35], [0.4, -0.2], [0.05, -0.6]]) { B.add(cyl(0.6, 0.6, 0.05, 14), '#35b765', p.x + x * p.rx, 0.03, p.z + z * p.rz); B.add(cone(0.22, 0.35, 7), '#ff7fc0', p.x + x * p.rx, 0.22, p.z + z * p.rz); } const m = B.build(false); m.position.y = WATER_Y; root.add(m); return m; });

  const M = moving(1), dyn = []; // moving obstacles that are always there
  M.boxes.forEach((b, i) => { if (b.vehicle) return; if (b.kind === 'blade') return; const m = model(b.kind, b); root.add(m); dyn.push([m, T => { const q = moving(T).boxes.filter(x => !x.vehicle)[dynIndex(M, b)]; m.position.set(q.x, q.y, q.z); if (b.kind === 'mower') m.rotation.y = q.vz > 0 ? -H : H; }]); });
  M.circles.forEach((c, i) => { const m = model(c.look || c.kind, c); root.add(m); dyn.push([m, (T, t) => { const q = moving(T).circles[i]; if (c.kind === 'pendulum') { const dx = q.x - map.pendulums[i].x, dz = q.z - map.pendulums[i].z; m.position.set(q.x, 1.05 + (dx * dx + dz * dz) * 0.05, q.z); m.rotation.set(-Math.atan2(dz, 7.7), 0, Math.atan2(dx, 7.7)); } else { m.position.set(q.x, c.kind === 'asteroid' ? c.r * 0.9 : c.kind === 'ghost' ? Math.sin(t * 3 + i) * 0.2 : Math.abs(Math.sin(t * 9)) * 0.08, q.z); if (c.kind === 'asteroid') m.rotation.set(t * 1.3, t, 0); else m.rotation.y = c.kind === 'cow' ? Math.atan2(-Math.sign(q.vz) * Math.min(1, Math.abs(q.vz)), 0.25) : c.kind === 'crab' ? -H + Math.sin(t * 8) * 0.15 : Math.atan2(-q.vz, q.vx); } }]); });
  map.spinners.forEach(s => { const B = new Batch(); for (let k = 0; k < s.arms / 2; k++) { B.at(0, 0, 0, -k * H); if (map.spin === 'bat') for (const d of [-1, 1]) { B.add(box(s.len * 0.62, 0.22, 0.62), '#f0cf96', d * s.len * 0.69, 0.5, 0, { t: 'wood' }); B.add(box(s.len * 0.5, 0.18, 0.2), '#e4bd7c', d * s.len * 0.7, 0.66, 0); B.add(cyl(0.12, 0.12, s.len * 0.34, 8), d > 0 ? '#ff3f5e' : '#2f8fe0', d * s.len * 0.22, 0.5, 0, { r: [0, 0, H] }); } else if (map.spin === 'selfie') { B.add(cyl(0.09, 0.09, s.len * 2, 8), '#2b2440', 0, 0.55, 0, { r: [0, 0, H] }); for (const d of [-1, 1]) { B.add(box(0.2, 1.1, 0.7), '#2b2440', d * (s.len - 0.1), 0.75, 0); B.add(box(0.22, 0.92, 0.56), '#7fe0ff', d * (s.len - 0.1), 0.75, 0, { ink: false }); B.add(cyl(0.16, 0.16, 0.8, 8), '#ff5a9e', d * 0.95, 0.55, 0, { r: [0, 0, H] }); } } else for (let i = 0; i < 8; i++) { const w = s.len / 4; B.add(box(w, 0.5, 0.42), i % 2 ? '#ffffff' : '#ff3d3d', -s.len + (i + 0.5) * w, 0.45, 0); } B.pop(); } const m = B.build(); m.position.set(s.x, 0, s.z); root.add(m); dyn.push([m, T => { m.rotation.y = -T * s.speed; }]); });
  map.windmills.forEach(w => { const B = new Batch(); for (let k = 0; k < 4; k++) { const a = k * H; for (const [d, W, L, c] of [[2, 0.2, 4, '#8a5a3a'], [2.3, 1.05, 3, k % 2 ? '#ffffff' : '#ff5a4f']]) B.add(box(W, L, d === 2 ? 0.2 : 0.1), c, Math.sin(a) * d, -Math.cos(a) * d, 0, { r: [0, 0, a], t: d === 2 ? 'plain' : 'wood' }); } const m = B.build(); m.position.set(w.x, 4.5, w.z + 1.6); root.add(m); dyn.push([m, T => { m.rotation.z = T * w.speed; }]); });
  // Checkpoints: striped gates, each with a row of mystery boxes
  { const R = new Batch(); for (const k of map.kicks) { // ramps
    const f = Math.atan2(k.h, k.L), side = new THREE.Shape([[0, 0], [k.L, 0], [k.L, k.h]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(side, { depth: k.W, bevelEnabled: false }); g.translate(0, 0, -k.W / 2); R.at(k.x, 0.02, k.z, Math.atan2(-k.uz, k.ux)); R.add(g, '#ff9d2e', 0, 0, 0, { t: 'wood' });
    for (let i = 0; i < 3; i++) { const c = new THREE.ShapeGeometry(new THREE.Shape([[-0.45, 1.3], [0.35, 0], [-0.45, -1.3], [-0.9, -1.3], [-0.1, 0], [-0.9, 1.3]].map(p => new THREE.Vector2(...p)).reverse())); c.rotateX(-H); c.rotateZ(f); const s = 1.25 + i * 1.25; R.add(c, '#ffffff', s, k.h * s / k.L + 0.04, 0, { ink: false }); }
    for (const t of [-1, 1]) for (let i = 0; i < 6; i++) R.add(box(k.L / 6 / Math.cos(f), 0.14, 0.3), i % 2 ? '#ffffff' : '#e8262e', k.L * (i + 0.5) / 6, k.h * (i + 0.5) / 6 + 0.04, t * (k.W / 2 - 0.13), { r: [0, 0, f] }); R.pop(); } if (map.kicks.length) root.add(R.build()); }
  const gates = new Batch(), COL = ['#ffb300', '#ff4f9a', '#1fa9f0'], cube = new THREE.BoxGeometry(1.15, 1.15, 1.15), boxM = COL.map((c, i) => boxMats[i] ||= new THREE.MeshBasicMaterial({ map: questionTex(c), transparent: true, opacity: 0.9 })), ghostM = boxMats[3] ||= new THREE.MeshBasicMaterial({ color: '#7d86a0', transparent: true, opacity: 0.3, depthWrite: false }), crates = map.boxes.map(b => { const g = new THREE.Group(), m = new THREE.Mesh(cube, boxM[b.i % 3]), k = new Batch(); k.add(cube, '#ffffff', 0, 0, 0); const o = k.build(false).children[1]; g.add(m, o); g.position.set(b.x, 1.15, b.z); root.add(g); return { b, g, s: 1 }; });
  map.rows.forEach((w, i) => { gates.at(w.x, 0, w.z, w.X ? H : 0); const h = 6.4, W = w.w + 1.4, n = 12; for (const s of [-1, 1]) { gates.add(cyl(0.16, 0.2, h, 10), '#ffffff', s * W / 2, h / 2, 0); gates.add(sph(0.34, 10, 8), '#ffd02e', s * W / 2, h + 0.2, 0); } for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) gates.add(box(W / n, 0.42, 0.14), (k + j) % 2 ? '#ffffff' : ['#ff3f8e', '#2f9fe8', '#ff8a2b', '#8a4be8'][i % 4], -W / 2 + (k + 0.5) * W / n, h - 0.25 - j * 0.42, 0, { ink: false }); gates.add(box(W, 0.9, 0.08), '#ffffff', 0, h - 0.46, 0); gates.pop(); }); root.add(gates.build());
  // Police: the circle is where a ball gets seized. It goes green once you've settled up.
  const cops = map.cops.map(c => { const g = new THREE.Group(), body = model('officer'), head = model('officerHead'), rg = new THREE.RingGeometry(COP_R - 0.16, COP_R, 48), fg = new THREE.CircleGeometry(COP_R - 0.16, 40); for (const q of [rg, fg]) q.rotateX(-H); const m = new THREE.MeshBasicMaterial({ color: '#ff3b3b' }), f = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.2, depthWrite: false }), a = new THREE.Mesh(rg, m), b = new THREE.Mesh(fg, f); a.position.y = 0.09; b.position.y = 0.085; head.position.y = 2.42; const bod = new THREE.Group(); bod.add(body, head); bod.rotation.y = c.yaw; const tag = label(c.name, '#2f3a63', '#ffffff'); tag.position.y = 3.75; g.add(a, b, bod, tag); g.position.set(c.x, height(c.x, c.z), c.z); root.add(g); return { c, bod, head, m, f, a, b }; });
  const belts = map.boosts.map(b => { const t = canvasTex(64, 64, g => { g.fillStyle = b.belt ? '#4a4560' : '#ff9d1f'; g.fillRect(0, 0, 64, 64); g.strokeStyle = b.belt ? '#ffd02e' : '#ffffff'; g.lineWidth = 11; g.beginPath(); g.moveTo(10, 46); g.lineTo(32, 22); g.lineTo(54, 46); g.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; const W = b.x1 - b.x0, D = b.z1 - b.z0, X = !!b.dx, g = new THREE.PlaneGeometry(X ? D : W, X ? W : D); g.rotateX(-H); if (X) g.rotateY(-b.dx * H); else if (b.dz > 0) g.rotateY(Math.PI); t.repeat.set((X ? D : W) / 2, (X ? W : D) / 2); const m = new THREE.Mesh(g, toonMat({ map: t })); m.position.set((b.x0 + b.x1) / 2, 0.06, (b.z0 + b.z1) / 2); m.receiveShadow = true; root.add(m); return [t, b.belt ? 0.8 : 2.2]; });
  const flag = new THREE.Group(), fb = new Batch(); fb.add(cyl(0.07, 0.07, 5.4, 8), '#ffffff', 0, 2.7, 0); fb.add(sph(0.18, 10, 8), '#ffd02e', 0, 5.5, 0); flag.add(fb.build()); const fg = new THREE.PlaneGeometry(2.1, 1.25, 10, 1); fg.translate(1.05, 0, 0); const cloth = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: canvasTex(128, 80, (g, w, h) => { g.fillStyle = '#ff2f6d'; g.fillRect(0, 0, w, h); g.strokeStyle = INKC; g.lineWidth = 7; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = '#fff'; g.beginPath(); g.arc(54, 40, 17, 0, 7); g.fill(); g.lineWidth = 4; g.stroke(); }) })); cloth.position.y = 4.6; flag.add(cloth); flag.position.set(map.cup.x, 0, map.cup.z); root.add(flag);
  // A flock that sweeps low over the course now and then, just to be annoying.
  const bc = { fort: '#4a3d85', moon: '#8dfbd0', beach: '#ffffff' }[map.id] || '#8f9bb8', flock = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(), b = model('bird', bc), l = model('wing', bc), r = model('wing', bc); r.rotation.y = Math.PI; const L = new THREE.Group(), R = new THREE.Group(); L.add(l); R.add(r); g.add(b, L, R); root.add(g); return { g, L, R, i }; });
  let rain = null; if (map.rain) { const P = new Float32Array(520 * 6); for (let i = 0; i < 520; i++) { const x = Math.sin(i * 91.7) * 17, z = Math.cos(i * 47.3) * 17; P.set([x, 0, z, x - 0.12, 0.9, z], i * 6); } rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), new THREE.LineBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.55 })); rain.frustumCulled = false; root.add(rain); }
  const cars = new Map();
  live = { sky: skyT }; root.traverse(o => { if (o.isMesh && o.parent !== flag) o.frustumCulled = o.geometry.attributes.position.count < 4000; });

  return {
    update(T, time, f) {
      const mv = moving(T), seen = new Set();
      for (const o of mv.traffic) { if (Math.abs(o.x - f.x) > 95) continue; seen.add(o.id); let m = cars.get(o.id); if (!m) { m = model(o.kind, null, o.tint); cars.set(o.id, m); root.add(m); } m.position.set(o.x, o.y + (o.kind === 'saucer' ? 0.25 + Math.sin(time * 5) * 0.15 : Math.abs(Math.sin(time * 16 + o.tint)) * (o.kind === 'train' ? 0.03 : 0.07)), o.z); m.rotation.y = o.yaw; if (o.kind === 'saucer') m.rotation.y = time * 3; }
      for (const [id, m] of cars) if (!seen.has(id)) { m.removeFromParent(); cars.delete(id); }
      for (const [, fn] of dyn) fn(T, time);
      for (const c of crates) { const on = !(boxTaken[c.b.i] > T), used = !!rowDone[c.b.row]; if (c.used !== used) { c.used = used; c.g.children[0].material = used ? ghostM : boxM[c.b.i % 3]; c.g.children[1].visible = !used; } c.s += ((on ? used ? 0.7 : 1 : 0) - c.s) * (on ? 0.12 : 0.35); c.g.visible = c.s > 0.03; c.g.scale.setScalar(c.s); c.g.rotation.set(0.35, time * 1.6 + c.b.i, 0.25); c.g.position.y = 1.2 + Math.sin(time * 2.4 + c.b.i) * 0.15; }
      for (const o of cops) { const c = o.c, b = f.ball, near = b && Math.hypot(b.x - c.x, b.z - c.z) < 16, paid = f.paid?.[c.i], w = near ? Math.atan2(b.x - c.x, b.z - c.z) - c.yaw : Math.sin(time * 0.7 + c.i * 2) * 0.8, h = Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(w), Math.cos(w)))); o.head.rotation.y += (h - o.head.rotation.y) * 0.12; o.bod.scale.y = 1 + Math.sin(time * 2.2 + c.i) * 0.012; const col = paid ? '#35c46a' : Math.sin(time * 5) > 0 ? '#ff3b3b' : '#3b74ff'; o.m.color.set(col); o.f.color.set(col); o.b.visible = !paid; o.head.rotation.z = paid ? Math.sin(time * 3) * 0.08 : 0; }
      waters.forEach((w, i) => { w.position.y = WATER_Y + Math.sin(time * 1.5 + i) * 0.03; }); for (const [t, v] of belts) t.offset.y = -(time * v) % 1;
      const q = fg.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(time * 5 - q.getX(i) * 2.4) * 0.17 * q.getX(i)); q.needsUpdate = true;
      if (rain) { rain.position.set(f.x, 0, f.z); const a = rain.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { const y = 14 - ((i * 0.37 + time * 22) % 15); a.setY(i, y); a.setY(i + 1, y + 0.9); } a.needsUpdate = true; } const p = (time % 17) / 7, on = p < 1; for (const b of flock) { b.g.visible = on; if (!on) continue; const k = p * 90 - 45 - Math.abs(b.i - 3) * 1.3; b.g.position.set(f.x + k, 4.4 + Math.sin(k * 0.05) * 1.6 + Math.abs(k) * 0.12, f.z - 9 + (b.i - 3) * 1.2 + k * 0.1); b.g.rotation.y = -0.1; const a = Math.sin(time * 14 + b.i) * 0.8; b.L.rotation.x = -a; b.R.rotation.x = a; }
      sun.position.set(f.x + 12, 34, f.z + 14); sun.target.position.set(f.x, 0, f.z); sky.position.set(f.x, 0, f.z);
      return mv;
    },
  };
}
const dynIndex = (M, b) => M.boxes.filter(x => !x.vehicle).indexOf(b);
export const setShadows = on => { sun.castShadow = on; };
