// The TV-cartoon look: flat two-tone shading and ink outlines. Batch merges many shapes into a few draws, which keeps phones quick.
import * as THREE from 'three';
import { tex, tileSize } from './textures.js';
const ramp = new THREE.DataTexture(new Uint8Array([150, 255]), 2, 1, THREE.RedFormat); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const toonMat = o => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
const mats = {};
export const texMat = k => mats[k] ||= toonMat({ map: tex(k), vertexColors: true });
export const ink = { value: new THREE.Vector2(1, 1) }, inkW = { value: 2.6 };
export const inkMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), res: ink, w: inkW },
  vertexShader: `#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
uniform vec2 res; uniform float w;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
float t=min(w*2./res.y*gl_Position.w,.055*projectionMatrix[1][1]);
gl_Position.xy-=normalize(transformedNormal).xy*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*t;
#include <fog_vertex>
}`,
  fragmentShader: `#include <common>
#include <fog_pars_fragment>
void main(){ gl_FragColor=vec4(.021,.009,.045,1.);
#include <fog_fragment>
#include <colorspace_fragment>
}`,
});
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

// Corner normals averaged over touching faces, so outlines stay closed on hard edges.
export function smoothNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i); let e = m.get(k); if (!e) m.set(k, e = { v: [0, 0, 0], seen: new Set() }); const s = `${n.getX(i).toFixed(1)},${n.getY(i).toFixed(1)},${n.getZ(i).toFixed(1)}`; if (!e.seen.has(s)) { e.seen.add(s); e.v[0] += n.getX(i); e.v[1] += n.getY(i); e.v[2] += n.getZ(i); } }
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i)).v, l = Math.hypot(...v) || 1; out.set([v[0] / l * 1.25, v[1] / l * 1.25, v[2] / l * 1.25], i * 3); }
  return out;
}
const v = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
class Sink { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  geo(inkOnly) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); if (!inkOnly) { g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); } g.setIndex(this.i); return g; } }
export class Batch {
  constructor() { this.by = new Map(); this.ink = new Sink(); this.m = new THREE.Matrix4(); this.stack = []; }
  // Everything added until pop() is placed relative to this spot.
  at(x, y, z, ry = 0, s = 1) { this.stack.push(this.m); this.m = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  // o: {t: texture name, r: [rx,ry,rz], s: [sx,sy,sz], ink: false to skip the outline, uv: 'own' keeps the shape's own mapping}
  add(g, color, x = 0, y = 0, z = 0, o = {}) {
    const k = o.t || 'plain', M = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1]))));
    let S = this.by.get(k); if (!S) this.by.set(k, S = new Sink()); nm.getNormalMatrix(M); col.set(color);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, sc = o.s || [1, 1, 1], ts = tileSize(k), base = S.p.length / 3, put = (sink, sn) => {
      const b0 = sink.p.length / 3; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); sink.p.push(v.x, v.y, v.z); if (sn) { v.set(sn[i * 3], sn[i * 3 + 1], sn[i * 3 + 2]); const l = v.length(); v.applyMatrix3(nm).normalize().multiplyScalar(l); } else v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); sink.n.push(v.x, v.y, v.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) sink.i.push(b0 + g.index.getX(i)); else for (let i = 0; i < P.count; i++) sink.i.push(b0 + i); };
    put(S);
    for (let i = 0; i < P.count; i++) {
      if (o.uv === 'own') S.u.push(U.getX(i), U.getY(i)); else if (o.uv === 'world') S.u.push(S.p[(base + i) * 3] / ts, -S.p[(base + i) * 3 + 2] / ts);
      else { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)), X = P.getX(i) * sc[0], Y = P.getY(i) * sc[1], Z = P.getZ(i) * sc[2]; ay > ax && ay > az ? S.u.push(X / ts, Z / ts) : ax > az ? S.u.push(Z / ts, Y / ts) : S.u.push(X / ts, Y / ts); }
      S.c.push(col.r, col.g, col.b);
    }
    if (o.ink !== false) put(this.ink, smoothNormals(g));
    return this;
  }
  build(shadow = true) {
    const G = new THREE.Group(); for (const [k, s] of this.by) { const m = new THREE.Mesh(s.geo(), texMat(k)); m.castShadow = shadow; m.receiveShadow = true; G.add(m); }
    if (this.ink.p.length) G.add(new THREE.Mesh(this.ink.geo(true), inkMat)); return G;
  }
}
export const free = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
export const cloneOf = g => { const c = new THREE.Group(); for (const m of g.children) { const n = new THREE.Mesh(m.geometry, m.material); n.castShadow = m.castShadow; n.receiveShadow = m.receiveShadow; c.add(n); } return c; };
