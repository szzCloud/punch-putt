// Helpers, dogs and cars called from mystery boxes. Every device moves its own copy from the same starting message;
// the device that called one decides when it hits somebody.
import * as THREE from 'three';
import { Golfer } from './characters.js';
import { model } from './models.js';
import { height, toFlag, wayBack } from './course.js';
import { WINDUP, LUNGE } from './sim.js';
// force/up: how hard it knocks people over. turn: how sharply it can follow someone, so you can side-step it.
export const SUMMONS = {
  helper: { name: 'Helper', life: 5, speed: 10.8, turn: 9, force: 11, up: 7 },
  dog: { name: 'Street dog', life: 6, speed: 12.4, turn: 5, force: 7, up: 5 },
  tow: { name: 'Tow truck' }, rush: { name: 'Rush hour' }, // see below: these carry a runaway leader back to everyone else
  taxi: { name: 'Taxi', life: 3.6, speed: 22, turn: 1.5, force: 17, up: 11 },
};
const pals = new Map(); // golfers are slow to build, so helpers are kept and used again
const helperView = look => { const free = (pals.get(look) || []).find(v => !v.busy); if (free) return free; const v = new Golfer('Helper', look, 1, false); v.root.scale.setScalar(1.12); pals.set(look, [...(pals.get(look) || []), v]); return v; };
export const warmUp = (look, scene, renderer, cam) => { const v = helperView(look); scene.add(v.root); renderer.compile(scene, cam); v.root.removeFromParent(); };

export const TOW = { arrive: 5, hook: 3 }, RUSH = { wait: 3, wide: 3.2 };
const near = (P, i) => { const n = Math.max(0, Math.min(P.length - 1, i)), a = P[Math.floor(n)], b = P[Math.min(P.length - 1, Math.floor(n) + 1)], k = n % 1; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
const metres = P => P.reduce((n, p, i) => i ? n + Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z) : 0, 0);
const face = (s, yaw, k) => { s.yaw += Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) * k; };
// Puts the ball down where the ride ends, ready to play.
const putDown = (a, p) => { const b = a.ball; a.tow = false; b.x = b.lx = p.x; b.z = b.lz = p.z; b.y = height(p.x, p.z); b.vx = b.vy = b.vz = 0; b.rest = true; b.hitId = ''; };

// The tow truck drives to the leader's ball, takes three seconds to hook it, then hauls it back.
// Only the leader's own device decides what happens (tell), because that is where their ball lives.
function stepTow(s, dt, time, p, a, tell) {
  const st = p.s, bx = st.bx, bz = st.bz; s.h += dt;
  if (s.phase === 'come' || s.phase === 'hook') {
    const dx = bx - s.x, dz = bz - s.z, d = Math.hypot(dx, dz) || 1, v = d > 2.5 ? Math.min(26, Math.max(7, (d - 2.4) / Math.max(0.3, TOW.arrive - s.t))) : 0; if (s.phase === 'come' && v) { s.x += dx / d * Math.min(v * dt, d - 2.4); s.z += dz / d * Math.min(v * dt, d - 2.4); } face(s, Math.atan2(-dx, -dz) + (d > 6 ? Math.PI : 0), Math.min(1, dt * 7)); s.d = d;
    if (a) { a.truck = s; if (a.holed || s.t > 18) { a.tow = false; return tell(s, 'gone'); } if (s.phase === 'come' && s.t > TOW.arrive - 0.2 && d < 3 && a.ball.rest && a.cop < 0 && !a.tow) { if (toFlag(bx, bz) < 10) return tell(s, 'gone'); a.tow = true; tell(s, 'hook'); } else if (s.phase === 'hook' && s.h > TOW.hook) tell(s, 'haul'); }
  } else if (s.phase === 'haul') {
    if (!s.P) { s.P = wayBack(bx, bz, s.D); if (!s.P) { if (a) { a.tow = false; tell(s, 'gone'); } return; } s.i = 0; s.v = Math.min(34, Math.max(14, metres(s.P) / 3.4)) / (metres(s.P) / s.P.length); }
    s.i += s.v * dt * Math.min(1, 0.2 + s.h * 1.6); const q = near(s.P, s.i), l = near(s.P, s.i + 4); s.x = q.x; s.z = q.z; if (Math.hypot(l.x - q.x, l.z - q.z) > 0.1) face(s, Math.atan2(l.x - q.x, l.z - q.z), Math.min(1, dt * 9)); s.ball = { x: s.x - Math.sin(s.yaw) * 2.9, y: 1.35 + Math.sin(time * 9) * 0.12, z: s.z - Math.cos(s.yaw) * 2.9 }; if (a) Object.assign(a.ball, s.ball);
    if (s.i >= s.P.length - 1) { s.ball = null; if (a) { putDown(a, s.P[s.P.length - 1]); tell(s, 'drop'); } s.phase = 'leave'; s.h = 0; }
  } else { const v = s.phase === 'flee' ? 24 : 15; s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; if (s.phase === 'flee') s.yaw += Math.sin(time * 13) * dt * 5; if (s.h > 1.3) s.t = 99; }
  s.y += (Math.max(-0.35, height(s.x, s.z)) - s.y) * Math.min(1, dt * 12); const pop = Math.min(1, s.t * 4, s.phase === 'flee' || s.phase === 'leave' ? (1.3 - s.h) * 4 : 1); s.m.position.set(s.x, s.y + Math.abs(Math.sin(time * 15)) * 0.07, s.z); s.m.rotation.set(0, s.yaw - Math.PI / 2, s.phase === 'hook' ? Math.sin(time * 30) * 0.02 : 0); s.m.scale.setScalar(Math.max(0.001, pop));
}
// Rush hour: commuters gather ahead of the leader, then pour back down the course and carry off whoever and whatever is in the way.
function stepRush(s, dt, time, p, a, tell) {
  if (!s.P) { s.P = wayBack(s.bx, s.bz, s.D, 24); if (!s.P) { s.t = 99; return; } s.step = metres(s.P) / s.P.length; s.back = Math.min(26, Math.max(13, metres(s.P) / 5)); s.i = 0; }
  const end = s.P.length - 1; if (s.t > RUSH.wait && s.i < end) s.i += (s.got || s.gotBall || s.i > 60 ? s.back : 11.5) / s.step * dt; const f = near(s.P, s.i), l = near(s.P, s.i + 5); if (Math.hypot(l.x - f.x, l.z - f.z) > 0.1) face(s, Math.atan2(l.x - f.x, l.z - f.z), s.t < 0.1 ? 1 : Math.min(1, dt * 7)); s.x = f.x; s.z = f.z;
  if (a && s.t > RUSH.wait && !s.over) {
    a.rush = s; const b = a.ball; if (!s.got && !a.carry && !a.dunk && a.shield <= 0 && Math.hypot(a.x - f.x, a.z - f.z) < RUSH.wide && a.y - height(a.x, a.z) < 1.6) { s.got = true; a.carry = true; a.deal = null; a.mode = 3; a.power = 0; a.punchHitT = a.strikeT = -1; a.recover = 0; tell(s, 'swept'); }
    if (!s.gotBall && !a.tow && a.cop < 0 && !a.holed && Math.hypot(b.x - f.x, b.z - f.z) < RUSH.wide && b.y - height(b.x, b.z) < 1.4 && toFlag(b.x, b.z) >= 10) { s.gotBall = true; a.tow = true; }
    if (s.got) { a.x = f.x; a.z = f.z; a.y = height(f.x, f.z) + 2.3 + Math.sin(time * 8) * 0.25; a.yaw = s.yaw + Math.sin(time * 3); a.mode = 3; a.stun = 0.7; a.vx = a.vy = a.vz = 0; a.ground = false; }
    if (s.gotBall) { b.x = f.x + Math.cos(s.yaw) * 1.2; b.z = f.z - Math.sin(s.yaw) * 1.2; b.y = height(f.x, f.z) + 2.4 + Math.sin(time * 9 + 2) * 0.3; b.rest = false; }
    if (s.i >= end) { s.over = true; if (s.gotBall) putDown(a, s.P[end]); if (s.got) { a.carry = false; a.x += Math.cos(s.yaw) * 1.4; a.z -= Math.sin(s.yaw) * 1.4; } a.rush = null; tell(s, s.gotBall ? 'drop' : s.got ? 'alone' : 'dodged'); }
  }
  if (s.i >= end) s.h += dt; if (s.h > 1.2) s.t = 99; const out = Math.max(0, 1 - s.h / 1.2) * Math.min(1, s.t * 2);
  s.folk.forEach((o, i) => { const row = Math.floor(i / 3), col = i % 3 - 1, w = Math.sin(time * 9 + i * 1.7), q = near(s.P, s.i - row * 1.5 / s.step), side = col * 1.9 + (row % 2 ? 0.8 : -0.4) + (s.h ? col * s.h * 5 : 0), x = q.x + Math.cos(s.yaw) * side - (s.i < row * 1.5 / s.step ? Math.sin(s.yaw) * (row * 1.5 - s.i * s.step) : 0), z = q.z - Math.sin(s.yaw) * side - (s.i < row * 1.5 / s.step ? Math.cos(s.yaw) * (row * 1.5 - s.i * s.step) : 0); o.position.set(x, height(x, z) + Math.abs(w) * (s.t > RUSH.wait ? 0.4 : 0.15), z); o.rotation.set(0, s.yaw - Math.PI / 2 + w * 0.12, s.t > RUSH.wait ? -0.16 : 0, 'YXZ'); o.scale.setScalar(Math.max(0.001, 1.15 * out)); });
}

export function makeSquad(scene) {
  const list = [], drop = s => { s.m.removeFromParent(); if (s.view) s.view.busy = false; const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); };
  return {
    list, clear() { [...list].forEach(drop); },
    find: id => list.find(s => s.id === id), pulling: () => list.some(s => s.kind === 'tow' || s.kind === 'rush'),
    add(m, own, look) {
      const s = { ...SUMMONS[m.kind], id: m.id, by: m.by, to: m.to, kind: m.kind, x: m.x, z: m.z, y: height(m.x, m.z), yaw: m.yaw, own, t: 0, hitT: -1, punchN: 0, mode: 0, done: new Set() };
      if (m.kind === 'tow' || m.kind === 'rush') { Object.assign(s, { D: m.D, bx: m.bx, bz: m.bz, life: 40, phase: 'come', h: 0, i: 0 }); if (m.kind === 'rush') { s.m = new THREE.Group(); s.folk = Array.from({ length: 15 }, (_, i) => { const o = model('commuter' + i % 5); s.m.add(o); return o; }); } else s.m = model('tow', null, 0); scene.add(s.m); list.push(s); return s; }
      if (m.kind === 'helper') { s.view = helperView(look); s.view.busy = true; s.view.pn = null; s.m = s.view.root; s.m.position.set(s.x, s.y, s.z); } else s.m = model(m.kind, null, 0);
      scene.add(s.m); list.push(s); return s;
    },
    end(id) { const s = list.find(s => s.id === id); if (s && s.kind === 'dog') s.life = Math.min(s.life, s.t + 0.7), s.over = true; },
    // people: everyone in the round. hit(s, person) is called on the owner's device only.
    step(dt, time, people, hit, actorOf, tell) {
      for (const s of [...list]) {
        s.t += dt; if (s.t > s.life) { const a = (s.phase || s.folk) && actorOf(s.to); if (a) { if (s.phase !== 'flee' && s.phase !== 'leave' || a.truck === s) a.truck = null; if (a.tow && !list.some(o => o !== s && o.to === s.to)) a.tow = false; a.carry = false; } drop(s); continue; }
        if (s.folk || s.phase) { const p = people.get(s.to), a = p && actorOf(s.to); if (!p) { drop(s); continue; } (s.folk ? stepRush : stepTow)(s, dt, time, p, a, tell); if (a && (s.t > s.life || s.phase === 'flee' || s.phase === 'leave')) a.truck = null; continue; }
        const ok = p => p && p.id !== s.by && !p.s.holed && p.s.mode !== 3, far = p => Math.hypot(p.s.x - s.x, p.s.z - s.z); let to = people.get(s.to);
        if (!ok(to)) { to = [...people.values()].filter(ok).sort((a, b) => far(a) - far(b))[0]; if (to && s.kind !== 'taxi') s.to = to.id; }
        const d = to ? far(to) : 99, want = to ? Math.atan2(to.s.x - s.x, to.s.z - s.z) : s.yaw; let v = s.speed, turn = s.turn;
        if (s.kind === 'helper') {
          if (s.hitT < 0 && d < 3 && to && !to.s.shield) { s.hitT = 0; s.punchN = (s.punchN + 1) % 256; s.landed = false; }
          if (s.hitT >= 0) {
            s.hitT += dt; const lunge = s.hitT > WINDUP && s.hitT < WINDUP + LUNGE; s.mode = s.hitT < WINDUP + LUNGE ? 5 : 0; v = lunge ? 9 : s.hitT < WINDUP ? 2.2 : 0; if (s.hitT > 0.2) turn = 1.2;
            if (lunge && !s.landed && s.own && to && d < 2.2 && Math.cos(want - s.yaw) > 0.5 && Math.abs(to.s.y - s.y) < 1.2) { s.landed = true; hit(s, to); }
            if (s.hitT > WINDUP + LUNGE + 0.35) s.hitT = -1;
          }
        } else if (s.over) { v = 6; turn = 8; } // job done, happy zoomies
        else if (s.own) for (const p of people.values()) if (ok(p) && !p.s.shield && !s.done.has(p.id) && far(p) < (s.kind === 'dog' ? 1.15 : 1.9) && Math.abs(p.s.y - s.y) < (s.kind === 'dog' ? 0.9 : 1.5)) { s.done.add(p.id); hit(s, p); if (s.kind === 'dog') { this.end(s.id); break; } }
        const a = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)); s.yaw += s.over ? turn * dt : Math.max(-turn * dt, Math.min(turn * dt, a));
        if (s.kind === 'dog' && d < 0.8 && !s.over) v = 0; s.x += Math.sin(s.yaw) * v * dt; s.z += Math.cos(s.yaw) * v * dt; s.y += (Math.max(-0.35, height(s.x, s.z)) - s.y) * Math.min(1, dt * 12);
        const pop = Math.min(1, s.t * 5, (s.life - s.t) * 5);
        if (s.view) { s.view.update({ x: s.x, y: s.y, z: s.z, yaw: s.yaw, mode: s.mode, power: 0, punchN: s.punchN, throwN: 0, holed: 0, shield: 0 }, dt, time); s.m.scale.setScalar(1.12 * pop + 0.001); }
        else if (s.kind === 'dog') { const g = s.t * 13; s.m.position.set(s.x, s.y + Math.abs(Math.sin(g)) * 0.28, s.z); s.m.rotation.set(0, s.yaw - Math.PI / 2, Math.sin(g * 2) * 0.12, 'YXZ'); s.m.scale.setScalar(1.15 * pop + 0.001); }
        else { s.m.position.set(s.x, s.y + Math.abs(Math.sin(s.t * 17)) * 0.1, s.z); s.m.rotation.y = s.yaw - Math.PI / 2; s.m.scale.setScalar(pop + 0.001); }
      }
    },
  };
}
