let ctx, noise, muted = false;
export const unlock = () => { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch {} };
export const toggleMute = () => (muted = !muted);
function tone(type, f0, f1, dur, vol, at = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
function hiss(f, dur, vol, at = 0) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(b).connect(g).connect(ctx.destination); s.start(t); s.stop(t + dur);
}
const S = {
  bump: v => tone("triangle", 700, 1400, 0.12, 0.22 * v),
  throw: v => hiss(1600, 0.16, 0.25 * v),
  splat: v => { hiss(400, 0.25, 0.8 * v); tone("sine", 160, 60, 0.15, 0.4 * v); },
  shot: v => { tone('square', 900, 200, 0.07, 0.2 * v); hiss(2500, 0.06, 0.5 * v); },
  whoosh: v => hiss(900, 0.2, 0.25 * v),
  punch: v => hiss(500, 0.12, 0.25 * v),
  box: v => [660, 880, 1175, 1568].forEach((f, i) => tone('square', f, f, 0.08, 0.1 * v, i * 0.06)),
  coin: v => { tone('square', 988, 988, 0.07, 0.12 * v); tone('square', 1319, 1319, 0.22, 0.12 * v, 0.07); },
  nope: v => { tone('sawtooth', 220, 150, 0.16, 0.14 * v); tone('sawtooth', 160, 95, 0.26, 0.14 * v, 0.15); },
  siren: v => { for (const at of [0, 0.36]) { tone('sine', 620, 1150, 0.18, 0.13 * v, at); tone('sine', 1150, 620, 0.18, 0.13 * v, at + 0.18); } },
  bark: v => { for (const at of [0, 0.17]) { tone('sawtooth', 420, 170, 0.09, 0.2 * v, at); hiss(900, 0.07, 0.25 * v, at); } },
  whistle: v => { tone('sine', 1400, 2300, 0.14, 0.14 * v); tone('sine', 2300, 1500, 0.2, 0.14 * v, 0.17); },
  moo: v => { tone('sawtooth', 150, 110, 0.7, 0.14 * v); tone('sine', 220, 150, 0.7, 0.12 * v); },
  windup: v => { tone('sawtooth', 90, 420, 0.62, 0.09 * v); tone('sine', 180, 760, 0.62, 0.1 * v); },
  miss: v => { tone('sine', 520, 140, 0.35, 0.16 * v); hiss(700, 0.2, 0.2 * v); },
  pow: v => { tone('sine', 220, 45, 0.25, 0.7 * v); hiss(1200, 0.1, 0.7 * v); tone('triangle', 500, 1100, 0.25, 0.15 * v, 0.08); },
  bounce: v => tone('sine', 300, 120, 0.06, 0.2 * v),
  knock: v => tone('square', 260, 160, 0.06, 0.16 * v),
  jump: v => tone('sine', 260, 520, 0.12, 0.12 * v),
  splash: v => { hiss(700, 0.5, 0.7 * v); tone('sine', 500, 90, 0.35, 0.2 * v); },
  honk: v => { for (const at of [0, 0.22]) { tone('sawtooth', 415, 410, 0.15, 0.1 * v, at); tone('sawtooth', 523, 518, 0.15, 0.1 * v, at); } },
  horn: v => { for (const f of [233, 277, 349]) tone('sawtooth', f, f * 0.99, 0.7, 0.07 * v); },
  pipe: v => { tone('sine', 700, 180, 0.18, 0.25 * v); tone('sine', 200, 800, 0.2, 0.25 * v, 0.2); },
  bell: v => { for (const at of [0, 0.14, 0.28]) tone('triangle', 1250, 1240, 0.12, 0.14 * v, at); },
  thud: v => { tone('sine', 110, 40, 0.2, 0.5 * v); hiss(300, 0.12, 0.4 * v); },
  holed: v => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.22, 0.25 * v, i * 0.09)),
  beep: v => tone('square', 440, 440, 0.12, 0.12 * v),
  go: v => tone('square', 880, 880, 0.3, 0.14 * v),
};
export function play(n, dist = 0) { if (!ctx || muted || ctx.state !== 'running') return; const v = 1 / (1 + dist / 14); if (v > 0.12) S[n]?.(v); }
