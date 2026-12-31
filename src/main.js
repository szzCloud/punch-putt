import * as THREE from 'three';
import { initWorld, loadMap, setShadows } from './world.js';
import { ink, inkW } from './gfx.js';
import { SUMMONS, TOW, RUSH, makeSquad, warmUp } from './powers.js';
import { model } from './models.js';
import { Golfer, LOOKS, HATS, itemMesh, ballMesh, label, puffs } from './characters.js';
import { makeActor, stepActor, botInput, knock, canSwing, steer, throwPath, THROW_MIN, THROW_MAX, THROW_TAP, ITEMS, POWERS, PULLS, BOX_BACK, PUNCH_RANGE, PUNCH_CD } from './sim.js';
import { MAPS, map, useMap, height, nextTarget, moving, toFlag, boxTaken, rowDone, COPS } from './course.js';
import { hostRoom, joinRoom, cleanCode, VERSION, MAX } from './net.js';
import { unlock, play } from './audio.js';
import { draw as drawDeal, makeDeal } from './bribe.js';
import { profile, setName, record, gotBack, keep, copyOf, friends, totals, clean, parText, backup, restore, canSave } from './profile.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search);
const store = { get(k) { try { return localStorage.getItem('pp-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('pp-' + k, v); } catch {} } };
const BOT = 1000, ROUND = 420, LAST_CALL = 90, now = () => performance.now() / 1000;
const isTouch = matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
document.body.classList.toggle('touch', isTouch);

// ---------- Scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
initWorld(scene);
let world, scale = Math.min(devicePixelRatio || 1, isTouch ? 1.6 : 2);
const resize = () => { renderer.setPixelRatio(scale); renderer.setSize(innerWidth, innerHeight, false); renderer.getDrawingBufferSize(ink.value); inkW.value = Math.max(1.6, 2.5 * Math.min(ink.value.x, ink.value.y) / 720); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 74 : 60; cam.updateProjectionMatrix(); };
addEventListener('resize', resize);
const arrow = (() => { const s = new THREE.Shape(); s.moveTo(-0.13, 0); s.lineTo(-0.13, 0.8); s.lineTo(-0.34, 0.8); s.lineTo(0, 1.2); s.lineTo(0.34, 0.8); s.lineTo(0.13, 0.8); s.lineTo(0.13, 0); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 })); })(); scene.add(arrow);
const marker = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); marker.rotation.x = Math.PI; scene.add(marker);

// ---------- Game state ----------
let net = null, me = 0, phase = 'menu', players = new Map(), t0 = 0, endAt = 0, rows = [], solo = false, bots = new Map(), results = null;
let pulls = [], tows = 0; // leaders who have been dragged back this round, and by how many tow trucks
let mine = null, tally = null; // my golfer's simulation, and what to write on my score sheet afterwards
let yaw = 0, pitch = 0.36, hurtT = 0, splatT = 0;
const T = () => now() - t0;
const locals = () => { const l = []; if (mine) l.push([players.get(me), mine]); for (const [id, a] of bots) l.push([players.get(id), a]); return l.filter(x => x[0]); };
const actorOf = id => id === me ? mine : bots.get(id) || null;
const r2 = v => Math.round(v * 100) / 100;
const pack = a => [a.x, a.y, a.z, Math.atan2(Math.sin(a.yaw), Math.cos(a.yaw)), a.mode, a.power, a.punchN, a.throwN, a.ball.x, a.ball.y, a.ball.z, a.strokes, a.holed, a.shield > 0 ? 1 : 0].map(r2);
const F = ['x', 'y', 'z', 'yaw', 'mode', 'power', 'punchN', 'throwN', 'bx', 'by', 'bz', 'strokes', 'holed', 'shield'];
const unpack = s => { const o = {}; F.forEach((k, i) => o[k] = s[i]); return o; };
const okState = s => Array.isArray(s) && s.length === F.length && s.every(v => typeof v === 'number' && Math.abs(v) < 1000);
const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1000;

function makeView(p) {
  const v = new Golfer(p.name, p.look, p.hat, p.id === me); scene.add(v.root);
  const b = ballMesh(LOOKS[p.look].shirt); scene.add(b); p.view = v; p.ballM = b;
}
const dropView = p => { if (p.view) { p.view.dispose(); p.ballM.removeFromParent(); p.view = null; } };
function setRoster(list) {
  const ids = new Set(list.map(p => p.id));
  for (const [id, p] of players) if (!ids.has(id)) { dropView(p); players.delete(id); }
  for (const n of list) {
    let p = players.get(n.id); const d = { id: n.id | 0, name: String(n.name).slice(0, 14) || 'Golfer', look: Math.abs(n.look | 0) % LOOKS.length, hat: Math.abs(n.hat | 0) % HATS.length, slot: n.slot | 0, wins: n.wins | 0, pid: String(n.pid || '').slice(0, 16) };
    if (!p) players.set(d.id, p = { buf: [], s: null }); const fresh = p.pid !== d.pid; Object.assign(p, d); if (!p.view) makeView(p); if (fresh && p.pid && p.id !== me) { const s = copyOf(p.pid); if (s && !solo) send({ t: 'copy', by: me, to: p.id, s }); } // I may be holding a friend's scores
    if (!p.s) p.s = unpack(pack(makeActor(p.slot)));
  }
  drawLobby(); drawBoard();
}
const roster = () => [...players.values()].map(({ id, name, look, hat, slot, wins, pid }) => ({ id, name, look, hat, slot, wins, pid }));
const myCard = () => ({ t: 'card', by: me, pid: profile.id, s: profile.s });
function showCard(m) { const p = players.get(m.by); if (!p || p.pid !== m.pid) return; const s = clean(m.s); p.sheet = s; p.card = totals(s); if (p.id !== me) keep(m.pid, s); drawLobby(); }
const isBot = id => id >= BOT;
const freeLook = want => { const worn = new Set([...players.values()].map(p => p.look)); return [want, 0, 1, 2, 3, 4, 5].find(i => !worn.has(i)) ?? want; };
// AI players live on the host's computer. Everyone else sees them as ordinary players.
function setBots(n) {
  if (!net?.host || phase === 'play') return;
  let have = [...players.keys()].filter(isBot);
  while (have.length > n) { const id = have.pop(); bots.delete(id); setRoster(roster().filter(p => p.id !== id)); }
  for (let i = 0; have.length < n && i < 2; i++) { const id = BOT + i; if (players.has(id) || players.size >= MAX) continue; have.push(id); setRoster([...roster(), { id, name: ['Bunty (AI)', 'Pinky (AI)'][i], look: freeLook((look0 + 2 + i) % LOOKS.length), hat: (hat0 + 1 + i) % HATS.length, slot: freeSlot(), wins: 0 }]); }
  net.all({ t: 'roster', players: roster() }); drawLobby();
}
const freeSlot = () => { const u = new Set([...players.values()].map(p => p.slot)); for (let i = 0; i < MAX; i++) if (!u.has(i)) return i; return 0; };

// ---------- Maps ----------
let mapI = 0;
function chooseMap(i) {
  i = Math.abs(i | 0) % MAPS.length; if (world && map.index === i) { mapI = i; return drawMaps(); }
  mapI = i; useMap(i); world = loadMap(scene); for (const p of players.values()) if (phase === 'lobby') p.s = unpack(pack(makeActor(p.slot))); drawMaps();
}
function hostMap(i) { if (!net?.host || phase === 'play') return; chooseMap(i); net.all({ t: 'map', i: mapI }); store.set('map', mapI); }

// ---------- Rounds ----------
function begin(T0, left) {
  phase = 'play'; t0 = now() - T0; endAt = now() + left; results = null; yaw = 0; pitch = isTouch ? 0.42 : 0.36; splatT = 0; lastCount = 9; goBall = false; aimTo = null; wasReady = true; shots.splice(0).forEach(s => s.m.removeFromParent()); squad.clear(); for (const o of [boxTaken, rowDone]) for (const k in o) delete o[k];
  for (const p of players.values()) { p.buf = []; p.s = unpack(pack(makeActor(p.slot))); p.doneAt = 0; }
  mine = makeActor(players.get(me).slot); bots.clear(); if (net.host) for (const [id, p] of players) if (isBot(id)) bots.set(id, makeActor(p.slot));
  if (!warm.has(mine.look = players.get(me).look)) { warm.add(mine.look); warmUp(mine.look, scene, renderer, cam); }
  pulls = []; tows = 0; tally = { hits: 0, falls: 0, deals: 0 }; $('feed').replaceChildren(); show(null); $('c').focus();
}
function hostStart() { if (!net.host) return; net.all({ t: 'start', i: mapI }); begin(-3.2, ROUND + 3.2); }
function finish(list) {
  phase = 'results'; results = list; const par = map.par, at = list.findIndex(r => r.id === me); $('saved').textContent = '';
  if (tally && at >= 0) { const r = list[at], best = record({ map: mapI, strokes: r.strokes | 0, par, holed: !!r.holed, place: at + 1, of: list.length, friends: list.some(o => o.id !== me && !isBot(o.id)), ...tally }), t = totals(profile.s); tally = null; if (!solo) send(myCard()); $('saved').textContent = `${best ? `New best on ${map.name}! ` : ''}Saved to your profile: ${t.rounds} ${t.rounds === 1 ? 'round' : 'rounds'}${t.done ? `, ${parText(t.vsPar)} on average` : ''}.`; } document.exitPointerLock?.();
  $('winT').textContent = list[0]?.holed ? (list[0].id === me ? 'You win!' : list[0].name + ' wins!') : 'Nobody made it to the flag';
  $('rows').replaceChildren(...list.map((r, i) => li(LOOKS[r.look | 0]?.shirt, `${i + 1}. ${r.name}`, r.holed ? `${r.strokes} ${r.strokes === 1 ? 'putt' : 'putts'} (${parText(r.strokes - par)})` : 'Didn’t finish')));
  $('again').hidden = $('maps2').hidden = !net.host; $('wait2').hidden = net.host; show('results'); if (net.host) hostMap((mapI + 1) % MAPS.length);
}
function hostTick() {
  if (!net?.host || phase !== 'play') return;
  for (const p of players.values()) if (p.s.holed && !p.doneAt) { p.doneAt = T(); if (!isBot(p.id) && endAt - now() > LAST_CALL) { endAt = now() + LAST_CALL; net.all({ t: 'left', s: LAST_CALL }); feed(`${p.name} is in! ${LAST_CALL} seconds left.`); } }
  const all = [...players.values()], done = all.every(p => isBot(p.id) || p.doneAt && T() - p.doneAt > 2.5);
  if (!done && now() < endAt) return;
  const list = all.map(p => ({ id: p.id, name: p.name, look: p.look, strokes: p.s.strokes, holed: p.s.holed, at: p.doneAt })).sort((a, b) => b.holed - a.holed || a.strokes - b.strokes || a.at - b.at);
  if (list[0]?.holed) players.get(list[0].id).wins++;
  net.all({ t: 'roster', players: roster() }); net.all({ t: 'results', list }); setRoster(roster()); finish(list);
}

// ---------- Messages ----------
// Is someone running away with it? Everyone else's middle position is where they get dragged back to.
const LEAD = 30;
function runaway() {
  const l = [...players.values()].filter(p => !p.s.holed).map(p => ({ id: p.id, d: toFlag(p.s.bx, p.s.bz), s: p.s })).filter(p => p.d < 900).sort((a, b) => a.d - b.d); if (l.length < 2) return null;
  const r = l.slice(1).map(p => p.d), D = (r[(r.length - 1) >> 1] + r[r.length >> 1]) / 2, L = l[0]; return D - L.d < LEAD || L.d < 14 || pulls.length >= 3 || pulls[pulls.length - 1] === L.id || squad.pulling() ? null : { ...L, D };
}
// Someone used a tow truck or rush hour. The host picks the target, so two people can't do it at once.
function pullBack(by, kind) {
  const L = PULLS.includes(kind) && phase === 'play' && players.has(by) && runaway(); if (!L || L.id === by) { if (actorOf(by)) noPull(by); else net.send(by, { t: 'nopull' }); return; }
  if (kind === 'tow' && ++tows > 2) kind = 'rush'; // two tow trucks a round
  const a = Math.random() * 6.28, m = { t: 'summon', by, kind, id: `${by}.p${sumN++}`, to: L.id, x: r2(L.s.bx + Math.sin(a) * 36), z: r2(L.s.bz + Math.cos(a) * 36), yaw: r2(a + Math.PI - 6.3), D: r2(L.D), bx: r2(L.s.bx), bz: r2(L.s.bz) }; net.all(m); apply(m);
}
function noPull(id) { const a = actorOf(id); if (!a) return; if (!a.held) { a.held = 'taxi'; a.uses = 1; } if (id === me) feed('Nobody’s far enough ahead now, so here’s a taxi.'); }
const RIDE = { hook: n => `The tow truck is hooking up ${n}’s ball!`, haul: n => `${n}’s ball is being towed!`, saved: n => `${n} punched the driver and saved the ball!`, gone: () => 'The tow truck left empty.', swept: n => `${n} got swept up by rush hour!`, drop: n => `${n}’s ball is back with the crowd.`, dodged: n => `${n} dodged rush hour!`, alone: n => `Rush hour took ${n} but left the ball.` };
function fromClient(id, m) {
  const p = players.get(id);
  if (m.t === 'join') {
    if (p) return;
    if (m.v !== VERSION) { net.send(id, { t: 'no', why: 'Your copy of the game is a different version from the host’s. Get the same file or link they’re using.' }); return; }
    if (players.size >= MAX) { const b = [...players.keys()].filter(isBot).pop(); if (b) { bots.delete(b); setRoster(roster().filter(x => x.id !== b)); } } // a friend takes an AI player's place
    if (players.size >= MAX) { net.send(id, { t: 'no', why: 'That room is full. It holds 6 players.' }); return; }
    const look = freeLook(Math.abs(m.look | 0) % LOOKS.length); // everyone gets their own colours
    setRoster([...roster(), { id, name: String(m.name || 'Golfer'), look, hat: m.hat, slot: freeSlot(), wins: 0, pid: String(m.pid || '') }]);
    net.send(id, { t: 'welcome', id, i: mapI, phase, T: T(), left: endAt - now(), players: roster() }); if (phase === 'results') net.send(id, { t: 'results', list: results });
    net.all({ t: 'roster', players: roster() }, id); net.send(id, myCard()); for (const o of players.values()) if (o.sheet && o.id !== id && o.id !== me) net.send(id, { t: 'card', by: o.id, pid: o.pid, s: o.sheet }); feed(`${players.get(id).name} joined.`); return;
  }
  if (!p) return;
  if (m.t === 's' && okState(m.s)) { p.buf.push({ at: now(), s: unpack(m.s) }); net.all({ t: 's', id, s: m.s }, id); }
  else if (m.t === 'pull') pullBack(id, m.kind);
  else if (m.t === 'card') { m.by = id; showCard(m); net.all(m, id); }
  else if (m.t === 'copy') { if (m.to === me) returned(m.s); else if (players.has(m.to)) net.send(m.to, m); }
  else if (m.t === 'throw' || m.t === 'fx' || m.t === 'hit' || m.t === 'summon') { m.by = id; if (relay(m)) net.all(m, id); }
}
function relay(m) { // host checks, then applies here
  if (m.t === 'hit') {
    const by = players.get(m.by), to = players.get(m.to); if (!by || !to || by === to || !num(m.dx) || !num(m.dz)) return false;
    const punch = m.kind === 'punch'; if (!punch && !Object.hasOwn(ITEMS, m.kind) && !Object.hasOwn(SUMMONS, m.kind)) return false;
    if (now() - (by.lastHit || -9) < (punch ? PUNCH_CD * 0.7 : 0.1)) return false;
    if (punch && Math.hypot(by.s.x - to.s.x, by.s.z - to.s.z) > 7) return false; by.lastHit = now();
  }
  if (m.t === 'summon') { const by = players.get(m.by); if (!by || PULLS.includes(m.kind) || now() - (by.lastCall || -9) < 0.3) return false; by.lastCall = now(); }
  apply(m); return true;
}
function returned(s) { const n = gotBack(s); if (n <= 0) return; if (!$('name').value) $('name').value = profile.s.name; send(myCard()); $('back').textContent = `Your scores are back: ${totals(profile.s).rounds} rounds, thanks to your friends’ copies.`; $('back').hidden = false; }
function fromHost(m) {
  if (m.t === 'no') { const w = String(m.why); leave(); return fail(w); }
  if (m.t === 'welcome') { me = m.id; $('err').hidden = true; chooseMap(m.i); setRoster(m.players); send(myCard()); if (m.phase === 'play') begin(m.T, m.left); else { phase = 'lobby'; show('lobby'); drawLobby(); } return; }
  if (m.t === 'nopull') return noPull(me);
  if (m.t === 'card') return showCard(m);
  if (m.t === 'copy') return returned(m.s); // the host only passes on copies meant for me
  if (m.t === 'roster') return setRoster(m.players);
  if (m.t === 'map') return chooseMap(m.i);
  if (m.t === 'start') { chooseMap(m.i); return begin(-3.2, ROUND + 3.2); }
  if (m.t === 'left') { endAt = now() + m.s; return feed(`Someone’s in! ${m.s} seconds left.`); }
  if (m.t === 'results') return finish(m.list);
  if (m.t === 's') { const p = players.get(m.id); if (p && okState(m.s)) p.buf.push({ at: now(), s: unpack(m.s) }); return; }
  apply(m);
}
const send = m => { if (!net) return; if (m.t === 'card' || m.t === 'copy') { if (m.t === 'card') showCard(m); if (!net.host) net.send(0, m); else if (m.t === 'card') net.all(m); else net.send(m.to, m); return; } if (net.host) { if (m.t === 'hit' || m.t === 'summon' ? relay(m) : (apply(m), true)) net.all(m); } else { net.send(0, m); if (m.t !== 'hit') apply(m); } };

const RIDES = { car: 'a car', taxi: 'a taxi', van: 'a van', icecream: 'an ice cream van', bus: 'a bus', rickshaw: 'a rickshaw', scooter: 'a scooter', minecart: 'a mine cart', hearse: 'a hearse', rover: 'a moon rover', saucer: 'a flying saucer', train: 'the train', doubledecker: 'a double-decker', victoria: 'a horse carriage', handcart: 'a handcart', mixer: 'a cement mixer', cow: 'a cow in no hurry' }, FOLK = { crab: 'got pinched by a crab', ghost: 'got spooked by a ghost', asteroid: 'got bonked by an asteroid', pigeon: 'got pecked by a pigeon', gull: 'got mugged by a seagull', dabbawala: 'crashed into a dabbawala', cow: 'bumped into a cow' };
const FX = { dunk: n => `${n} fell in ${({ slime: 'the slime', void: 'a black hole', soap: 'the soapy water', mud: 'a pothole' })[map.ponds[0]?.kind] || (map.deep ? 'the sea' : 'the water')}.`, car: (n, k) => `${n} got hit by ${RIDES[k] || 'traffic'}.`, walker: (n, k) => `${n} ${FOLK[k] || 'fell over'}.`, crush: n => `${n} got squashed.`, cop: (n, k) => `${COPS[k] || 'The police'} seized ${n}’s ball!`, paid: (n, k) => `${n} came to an understanding with ${COPS[k] || 'the police'}.`, ball: n => `${n} ${map.id === 'csmt' ? 'ran out of time' : 'met the wrecking ball'}.`, pipe: n => `${n} found the shortcut!`, spin: n => `${n} got swept off their feet.`, holed: n => `${n} is in the hole!`, water: n => `${n}’s ball went for a swim. +1`, oob: n => `${n}’s ball left the course. +1` };
function apply(m) {
  const by = players.get(m.by); if (!by || phase !== 'play') return;
  if (m.t === 'fx' && m.n === 'box') { const b = map.boxes[m.k | 0]; if (b) { boxTaken[b.i] = T() + BOX_BACK; burst(b.x, 1.3, b.z, ['#ffb300', '#ff5a9e', '#29b6f6'][b.i % 3], 9); play('box', dist(b)); } return; }
  if (m.t === 'summon' && PULLS.includes(m.kind)) { const to = players.get(m.to); if (!to || ![m.x, m.z, m.yaw, m.D, m.bx, m.bz].every(num)) return; pulls.push(m.to); squad.add({ ...m, id: String(m.id) }, !!actorOf(m.to), 0); if (m.to === me) buzz([80, 60, 80]); play(m.kind === 'tow' ? 'siren' : 'horn'); return feed(`${by.name} ${m.kind === 'tow' ? 'called a tow truck on' : 'sent rush hour after'} ${m.to === me ? 'you' : to.name}!`); }
  if (m.t === 'fx' && Object.hasOwn(RIDE, m.n)) { const s = squad.find(String(m.k)); if (!s || s.to !== m.by) return; feed(RIDE[m.n](by.name)); if (m.n === 'hook' || m.n === 'haul') { s.phase = m.n; s.h = 0; play(m.n === 'hook' ? 'knock' : 'honk', dist(s)); } if (m.n === 'gone') { s.phase = 'leave'; s.h = 0; } if (m.n === 'saved') { s.phase = 'flee'; s.h = 0; pow(s.x, 3, s.z); play('pow', dist(s)); } if (m.n === 'swept') { play('pow', dist(s)); if (m.by === me) { buzz(90); if (tally) tally.falls++; } } return; }
  if (m.t === 'summon') { if (!Object.hasOwn(SUMMONS, m.kind) || ![m.x, m.z, m.yaw].every(num) || squad.list.length > 14) return; squad.add({ ...m, id: String(m.id) }, !!actorOf(m.by), by.look); burst(m.x, 1, m.z, '#ffffff', 10); play({ dog: 'bark', taxi: 'honk' }[m.kind] || 'whistle', dist(m)); return feed(`${by.name} ${{ dog: 'called a street dog', taxi: 'called a taxi', helper: 'called a helper' }[m.kind]}!`); }
  if (m.t === 'fx') { if (Object.hasOwn(FX, m.n)) { feed(FX[m.n](by.name, String(m.k ?? ''))); if (m.n === 'holed') play('holed'); if (m.n === 'cop') play('siren', dist(by.s)); if (m.n === 'dunk') { play('splash', dist(by.s)); burst(by.s.x, 0, by.s.z, '#d9f8ff', 22); } } return; }
  if (m.t === 'throw') { if (ITEMS[m.kind] && [m.x, m.y, m.z, m.vx, m.vy, m.vz].every(num)) launch(m); return; }
  if (m.t !== 'hit') return;
  const to = players.get(m.to), a = actorOf(m.to), item = ITEMS[m.kind], pal = SUMMONS[m.kind]; if (!to) return; if (pal && m.id) squad.end(String(m.id));
  const wasPutting = to.s.mode === 1 || to.s.mode === 2;
  if (a) {
    if (a.shield > 0 || a.dunk || (a.stun > 0 && (!item || item.down))) return;
    if (item && !item.down) { if (m.to === me) { splatT = 3.2; splat(); } }
    else knock(a, m.dx, m.dz, (item || pal)?.force || 11, pal ? pal.up : 7);
    if (m.to === me) { hurtT = 0.35; buzz(60); if (tally && (!item || item.down)) tally.falls++; }
  }
  if (m.by === me && tally && !(to.s.shield || to.s.mode === 3 && !a)) tally.hits++;
  pow(to.s.x, to.s.y + 2.2, to.s.z, m.kind); play(m.kind === 'tomato' ? 'splat' : 'pow', dist(to.s));
  const how = m.kind === 'punch' ? 'punched' : m.kind === 'tomato' ? 'tomatoed' : `hit`;
  if (pal) { if (m.kind === 'dog') play('bark', dist(to.s)); return feed(`${by.name}’s ${{ dog: 'dog bit', taxi: 'taxi flattened', helper: 'helper punched' }[m.kind]} ${to.name}${wasPutting ? ' mid-putt!' : '.'}`); }
  feed(`${by.name} ${how} ${to.name}${item && item.down ? ` with a ${item.name.toLowerCase()}` : ''}${wasPutting ? ' mid-putt!' : '.'}`);
}

// ---------- Effects ----------
const squad = makeSquad(scene), warm = new Set(), shots = [], bits = [], bitG = new THREE.BoxGeometry(0.16, 0.16, 0.16);
const dist = s => mine ? Math.hypot(s.x - mine.x, s.z - mine.z) : 30;
function burst(x, y, z, color, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bitG, new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); scene.add(m); const a = Math.random() * 6.3, v = 2 + Math.random() * 5; bits.push({ m, vx: Math.cos(a) * v, vy: 3 + Math.random() * 6, vz: Math.sin(a) * v, life: 0.8 }); } }
function pow(x, y, z, kind) { const s = label(kind === 'tomato' ? 'SPLAT!' : ['POW!', 'DHISHOOM!', 'BONK!'][Math.random() * 3 | 0], kind === 'tomato' ? '#ff5a43' : '#ffe14d'); s.position.set(x, y, z); s.scale.multiplyScalar(1.5); s.material.depthTest = false; scene.add(s); bits.push({ m: s, vx: 0, vy: 3.5, vz: 0, life: 0.9, text: true }); burst(x, y - 0.6, z, kind === 'tomato' ? '#ff3426' : '#ffd43b', 10); }
function launch(m) { const o = itemMesh(m.kind); o.position.set(m.x, m.y, m.z); scene.add(o); shots.push({ m: o, kind: m.kind, by: m.by, vx: m.vx, vy: m.vy, vz: m.vz, life: 3, own: !!actorOf(m.by) }); play('throw', Math.hypot(m.x - (mine?.x || 0), m.z - (mine?.z || 0))); }
function splat() {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 60'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice'); s.style.cssText = 'width:100%;height:100%';
  for (let i = 0; i < 15; i++) { const x = 8 + Math.random() * 84, y = 4 + Math.random() * 46, r = 4 + Math.random() * 8; for (const [dy, rr, c] of [[0, r, '#e8291c'], [r * 0.9, r * 0.45, '#e8291c'], [-r * 0.2, r * 0.45, '#ff6a4d']]) { const e = document.createElementNS(NS, 'ellipse'); e.setAttribute('cx', x); e.setAttribute('cy', y + dy); e.setAttribute('rx', rr); e.setAttribute('ry', rr * 0.9); e.setAttribute('fill', c); s.append(e); } }
  $('splat').replaceChildren(s);
}
function stepFx(dt) {
  squad.step(dt, now(), players, (s, p) => send({ t: 'hit', by: s.by, to: p.id, kind: s.kind, id: s.id, dx: r2(p.s.x - s.x + Math.sin(s.yaw)), dz: r2(p.s.z - s.z + Math.cos(s.yaw)) }), actorOf, (s, n) => send({ t: 'fx', by: s.to, n, k: s.id }));
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], it = ITEMS[s.kind], p = s.m.position; s.life -= dt; let gone = s.life <= 0;
    s.vy -= it.g * dt; p.x += s.vx * dt; p.y += s.vy * dt; p.z += s.vz * dt; s.m.rotation.x += dt * 13; s.m.rotation.z += dt * 7;
    if (s.own && !gone) for (const o of players.values()) {
      if (o.id === s.by || o.s.shield || p.y < o.s.y - 0.2 || p.y > o.s.y + 3 || Math.hypot(p.x - o.s.x, p.z - o.s.z) > it.r) continue;
      send({ t: 'hit', by: s.by, to: o.id, kind: s.kind, dx: r2(s.vx), dz: r2(s.vz) }); gone = true; break;
    }
    if (!gone && p.y < height(p.x, p.z) + 0.1) { gone = true; burst(p.x, p.y + 0.2, p.z, s.kind === 'tomato' ? '#ff3426' : '#e9d3a4', 5); play(s.kind === 'tomato' ? 'splat' : 'bounce', dist(p) + 6); }
    if (gone) { s.m.removeFromParent(); shots.splice(i, 1); }
  }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (!b.text) b.vy -= 18 * dt; else b.vy *= 0.94; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.life <= 0) { b.m.removeFromParent(); b.m.material.map?.dispose(); b.m.material.dispose(); bits.splice(i, 1); } }
}

// ---------- My actions ----------
function nearest(a, id, range, cone, dirYaw) {
  let best = null, bd = range; const fx = -Math.sin(dirYaw), fz = -Math.cos(dirYaw);
  for (const o of players.values()) { if (o.id === id) continue; const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz); if (d < bd && (d < 0.01 || (dx * fx + dz * fz) / d > cone)) { best = o; bd = d; } }
  return best;
}
const onEv = (p, a, inp) => (n, data) => {
  const d = dist(a);
  if (n === 'punch') { const o = nearest(a, p.id, 5, 0.35, inp.aim), k = a.truck; if (k && Math.hypot(k.x - a.x, k.z - a.z) < 5.5) a.yaw = Math.atan2(k.x - a.x, k.z - a.z); else if (o) a.yaw = Math.atan2(o.s.x - a.x, o.s.z - a.z); else if (!isTouch || Math.hypot(a.vx, a.vz) < 1) a.yaw = inp.aim + Math.PI; }
  else if (n === 'lunge') play('punch', d);
  else if (n === 'miss') play('miss', d);
  else if (n === 'strike' && a.truck && Math.hypot(a.truck.x - a.x, a.truck.z - a.z) < 3.6 && Math.cos(Math.atan2(a.truck.x - a.x, a.truck.z - a.z) - a.yaw) > 0.35) { a.landed = true; const k = a.truck; a.truck = null; if (k.phase === 'hook') a.tow = false; send({ t: 'fx', by: p.id, n: 'saved', k: k.id }); }
  else if (n === 'strike') { const o = nearest(a, p.id, PUNCH_RANGE, 0.55, a.yaw + Math.PI); if (o && Math.abs(o.s.y - a.y) < 1.2) a.landed = true, send({ t: 'hit', by: p.id, to: o.id, kind: 'punch', dx: r2(o.s.x - a.x), dz: r2(o.s.z - a.z) }); }
  else if (n === 'box') { const L = runaway(); a.chase = !!L && L.id !== p.id && toFlag(a.ball.x, a.ball.z) - L.d > LEAD; const all = [...players.values()], mineD = toFlag(a.ball.x, a.ball.z); a.rank = all.length > 1 ? all.filter(o => o.id !== p.id && (o.s.holed || toFlag(o.s.bx, o.s.bz) < mineD)).length / (all.length - 1) : 0.5; if (p.id === me) { buzz(15); rowDone[map.boxes[data].row] = true; } send({ t: 'fx', by: p.id, n: 'box', k: data }); }
  else if (n === 'summon' && PULLS.includes(data)) { if (net.host) pullBack(p.id, data); else net.send(0, { t: 'pull', kind: data }); }
  else if (n === 'summon') {
    const o = nearest(a, p.id, 60, 0.7, inp.aim) || nearest(a, p.id, 90, -2, inp.aim), fx = -Math.sin(inp.aim), fz = -Math.cos(inp.aim), back = data === 'taxi' ? -9 : 1.6, w = o && data !== 'taxi' ? Math.atan2(o.s.x - a.x, o.s.z - a.z) : Math.atan2(fx, fz);
    send({ t: 'summon', by: p.id, kind: data, id: `${p.id}.${sumN++}`, to: o ? o.id : -1, x: r2(a.x + fx * back + (data === 'taxi' ? -fz * 2.2 : 0)), z: r2(a.z + fz * back + (data === 'taxi' ? fx * 2.2 : 0)), yaw: r2(w) });
  }
  else if (n === 'throw') {
    let aim = inp.aim, d = inp.dist || THROW_TAP; if (a.bot) { const o = nearest(a, p.id, 28, 0.8, aim); if (o) { aim = Math.atan2(a.x - o.s.x, a.z - o.s.z) + (Math.random() - 0.5) * 0.22; d = Math.hypot(o.s.x - a.x, o.s.z - a.z) * (0.88 + Math.random() * 0.24); } } // AI players throw at where you are, a bit wide
    a.yaw = aim + Math.PI; const q = throwPath(a, data, aim, d); send({ t: 'throw', by: p.id, kind: data, ...Object.fromEntries(['x', 'y', 'z', 'vx', 'vy', 'vz'].map(k => [k, r2(q[k])])) });
  } else if (['car', 'spin', 'crush', 'ball', 'walker'].includes(n)) { play(n === 'crush' ? 'thud' : 'pow', d); pow(a.x, a.y + 2.2, a.z); if (p.id === me) { hurtT = 0.4; buzz(70); } send({ t: 'fx', by: p.id, n, k: data }); }
  else if (n === 'cop' || n === 'paid') { if (p.id === me) { buzz(n === 'cop' ? 90 : 20); if (n === 'paid') { play('box'); if (tally) tally.deals++; } } send({ t: 'fx', by: p.id, n, k: data }); }
  else if (FX[n]) { if (n === 'water') play('splash', d); if (n === 'pipe') play('pipe', d); send({ t: 'fx', by: p.id, n }); }
  else if (['shot', 'whoosh', 'bounce', 'knock', 'jump', 'bump'].includes(n)) play(n, d);
  else if (n === 'ramp') { play('jump', d); if (p.id === me) buzz(12); }
};
let sumN = 0; const buzz = ms => { try { if (isTouch) navigator.vibrate?.(ms); } catch {} };
let pull, goBall = false, goNote = { stuck: 0, side: 1, dodge: 0, tries: 0 }, aimTo = null, wasReady = false, lookT = 9;
const turn = (to, k) => { yaw += Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)) * k; };
const keys = {}, edge = { jump: 0, punch: 0, throw: 0, hold: 0 }, stick = { x: 0, y: 0 }; let mouseHold = false, touchHold = false, noLock = false;
function myInput(dt) {
  yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * (mine.mode === 1 ? 0.9 : 2.2);
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, frozen = T() < 0;
  const i = { mx: frozen ? 0 : -Math.sin(yaw) * f + Math.cos(yaw) * s, mz: frozen ? 0 : -Math.cos(yaw) * f - Math.sin(yaw) * s, jump: edge.jump && !frozen, punch: edge.punch && !frozen, throw: edge.throw && !frozen, swing: (mouseHold || touchHold || keys.KeyE) && !frozen, aim: yaw };
  if (lob && (!ITEMS[mine.held] || mine.stun > 0 || mine.mode === 3 || mine.deal)) lob = null; if (lob) { lookT = 0; aimTo = null; } i.dist = throwD;
  i.hold = edge.hold || mouseHold || touchHold || keys.KeyE || keys.Space;
  if (pull !== undefined) i.pull = pull;
  const b = mine.ball, busy = f || s; lookT += dt;
  if (busy || mine.holed || frozen) goBall = false;
  if (goBall) { if (steer(mine, goNote, i, b.x, b.z, 1.5, dt, 1) <= 1.5 && b.rest) goBall = false; if (lookT > 0.6) turn(Math.atan2(mine.x - b.x, mine.z - b.z), Math.min(1, dt * 3)); }
  if (isTouch) { // the camera helps out, so one thumb can do most of the work
    if (stick.x && lookT > 0.5) yaw -= stick.x * dt * 1.7;
    const ready = canSwing(mine); if (ready && !wasReady) { const t = nextTarget(b.x, b.z); aimTo = Math.atan2(b.x - t.x, b.z - t.z); } if (!ready && mine.mode !== 1) aimTo = null; wasReady = ready || mine.mode === 1;
    if (aimTo !== null && !busy) { turn(aimTo, Math.min(1, dt * 6)); i.aim = yaw; if (Math.abs(Math.sin((aimTo - yaw) / 2)) < 0.01) aimTo = null; }
  }
  edge.jump = edge.punch = edge.throw = edge.hold = 0; return i;
}
// Aiming a throw: hold, move to aim, let go. Anything that isn't thrown is used straight away.
let lob = null, throwD = THROW_TAP;
function holdPower(x = 0, y = 0) { if (!mine?.held || mine.rollT > 0) return false; if (!ITEMS[mine.held]) { edge.throw = 1; return false; } if (mine.stun > 0 || mine.deal) return false; lob = { x, y, y0: y, d: THROW_TAP, slid: false }; return true; }
function letGo(cancel) { if (!lob) return; const l = lob; lob = null; if (cancel || l.slid && l.d < THROW_MIN + 0.5 && isTouch) return; throwD = l.d; edge.throw = 1; }
const typing = e => e.target.tagName === 'INPUT';
addEventListener('keydown', e => { if (typing(e) || phase !== 'play') return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (e.code === 'Space') edge.jump = 1; if (e.code === 'KeyF') edge.punch = 1; if (e.code === 'KeyQ') holdPower(); });
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyQ') letGo(); });
const release = () => { for (const k in keys) keys[k] = false; mouseHold = touchHold = false; lob = null; pull = undefined; stick.x = stick.y = 0; }; addEventListener('blur', release);
const cv = $('c'), locked = () => document.pointerLockElement === cv;
const lock = () => { if (isTouch || noLock || !cv.requestPointerLock) return; try { const r = cv.requestPointerLock(); r?.catch?.(e => { if (e.name !== 'SecurityError' && e.name !== 'NotSupportedError') return; noLock = true; }); } catch { noLock = true; } };
cv.addEventListener('mousedown', e => { unlock(); if (phase !== 'play' || isTouch) return; e.preventDefault(); if (!locked() && !noLock) return lock(); if (e.button === 2) holdPower(); else if (e.button === 0) { if (canSwing(mine)) mouseHold = true; else if (mine.deal) mouseHold = !!(edge.hold = 1); else edge.punch = 1; } });
addEventListener('mouseup', e => { if (e.button === 0) mouseHold = false; if (e.button === 2) letGo(); });
addEventListener('mousemove', e => { if (phase !== 'play' || isTouch || !(locked() || noLock)) return; if (lob) { lob.d = Math.min(THROW_MAX, Math.max(THROW_MIN, lob.d - e.movementY * 0.05)); look(e.movementX, 0, 0.0018); } else look(e.movementX, e.movementY, 0.0026); });
cv.addEventListener('contextmenu', e => e.preventDefault());
function look(dx, dy, k) { lookT = 0; aimTo = null; yaw -= dx * k * (mine?.mode === 1 ? 0.5 : 1); pitch = Math.min(1.1, Math.max(0.05, pitch + dy * k * 0.8)); }
// Touch: left thumb moves (the stick appears where you press), dragging the right side looks around.
let mv = null, lk = null; const knob = $('stick').firstElementChild, stickAt = (x, y) => { $('stick').style.left = x - 60 + 'px'; $('stick').style.top = y - 60 + 'px'; $('stick').style.bottom = 'auto'; };
cv.addEventListener('touchstart', e => { unlock(); e.preventDefault(); if (phase !== 'play') return; for (const t of e.changedTouches) if (t.clientX < innerWidth * 0.5 && !mv) { mv = { id: t.identifier, x: t.clientX, y: t.clientY }; stickAt(t.clientX, t.clientY); $('stick').classList.add('on'); } else if (!lk) lk = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: false });
cv.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (mv?.id === t.identifier) { let x = (t.clientX - mv.x) / 46, y = (t.clientY - mv.y) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < 0.15) x = y = 0; stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 34}px,${y * 34}px)`; } else if (lk?.id === t.identifier) { look(t.clientX - lk.x, t.clientY - lk.y, 0.0065); lk.x = t.clientX; lk.y = t.clientY; } } }, { passive: false });
const tEnd = e => { for (const t of e.changedTouches) { if (mv?.id === t.identifier) { mv = null; stick.x = stick.y = 0; knob.style.transform = ''; $('stick').classList.remove('on'); $('stick').removeAttribute('style'); } if (lk?.id === t.identifier) lk = null; } }; cv.addEventListener('touchend', tEnd); cv.addEventListener('touchcancel', tEnd);
for (const [id, k] of [['tPunch', 'punch'], ['tJump', 'jump']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); unlock(); edge[k] = 1; });
{ const b = $('tThrow'); // slide for distance, sideways to aim, let go to throw
  b.addEventListener('pointerdown', e => { e.preventDefault(); unlock(); if (holdPower(e.clientX, e.clientY)) b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', e => { if (!lob) return; const p = Math.min(1, Math.max(0, Math.abs(e.clientY - lob.y0) - 8) / 120); if (p > 0.02 || Math.abs(e.clientX - lob.x) > 6 && !lob.slid) lob.slid = true; if (lob.slid) { lob.d = p > 0.02 || lob.up ? THROW_MIN + (THROW_MAX - THROW_MIN) * p : THROW_TAP; if (p > 0.02) lob.up = true; look(e.clientX - lob.x, 0, 0.0055); lob.x = e.clientX; } });
  b.addEventListener('pointerup', () => letGo()); b.addEventListener('pointercancel', () => letGo(true)); }
$('arrow').addEventListener('pointerdown', e => { e.preventDefault(); if (mine && !mine.holed) goBall = true; });
// The big button putts at your ball (slide up for power, sideways to aim, let go to hit) and punches everywhere else.
{ const b = $('tMain'); let x = 0, y = 0;
  b.addEventListener('pointerdown', e => { e.preventDefault(); unlock(); if (mine?.deal) { b.setPointerCapture(e.pointerId); edge.hold = 1; touchHold = true; pull = undefined; return; } if (!mine || !canSwing(mine)) { edge.punch = 1; return; } b.setPointerCapture(e.pointerId); touchHold = true; pull = 0; x = e.clientX; y = e.clientY; aimTo = null; });
  b.addEventListener('pointermove', e => { if (!touchHold || pull === undefined) return; const p = Math.min(1, Math.max(0, Math.abs(e.clientY - y) - 8) / 120); if ((p > 0.98) !== (pull > 0.98)) buzz(12); pull = p; look(e.clientX - x, 0, 0.0055); x = e.clientX; });
  b.addEventListener('pointerup', () => { touchHold = false; }); b.addEventListener('pointercancel', () => { pull = 0; touchHold = false; }); }
// The bribe panel itself works as the button too
$('deal').addEventListener('pointerdown', e => { e.preventDefault(); unlock(); edge.hold = 1; touchHold = true; pull = undefined; $('deal').setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) $('deal').addEventListener(n, () => { touchHold = false; });
function goFull() { if (!isTouch) return; try { const r = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); r?.then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => {})).catch?.(() => {}); } catch {} }
let wake = null; const keepAwake = async () => { try { if (isTouch && !document.hidden) wake = await navigator.wakeLock?.request('screen'); } catch {} }; document.addEventListener('visibilitychange', () => { if (net) keepAwake(); });

// ---------- Frame ----------
function remoteState(p, dt) {
  const b = p.buf, at = now() - 0.12; while (b.length > 2 && b[1].at <= at) b.shift(); if (!b.length) return;
  const A = b[0], B = b[1] || A, k = B === A ? 1 : Math.min(1, Math.max(0, (at - A.at) / (B.at - A.at || 1))), s = p.s, near = k < 0.5 ? A.s : B.s;
  const mix = (x, y, jump) => Math.abs(y - x) > jump ? (k < 0.5 ? x : y) : x + (y - x) * k;
  for (const f of ['x', 'y', 'z']) { s[f] = mix(A.s[f], B.s[f], 6); s['b' + f] = mix(A.s['b' + f], B.s['b' + f], 6); }
  s.yaw = A.s.yaw + Math.atan2(Math.sin(B.s.yaw - A.s.yaw), Math.cos(B.s.yaw - A.s.yaw)) * k; s.power = mix(A.s.power, B.s.power, 9);
  for (const f of ['mode', 'punchN', 'throwN', 'strokes', 'holed', 'shield']) s[f] = near[f];
}
let last = now(), lastCount = 9, shadows = true, slow = 0, frames = 0; const honked = new Set();
const camF = new THREE.Vector3(0, -99, 0), dust = puffs(scene); const camP = new THREE.Vector3(), camL = new THREE.Vector3(), v3 = new THREE.Vector3();
function frame() {
  const t = now(), raw = t - last, dt = Math.min(0.1, raw); last = t; step(dt); render(dt);
  // Drop resolution if this computer is struggling.
  if (phase === 'play' && raw < 0.2) { slow += raw; if (++frames === 90) { if (slow / 90 > 0.036) { if (shadows && isTouch) setShadows(shadows = false); else if (scale > 0.75) { scale = Math.max(0.75, scale * 0.8); resize(); } } slow = frames = 0; } }
}
function step(dt) {
  if (phase !== 'play' || !mine) return;
  const TT = T(), inps = new Map([[me, myInput(dt)]]);
  for (const [id, a] of bots) inps.set(id, TT < 0 ? { mx: 0, mz: 0, aim: 0 } : botInput(a, [...players.values()].filter(p => p.id !== id).map(p => p.s), dt));
  const n = Math.max(1, Math.ceil(dt * 60));
  for (const [p, a] of locals()) { const i = inps.get(p.id), ev = onEv(p, a, i); for (let k = 0; k < n; k++) { stepActor(a, i, dt / n, TT, ev); i.jump = i.punch = i.throw = false; } Object.assign(p.s, unpack(pack(a)), { x: a.x, y: a.y, z: a.z, bx: a.ball.x, by: a.ball.y, bz: a.ball.z, yaw: a.yaw }); }
  for (const p of players.values()) if (!actorOf(p.id)) remoteState(p, dt);
  stepFx(dt); hostTick();
}
// Dots along the throw and a ring where it lands
const lobG = new THREE.Group(), lobM = new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }), lobR = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 28), new THREE.MeshBasicMaterial({ color: '#ff2f4f', depthTest: false, transparent: true, side: THREE.DoubleSide })), lobW = new THREE.Mesh(new THREE.RingGeometry(0.62, 1.3, 28), lobM), dots = Array.from({ length: 13 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lobM)); lobR.rotation.x = -Math.PI / 2; lobW.position.z = -0.01; lobR.add(lobW); lobG.add(lobR, ...dots); lobW.renderOrder = 8; for (const o of lobG.children) o.renderOrder = 9; scene.add(lobG);
let lobK = 0;
function drawLob(time) {
  lobG.visible = phase === 'play' && !!lob && !!mine && !!ITEMS[mine.held]; if (!lobG.visible) return; const it = ITEMS[mine.held], q = throwPath(mine, mine.held, yaw, lob.d);
  dots.forEach((o, i) => { const t = q.t * ((i + time * 2.5 % 1) / 13); o.scale.setScalar(0.7 + Math.hypot(q.vx, q.vz) * t * 0.09); o.visible = t > q.t * 0.12; o.position.set(q.x + q.vx * t, q.y + q.vy * t - it.g * t * t / 2, q.z + q.vz * t); }); const x = q.x + q.vx * q.t, z = q.z + q.vz * q.t; lobR.position.set(x, height(x, z) + 0.12, z); lobR.scale.setScalar(0.85 + lob.d * 0.022 + Math.sin(time * 9) * 0.08);
}
let lobbyA = 0;
function render(dt) {
  const time = now(), TT = phase === 'play' || phase === 'results' ? T() : time, focus = mine && phase !== 'menu' ? mine : { x: 0, y: 0, z: -4 };
  const playing0 = phase === 'play', mv = world.update(TT, time, focus); dust.update(dt);
  if (phase === 'play') for (const o of mv.traffic) { const dx = focus.x - o.x, dz = focus.z - o.z; if (honked.has(o.id) || Math.abs(dx) > 34 || Math.abs(dz) > 16 || dx * o.vx + dz * o.vz < 0) continue; honked.add(o.id); if (honked.size > 60) honked.clear(); play({ train: 'horn', icecream: 'bell', scooter: 'bell', victoria: 'bell', cow: 'moo', handcart: 'bell', doubledecker: 'horn' }[o.kind] || 'honk', Math.abs(dz) + 8); }
  for (const p of players.values()) if (p.view) { p.view.update(p.s, dt, time, playing0 ? (x, y, z, k) => dust.add(x, y, z, k) : null); if (p.view.winding && !p.wound) play('windup', dist(p.s)); p.wound = p.view.winding; p.view.tag.visible = p.id !== me || phase !== 'play'; p.ballM.position.set(p.s.bx, p.s.by + 0.2, p.s.bz); p.ballM.rotation.x -= dt * 4; p.ballM.visible = phase !== 'lobby'; }
  for (const s of squad.list) if (s.ball && players.get(s.to)?.ballM) players.get(s.to).ballM.position.set(s.ball.x, s.ball.y + 0.2, s.ball.z);
  drawLob(time);
  const playing = phase === 'play' && mine; arrow.visible = marker.visible = false;
  if (playing) {
    hurtT = Math.max(0, hurtT - dt); splatT = Math.max(0, splatT - dt); $('splat').style.opacity = splatT > 0 ? 0.94 : 0;
    const b = mine.ball, ready = canSwing(mine) || mine.mode === 1;
    if (ready) { arrow.visible = true; arrow.position.set(b.x, height(b.x, b.z) + 0.06, b.z); arrow.rotation.y = yaw; arrow.scale.set(1.3, 1, mine.mode === 1 ? 1 + mine.power * 4 : 1.6); arrow.material.color.setHSL(mine.mode === 1 ? 0.36 - mine.power * 0.36 : 0.13, 1, mine.mode === 1 ? 0.55 : 0.85); }
    else if (!mine.holed) { marker.visible = true; marker.position.set(b.x, b.y + 1.6 + Math.sin(time * 6) * 0.2, b.z); marker.rotation.y = time * 2; }
    const D = isTouch ? 7.4 : 6.6, j = Math.hypot(mine.x - camF.x, mine.z - camF.z) > 5 || camF.y < -50 ? 1 : 1 - Math.exp(-13 * dt); // the camera glides after you
    camF.x += (mine.x - camF.x) * j; camF.z += (mine.z - camF.z) * j; camF.y += (mine.y - camF.y) * (j === 1 ? 1 : 1 - Math.exp(-8 * dt)); const tx = camF.x, ty = camF.y + 2.1, tz = camF.z;
    lobK += ((lob ? 1 : 0) - lobK) * (1 - Math.exp(-9 * dt)); const pt = Math.min(1.1, pitch + lobK * Math.max(0, 0.62 - pitch)); // look down a little while aiming a throw
    camL.set(tx, ty, tz); v3.set(tx + Math.sin(yaw) * Math.cos(pt) * D + Math.cos(yaw) * 1.15, ty + Math.sin(pt) * D, tz + Math.cos(yaw) * Math.cos(pt) * D - Math.sin(yaw) * 1.15);
    v3.y = Math.max(v3.y, height(v3.x, v3.z) + 0.5); camP.copy(v3); if (hurtT > 0) { camP.x += (Math.random() - 0.5) * hurtT; camP.y += (Math.random() - 0.5) * hurtT; }
    camL.x += Math.cos(yaw) * 1.15; camL.z -= Math.sin(yaw) * 1.15; cam.position.copy(camP); cam.lookAt(camL); hud();
  } else if (phase === 'lobby') { lobbyA = Math.sin(time * 0.25) * 0.22; const o = innerWidth > 800 ? 3.2 : 0; cam.position.set(o + Math.sin(lobbyA) * 11, 2.8, -7.5); cam.lookAt(o, 1.5, 1.7); }
  else { const a = time * 0.05 + 0.5, B = map.bounds, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2; cam.position.set(cx + Math.sin(a) * (B.x1 - B.x0) * 0.6, 24, cz + Math.cos(a) * (B.z1 - B.z0) * 0.45); cam.lookAt(cx, 0, cz); }
  renderer.render(scene, cam);
}
const dealC = $('dealC'), dealG = dealC.getContext('2d'); dealC.width = 720; dealC.height = 380; dealG.scale(2, 2);
const setT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
function hud() {
  const TT = T(), left = Math.max(0, endAt - now()), b = mine.ball, d = Math.hypot(b.x - mine.x, b.z - mine.z);
  setT($('clock'), `${left / 60 | 0}:${String(left % 60 | 0).padStart(2, '0')}`); setT($('strokes'), mine.strokes + (mine.strokes === 1 ? ' putt' : ' putts'));
  const c = Math.ceil(-TT); if (c !== lastCount) { lastCount = c; if (c > 0 && c < 4) play('beep'); if (c === 0) play('go'); }
  setT($('mid'), TT < 0 ? String(Math.min(3, c)) : TT < 1 ? 'GO!' : '');
  setT($('hint'), !isTouch && !noLock && !locked() ? 'Click the game to look around with your mouse' : lob ? (isTouch ? lob.slid && lob.d < THROW_MIN + 0.5 ? 'Let go to keep it' : 'Slide up to throw further, sideways to aim' : 'Move the mouse to aim, let go to throw') : mine.mode === 1 ? (isTouch ? (mine.power < 0.05 ? 'Slide up for power, sideways to aim' : 'Let go to hit') : 'Let go to hit') : mine.mode === 3 || mine.stun > 0 || mine.mode === 6 ? '' : mine.tow || mine.carry ? '' : mine.cop >= 0 ? `${COPS[mine.cop]} has your ball. Go and have a word.` : mine.holed ? 'You’re in! Go and ruin everyone else’s putts.' : canSwing(mine) ? (isTouch ? 'Press Putt and slide up' : 'Hold click to putt') : !mine.held && map.boxes.some(o => rowDone[o.row] && Math.hypot(o.x - mine.x, o.z - mine.z) < 2) ? 'One power per checkpoint. Try the next one!' : goBall ? '' : b.rest ? (isTouch ? 'Tap the arrow to run to your ball' : 'Run to your ball') : 'Chase your ball');
  $('power').hidden = mine.mode !== 1 && mine.mode !== 2; $('power').firstElementChild.style.transform = `scaleX(${mine.power})`;
  { const D = mine.deal; $('deal').hidden = !D; if (D) { setT($('dealT'), COPS[mine.cop] + ': ' + D.title); setT($('dealH'), D.how); drawDeal(dealG, D, now()); while (D.events.length) play(D.events.shift() === 'yes' ? 'coin' : 'nope'); } }
  { const s = squad.list.find(s => s.to === me && (s.phase || s.folk)), left = s && (s.kind === 'tow' ? s.phase === 'come' ? '' : ` ${Math.max(1, Math.ceil(TOW.hook - s.h))}` : ''), w = !s ? '' : s.kind === 'tow' ? s.phase === 'come' ? 'Tow truck! Get to your ball and punch the driver' : s.phase === 'hook' ? 'Punch the driver!' + left : s.phase === 'haul' ? 'Your ball is being towed back' : '' : s.got ? 'Carried off by rush hour!' : s.i >= s.P?.length - 1 ? '' : s.t < RUSH.wait ? 'Rush hour is coming! Putt clear or get out of the way' : 'Get out of the way!'; $('warn').hidden = !w; $('feed').classList.toggle('low', !!w); setT($('warn'), w);
    if (s && s.kind === 'tow' && (s.phase === 'come' || s.phase === 'hook') && now() > (s.beep || 0)) { s.beep = now() + 1.1; play('siren', Math.min(24, dist(s))); } }
  const g = mine.holed || mine.deal ? null : mine.cop >= 0 ? [b.x, b.z, 'Police'] : d > 3 ? [b.x, b.z, 'Your ball'] : [map.cup.x, map.cup.z, 'Flag']; $('arrow').hidden = !g;
  if (g) { const dx = g[0] - mine.x, dz = g[1] - mine.z; $('arrow').firstElementChild.style.transform = `rotate(${yaw - Math.atan2(-dx, -dz)}rad)`; setT($('arrow').lastElementChild, `${g[2]} ${Math.round(Math.hypot(dx, dz))} m`); }
  if (isTouch) { const at = canSwing(mine) || mine.mode === 1 || mine.mode === 2; setT($('tMain'), mine.deal ? mine.deal.button : at ? 'Putt' : 'Punch'); $('tMain').classList.toggle('putt', at || !!mine.deal); $('tPunch').hidden = !at; }
  { const rolling = mine.rollT > 0, keys = Object.keys(POWERS), kind = rolling ? keys[(now() * 14 | 0) % keys.length] : mine.held, src = kind ? icons[kind] : '', name = kind ? (ITEMS[kind] || SUMMONS[kind]).name : ''; // the slot spins before it settles
    for (const e of [$('tThrow'), $('ammo')]) { const im = e.querySelector('img'); if (e.dataset.k !== kind) { e.dataset.k = kind; im.hidden = !kind; if (kind) im.src = src; } setT(e.querySelector('b'), kind && !rolling && mine.uses > 1 ? '×' + mine.uses : ''); e.classList.toggle('has', !!kind && !rolling); } setT($('ammo').querySelector('span'), rolling ? '' : name); $('tThrow').disabled = !kind || rolling; }
}

// Little pictures of each power, taken with the game's own models
const icons = {};
function makeIcons() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 50), S = 128, L = new THREE.DirectionalLight('#fff', 2.2); s.background = new THREE.Color('#fff6dc'); L.position.set(2, 4, 5); s.add(L, new THREE.HemisphereLight('#fff', '#ffe9cc', 2)); renderer.setPixelRatio(1); renderer.setSize(S, S, false); ink.value.set(S, S); inkW.value = 2.2;
  const pic = document.createElement('canvas'); pic.width = pic.height = S; for (const k in POWERS) {
    let m, r = [0.3, 0.5, 0], d = 3.4, y = 0; if (ITEMS[k]) { m = itemMesh(k); if (k === 'chappal') r = [-0.35, 0.35, 0.6]; } else if (k === 'helper') { const g = new Golfer('', 0, 1, false); m = g.root; g.tag.visible = g.bubble.visible = false; const st = { x: 0, y: 0, z: 0, yaw: 0, mode: 5, power: 0, punchN: 0, throwN: 0 }; g.update({ ...st, mode: 0 }, 0.016, 0); st.punchN = 1; for (let i = 0; i < 48; i++) g.update(st, 0.016, i / 60); r = [0, 0.75, 0]; d = 8.6; y = -1.35; } else { m = model(k === 'rush' ? 'commuter1' : k, null, 0); r = [0.12, -0.65, 0]; d = k === 'dog' ? 5.4 : 9.6; y = k === 'dog' ? -0.85 : -1.05; }
    const h = new THREE.Group(); m.position.set(k === 'dog' ? -0.25 : k === 'helper' ? -0.62 : 0, y, 0); h.add(m); h.rotation.set(...r); s.add(h); c.position.set(0, 0, d); renderer.render(s, c); pic.getContext('2d').drawImage(renderer.domElement, 0, 0, S, S); icons[k] = pic.toDataURL('image/webp', 0.9); h.removeFromParent();
  }
}

// ---------- Panels ----------
function li(color, text, right) { const l = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'), b = document.createElement('b'); i.style.background = color || '#ccc'; s.textContent = text; b.textContent = right ?? ''; l.append(i, s, b); return l; }
const chip = i => { const m = MAPS[i], b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); s.textContent = m.name; b.title = m.blurb; c.width = 150; c.height = 96; const g = c.getContext('2d'), X0 = Math.min(...m.lanes.map(l => l.x0)) - 5, X1 = Math.max(...m.lanes.map(l => l.x1)) + 5, Z0 = Math.min(...m.lanes.map(l => l.z0)) - 5, k = Math.min(150 / (9 - Z0), 96 / (X1 - X0)); g.fillStyle = m.deep ? '#2fb4e8' : m.ground[1]; g.fillRect(0, 0, 150, 96); g.translate((150 - (9 - Z0) * k) / 2 + 5 * k, (96 - (X1 - X0) * k) / 2 - X0 * k); g.scale(k, k); // drawn sideways: tee on the left
  for (const r of m.roads || []) { g.fillStyle = '#55506b'; g.fillRect(-r.at - r.half, -99, r.half * 2, 300); } g.lineWidth = 3; g.strokeStyle = '#28183c'; for (const l of m.lanes) g.strokeRect(-l.z1, l.x0, l.z1 - l.z0, l.x1 - l.x0); m.lanes.forEach((l, n) => { g.fillStyle = m.lane[n % m.lane.length]; g.fillRect(-l.z1, l.x0, l.z1 - l.z0, l.x1 - l.x0); }); for (const p of m.ponds || []) { g.fillStyle = { slime: '#7be04a', void: '#120b33', mud: '#a98f6d', soap: '#bfeaf5' }[p.kind] || '#38bdf2'; g.beginPath(); g.ellipse(-p.z, p.x, p.rz, p.rx, 0, 0, 7); g.fill(); } g.fillStyle = '#ff2f6d'; g.beginPath(); g.arc(-m.cup.z, m.cup.x, 3, 0, 7); g.fill(); b.append(c, s); b.onclick = () => hostMap(i); return b; };
for (const id of ['maps', 'maps2']) $(id).append(...MAPS.map((_, i) => chip(i)));
function drawMaps() { for (const id of ['maps', 'maps2']) [...$(id).children].forEach((b, i) => { b.setAttribute('aria-pressed', i === mapI); b.disabled = !net?.host; }); $('mapT').textContent = `${MAPS[mapI].name}: ${MAPS[mapI].blurb}`; $('mapT2').textContent = `Next up: ${MAPS[mapI].name}`; }
function drawBoard() { if (phase !== 'play') return; $('board').replaceChildren(...[...players.values()].sort((a, b) => a.slot - b.slot).map(p => li(LOOKS[p.look].shirt, p.id === me ? 'You' : p.name, p.s.holed ? `In, ${p.s.strokes}` : p.s.strokes))); }
setInterval(drawBoard, 300);
function drawLobby() {
  if (!net) return; $('plate').textContent = net.code || ''; $('plate').hidden = $('copy').hidden = solo; $('lobbyT').textContent = solo ? 'Play against AI' : net.host ? 'Your room is open' : 'You’re in the room'; $('start').hidden = !net.host; $('wait').hidden = net.host; $('ai').hidden = !net.host;
  const nb = [...players.keys()].filter(isBot).length; [...$('aiN').children].forEach((b, i) => b.setAttribute('aria-pressed', i === nb));
  $('roster').replaceChildren(...[...players.values()].sort((a, b) => a.slot - b.slot).map(p => li(LOOKS[p.look].shirt, p.name + (p.id === me ? ' (you)' : ''), p.card?.rounds ? `${p.card.wins} ${p.card.wins === 1 ? 'win' : 'wins'}${p.card.done ? ` · ${parText(p.card.vsPar)}` : ''}` : p.wins ? `${p.wins} ${p.wins === 1 ? 'win' : 'wins'}` : '')));
}
function feed(t) { const p = document.createElement('p'); p.textContent = t; $('feed').append(p); while ($('feed').children.length > 5) $('feed').firstChild.remove(); setTimeout(() => { p.style.opacity = 0; setTimeout(() => p.remove(), 500); }, 4500); }
function show(id) { if (id) drawMaps(); for (const n of ['menu', 'lobby', 'results', 'profile']) $(n).hidden = n !== id; if (id !== null) $('deal').hidden = true; if (id !== 'lobby') $('back').hidden = true; $('hud').hidden = id !== null; $('touch').hidden = id !== null || !isTouch; $('menuBtn').hidden = id !== null; if (id) release(); drawBoard(); }
function fail(m) { $('err').textContent = m; $('err').hidden = false; busy(false); }
const busy = b => { for (const i of ['create', 'join', 'solo']) $(i).disabled = b; $('create').textContent = b === 'create' ? 'Opening…' : 'Create a room'; $('join').textContent = b === 'join' ? 'Joining…' : 'Join room'; };
function leave() { net?.close(); net = null; for (const p of players.values()) dropView(p); players.clear(); shots.splice(0).forEach(s => s.m.removeFromParent()); mine = null; bots.clear(); solo = false; me = 0; phase = 'menu'; document.exitPointerLock?.(); busy(false); show('menu'); }

let look0 = +(store.get('look') ?? Math.random() * 6 | 0) % 6, hat0 = +(store.get('hat') ?? Math.random() * 6 | 0) % 6;
$('name').value = store.get('name') || profile.s.name || '';
const pick = (box, n, cur, set, cap) => { for (let i = 0; i < n; i++) { const b = document.createElement('button'); cap(b, i); b.setAttribute('aria-pressed', i === cur); b.onclick = () => { set(i); [...$(box).children].forEach((c, k) => c.setAttribute('aria-pressed', k === i)); }; $(box).append(b); } };
pick('looks', LOOKS.length, look0, i => { look0 = i; store.set('look', i); }, (b, i) => { b.style.background = `linear-gradient(${LOOKS[i].shirt} 55%,${LOOKS[i].shorts} 55%)`; b.setAttribute('aria-label', LOOKS[i].name); b.title = LOOKS[i].name; });
pick('hats', HATS.length, hat0, i => { hat0 = i; store.set('hat', i); }, (b, i) => { b.textContent = HATS[i]; });
const myName = () => { const n = $('name').value.trim().slice(0, 14) || 'Golfer ' + (Math.random() * 90 + 10 | 0); store.set('name', $('name').value.trim()); setName(n); return n; };
$('create').onclick = () => { unlock(); $('err').hidden = true; busy('create'); keepAwake(); const n = myName();
  hostRoom({ onOpen(r) { net = r; me = 0; phase = 'lobby'; setRoster([{ id: 0, name: n, look: look0, hat: hat0, slot: 2, wins: 0, pid: profile.id }]); showCard(myCard()); show('lobby'); busy(false); }, onError: fail, onMessage: fromClient,
    onLeave(id) { const p = players.get(id); if (!p) return; feed(`${p.name} left.`); setRoster(roster().filter(x => x.id !== id)); net.all({ t: 'roster', players: roster() }); } }); };
$('join').onclick = () => { unlock(); $('err').hidden = true; const code = cleanCode($('code').value); if (code.length !== 5) return fail('Room codes are 5 characters. Ask your host for theirs.'); busy('join'); goFull(); keepAwake(); const n = myName();
  net = joinRoom(code, { onOpen() { net.send(0, { t: 'join', v: VERSION, name: n, look: look0, hat: hat0, pid: profile.id }); }, onError(m) { net = null; fail(m); }, onMessage: fromHost, onLost(m) { leave(); fail(m); } }); };
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); });
$('solo').onclick = () => { unlock(); $('err').hidden = true; solo = true; me = 0; net = { host: true, code: '', all() {}, send() {}, close() {} }; phase = 'lobby'; setRoster([{ id: 0, name: myName(), look: look0, hat: hat0, slot: 2, wins: 0, pid: profile.id }]); showCard(myCard()); setBots(2); show('lobby'); };
$('start').onclick = $('again').onclick = () => { unlock(); goFull(); hostStart(); lock(); };
[...$('aiN').children].forEach((b, i) => { b.onclick = () => setBots(i); });
$('leave').onclick = $('leave2').onclick = $('menuBtn').onclick = leave;
$('copy').onclick = async () => { const web = /^https?:/.test(location.protocol), text = web ? `Join my Punch Putt room: ${location.href.split('#')[0]}#${net.code}` : `Join my Punch Putt room. Open the game and enter the code ${net.code}`; let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; const r = document.createRange(); r.selectNodeContents($('plate')); getSelection().removeAllRanges(); getSelection().addRange(r); } $('copy').textContent = ok ? 'Copied' : 'Select the code above to copy it'; setTimeout(() => { $('copy').textContent = 'Copy invite'; }, 1800); };
if (isTouch) { $('keys').replaceChildren(...[['Left thumb', 'Run. Or tap the arrow to run to your ball.'], ['Right side', 'Drag to look around'], ['Putt', 'Press, slide up for power and sideways to aim, let go. Slide back to cancel.'], ['Punch', 'Slow to wind up, and you stumble if you miss. Time it.'], ['? boxes', 'Run through one for slippers, a helper, a dog or a taxi. You get one per row each round. Then tap its picture to use it. Far behind? You might get a tow truck or rush hour to drag the leader back'], ['Throwing', 'Press the slipper, slide up for distance and sideways to aim, let go. Aim ahead of people who are running.'], ['Police', 'If your ball rolls into their circle, go over and win a little bribe game to get it back']].flatMap(([a, b]) => { const x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; return [x, y]; })); }
// ---------- Profile ----------
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
function drawProfile() {
  const s = profile.s, t = totals(s); $('pName').textContent = s.name || 'New golfer'; $('pCode').textContent = profile.code; $('pNote').hidden = canSave;
  $('pStats').replaceChildren(...[[t.rounds, 'rounds'], [t.wins, 'wins against friends'], [t.aiWins, 'wins against AI'], [parText(t.vsPar), 'average against par'], [t.avg ? t.avg.toFixed(1) : '–', 'putts a round'], [t.hits, 'people knocked over'], [t.falls, 'times knocked over'], [t.deals, 'police paid off']].map(([a, b]) => { const d = el('div'); d.append(el('b', a), el('span', b)); return d; }));
  const log = s.log.slice(-10).reverse(); $('pLog').replaceChildren(...log.map(r => { const m = MAPS[r[1]], l = el('li'), v = r[2] ? r[2] - m.par : null; l.append(el('span', m.name), el('small', `${r[3]} of ${r[4]}`), el('b', v === null ? 'Not in' : parText(v), v === null ? 'out' : v <= 0 ? 'good' : 'bad')); return l; })); $('pLogT').hidden = !log.length;
  const best = MAPS.filter(m => s.best[m.id]); $('pBest').replaceChildren(...best.map(m => { const l = el('li'); l.append(el('span', m.name), el('b', `${s.best[m.id]} putts`)); return l; })); $('pBestT').hidden = !best.length;
  const F = friends().map(f => ({ n: f.name || 'Golfer', t: totals(f) })); if (F.length) F.push({ n: (s.name || 'You') + ' (you)', t }); F.sort((a, b) => b.t.wins - a.t.wins || (a.t.vsPar ?? 99) - (b.t.vsPar ?? 99)); $('pFriends').replaceChildren(...F.map((f, i) => { const l = el('li'); l.append(el('span', `${i + 1}. ${f.n}`), el('small', `${f.t.wins} ${f.t.wins === 1 ? 'win' : 'wins'}`), el('b', parText(f.t.vsPar))); return l; })); $('pFriendsT').hidden = !F.length; $('pEmpty').hidden = t.rounds > 0;
}
$('prof').onclick = () => { setName($('name').value.trim()); $('pMsg').textContent = ''; $('pIn').value = ''; drawProfile(); show('profile'); };
$('pBack').onclick = () => show('menu');
const copyTo = (b, label, text) => async () => { let ok = true; try { await navigator.clipboard.writeText(text()); } catch { ok = false; } $(b).textContent = ok ? 'Copied' : 'Couldn’t copy'; if (!ok) { $('pIn').value = text(); $('pMsg').textContent = 'Copying is blocked here, so it’s in the box below. Select it and copy.'; } setTimeout(() => { $(b).textContent = label; }, 1800); };
$('pCopy').onclick = copyTo('pCopy', 'Copy code', () => profile.code); $('pBackup').onclick = copyTo('pBackup', 'Copy full backup', backup);
let sure = ''; $('pUse').onclick = () => {
  const v = $('pIn').value.trim(); if (!v) return; const before = totals(profile.s).rounds;
  if (before && sure !== v && !v.includes('PUNCH1.') && v.toUpperCase().replace(/[^A-Z0-9]/g, '') !== profile.code.replace('-', '')) { sure = v; $('pMsg').textContent = `This replaces the profile on this device, which has ${before} ${before === 1 ? 'round' : 'rounds'}. Copy its code first if you want it back later, then press again.`; return; }
  sure = ''; const r = restore(v); $('pMsg').textContent = { bad: 'That isn’t a profile code. Codes are 8 letters and numbers, like K7QM-2XHD.', same: 'That’s already the profile on this device.', full: 'Done. Your scores are here.', code: 'Done, this device uses that code now. Your old scores come back when you’re next in a room with a friend you’ve played with. To bring them right away, paste a full backup from your other phone.' }[r];
  if (r === 'full' || r === 'code') { $('name').value = profile.s.name; store.set('name', profile.s.name); $('pIn').value = ''; } drawProfile();
};
const fromLink = cleanCode(location.hash.slice(1)); if (fromLink.length === 5) $('code').value = fromLink;

setInterval(() => { if (!net || solo) return; if (phase === 'play' && mine) { const s = pack(mine); if (net.host) { net.all({ t: 's', id: me, s }); for (const [id, a] of bots) net.all({ t: 's', id, s: pack(a) }); } else net.send(0, { t: 's', s }); } }, 50);
setInterval(() => { if (net && !solo) { if (net.host) net.all({ t: 'k' }); else net.send(0, { t: 'k' }); hostTick(); } }, 1000);
addEventListener('pagehide', () => net?.close());
document.fonts.load('40px Lilita').catch(() => {}).then(() => { makeIcons(); resize(); chooseMap(+(store.get('map') || 0)); show('menu'); $('load').remove(); if (q.has('test')) window.__pp = { step, render, get mine() { return mine; }, squad, icons, height, fwd(on) { keys.KeyW = on; }, get lob() { return lob; }, get shots() { return shots; }, toFlag, get pulls() { return pulls; }, reset() { pulls = []; tows = 0; }, profile, record, makeDeal, get tally() { return tally; }, boxGone: i => boxTaken[i] > T(), give(k, n = 1) { mine.held = k; mine.uses = n; mine.rollT = 0; }, strip(kind) { for (const p of players.values()) dropView(p); players.clear(); show(null); phase = 'x'; $('hud').hidden = $('menuBtn').hidden = true; for (const g of window.__g || []) g.dispose(); // one golfer at eight moments of a move, seen from the side
    const G = window.__g = Array.from({ length: 8 }, (_, i) => { const g = new Golfer(kind + i, i % 6, 3, false), X = (i - 3.5) * 1.75, dt = 1 / 60, sp = kind === 'run' ? 8.5 : kind === 'walk' ? 2.5 : 0; scene.add(g.root); const s = { x: X, y: 0, z: -40, yaw: 0, mode: 0, power: 0, punchN: 0, throwN: 0 }; let n = sp ? 90 + i * (kind === 'run' ? 3 : 6) : 30; for (let t = 0; t < n; t++) { s.z += sp * dt; g.update(s, dt, t * dt); } if (kind === 'punch' || kind === 'miss') { s.punchN = 1; s.mode = 5; const at = kind === 'punch' ? [4, 10, 18, 30, 41, 45, 50, 62] : [40, 46, 52, 60, 68, 76, 84, 92]; for (let t = 0; t < at[i]; t++) { if (t > 53 && kind === 'miss') s.mode = 4; if (t > 53 && kind === 'punch') s.mode = 0; g.update(s, dt, 1 + t * dt); } } if (kind === 'jump') { let v = 8; for (let t = 0; t < i * 7 + 1; t++) { s.y = Math.max(0, s.y + v * dt); v -= 20 * dt; g.update(s, dt, 1 + t * dt); } } g.root.position.set(X, s.y, 0); g.root.rotation.y = 1.15; g.tag.visible = false; g.bubble.visible = false; return g; });
    cam.position.set(0, 1.8, 8.6); cam.lookAt(0, 1.5, 0); world.update(1, 1, { x: 0, z: 0 }); renderer.render(scene, cam); setTimeout(() => renderer.render(scene, cam), 500); }, lineup() { for (const p of players.values()) dropView(p); players.clear(); document.body.classList.add('x'); show(null); phase = 'x'; $('hud').hidden = $('menuBtn').hidden = true; const G = Array.from({ length: 6 }, (_, i) => { const g = new Golfer('P' + i, i, i, false); scene.add(g.root); const s = { x: (i - 2.5) * 1.5, y: 0, z: 0, yaw: i % 2 ? 0.5 : -0.4, mode: 0, power: 0.5, punchN: 0, throwN: 0 }; for (let k = 0; k < 30; k++) g.update(s, 0.016, k); if (i === 1) s.mode = 1; if (i === 3 || i === 4) s.punchN = 1; for (let k = 0; k < (i === 3 ? 11 : 24); k++) g.update(s, 0.016, 1); return g; }); cam.position.set(0, 1.9, 6.2); cam.lookAt(0, 1.6, 0); world.update(1, 1, { x: 0, z: 0 }); renderer.render(scene, cam); setTimeout(() => renderer.render(scene, cam), 700); }, get bot() { return bots.get(BOT); }, bots, players, keys, edge, scene, cam, setYaw(v) { yaw = v; }, setPitch(v) { pitch = v; }, get phase() { return phase; }, get map() { return map; }, chooseMap: i => hostMap(i), renderer, moving, set t0(v) { t0 = v; }, get t0() { return t0; }, get endAt() { return endAt; }, set endAt(v) { endAt = v; }, send, hold(v) { touchHold = v; } }; if (!q.has('noloop')) renderer.setAnimationLoop(frame); });
