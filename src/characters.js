import * as THREE from 'three';
import { toonMat, inkMat, smoothNormals, Batch, box, cyl, sph, cone, ico } from './gfx.js';
import { canvasTex, picture, INKC } from './textures.js';
import { cloneOf } from './gfx.js';
import { WINDUP as WU, LUNGE } from './sim.js';
import { height } from './course.js';
// Tall, slim cartoon golfers. Each outfit has its own pattern and face.
export const LOOKS = [
  { name: 'Mango', shirt: '#ffb400', b: '#ff6a2b', shorts: '#e6356f', socks: '#ffffff', skin: '#c98a5b', pat: 'stripe', face: 'tache' },
  { name: 'Peacock', shirt: '#00b4d8', b: '#0b6fae', shorts: '#6a3fd0', socks: '#ffe14d', skin: '#a8693f', pat: 'zig', face: 'specs' },
  { name: 'Gulaal', shirt: '#ff5a9e', b: '#ffe27a', shorts: '#17a673', socks: '#ffd23f', skin: '#dba274', pat: 'flower', face: 'lash' },
  { name: 'Parrot', shirt: '#4fd15c', b: '#1d8f4e', shorts: '#ff7a1a', socks: '#ffffff', skin: '#8f5b38', pat: 'leaf', face: 'beard' },
  { name: 'Jamun', shirt: '#9a5bf0', b: '#ffffff', shorts: '#ffc928', socks: '#ff6fae', skin: '#c98a5b', pat: 'dot', face: 'fringe' },
  { name: 'Chilli', shirt: '#ff4a3d', b: '#8e1f2f', shorts: '#2f9fe8', socks: '#ffffff', skin: '#e8b48a', pat: 'check', face: 'brows' },
];
export const HATS = ['Visor', 'Turban', 'Party hat', 'Bucket hat', 'Propeller', 'Mohawk'];

// One picture per outfit, split into tiles: shirt, shorts, socks, skin / shoe, white, glove, metal.
const T = 128, TILE = { shirt: [0, 0], shorts: [1, 0], socks: [2, 0], skin: [3, 0], shoe: [0, 1], white: [1, 1], glove: [2, 1], metal: [3, 1] };
function outfit(l) {
  const t = canvasTex(T * 8, T * 4, g => {
    g.scale(2, 2);
    const tile = (k, c, fn) => { const [i, j] = TILE[k]; g.save(); g.beginPath(); g.rect(i * T, j * T, T, T); g.clip(); g.translate(i * T, j * T); g.fillStyle = c; g.fillRect(0, 0, T, T); fn?.(); g.restore(); }, ink = w => { g.strokeStyle = INKC; g.lineWidth = w; };
    tile('shirt', l.shirt, () => {
      g.fillStyle = g.strokeStyle = l.b; g.lineWidth = 9; const grid = (n, fn) => { for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { g.save(); g.translate((i + (j % 2) / 2) * T / n, j * T / n); fn(i, j); g.restore(); } };
      if (l.pat === 'stripe') for (let i = 0; i < 4; i++) g.fillRect(0, 14 + i * 32, T, 13);
      if (l.pat === 'zig') for (let r = 0; r < 4; r++) { g.beginPath(); for (let x = 0; x <= 8; x++) g.lineTo(x * 16, r * 34 + (x % 2 ? 6 : 24)); g.stroke(); }
      if (l.pat === 'flower') grid(3, () => { g.fillStyle = l.b; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(k * 1.257) * 8, Math.sin(k * 1.257) * 8, 6.5, 0, 7); g.fill(); } g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); });
      if (l.pat === 'leaf') grid(3, (i, j) => { g.rotate(i + j); g.beginPath(); g.moveTo(-17, 0); g.quadraticCurveTo(0, -13, 17, 0); g.quadraticCurveTo(0, 13, -17, 0); g.fill(); });
      if (l.pat === 'dot') grid(4, () => { g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); });
      if (l.pat === 'check') { g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 14, T); g.fillRect(0, i * 32, T, 14); } g.globalAlpha = 1; }
      ink(3); g.beginPath(); g.moveTo(0, T - 5); g.lineTo(T, T - 5); g.stroke(); // hem
    });
    tile('shorts', l.shorts, () => { ink(3); for (const x of [20, 84]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, T); g.stroke(); } g.beginPath(); g.moveTo(0, T - 12); g.lineTo(T, T - 12); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(44, 0, 12, T); });
    tile('socks', l.socks, () => { g.fillStyle = l.shorts; g.fillRect(0, 10, T, 12); g.fillRect(0, 32, T, 12); ink(2); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(10 + i * 40, 80); g.quadraticCurveTo(22 + i * 40, 90, 34 + i * 40, 80); g.stroke(); } });
    tile('skin', l.skin); tile('white', '#ffffff'); tile('glove', '#ff2b3d', () => { g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(40, 36, 20, 11, -0.4, 0, 7); g.fill(); }); tile('shoe', '#ffffff', () => { g.fillStyle = l.b; g.fillRect(0, 0, T, 60); ink(4); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(20 + i * 24, 16); g.lineTo(34 + i * 24, 44); g.stroke(); } }); tile('metal', '#dfe6ee');
  });
  const cloth = (k, name, mode) => picture(name, i => { const g = t.image.getContext('2d'), [x, y] = TILE[k]; g.globalCompositeOperation = mode; g.drawImage(i, x * T, y * T, T, T); g.globalCompositeOperation = 'source-over'; if (k === 'shirt') { g.fillStyle = INKC; g.fillRect(x * T, T - 6, T, 3); } t.needsUpdate = true; });
  cloth('shirt', 'fabric' + (LOOKS.indexOf(l) + 1), 'source-over'); cloth('shorts', 'denim', 'multiply'); return t;
}
// Four expressions side by side: happy, focused, dizzy, angry.
function faces(l) {
  return canvasTex(1024, 256, g => { for (let k = 0; k < 4; k++) { g.save(); g.beginPath(); g.rect(k * 256, 0, 256, 256); g.clip(); g.translate(k * 256, 0); face(g, l, k); g.restore(); } });
}
function face(g, l, k) {
  const ink = w => { g.strokeStyle = INKC; g.lineWidth = w; }, ln = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }, hair = '#2b1c22';
  if (l.face === 'beard') { g.fillStyle = hair; g.beginPath(); g.moveTo(8, 120); g.quadraticCurveTo(30, 150, 60, 158); g.lineTo(196, 158); g.quadraticCurveTo(226, 150, 248, 120); g.lineTo(248, 256); g.lineTo(8, 256); g.fill(); }
  if (l.face === 'fringe') { g.fillStyle = hair; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 60); for (let i = 0; i < 6; i++) g.lineTo(235 - i * 42, i % 2 ? 58 : 24); g.lineTo(0, 62); g.fill(); }
  // Big round eyes that touch in the middle
  for (const s of [-1, 1]) {
    const x = 128 + s * 41, y = 92; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 41, 43, 0, 0, 7); g.fill(); ink(7); g.stroke();
    if (k === 2) { ink(8); ln(x - 17, y - 17, x + 17, y + 17); ln(x + 17, y - 17, x - 17, y + 17); }
    else { g.fillStyle = INKC; g.beginPath(); g.arc(x - s * (k === 1 ? 10 : 8), y + (k === 1 ? 14 : 2), 9.5, 0, 7); g.fill(); }
    if (k === 1 || k === 3) { g.fillStyle = l.skin; g.beginPath(); g.ellipse(x, y, 38, 40, 0, Math.PI + (s < 0 ? 0.25 : -0.25), Math.PI * 2 + (s < 0 ? 0.25 : -0.25)); g.closePath(); g.fill(); ink(7); ln(x - 40, y + (s < 0 ? -14 : 10), x + 40, y + (s < 0 ? 10 : -14)); }
    if (l.face === 'lash') { ink(7); for (const a of [0.35, 0.75, 1.15]) { const q = s > 0 ? -a : Math.PI + a; ln(x + Math.cos(q) * 41, y + Math.sin(q) * 43, x + Math.cos(q) * 57, y + Math.sin(q) * 60); } }
    if (l.face === 'specs') { ink(9); g.strokeStyle = '#e0332f'; g.beginPath(); g.ellipse(x, y, 47, 49, 0, 0, 7); g.stroke(); }
    if (l.face === 'brows' || l.face === 'tache') { ink(15); g.strokeStyle = hair; const t = k === 3 || k === 1 ? 12 : k === 2 ? -12 : -4; ln(x - 30, y - 62 - s * -t * -1, x + 30, y - 62 + s * -t); }
  }
  // Mouth
  ink(8); g.fillStyle = '#7c1f35';
  if (k === 0) { g.beginPath(); g.moveTo(72, 182); g.quadraticCurveTo(128, 200, 186, 176); g.quadraticCurveTo(178, 236, 128, 236); g.quadraticCurveTo(84, 234, 72, 182); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(80, 188); g.quadraticCurveTo(128, 203, 180, 184); g.lineTo(176, 198); g.quadraticCurveTo(128, 214, 86, 202); g.fill(); g.fillStyle = '#ff7f96'; g.beginPath(); g.ellipse(130, 226, 24, 8, 0, 0, 7); g.fill(); }
  if (k === 1) { ln(88, 200, 168, 194); g.fillStyle = '#ff7f96'; g.beginPath(); g.arc(150, 203, 14, -0.1, Math.PI); g.fill(); g.stroke(); }
  if (k === 2) { g.beginPath(); g.ellipse(128, 206, 30, 30, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ff7f96'; g.beginPath(); g.ellipse(128, 224, 18, 9, 0, 0, 7); g.fill(); }
  if (k === 3) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(76, 182, 104, 38, 12); g.fill(); g.stroke(); ink(5); ln(78, 201, 178, 201); for (const x of [102, 128, 154]) ln(x, 184, x, 218); }
  if (l.face === 'tache') { g.fillStyle = hair; g.beginPath(); g.moveTo(128, 158); g.quadraticCurveTo(170, 144, 212, 176); g.quadraticCurveTo(168, 188, 128, 172); g.quadraticCurveTo(88, 188, 44, 176); g.quadraticCurveTo(86, 144, 128, 158); g.fill(); }
}

export function label(text, bg, fg = '#17131f') {
  const t = canvasTex(384, 80, g => { g.font = '44px Lilita, sans-serif'; const w = Math.min(366, g.measureText(text).width + 40); g.fillStyle = bg; g.beginPath(); g.roundRect(192 - w / 2, 8, w, 62, 31); g.fill(); g.lineWidth = 5; g.strokeStyle = INKC; g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 41, 340); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(2.6, 0.54, 1); return s;
}

const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), H = Math.PI / 2, v = new THREE.Vector3(), nm = new THREE.Matrix3();
export class Golfer {
  constructor(name, lookI, hatI, isMe) {
    const look = this.look = LOOKS[lookI] || LOOKS[0], bones = [], bone = (p, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.position.set(x, y, z); b.userData.i = bones.length; bones.push(b); p?.add(b); return b; };
    this.root = new THREE.Group(); const L = this; L.tilt = bone(null); this.root.add(L.tilt);
    const b = L.body = bone(L.tilt, 0, 1.32, 0); L.head = bone(b, 0, 1.02, 0);
    const limb = (x, y, len) => { const s = bone(b, x, y, 0); s.userData.e = bone(s, 0, -len - 0.03, 0); return s; }, foot = l => { l.userData.f = bone(l.userData.e, 0, -0.56, 0); };
    L.la = limb(-0.28, 0.76, 0.4); L.ra = limb(0.28, 0.76, 0.4); L.ll = limb(-0.12, -0.04, 0.52); L.rl = limb(0.12, -0.04, 0.52); foot(L.ll); foot(L.rl);
    L.glove = bone(L.ra.userData.e, 0, -0.6, 0); L.club = bone(b, 0, 0.1, 0.6); L.prop = bone(L.head, 0, 0.86, 0);
    this.root.updateMatrixWorld(true);
    // All parts go into one skinned shape, so each golfer costs only a few draws.
    const P = [], N = [], S = [], U = [], W = [], I = [], part = (bn, g, k, x = 0, y = 0, z = 0, o = {}) => {
      const m = bn.matrixWorld.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1])))), sn = smoothNormals(g), p = g.attributes, base = P.length / 3, [ti, tj] = TILE[k]; nm.getNormalMatrix(m);
      for (let i = 0; i < p.position.count; i++) { v.fromBufferAttribute(p.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(p.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); v.set(sn[i * 3], sn[i * 3 + 1], sn[i * 3 + 2]).applyMatrix3(nm).normalize(); S.push(v.x, v.y, v.z); U.push((ti + 0.04 + p.uv.getX(i) * 0.92) / 4, 1 - (tj + 0.96 - p.uv.getY(i) * 0.92) / 2); W.push(bn.userData.i, 0, 0, 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (let i = 0; i < p.position.count; i++) I.push(base + i);
    };
    part(b, new THREE.CylinderGeometry(0.2, 0.235, 0.86, 16, 3), 'shirt', 0, 0.42, 0, { s: [1, 1, 0.78] }); part(b, sph(0.235, 14, 6), 'shirt', 0, 0.82, 0, { s: [1.05, 0.4, 0.72] }); part(b, cap(0.2, 0.06), 'shorts', 0, 0.01, 0, { s: [1.08, 1, 0.86] }); part(b, cyl(0.075, 0.085, 0.26, 10), 'skin', 0, 0.93, 0); part(b, new THREE.TorusGeometry(0.13, 0.045, 6, 14), 'white', 0, 0.87, 0.01, { r: [H, 0, 0] });
    part(L.head, cap(0.26, 0.16), 'skin', 0, 0.27, 0); part(L.head, sph(0.07, 10, 8), 'skin', 0, 0.16, 0.3, { s: [0.9, 1.1, 1] }); for (const s of [-1, 1]) part(L.head, sph(0.07, 8, 6), 'skin', s * 0.27, 0.25, 0, { s: [0.6, 1.2, 0.9] });
    for (const a of [L.la, L.ra]) { const e = a.userData.e; part(a, cyl(0.1, 0.13, 0.36, 10), 'shirt', 0, -0.12, 0); part(a, cap(0.062, 0.36), 'skin', 0, -0.22, 0); part(e, cap(0.058, 0.36), 'skin', 0, -0.2, 0); part(e, sph(0.105, 10, 8), 'white', 0, -0.46, 0); }
    for (const a of [L.ll, L.rl]) { const e = a.userData.e; part(a, cyl(0.12, 0.15, 0.4, 10), 'shorts', 0, -0.14, 0); part(a, cap(0.07, 0.44), 'skin', 0, -0.28, 0); part(e, cap(0.068, 0.1), 'skin', 0, -0.06, 0); part(e, cap(0.08, 0.32), 'socks', 0, -0.32, 0); part(a.userData.f, cap(0.105, 0.2), 'shoe', 0, -0.06, 0.1, { r: [H, 0, 0] }); }
    part(L.glove, sph(0.3, 16, 12), 'glove'); part(L.glove, sph(0.12, 8, 6), 'glove', -0.24, 0.06, 0.1); part(L.glove, cyl(0.17, 0.19, 0.16, 12), 'white', 0, 0.3, 0);
    part(L.club, cyl(0.03, 0.025, 1.15, 8), 'metal', 0, -0.55, 0); part(L.club, box(0.12, 0.14, 0.4), 'shirt', 0, -1.12, 0.06); part(L.club, cyl(0.045, 0.045, 0.3, 8), 'shoe', 0, -0.1, 0);
    const h = (...a) => part(L.head, ...a);
    if (hatI === 0) { h(new THREE.CylinderGeometry(0.29, 0.29, 0.13, 18, 1, true), 'shorts', 0, 0.5, 0); h(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 18, 1, false, -H, Math.PI), 'shorts', 0, 0.46, 0.17); }
    if (hatI === 1) { for (let k = 0; k < 3; k++) h(new THREE.TorusGeometry(0.235 - k * 0.05, 0.105, 8, 18), k % 2 ? 'socks' : 'shorts', 0, 0.52 + k * 0.1, 0, { r: [H + (k % 2 ? 0.16 : -0.16), 0, 0] }); h(sph(0.07, 10, 8), 'socks', 0, 0.6, 0.33); }
    if (hatI === 2) { h(cone(0.24, 0.62, 16), 'shirt', 0, 0.8, 0); h(sph(0.1, 10, 8), 'white', 0, 1.13, 0); }
    if (hatI === 3) { h(cyl(0.22, 0.29, 0.26, 18), 'shorts', 0, 0.62, 0); h(cyl(0.29, 0.46, 0.12, 18), 'socks', 0, 0.48, 0); }
    if (hatI === 4) { h(new THREE.SphereGeometry(0.3, 16, 8, 0, 7, 0, H), 'shorts', 0, 0.45, 0); h(cyl(0.025, 0.025, 0.16, 6), 'metal', 0, 0.8, 0); part(L.prop, box(0.66, 0.04, 0.12), 'glove'); }
    if (hatI === 5) for (let k = 0; k < 6; k++) h(cone(0.1, 0.44, 7), k % 2 ? 'shorts' : 'glove', 0, 0.7 - Math.abs(k - 2) * 0.03, 0.2 - k * 0.1, { r: [0.35 - k * 0.2, 0, 0] });
    const geo = n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(W, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W.map((_, i) => i % 4 ? 0 : 1), 4)); g.setIndex(I); return g; };
    const sk = new THREE.Skeleton(bones); this.mats = [toonMat({ map: outfit(look) }), new THREE.MeshBasicMaterial({ map: faces(look), transparent: true })];
    for (const [g, m, sh] of [[geo(N), this.mats[0], true], [geo(S), inkMat, false]]) { const s = new THREE.SkinnedMesh(g, m); s.frustumCulled = false; s.castShadow = s.receiveShadow = sh; this.root.add(s); s.bind(sk, new THREE.Matrix4()); }
    const fm = this.mats[1].map; fm.repeat.x = 0.25; this.face = new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.268, 0.44, 16, 1, true, -1, 2), this.mats[1]); this.face.position.y = 0.28; L.head.add(this.face);
    const sb = new Batch(); for (let i = 0; i < 4; i++) sb.add(new THREE.OctahedronGeometry(0.13), ['#ffe14d', '#ff6fae', '#6ff0ff', '#ffffff'][i], Math.cos(i * H) * 0.55, 0, Math.sin(i * H) * 0.55); this.stars = sb.build(false); this.root.add(this.stars);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#c9fbff', transparent: true, opacity: 0.25, depthWrite: false })); this.bubble.scale.set(0.85, 1.6, 0.85); this.bubble.position.y = 1.4; this.root.add(this.bubble);
    this.tag = label(isMe ? 'You' : name, isMe ? '#ffffff' : look.shirt); this.tag.position.y = 3.4; this.root.add(this.tag);
    this.phase = this.sp = this.acc = this.turn = this.airT = this.squash = this.lean = this.glv = 0; this.arm = 1; this.punchT = 9; this.throwT = 9; this.tumble = 0; this.pn = null;
  }
  // Works out a target pose for every joint, then eases towards it, so one move always flows into the next.
  update(s, dt, time, puff) {
    const r = this.root, L = this, px = r.position.x, py = r.position.y, pz = r.position.z, py0 = this.yaw0 ?? s.yaw, ok = dt > 0 && Math.hypot(s.x - px, s.z - pz) < 3; r.position.set(s.x, s.y, s.z); r.rotation.y = this.yaw0 = s.yaw;
    const ease = q => 1 - Math.exp(-q * dt), speed = ok ? Math.hypot(s.x - px, s.z - pz) / dt : 0, was = this.sp; this.sp += (Math.min(12, speed) - was) * ease(12); this.acc += ((dt > 0 ? (this.sp - was) / dt : 0) - this.acc) * ease(9);
    this.turn += ((dt > 0 ? Math.atan2(Math.sin(s.yaw - py0), Math.cos(s.yaw - py0)) / dt : 0) - this.turn) * ease(8);
    if (this.pn !== null) { if (this.pn !== s.punchN) this.punchT = 0; if (this.tn !== s.throwN) this.throwT = 0; } this.pn = s.punchN; this.tn = s.throwN; this.punchT += dt; this.throwT += dt;
    const vy = ok ? (s.y - py) / dt : 0; this.airT = Math.abs(vy) > 3.2 ? 0.3 : Math.max(0, this.airT - dt);
    const air = this.airT > 0, down = s.mode === 3, swing = s.mode === 1 || s.mode === 2, pt = this.punchT, wind = !down && !swing && pt < WU, hit = !down && !swing && !wind && pt < WU + LUNGE + 0.24, miss = s.mode === 4; this.winding = wind && s.mode === 5;
    if (this.wasAir && !air && !down) { this.squash = 1; puff?.(s.x, s.y, s.z, 1.3); } this.wasAir = air; this.squash = Math.max(0, this.squash - dt * 4.5);
    const k = Math.min(1, this.sp / 8.5), go = Math.min(1, this.sp / 1.2), TAU = Math.PI * 2, old = this.phase; // one full cycle covers the ground it should, so feet don't skate
    this.phase += this.sp * dt / (1.25 + 2.7 * k) * TAU; const f = this.phase; if (puff && k > 0.6 && !air && Math.floor(old / Math.PI) !== Math.floor(f / Math.PI)) puff(s.x, s.y, s.z, 0.8);
    const P = {}, set = (n, x, e = 0, z = 0) => { P[n] = [x, 0, z]; P[n + 'e'] = [e, 0, 0]; }, idle = (1 - go), br = Math.sin(time * 2.1 + s.x) * idle; let rate = 32, by = 1.32, bx = 0;
    // Run cycle: the leg swings through with a bent knee, plants, and pushes off behind.
    const leg = (n, u) => { const c = Math.cos(u), A = (0.3 + 0.6 * k) * go, hip = -A * c - 0.16 * k, b = ((1 + Math.cos(u - 4.5)) / 2) ** 2.2, knee = (0.45 + 1.35 * k) * b * go + 0.2 * k * Math.max(0, Math.sin(u)) + 0.04; set(n, hip, knee); P[n + 'f'] = [Math.max(-0.7, Math.min(0.6, -(hip + knee) * 0.55 + 0.35 * k * Math.max(0, -Math.sin(u)))), 0, 0]; };
    leg('ll', f); leg('rl', f + Math.PI); const c = Math.cos(f), q = Math.sin(f), arm = (0.28 + 0.75 * k) * go;
    set('la', arm * c + 0.06 + br * 0.03, -(0.18 + 1.15 * k) - 0.3 * k * Math.max(0, -c), -0.13 - 0.1 * k - br * 0.02); set('ra', -arm * c + 0.06 + br * 0.03, -(0.18 + 1.15 * k) - 0.3 * k * Math.max(0, c), 0.13 + 0.1 * k + br * 0.02);
    P.body = [0.03 + 0.2 * k + Math.max(-0.22, Math.min(0.2, this.acc * 0.012)), -0.26 * k * c * go, 0.05 * go * q]; P.head = [-P.body[0] * 0.75 + br * 0.03, 0.2 * k * c * go, Math.sin(time * 1.3 + s.x) * 0.05 * idle - 0.04 * q * go]; P.tilt = [0, 0, -Math.max(-0.3, Math.min(0.3, this.turn * 0.05 * k))];
    by += Math.cos(f * 2) * 0.06 * k - 0.05 * k + br * 0.012 - Math.sin(this.squash * Math.PI) * 0.16; bx = -q * 0.025 * go; if (this.squash > 0) for (const n of ['ll', 'rl']) { P[n][0] -= Math.sin(this.squash * Math.PI) * 0.5; P[n + 'e'][0] += Math.sin(this.squash * Math.PI) * 0.95; }
    let glove = 0.0001, stretch = 1;
    if (swing) {
      const w = s.mode === 1 ? s.power : -0.9; rate = s.mode === 2 ? 60 : 18; by = 1.3; // sideways pendulum
      P.body = [0.42, 0, 0]; P.head = [0.3, 0, 0]; L.club.rotation.set(-0.75, 0, w); set('la', -0.75, -0.15, 0.32 + w * 0.3); set('ra', -0.75, -0.15, -0.32 + w * 0.3); set('ll', -0.5, 0.15, -0.14); set('rl', -0.5, 0.15, 0.14); P.llf = P.rlf = [0.05, 0, 0]; P.tilt = [0, 0, 0];
    } else if (wind) { // the whole body reels back: heel up, torso twisted away, glove cocked far behind and growing
      const p = Math.min(1, pt / (WU * 0.6)), e = 1 + 2.3 * (p - 1) ** 3 + 1.3 * (p - 1) ** 2, late = Math.max(0, pt / WU - 0.6) / 0.4, j = Math.sin(time * 58) * 0.045 * late; rate = 26; by = 1.27 + Math.abs(Math.sin(f)) * 0.08 * go; bx = 0;
      P.tilt = [-0.34 * e - 0.08 * late, 0, 0]; P.body = [-0.42 * e, 1.3 * e + 0.15 * late + j, -0.12 * e]; P.head = [0.62 * e, -1.15 * e, 0.1 * e]; set('ra', 2.35 * e + 0.2 * late + j, -0.75 * e, 0.35 * e); set('la', -1.45 * e, -0.1, -1.2 * e);
      set('ll', -1.25 * e, 1.35 * e, 0); set('rl', 0.62 * e, 0.28 * e, 0.05); P.llf = [0.35 * e, 0, 0]; P.rlf = [-0.25 * e, 0, 0]; glove = 0.55 + 0.75 * e + 0.25 * late;
    } else if (hit) { // and snaps through
      const p = (pt - WU) / (LUNGE + 0.24), z = Math.sin(Math.min(1, p * 1.15 + 0.1) * Math.PI); rate = 55; by = 1.2; P.tilt = [0.16, 0, 0]; P.body = [0.42, -0.95, 0]; P.head = [-0.35, 0.8, 0]; set('ra', -2.2, 0, 0.95); set('la', 0.9, -0.9, -0.3); set('ll', -1.05, 0.75, 0); set('rl', 0.75, 0.15, 0); P.llf = [0.2, 0, 0]; P.rlf = [0.5, 0, 0]; stretch = 1 + z * 1.1; glove = 1 + z * 0.65;
    } else if (s.mode === 6 && !down) { // a quiet word with the police: leaning in, hand out, glancing about
      rate = 14; P.tilt = [0.1, 0, 0]; P.body = [0.2 + Math.sin(time * 3) * 0.03, -0.3, 0]; P.head = [-0.05, Math.sin(time * 2.2) * 0.55, 0.06]; set('ra', -1.25 + Math.sin(time * 7) * 0.1, -0.35, -0.12); set('la', 0.35, -1.5, -0.35);
    } else if (miss) { // swung at nothing: teeter forward, arms windmilling
      const p = Math.min(1, (pt - WU - LUNGE - 0.24) / 0.4), a = time * 15; rate = 30; P.tilt = [0.42 * (1 - p) + Math.sin(time * 16) * 0.05, 0, Math.sin(time * 11) * 0.16 * (1 - p)]; P.body = [0.35 * (1 - p), -0.9 * (1 - p), 0]; P.head = [-0.2, 0, Math.sin(time * 18) * 0.12]; set('la', -1.6 + Math.sin(a) * 1.3, -0.2, -0.9); set('ra', -1.6 - Math.sin(a) * 1.3, -0.2, 0.9); set('ll', Math.sin(a) * 0.5 - 0.3, 0.5); set('rl', -Math.sin(a) * 0.5 - 0.1, 0.5); glove = 0.7 * (1 - p) + 0.0001;
    } else if (air && !down) { rate = 18; const up = vy > 0; P.body[0] = up ? 0.02 : 0.24; set('ll', -1.1, 1.3); set('rl', up ? 0.45 : -0.35, up ? 0.9 : 0.5); P.llf = P.rlf = [0.4, 0, 0]; set('la', up ? -2.3 : -1.7, -0.4, -0.75); set('ra', up ? -2.3 : -1.7, -0.4, 0.75); }
    else if (s.holed && k < 0.1) { by += Math.abs(Math.sin(time * 6)) * 0.25; const w = Math.sin(time * 6) * 0.3; set('la', -2.9, 0, -0.3 + w); set('ra', -2.9, 0, 0.3 - w); }
    if (!swing && !wind && !hit && this.throwT < 0.35) { const p = this.throwT / 0.35; rate = 40; set('ra', -3 + p * 2.6, -0.3); P.body = [-0.15 + p * 0.45, 0.5 - p, 0]; }
    if (down) { this.tumble = Math.min(1, this.tumble + dt * 5); rate = 30; ['la', 'ra', 'll', 'rl'].forEach((n, i) => set(n, Math.sin(time * 17 + i * 2) * 0.9, i > 1 ? 0.5 : -0.5, (i % 2 ? 1 : -1) * 0.7)); P.body = [0, 0, 0]; } else this.tumble = Math.max(0, this.tumble - dt * 4);
    const g = dt > 0 ? ease(rate) : 1, to = (b, v) => { if (v) { b.rotation.x += (v[0] - b.rotation.x) * g; b.rotation.y += (v[1] - b.rotation.y) * g; b.rotation.z += (v[2] - b.rotation.z) * g; } };
    for (const n of ['la', 'ra', 'll', 'rl']) { to(L[n], P[n]); to(L[n].userData.e, P[n + 'e']); if (L[n].userData.f) to(L[n].userData.f, P[n + 'f'] || [0, 0, 0]); } to(L.body, P.body); to(L.head, P.head);
    L.body.position.x += (bx - L.body.position.x) * g; L.body.position.y += (by - L.body.position.y) * g; this.lean += ((down ? 0 : P.tilt[0]) - this.lean) * g; L.tilt.rotation.z += ((down ? 0 : P.tilt[2]) - L.tilt.rotation.z) * g; const tm = this.tumble * this.tumble * (3 - 2 * this.tumble); L.tilt.rotation.x = this.lean - tm * 1.5; L.tilt.position.y = tm * 0.25;
    L.head.scale.setScalar(1.2); L.club.scale.setScalar(swing ? 1 : 0.0001); this.arm += (stretch - this.arm) * ease(45); L.ra.scale.y = this.arm; this.glv += (glove - this.glv) * ease(30); const G = down || swing ? 0.0001 : Math.max(0.0001, this.glv); L.glove.scale.set(G, G / this.arm, G);
    this.mats[1].map.offset.x = (down || miss ? 2 : swing ? 1 : wind || hit ? 3 : 0) / 4;
    L.stars.visible = down; L.stars.position.y = 1.5; L.stars.rotation.y = time * 6; L.bubble.visible = !!s.shield && Math.sin(time * 14) > -0.3; L.prop.rotation.y = time * (3 + this.sp * 3);
  }
  dispose() { this.root.removeFromParent(); this.root.traverse(o => { o.geometry?.dispose(); if (o.isSkinnedMesh) o.skeleton.dispose(); }); for (const m of [...this.mats, this.tag.material]) { m.map.dispose(); m.dispose(); } }
}

const items = {};
export function itemMesh(kind) {
  if (!items[kind]) { const b = new Batch();
    if (kind === 'chappal') { b.add(cap(0.2, 0.42), '#2f8cff', 0, 0, 0, { s: [1, 1, 0.3] }); b.add(cap(0.17, 0.42), '#ffffff', 0, 0, 0.05, { s: [1, 1, 0.2], ink: false }); for (const k of [-1, 1]) b.add(cyl(0.035, 0.035, 0.34, 6), '#2f8cff', k * 0.08, 0.08, 0.13, { r: [0, 0, k * 0.5] }); }
    else if (kind === 'coconut') { b.add(ico(0.3, 1), '#8a5528', 0, 0, 0, { t: 'bark' }); for (const [x, y] of [[-0.08, 0.06], [0.08, 0.06], [0, -0.08]]) b.add(sph(0.045, 8, 6), INKC, x, y, 0.27, { ink: false }); }
    else { b.add(sph(0.24), '#ff3426', 0, 0, 0, { s: [1, 0.85, 1] }); b.add(cone(0.14, 0.1, 5), '#2f9e3f', 0, 0.21, 0); }
    items[kind] = b.build(); }
  const g = cloneOf(items[kind]); g.scale.setScalar(1.4); return g;
}
export function ballMesh(color) { const b = new Batch(); b.add(sph(0.2, 16, 12), color, 0, 0, 0); b.add(sph(0.205, 16, 4), '#ffffff', 0, 0, 0, { s: [1, 0.35, 1], ink: false }); return b.build(); }

// Little dust puffs under running feet. One draw call for all of them.
export function puffs(scene) {
  const N = 48, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: '#fff8e6', transparent: true, opacity: 0.6, depthWrite: false }), N), L = Array.from({ length: N }, () => ({ t: 9 })), M = new THREE.Matrix4(); let i = 0; m.frustumCulled = false; scene.add(m);
  return {
    add(x, y, z, k) { for (let n = 0; n < 2; n++) Object.assign(L[i++ % N], { t: 0, x: x + (Math.random() - 0.5) * 0.3, y: Math.max(y, height(x, z)) + 0.08, z: z + (Math.random() - 0.5) * 0.3, k, u: (Math.random() - 0.5) * 1.2, w: (Math.random() - 0.5) * 1.2 }); },
    update(dt) { L.forEach((p, n) => { p.t += dt; const a = p.t / 0.45, s = a < 1 ? p.k * Math.sin((0.15 + a * 0.85) * Math.PI) : 0; M.makeScale(s, s * 0.8, s); if (s) M.setPosition(p.x + p.u * p.t, p.y + p.t * 0.7, p.z + p.w * p.t); m.setMatrixAt(n, M); }); m.instanceMatrix.needsUpdate = true; },
  };
}
