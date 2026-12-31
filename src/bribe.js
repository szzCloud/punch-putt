// The mini games for getting your ball back from the police. Each one uses a single button that is held or tapped.
// makeDeal(n) gives the rules; draw() paints the scene on a 2D canvas.
const pick = l => l[Math.random() * l.length | 0], tri = t => 1 - Math.abs((t % 2) - 1), INK = '#1d1630';
const KINDS = {
  // Slide a note over while the inspector isn't looking.
  note: {
    title: 'Slip the note', how: 'Hold while he looks away', button: 'Hold',
    start(d) { d.st = 'away'; d.wait = 1.3; }, step(d, dt, hold) {
      if ((d.wait -= dt) <= 0) { d.st = { away: 'turn', turn: 'look', look: 'away' }[d.st]; d.wait = { away: 0.9 + Math.random() * 0.9, turn: 0.38, look: 0.7 + Math.random() * 0.6 }[d.st]; d.grace = 0.14; }
      if (d.st === 'look') { d.grace -= dt; if (hold && d.grace < 0) { d.p = Math.max(0, d.p - 0.35); d.oops(pick(['What’s in your hand?!', 'I saw that!', 'Is that… a coupon?'])); } }
      else if (hold) d.p += dt / 1.9; return d.p >= 1;
    },
  },
  // Offer the right amount three times.
  amount: {
    title: 'How much, boss?', how: 'Tap when the needle is on green', button: 'Tap',
    start(d) { d.n = 0; d.c = 0.5; d.w = 0.15; }, step(d, dt, hold) {
      d.x = tri(d.t * (0.75 + d.n * 0.18)); if (hold && !d.was) { const off = d.x - d.c; if (Math.abs(off) < d.w) { d.n++; d.good(['Hmm, go on…', 'Now we’re talking.', 'Pleasure doing business.'][d.n - 1]); d.c = 0.2 + Math.random() * 0.6; d.w -= 0.025; } else { d.n = Math.max(0, d.n - 1); d.oops(off < 0 ? pick(['That won’t buy a vada pav!', 'Are you joking?']) : pick(['Are you bribing me?! …Keep talking.', 'Too much! People will ask.'])); } }
      d.p = d.n / 3; return d.n >= 3;
    },
  },
  // Pour two glasses of cutting chai up to the line.
  chai: {
    title: 'Two cutting chai', how: 'Hold to pour. Let go at the line', button: 'Pour',
    start(d) { d.n = 0; d.fill = 0; d.v = 0; }, step(d, dt, hold) {
      d.v += ((hold ? 0.8 : 0) - d.v) * Math.min(1, dt * 14); d.fill += d.v * dt; if (d.fill > 0.97) { d.fill = 0; d.v = 0; d.oops(pick(['My trousers!', 'That’s a bath, not chai!'])); }
      else if (!hold && d.v < 0.05 && d.fill > 0.74) { d.n++; d.fill = 0; d.good(d.n < 2 ? 'One for me. One for sir.' : 'Aah. What ball?'); } d.p = (d.n + d.fill * 0.9) / 2; return d.n >= 2;
    },
  },
};
export const DEALS = Object.keys(KINDS);
export function makeDeal(i, kind = DEALS[(i + (Math.random() * DEALS.length | 0)) % DEALS.length]) {
  const K = KINDS[kind], d = { kind, title: K.title, how: K.how, button: K.button, t: 0, p: 0, say: '', sayT: 0, mood: 0, stop: 0, won: false, was: true, events: [],
    oops(s) { d.say = s; d.sayT = 1.6; d.mood = -1; d.stop = 0.7; d.events.push('no'); }, good(s) { d.say = s; d.sayT = 1.4; d.mood = 1; d.events.push('yes'); },
    // hold: is the button down. Returns true a moment after the game is won, so you can see the smile.
    step(dt, hold) {
      hold = !!hold; if (d.was === true && d.t === 0 && !hold) d.was = false; d.sayT = Math.max(0, d.sayT - dt); if (!d.sayT) d.mood = 0; if (d.won) return (d.won -= dt) <= 0;
      if (d.stop > 0) { d.stop -= dt; d.was = hold; return false; } d.t += dt; if (d.t < 0.25) { d.was = hold; return false; }
      if (K.step(d, dt, hold)) { d.p = 1; d.won = 0.7; d.mood = 1; d.sayT = 2; if (d.kind === 'note') { d.good('Note? What note?'); d.sayT = 2; } } d.was = hold; return false;
    } };
  K.start(d); return d;
}

const shape = (g, fill, fn, w = 4) => { g.beginPath(); fn(g); g.fillStyle = fill; g.fill(); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); } };
// An officer from the chest up. look: -1 to 1 turns the eyes and head. mood: -1 angry, 1 pleased.
function officer(g, x, y, k, look, mood, boss) {
  g.save(); g.translate(x, y); g.scale(k, k); const khaki = boss ? '#c9a35c' : '#d9b777', skin = boss ? '#a8693f' : '#c98a5b', hx = look * 7;
  shape(g, khaki, c => { c.moveTo(-62, 92); c.quadraticCurveTo(-62, 34, -20, 30); c.lineTo(20, 30); c.quadraticCurveTo(62, 34, 62, 92); }); shape(g, '#ffd02e', c => c.rect(-50, 42, 16, 7), 2.5); shape(g, '#ffd02e', c => c.rect(34, 42, 16, 7), 2.5); shape(g, '#7a4a2a', c => { c.moveTo(-4, 34); c.lineTo(4, 34); c.lineTo(6, 92); c.lineTo(-6, 92); }, 2.5);
  shape(g, skin, c => c.roundRect(-12, 14, 24, 22, 8), 3); shape(g, skin, c => c.ellipse(hx * 0.4 - 32, -8, 7, 10, 0, 0, 7), 3); shape(g, skin, c => c.ellipse(hx * 0.4 + 32, -8, 7, 10, 0, 0, 7), 3); shape(g, skin, c => c.roundRect(-32, -44, 64, 68, 28));
  shape(g, '#2f3a63', c => { c.moveTo(-36 + hx * 0.3, -30); c.quadraticCurveTo(-48, -66, 0, -68); c.quadraticCurveTo(48, -66, 36 + hx * 0.3, -30); c.closePath(); }); shape(g, INK, c => { c.moveTo(-30 + hx, -31); c.quadraticCurveTo(hx * 1.6, -14, 30 + hx, -31); c.closePath(); }, 2); shape(g, '#ffd02e', c => c.arc(hx * 1.2, -48, 7, 0, 7), 3);
  for (const s of [-1, 1]) { shape(g, '#fff', c => c.ellipse(hx + s * 12, -9, 12, 13, 0, 0, 7), 3.5); shape(g, INK, c => c.arc(hx + s * 12 + look * 6, -8 + (mood > 0 ? 1 : 0), 3.6, 0, 7), 0); if (mood) { g.lineWidth = 5; g.beginPath(); g.moveTo(hx + s * 22, mood < 0 ? -27 : -24); g.lineTo(hx + s * 3, mood < 0 ? -19 : -27); g.stroke(); } }
  shape(g, '#7c1f35', c => { if (mood < 0) c.ellipse(hx, 17, 9, 6, 0, 0, 7); else c.arc(hx, 12, mood > 0 ? 11 : 6, 0, Math.PI); }, 3); const m = mood > 0 ? 5 : 0;
  shape(g, '#241820', c => { c.moveTo(hx, 4); c.quadraticCurveTo(hx + 18, 0, hx + 30, 8 - m * 2); c.quadraticCurveTo(hx + 20, 16, hx, 11); c.quadraticCurveTo(hx - 20, 16, hx - 30, 8 - m * 2); c.quadraticCurveTo(hx - 18, 0, hx, 4); }, 0); shape(g, skin, c => c.ellipse(hx + look * 3, 0, 7, 6, 0, 0, 7), 3); g.restore();
}
const hand = (g, x, y, skin, flip = 1) => { g.save(); g.translate(x, y); g.scale(flip, 1); shape(g, skin, c => c.roundRect(-34, -8, 34, 17, 6)); shape(g, skin, c => c.roundRect(-6, -13, 27, 26, 10)); g.lineWidth = 3; for (const k of [-4, 4]) { g.beginPath(); g.moveTo(10, k); g.lineTo(20, k); g.stroke(); } g.restore(); };
const money = (g, x, y, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); shape(g, '#8fd694', c => c.roundRect(-25, -13, 50, 26, 4), 3.5); shape(g, '#d8f5c8', c => c.arc(0, 0, 8, 0, 7), 2); g.fillStyle = INK; g.font = '14px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₹', 0, 1); g.restore(); };
export function draw(g, d, time) { // 360 x 190
  g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; shape(g, '#ffe9b0', c => c.rect(0, 0, 360, 190), 0); g.fillStyle = '#ffdc85'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(180, 100); g.arc(180, 100, 300, i * 0.524 + time * 0.1, i * 0.524 + 0.262 + time * 0.1); g.fill(); }
  if (d.kind === 'note') {
    const L = d.stop > 0 ? 1 : d.st === 'look' ? 1 : d.st === 'turn' ? 0.1 : -1; d.lk = (d.lk ?? -1) + (L - (d.lk ?? -1)) * 0.3; officer(g, 82, 88, 1.02, d.lk, d.stop > 0 ? -1 : 0, true); officer(g, 292, 100, 0.86, d.won ? 0 : -0.8 + Math.sin(time * 3) * 0.2, d.won ? 1 : 0);
    if (d.st === 'turn') { g.font = '46px Lilita, sans-serif'; g.lineWidth = 8; g.textAlign = 'center'; g.strokeText('!', 82, 42); g.fillStyle = '#ff3d3d'; g.fillText('!', 82, 42); } if (d.st === 'look' && !d.won) { g.globalAlpha = 0.35; shape(g, '#ff5a43', c => { c.moveTo(104, 78); c.lineTo(340, 140); c.lineTo(340, 190); c.lineTo(150, 190); }, 0); g.globalAlpha = 1; }
    const x = 130 + d.p * 116; hand(g, 266, 165, '#c98a5b', -1); if (!d.won) money(g, x, 160, Math.sin(time * 9) * 0.04); hand(g, x - 32, 165, '#e8b48a');
  } else if (d.kind === 'amount') {
    officer(g, 180, 78, 0.98, d.won ? 0 : (d.x - 0.5) * 1.6, d.mood); shape(g, '#ff7a6b', c => c.roundRect(24, 146, 312, 26, 13)); g.fillStyle = '#36c46f'; g.fillRect(30 + (d.c - d.w) * 300, 148, d.w * 600, 22); g.lineWidth = 4; g.beginPath(); g.roundRect(24, 146, 312, 26, 13); g.stroke();
    const x = 30 + d.x * 300; shape(g, '#ffffff', c => { c.moveTo(x, 176); c.lineTo(x - 9, 136); c.lineTo(x + 9, 136); c.closePath(); }); for (let i = 0; i < 3; i++) { if (i < d.n) money(g, 312, 40 + i * 30, 0.1 * (i - 1)); else { g.setLineDash([5, 5]); g.lineWidth = 2.5; g.strokeRect(289, 28 + i * 30, 46, 24); g.setLineDash([]); } }
  } else {
    officer(g, 282, 92, 0.98, d.won ? 0 : -1, d.mood); const pour = d.v > 0.12, gx = 128, top = 88, bot = 172, H = bot - top, y = bot - d.fill * H; if (pour) shape(g, '#b8703a', c => c.rect(gx - 4, 58, 8, y - 58), 2);
    if (d.fill > 0.01) { shape(g, '#c98146', c => { const w = 19 + d.fill * 10; c.moveTo(gx - w, y); c.lineTo(gx + w, y); c.lineTo(gx + 19, bot); c.lineTo(gx - 19, bot); c.closePath(); }, 0); } const u = v => bot - v * H; g.fillStyle = 'rgba(54,196,111,.45)'; g.fillRect(gx - 30, u(0.95), 60, (0.95 - 0.74) * H);
    g.lineWidth = 4; g.beginPath(); g.moveTo(gx - 30, top - 4); g.lineTo(gx - 19, bot); g.lineTo(gx + 19, bot); g.lineTo(gx + 30, top - 4); g.stroke(); g.save(); g.translate(gx - 52, 40); g.rotate(pour ? 0.5 : 0.05); shape(g, '#9fb2c8', c => { c.moveTo(-28, -16); c.lineTo(26, -16); c.lineTo(46, -20); c.lineTo(28, 0); c.lineTo(22, 26); c.lineTo(-24, 26); c.closePath(); }); shape(g, '#5b6b86', c => c.roundRect(-26, -24, 52, 9, 4)); g.restore();
    for (let i = 0; i < 2; i++) { const X = 26 + i * 26; shape(g, i < d.n ? '#c98146' : '#fff8e6', c => { c.moveTo(X - 9, 148); c.lineTo(X + 9, 148); c.lineTo(X + 6, 172); c.lineTo(X - 6, 172); c.closePath(); }, 3); }
  }
  if (d.sayT > 0) { g.font = '19px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(330, g.measureText(d.say).width + 28), x = Math.max(w / 2 + 6, Math.min(354 - w / 2, d.kind === 'note' && d.mood < 0 ? 110 : 190)); shape(g, d.mood < 0 ? '#ffffff' : '#e8ffe9', c => c.roundRect(x - w / 2, 6, w, 32, 14), 3.5); g.fillStyle = INK; g.fillText(d.say, x, 23, 318); }
  g.restore();
}
