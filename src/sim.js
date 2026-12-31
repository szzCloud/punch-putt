// Movement, punching, throwing and ball physics. Each player's own device runs this for their own golfer.
import { map, height, normal, inLane, walled, onRoad, inSand, inWater, boostAt, solids, fixedBoxes, moving, nextTarget, boxTaken, pondAt, wayTo, backOnLane, WALL_H, CUP_R, COP_R } from './course.js';
import { makeDeal } from './bribe.js';

const BR = 0.2, SHOT = 19.6;
export const RUN = 9.6, STUN = 1.7, SHIELD = 2.5, PUNCH_CD = 1.4, PUNCH_RANGE = 2, REACH = 2.6, DOWNSWING = 0.22;
// A punch is a commitment: a long wind-up that barely moves or turns, a short lunge that can hit, then a stumble if it missed.
export const WINDUP = 0.7, LUNGE = 0.18, RECOVER = 0.6;
export const THROW_CD = 0.5, ROLL = 0.9, BOX_BACK = 6;
// down: knocks people over. Tomatoes splat across the victim's screen instead.
export const ITEMS = {
  chappal: { name: 'Chappal', speed: 24, g: 11, r: 0.75, down: true, force: 9 },
  coconut: { name: 'Coconut', speed: 18, g: 15, r: 0.9, down: true, force: 14 },
  tomato: { name: 'Tomato', speed: 22, g: 12, r: 0.85, down: false, force: 0 },
};
// What a mystery box can hold: [uses, chance for the leader, chance for whoever is last]. Last place gets the strong stuff.
export const POWERS = { chappal: [3, 34, 16], coconut: [2, 18, 9], tomato: [2, 20, 10], helper: [1, 10, 21], dog: [1, 13, 24], taxi: [1, 5, 20], tow: [1, 0, 0], rush: [1, 0, 0] };
export const PULLS = ['tow', 'rush']; // these bring a runaway leader back, so only people far behind ever get one
export function rollPower(rank = 0.5, chase = false) { if (chase && Math.random() < 0.45) return PULLS[Math.random() * 2 | 0]; const w = Object.entries(POWERS).map(([k, [, a, b]]) => [k, a + (b - a) * rank]); let r = Math.random() * w.reduce((s, x) => s + x[1], 0); for (const [k, p] of w) if ((r -= p) <= 0) return k; return 'chappal'; }

export function makeActor(slot) {
  const x = (slot - 2.5) * 1.9;
  return {
    x: x + 0.8, y: 0, z: 1.7, vx: 0, vy: 0, vz: 0, yaw: Math.PI, ground: true,
    mode: 0, chargeT: 0, power: 0, aim: 0, swingT: 0, stun: 0, shield: 0, punchCd: 0, punchN: 0, punchHitT: -1, strikeT: -1, recover: 0, landed: false, dunk: 0,
    throwCd: 0, throwN: 0, held: '', uses: 0, rollT: 0, rank: 0.5,
    strokes: 0, holed: 0, hitId: '', safe: 0, pulled: false,
    rows: {}, chase: false, tow: false, carry: false, // tow: something is carrying my ball. carry: something is carrying me
    cop: -1, paid: {}, deal: null, dealT: 0, // which police officer has my ball, and who has already been paid
    ball: { x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rest: true, lx: x, lz: 0, hitId: '', slow: 0 },
  };
}

// Throws go exactly where you aim, d metres away, and never bend towards anyone.
export const THROW_MIN = 4, THROW_MAX = 26, THROW_TAP = 12;
export function throwPath(a, kind, aim, d) {
  const it = ITEMS[kind], dx = -Math.sin(aim), dz = -Math.cos(aim), l = Math.max(0.5, d - 0.5), t = Math.max(0.32, l / it.speed), y = a.y + 2.3;
  return { x: a.x + dx * 0.5, y, z: a.z + dz * 0.5, vx: dx * l / t, vz: dz * l / t, vy: (height(a.x + dx * d, a.z + dz * d) + 0.9 - y) / t + it.g * t / 2, t };
}
export const powerAt = t => 1 - Math.abs(((t / 1.15) % 2) - 1);
export const shotSpeed = (b, power) => (1.2 + SHOT * power) * (inSand(b.x, b.z) ? 0.8 : 1);
export const canSwing = a => !a.holed && !a.tow && a.cop < 0 && a.stun <= 0 && !a.dunk && a.ground && a.ball.rest && Math.hypot(a.ball.x - a.x, a.ball.z - a.z) < REACH;

export function knock(a, dx, dz, force = 11, up = 7) {
  const l = Math.hypot(dx, dz) || 1, wasSwinging = a.mode === 1 || a.mode === 2;
  a.vx = dx / l * force; a.vz = dz / l * force; a.vy = up * Math.sqrt(map.gravity / 20); a.y += 0.05; a.ground = false;
  a.stun = STUN; a.mode = 3; a.power = 0; a.punchHitT = a.strikeT = -1; a.recover = 0; a.shield = 0; a.deal = null;
  return wasSwinging;
}

const tall = s => (s.r > 0 ? height(s.x, s.z) + s.h : -99);
function pushSolids(o, r, bounce) {
  let hit = false;
  for (const s of solids) {
    const dx = o.x - s.x, dz = o.z - s.z, R = s.r + r;
    if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
    const d = Math.hypot(dx, dz);
    if (d < R && o.y < tall(s)) {
      const nx = d ? dx / d : 1, nz = d ? dz / d : 0, vn = o.vx * nx + o.vz * nz;
      o.x = s.x + nx * R; o.z = s.z + nz * R;
      if (vn < 0) { o.vx -= (1 + bounce) * vn * nx; o.vz -= (1 + bounce) * vn * nz; hit = vn < -2; }
    }
  }
  return hit;
}
// Where a circle at o touches box b: the way out and how deep, or null.
function touch(o, r, b) {
  const dx = o.x - b.x, dz = o.z - b.z, px = b.hx + r - Math.abs(dx), pz = b.hz + r - Math.abs(dz);
  if (px <= 0 || pz <= 0) return null;
  return px < pz ? { nx: Math.sign(dx) || 1, nz: 0, d: px } : { nx: 0, nz: Math.sign(dz) || 1, d: pz };
}
// Position relative to a spinning beam: s along it, t across it.
function onBeam(o, m) { const c = Math.cos(m.a), s = Math.sin(m.a), dx = o.x - m.x, dz = o.z - m.z; return { s: dx * c + dz * s, t: -dx * s + dz * c, nx: -s, nz: c }; }

/* input: {mx, mz (world-space move), jump, swing (held), pull (0..1 when power is set by dragging), punch, throw (pressed), aim (yaw of aim direction)}
   ev(name, data) reports things worth a sound, a message or a network event. */
export function stepActor(a, input, dt, T, ev) {
  a.shield = Math.max(0, a.shield - dt); a.safe = Math.max(0, a.safe - dt); a.punchCd = Math.max(0, a.punchCd - dt); a.throwCd = Math.max(0, a.throwCd - dt);
  a.rollT = Math.max(0, a.rollT - dt);
  const mv = moving(T), G = map.gravity;

  if (a.carry) return stepBall(a, dt, mv, ev); // crowd-surfing
  if (a.dunk > 0) {
    a.dunk -= dt; a.y -= dt * 1.2;
    if (a.dunk <= 0) {
      a.dunk = 0; a.mode = 0; a.stun = 0; a.shield = SHIELD;
      const p = a.pond; if (!p) Object.assign(a, backOnLane(a.x, a.z)); else { const ang = Math.atan2((a.z - p.z) / p.rz, (a.x - p.x) / p.rx); a.x = p.x + Math.cos(ang) * (p.rx + 1.5); a.z = p.z + Math.sin(ang) * (p.rz + 1.5); }
      a.y = height(a.x, a.z); a.vx = a.vy = a.vz = 0; a.ground = true;
    }
    return stepBall(a, dt, mv, ev);
  }

  if (a.stun > 0) {
    a.stun -= dt;
    if (a.ground) { const k = Math.exp(-5 * dt); a.vx *= k; a.vz *= k; }
    if (a.stun <= 0) { a.stun = 0; a.mode = 0; a.shield = SHIELD; }
  } else if (a.mode === 6) { // settling things with the police: stand still and play the little game
    const c = map.cops[a.cop]; a.vx = a.vz = 0; a.safe = 1; a.dealT += dt; a.yaw = Math.atan2(c.x - a.x, c.z - a.z);
    if (a.deal.step(dt, input.hold) || a.dealT > (a.bot ? a.bot.haggle : 20)) release(a, c, ev);
  } else if (a.mode === 1 || a.mode === 2) {
    a.vx = a.vz = 0;
    if (a.mode === 1) {
      if (input.swing) {
        a.aim = input.aim; a.chargeT += dt; a.pulled = input.pull !== undefined;
        a.power = a.pulled ? input.pull : powerAt(a.chargeT);
      } else if (a.pulled && a.power < 0.05) { a.mode = 0; a.power = 0; } // dragged back to the middle: never mind
      else { a.mode = 2; a.swingT = 0; ev('whoosh'); }
    } else if ((a.swingT += dt) >= DOWNSWING) {
      const b = a.ball, v = shotSpeed(b, a.power);
      b.lx = b.x; b.lz = b.z; b.rest = false; b.slow = 0; b.vx = -Math.sin(a.aim) * v; b.vz = -Math.cos(a.aim) * v; b.vy = 0;
      a.strokes++; a.mode = 0; ev('shot', a.power);
    }
    if (a.mode !== 0) { // Stand beside the ball, facing it.
      const sx = a.ball.x - Math.cos(a.aim) * 1.0, sz = a.ball.z + Math.sin(a.aim) * 1.0;
      a.x = sx; a.z = sz; a.y = Math.max(height(sx, sz), a.ball.y - 0.3); a.yaw = Math.atan2(a.ball.x - sx, a.ball.z - sz);
    }
  } else {
    const l = Math.hypot(input.mx, input.mz), k = 1 - Math.exp(-(a.ground ? 10 : 4) * dt), n = l > 1 ? 1 / l : 1, wind = a.punchHitT >= 0, strike = a.strikeT >= 0, busy = wind || strike || a.recover > 0, V = RUN * (wind ? 0.3 : a.recover > 0 ? 0.15 : 1);
    if (strike) { a.vx = Math.sin(a.yaw) * 9; a.vz = Math.cos(a.yaw) * 9; }
    else { a.vx += (input.mx * n * V - a.vx) * k; a.vz += (input.mz * n * V - a.vz) * k; }
    if (l > 0.1 && !strike && a.recover <= 0) { const want = Math.atan2(input.mx, input.mz), d = Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)); a.yaw += wind ? Math.max(-1.5 * dt, Math.min(1.5 * dt, d)) : d * Math.min(1, 11 * dt); }
    if (busy) { /* committed */ } else if (input.jump && a.ground) { a.vy = 8; a.ground = false; ev('jump'); }
    if (busy) { /* committed */ } else if (input.punch && a.punchCd <= 0) {
      a.mode = 5; a.punchCd = PUNCH_CD; a.punchN = (a.punchN + 1) % 256; a.punchHitT = WINDUP; a.shield = 0; ev('punch');
    } else if (input.throw && a.throwCd <= 0 && a.held && a.rollT <= 0) {
      a.throwCd = THROW_CD; a.throwN = (a.throwN + 1) % 256; a.shield = 0; ev(ITEMS[a.held] ? 'throw' : 'summon', a.held); if (--a.uses <= 0) a.held = '';
    } else if (input.swing && a.punchHitT < 0 && canSwing(a)) { a.mode = 1; a.chargeT = 0; a.aim = input.aim; a.power = 0; a.pulled = false; }
  }
  if (a.tow && (a.mode === 1 || a.mode === 2)) { a.mode = 0; a.power = 0; }
  if (a.cop >= 0 && a.mode === 0 && a.ground && a.stun <= 0 && a.recover <= 0) { const c = map.cops[a.cop]; if (Math.hypot(a.x - c.x, a.z - c.z) < 2.8) { a.mode = 6; a.deal = makeDeal(a.cop); if (a.bot) a.bot.haggle = 3 + Math.random() * 3; ev('deal'); } }
  if (!a.held && a.stun <= 0) for (const b of map.boxes) if (Math.hypot(a.x - b.x, a.z - b.z) < 1.35 && !a.rows[b.row] && !(boxTaken[b.i] > T)) { a.rows[b.row] = true; /* one power per checkpoint */ boxTaken[b.i] = T + BOX_BACK; ev('box', b.i); a.held = rollPower(a.rank, a.chase); a.uses = POWERS[a.held][0]; a.rollT = ROLL; break; }
  if (a.punchHitT >= 0) { if ((a.punchHitT -= dt) < 0) { a.punchHitT = -1; a.strikeT = LUNGE; a.landed = false; ev('lunge'); } }
  else if (a.strikeT >= 0) { // whoever handles 'strike' sets landed when it connects
    if (!a.landed) ev('strike');
    if ((a.strikeT -= dt) < 0) { a.strikeT = -1; a.recover = a.landed ? 0.2 : RECOVER; a.mode = a.landed ? 0 : 4; if (!a.landed) ev('miss'); }
  } else if (a.recover > 0 && (a.recover -= dt) <= 0) { a.recover = 0; if (a.mode === 4) a.mode = 0; }

  a.x += a.vx * dt; a.z += a.vz * dt;
  const putting = a.mode === 1 || a.mode === 2;
  if (!putting) { pushSolids(a, 0.4, 0); for (const b of fixedBoxes) { const c = a.y < b.h && touch(a, 0.4, b); if (c) { a.x += c.nx * c.d; a.z += c.nz * c.d; } } }
  const belt = a.ground && !putting && boostAt(a.x, a.z); if (belt) { a.x += belt.dx * dt * 3; a.z += belt.dz * dt * 3; }
  const B = map.bounds; a.x = Math.min(B.x1, Math.max(B.x0, a.x)); a.z = Math.min(B.z1, Math.max(B.z0, a.z));
  const h = height(a.x, a.z);
  if (a.ground && a.vy <= 0 && a.y - h < 0.5) { a.climb = (h - a.y) / dt; a.y = h; }
  else {
    if (a.ground && a.vy <= 0 && a.climb > 1.2 && a.climb < 6 && !putting) { a.vy = Math.min(8.5, 3 + a.climb * 1.6) * Math.sqrt(map.gravity / 20); ev('ramp'); } a.climb = 0; // off the end of a ramp
    a.vy -= G * dt; a.y += a.vy * dt; a.ground = false;
    if (a.y <= h) { a.y = h; a.vy = a.stun > 0 && a.vy < -5 ? -a.vy * 0.35 : 0; a.ground = a.vy === 0; }
  }
  if (!putting && inWater(a.x, a.z, a.y + 0.2)) { a.pond = pondAt(a.x, a.z); a.dunk = 1.3; a.mode = 3; a.stun = 0; a.vx = a.vz = 0; a.punchHitT = a.strikeT = -1; a.recover = 0; ev('dunk'); }
  else hazards(a, mv, ev, putting);
  stepBall(a, dt, mv, ev);
}

function hazards(a, mv, ev, putting) {
  for (const b of mv.boxes) {
    if (Math.abs(a.x - b.x) > b.hx + 0.5 || Math.abs(a.z - b.z) > b.hz + 0.5 || a.y > b.y + b.h || a.y + 2.5 < b.y || !b.h) continue;
    const c = touch(a, 0.4, b); if (!c) continue;
    if (b.vehicle) { if (b.id === a.hitId) continue; a.hitId = b.id; knock(a, b.vx + c.nx * 5, b.vz + c.nz * 5, 17, 11); return ev('car', b.kind); }
    if (b.slam && a.safe <= 0) { a.safe = 7; knock(a, c.nx, c.nz, 9, 6); return ev('crush'); }
    if (putting) continue;
    a.x += c.nx * c.d; a.z += c.nz * c.d;
  }
  if (a.stun > 0 || a.shield > 0 || a.safe > 0) return;
  for (const c of mv.circles) { const dx = a.x - c.x, dz = a.z - c.z; if (Math.hypot(dx, dz) < c.r + 0.35 && a.y < c.h) { a.safe = 8; knock(a, dx + c.vx * 0.3, dz + c.vz * 0.3, c.force, 7); return ev(c.kind === 'pendulum' ? 'ball' : 'walker', c.kind); } }
  if (a.y < 0.9) for (const m of mv.beams) {
    const b = onBeam(a, m);
    if (Math.abs(b.s) < m.len + 0.3 && Math.abs(b.t) < 0.55) { const d = (Math.sign(b.s) || 1) * Math.sign(m.speed); a.safe = 8; knock(a, b.nx * d, b.nz * d, 11, 7); return ev('spin'); } // safe: time to play a ball that stopped within its reach
  }
}

function stepBall(a, dt, mv, ev) {
  const b = a.ball, G = map.gravity;
  if (a.holed || a.cop >= 0 || a.tow) return;
  const wake = () => { b.rest = false; b.slow = 0; if (a.mode === 1 || a.mode === 2) { a.mode = 0; a.power = 0; } };
  const bump = (nx, nz, vx, vz, e) => { const vn = (b.vx - vx) * nx + (b.vz - vz) * nz; if (vn < 0) { if (vn < -0.4) wake(); b.vx -= (1 + e) * vn * nx; b.vz -= (1 + e) * vn * nz; if (vn < -1) ev('knock'); } };
  // Balls sit still under a safe push limit, so nothing can shove one through a wall.
  const shove = (dx, dz) => { if (!walled(b.x + dx + Math.sign(dx) * BR, b.z)) b.x += dx; if (!walled(b.x, b.z + dz + Math.sign(dz) * BR)) b.z += dz; };
  for (const q of mv.boxes) {
    if (Math.abs(b.x - q.x) > q.hx + BR || Math.abs(b.z - q.z) > q.hz + BR || b.y > q.y + q.h || b.y + 0.4 < q.y || !q.h) continue;
    if (q.vehicle) { if (q.id === b.hitId) continue; b.hitId = q.id; wake(); b.vx = q.vx * 1.1 + (q.vx ? 0 : (b.x - q.x) * 5); b.vz = q.vz * 1.1 + (q.vz ? 0 : (b.z - q.z) * 5); b.vy = 7; ev('ballCar'); continue; }
    const c = touch(b, BR, q); if (c) { bump(c.nx, c.nz, q.vx, q.vz, 0.5); shove(c.nx * c.d, c.nz * c.d); }
  }
  for (const c of mv.circles) { const dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz) || 1, R = c.r + BR; if (d < R && b.y < 1.5) { bump(dx / d, dz / d, c.vx, c.vz, 0.6); shove(dx / d * (R - d), dz / d * (R - d)); } }
  for (const m of mv.beams) {
    const p = onBeam(b, m); if (Math.abs(p.s) > m.len || Math.abs(p.t) > 0.42 || b.y > 1) continue;
    const side = Math.sign(p.t) || 1, surf = m.speed * p.s; bump(p.nx * side, p.nz * side, p.nx * surf, p.nz * surf, 0.7); const push = side * 0.42 - p.t; shove(push * p.nx, push * p.nz);
  }
  if (b.rest) return;
  const n = Math.max(1, Math.ceil(dt * 120)), s = dt / n;
  for (let i = 0; i < n && !b.rest; i++) {
    const h0 = height(b.x, b.z), low = b.y < h0 + WALL_H, step = (x, z) => height(x, z) > b.y + 0.3; // step: the back of a ramp
    b.x += b.vx * s; if (low && walled(b.x + Math.sign(b.vx) * BR, b.z) || step(b.x, b.z)) { b.x -= b.vx * s; if (Math.abs(b.vx) > 1.5) ev('knock'); b.vx *= -0.78; }
    b.z += b.vz * s; if (low && walled(b.x, b.z + Math.sign(b.vz) * BR) || step(b.x, b.z)) { b.z -= b.vz * s; if (Math.abs(b.vz) > 1.5) ev('knock'); b.vz *= -0.78; }
    b.y += b.vy * s;
    if (pushSolids(b, BR, 0.95)) ev('bump');
    for (const q of fixedBoxes) { const c = b.y < q.h && touch(b, BR, q); if (c) { bump(c.nx, c.nz, 0, 0, 0.7); b.x += c.nx * c.d; b.z += c.nz * c.d; } }
    const h = height(b.x, b.z);
    if (inWater(b.x, b.z, b.y)) return penalty(a, ev, 'water');
    if (!inLane(b.x, b.z) && b.y <= h + 0.05 && (walled(b.x, b.z) || onRoad(b.x, b.z))) return penalty(a, ev, 'oob');
    const speed = Math.hypot(b.vx, b.vz), dc = Math.hypot(b.x - map.cup.x, b.z - map.cup.z);
    if (dc < CUP_R && b.y - h < 0.3 && speed < 7.5) { b.rest = true; b.x = map.cup.x; b.z = map.cup.z; b.y = -0.3; b.vx = b.vy = b.vz = 0; a.holed = 1; return ev('holed'); }
    for (const c of map.cops) if (!a.paid[c.i] && Math.hypot(b.x - c.x, b.z - c.z) < COP_R && b.y - h < 1.5) { a.cop = c.i; a.dealT = 0; b.rest = true; b.vx = b.vy = b.vz = 0; b.x = c.x + c.ux * 0.75; b.z = c.z + c.uz * 0.75; b.y = 1.55; return ev('cop', c.i); }
    for (const p of map.pipes) if (Math.hypot(b.x - p.x, b.z - p.z) < 0.75 && b.y < 0.5 && speed < 15) { b.x = p.tx; b.z = p.tz; b.vx = p.dx * 8; b.vz = p.dz * 8; b.y = 0; b.vy = 0; ev('pipe'); }
    if (b.y > h + 0.03 || b.vy > 1.5) { b.vy -= G * s; if (b.y < h) b.y = h; continue; }
    b.y = h;
    const N = normal(b.x, b.z), vn = b.vx * N.x + b.vy * N.y + b.vz * N.z;
    if (vn < -3) { b.vx = (b.vx - vn * N.x) * 0.8; b.vz = (b.vz - vn * N.z) * 0.8; b.vy = -0.4 * vn; ev('bounce'); continue; }
    b.vx += 14 * N.x * s; b.vz += 14 * N.z * s;
    const pad = boostAt(b.x, b.z); if (pad) { const k = (pad.belt ? 7 : 26) * s; b.vx += pad.dx * k; b.vz += pad.dz * k; }
    const slope = -(N.x * b.vx + N.z * b.vz) / N.y; b.vy = Math.max(slope, b.vy - G * s); // follow the ground, take off over crests
    const v = Math.hypot(b.vx, b.vz), f = (inSand(b.x, b.z) ? 14 : 3) * s;
    b.slow = v < 0.9 ? b.slow + s : 0;
    if ((v <= f && !pad) || (v < 0.1 && N.y > 0.995 && !pad) || b.slow > 1.2) { b.rest = true; b.vx = b.vy = b.vz = 0; ev('rest'); } else if (v > f) { b.vx *= 1 - f / v; b.vz *= 1 - f / v; }
  }
}
// The officer hands the ball back just outside the circle and leaves you alone for the rest of the round.
function release(a, c, ev) {
  const b = a.ball; a.paid[c.i] = 1; a.cop = -1; a.mode = 0; a.deal = null; a.shield = SHIELD; b.x = b.lx = c.ox; b.z = b.lz = c.oz; b.y = height(c.ox, c.oz); b.rest = true; b.hitId = ''; ev('paid', c.i);
}
function penalty(a, ev, why) {
  const b = a.ball;
  a.strokes++; b.x = b.lx; b.z = b.lz; b.y = height(b.x, b.z); b.vx = b.vy = b.vz = 0; b.rest = true; b.hitId = ''; ev(why);
}

// Runs towards a spot, around water and past anything in the way. m keeps its notes between calls.
export function steer(a, m, inp, x, z, stop, dt, pace) {
    const far = Math.hypot(x - a.x, z - a.z), w = wayTo(a.x, a.z, x, z); let dx = (w || { x }).x - a.x, dz = (w || { z }).z - a.z; const d = w ? Math.max(stop + 0.1, Math.hypot(dx, dz)) : far; // corners first, where cutting them means a swim
    if (d <= stop) { m.tries = 0; return d; }
    for (const p of map.ponds) { // walk around water instead of through it
      const L = Math.min(3, d - 1), px = a.x + dx / d * L - p.x, pz = a.z + dz / d * L - p.z;
      if ((px / (p.rx + 0.7)) ** 2 + (pz / (p.rz + 0.7)) ** 2 < 1) { const ax = a.x - p.x, az = a.z - p.z, l = Math.hypot(ax, az) || 1, s = Math.sign(dx * az - dz * ax) || 1; dx = s * az / l * d; dz = -s * ax / l * d; }
    }
    // Blocked by something? Side-step for a moment, longer each time.
    if (m.dodge > 0) { m.dodge -= dt; const t = dx; dx = dz * m.side + t * 0.25; dz = -t * m.side + dz * 0.25; }
    else if (a.stun <= 0 && Math.hypot(a.x - (m.px ?? 1e9), a.z - m.pz) < dt * 2) { if ((m.stuck += dt) > 0.3) { m.stuck = 0; m.side = -m.side; m.dodge = 0.5 + 0.35 * m.tries++; } } else m.stuck = Math.max(0, m.stuck - dt / 2);
    m.px = a.x; m.pz = a.z; const l = Math.hypot(dx, dz) || 1; inp.mx = dx / l * pace; inp.mz = dz / l * pace;
    return d;
}

// AI player: plays its own ball, goes after anyone it catches lining up a putt, and picks the odd fight.
export function botInput(a, foes, dt) {
  const m = a.bot || (a.bot = { t: 0, grudge: 5 + Math.random() * 4, err: 0, stuck: 0, side: 1, dodge: 0, tries: 0 }), inp = { mx: 0, mz: 0, jump: false, swing: false, punch: false, throw: false, aim: a.yaw + Math.PI };
  m.grudge = Math.max(0, m.grudge - dt);
  const near = f => Math.hypot(f.x - a.x, f.z - a.z);
  if (a.mode === 5) { const f = foes.filter(f => f.mode !== 3).sort((p, q) => near(p) - near(q))[0]; if (f && near(f) < 6) { const d = near(f) || 1; inp.mx = (f.x - a.x) / d; inp.mz = (f.z - a.z) / d; } return inp; }
  // Someone winding up at me? Step aside, about half the time.
  if (a.mode !== 1 && a.stun <= 0 && !a.shield) {
    const f = foes.find(f => f.mode === 5 && near(f) < 4.8 && ((a.x - f.x) * Math.sin(f.yaw) + (a.z - f.z) * Math.cos(f.yaw)) / (near(f) || 1) > 0.6);
    if (f && !m.seen) { m.seen = true; m.wait = 0.2 + Math.random() * 0.25; m.flee = Math.random() < 0.55 ? 0.7 : 0; m.fs = Math.random() < 0.5 ? 1 : -1; m.fd = f.yaw; } if (!f) m.seen = false;
    if (m.flee > 0 && (m.wait -= dt) <= 0) { m.flee -= dt; inp.mx = Math.cos(m.fd) * m.fs; inp.mz = -Math.sin(m.fd) * m.fs; return inp; }
  }
  if (a.stun > 0) m.hurt = true; else if (m.hurt) { m.hurt = false; m.side = Math.random() < 0.5 ? 1 : -1; m.dodge = Math.random() * 1.4; } // try a different way round
  const go = (x, z, stop) => steer(a, m, inp, x, z, stop, dt, 0.75);
  if (a.mode === 0 && POWERS[a.held] && !ITEMS[a.held] && a.rollT <= 0 && Math.random() < dt * 0.6 && (PULLS.includes(a.held) || foes.some(f => near(f) < 26 && !f.holed && !f.shield))) { inp.throw = true; return inp; }
  if (a.truck) { // someone is towing my ball! Half the time I notice
    m.save ??= Math.random() < 0.5; if (m.save && a.mode !== 1) { const d = go(a.truck.x, a.truck.z, 1.8); inp.aim = Math.atan2(a.x - a.truck.x, a.z - a.truck.z); if (d < 3) inp.punch = true; return inp; }
  } else m.save = undefined;
  if (a.mode !== 1 && m.grudge <= 0) {
    const far = f => Math.hypot(f.x - a.x, f.z - a.z), up = foes.filter(f => f.mode !== 3 && !f.shield && far(f) < 22).sort((p, q) => far(p) - far(q));
    const f = up.find(f => f.mode === 1);
    if (!f && up[0] && Math.random() < dt * 0.7) { // unprovoked
      inp.aim = Math.atan2(a.x - up[0].x, a.z - up[0].z); m.grudge = 5 + Math.random() * 4;
      if (far(up[0]) < 3.2) inp.punch = true; else if (ITEMS[a.held]) inp.throw = true;
      return inp;
    }
    if (f) {
      const d = go(f.x, f.z, 1.5); inp.aim = Math.atan2(a.x - f.x, a.z - f.z);
      if (d < 3.2) { inp.punch = true; m.grudge = 6 + Math.random() * 4; } else if (d > 6 && ITEMS[a.held]) { inp.throw = true; m.grudge = 5 + Math.random() * 4; }
      return inp;
    }
  }
  if (a.holed) return inp;
  const b = a.ball;
  if (a.mode === 1) {
    const dx = m.to.x - b.x, dz = m.to.z - b.z, d = Math.hypot(dx, dz);
    const p = Math.min(0.97, Math.max(0.03, (Math.sqrt(2 * 3 * (d + (m.to.pipe ? 2 : 0))) + 0.6 - 1.2) / SHOT));
    inp.aim = Math.atan2(-dx, -dz) + m.err;
    inp.swing = !(a.chargeT > 2.3 && Math.abs(a.power - p) < 0.04); // second pass on the meter, so you have time to stop it
    return inp;
  }
  if (b.rest && go(b.x, b.z, 1.6) <= 1.7 && (m.t += dt) > 0.8) { m.t = 0; m.to = nextTarget(b.x, b.z); m.err = (Math.random() - 0.5) * 0.12; inp.swing = true; inp.aim = Math.atan2(b.x - m.to.x, b.z - m.to.z); }
  return inp;
}
