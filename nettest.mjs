import { createRequire } from 'node:module'; import { PeerServer } from 'peer'; const { chromium } = createRequire('/root/pw/')('playwright');
const srv = PeerServer({ port: 9100, host: '127.0.0.1', path: '/' }); const wait = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const ok = (n, c, x = '') => console.log(c ? 'PASS' : 'FAIL', n, x), names = ['Dev', 'Asha', 'Ravi', 'Meera', 'Kabir', '<b>Zoya</b>', 'Late'];
const url = 'file://' + process.cwd() + '/dist/index.html?test&noloop&broker=127.0.0.1:9100';
const open = async n => { const c = await b.newContext({ viewport: { width: 960, height: 600 } }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', n, e.message)); await p.goto(url); await p.waitForFunction('window.__pp'); await p.fill('#name', n); await p.evaluate('window.__l=performance.now();setInterval(()=>{const n=performance.now();__pp.step(Math.min(.1,(n-__l)/1000));__l=n},16)'); return p; };
const P = []; for (const n of names) P.push(await open(n));
await P[1].fill('#code', 'ZZZZZ'); await P[1].click('#join'); await P[1].waitForSelector('#err:not([hidden])'); ok('wrong code message', true, await P[1].textContent('#err'));
await P[0].click('#create'); await P[0].waitForSelector('#lobby:not([hidden])'); const code = await P[0].textContent('#plate'); ok('room created', code.length === 5, code);
for (let i = 1; i < 6; i++) { await P[i].fill('#code', code.toLowerCase()); await P[i].click('#join'); await P[i].waitForSelector('#lobby:not([hidden])', { timeout: 15000 }); }
await P[0].click('#maps button:nth-child(4)'); await wait(700); ok('friends see the host’s map', (await Promise.all(P.slice(1, 6).map(p => p.evaluate('__pp.map.id')))).every(x => x === 'fort')); await P[0].click('#maps button:nth-child(1)'); ok('only the host can pick', await P[1].isDisabled('#maps button:nth-child(2)')); await wait(700);
for (let i = 0; i < 6; i++) ok(`player ${i} sees 6`, await P[i].evaluate('__pp.players.size') === 6);
await P[6].fill('#code', code); await P[6].click('#join'); await P[6].waitForSelector('#err:not([hidden])'); ok('7th refused', true, await P[6].textContent('#err'));
await P[0].evaluate('__pp.render(.016)'); await P[0].screenshot({ path: '/tmp/net-lobby.png' });
await P[0].click('#start'); await wait(3800); ok('all playing', (await Promise.all(P.slice(0, 6).map(p => p.evaluate('__pp.phase')))).every(x => x === 'play'));
for (const p of P.slice(0, 6)) await p.evaluate('setInterval(()=>{if(__pp.mine)__pp.mine.safe=9},100)'); // keep obstacles out of this test
const id = await Promise.all(P.slice(0, 6).map(p => p.evaluate('[...__pp.players.values()].find(q=>Math.abs(q.s.x-__pp.mine.x)<.01).id')));
// Clocks agree
const ts = await Promise.all(P.slice(0, 6).map(p => p.evaluate('Date.now()/1000-(performance.now()/1000-__pp.t0)'))); ok('match clocks agree', Math.max(...ts) - Math.min(...ts) < 0.15, (Math.max(...ts) - Math.min(...ts)).toFixed(3) + 's');
// Client 1 holds a putt, client 2 walks up and punches: neither is the host
await P[1].evaluate('__pp.mine.shield=0;__pp.hold(true)'); await wait(500);
ok('others see the wind-up', await P[3].evaluate(`__pp.players.get(${id[1]}).s.mode`) === 1);
const put = (i, x, z) => P[i].evaluate(`__pp.mine.x=${x};__pp.mine.z=${z};__pp.mine.vx=__pp.mine.vz=0;__pp.mine.ball.rest||0`);
const looks = await P[3].evaluate('[...new Set([...__pp.players.values()].map(p=>p.look))].length'); ok('six different outfits', looks === 6);
const v = await P[1].evaluate('[__pp.mine.x,__pp.mine.z]'); await put(2, v[0], v[1] + 1.6); await wait(400);
await P[2].evaluate('__pp.setYaw(0);__pp.edge.punch=1'); await wait(200); ok('friends see the punch being wound up', await P[4].evaluate(`__pp.players.get(${id[2]}).s.mode`) === 5); await wait(350); ok('wind-up comes before the hit', await P[1].evaluate('__pp.mine.mode===1')); await wait(650);
ok('punch stops the putt', await P[1].evaluate('__pp.mine.mode===3&&__pp.mine.strokes===0&&__pp.mine.ball.rest'), await P[5].textContent('#feed'));
await P[4].evaluate('__pp.render(.016)'); await P[4].screenshot({ path: '/tmp/net-punch.png' }); await P[1].evaluate('__pp.hold(false)'); await wait(2000);
ok('gets up shielded', await P[1].evaluate('__pp.mine.mode===0&&__pp.mine.shield>0'));
// Throws
for (const [kind, i, j] of [['chappal', 3, 4], ['tomato', 4, 5], ['coconut', 5, 0]]) {
  await wait(1200); await put(j, 0, -8); await put(i, 0, -1.5); await wait(400); await P[j].evaluate('__pp.mine.shield=0;__pp.mine.stun=0;__pp.mine.mode=0'); await wait(250);
  await P[i].evaluate(`__pp.mine.stun=0;__pp.mine.mode=0;__pp.give('${kind}');__pp.setYaw(.35);__pp.edge.throw=1`); await wait(900); ok(kind + ' aimed wide misses', await P[j].evaluate('__pp.mine.mode===0') && (kind !== 'tomato' || !/tomatoed/.test(await P[1].textContent('#feed'))), JSON.stringify([await P[j].evaluate('[__pp.mine.mode,__pp.mine.x,__pp.mine.z,__pp.mine.y]'), await P[1].textContent('#feed')])); await P[i].evaluate(`__pp.mine.stun=0;__pp.mine.mode=0;__pp.give('${kind}');__pp.setYaw(0);__pp.edge.throw=1`); await wait(650);
  ok(kind + ' lands', kind === 'tomato' ? await P[j].evaluate('__pp.mine.mode===0') && /tomatoed/.test(await P[1].textContent('#feed')) : await P[j].evaluate('__pp.mine.mode===3'), (await P[1].textContent('#feed')).slice(-60));
  if (kind === 'tomato') { await P[j].evaluate('__pp.render(.016)'); await wait(100); await P[j].evaluate('__pp.render(.016)'); await wait(900); await P[j].screenshot({ path: '/tmp/net-splat.png' }); }
  await put(i, 20, 5 - i * 3); await put(j, -10, 5 - j * 3); await wait(200);
}
// Mystery boxes: whoever runs through one gets a power and it disappears for everybody
await P[1].evaluate('{const a=__pp.mine,b=__pp.map.boxes[0];a.held=null;a.uses=0;a.stun=0;a.mode=0;a.x=b.x;a.z=b.z}'); await wait(900); ok('box gives a power', await P[1].evaluate('!!__pp.mine.held'), await P[1].evaluate('__pp.mine.held')); ok('box is gone for everyone', (await Promise.all(P.slice(0, 6).map(p => p.evaluate('__pp.boxGone(0)')))).every(Boolean));
const onto = (i, k) => P[i].evaluate(`{const a=__pp.mine,b=__pp.map.boxes[${k}];a.held=null;a.uses=0;a.rollT=0;a.stun=0;a.mode=0;a.x=b.x;a.z=b.z}`), next = await P[1].evaluate('__pp.map.boxes.findIndex(b=>b.row===1)');
await onto(1, 1); await wait(700); ok('no second power from the same row', await P[1].evaluate('!__pp.mine.held&&!__pp.boxGone(1)')); await onto(2, 1); await wait(700); ok('a friend still gets one from that row', await P[2].evaluate('!!__pp.mine.held')); await onto(1, next); await wait(700); ok('next row works', await P[1].evaluate('!!__pp.mine.held')); await P[2].evaluate('__pp.mine.held=null;__pp.mine.uses=0'); await put(2, 14, -2); await put(1, 12, -2);
for (const [kind, i, j] of [['helper', 1, 2], ['dog', 2, 3], ['taxi', 4, 1]]) {
  for (const k of [0, 1, 2, 3, 4, 5]) await P[k].evaluate(`__pp.mine.shield=99;__pp.mine.x=${-14 - k * 2};__pp.mine.z=6`); await put(j, 0, -9); await put(i, 0, -1.5); await wait(400);
  await P[j].evaluate('__pp.mine.shield=0;__pp.mine.stun=0;__pp.mine.mode=0'); await P[i].evaluate(`__pp.mine.stun=0;__pp.mine.mode=0;__pp.give('${kind}');__pp.setYaw(0);__pp.edge.throw=1`); await wait(300); const seen = await Promise.all(P.slice(0, 6).map(p => p.evaluate('__pp.squad.list.length')));
  let down = false; for (let k = 0; k < 24 && !down; k++) { await wait(200); down = await P[j].evaluate('__pp.mine.mode===3'); } ok(kind + ' knocks a friend down', down, JSON.stringify(seen) + (await P[0].textContent('#feed')).slice(-50)); await wait(1500);
}
// Real putt syncs
await P[3].evaluate('{const a=__pp.mine;a.x=a.ball.x;a.z=a.ball.z+1;a.stun=0;a.mode=0;}__pp.hold(true)'); await wait(700); await P[3].evaluate('__pp.hold(false)'); await wait(4500);

let b3, s3; for (let k = 0; k < 20; k++) { // traffic may roll the ball on, so compare once it has settled
  await P[3].waitForFunction('__pp.mine.ball.rest', null, { timeout: 15000 }); await wait(500); [b3, s3] = [await P[3].evaluate('[__pp.mine.ball.x,__pp.mine.ball.z,__pp.mine.strokes,__pp.mine.ball.rest]'), await P[0].evaluate(`(s=>[s.bx,s.bz,s.strokes])(__pp.players.get(${id[3]}).s)`)]; if (b3[3] && Math.hypot(b3[0] - s3[0], b3[1] - s3[1]) < 0.05) break;
}
ok('ball position agrees', b3[3] && Math.hypot(b3[0] - s3[0], b3[1] - s3[1]) < 0.05 && b3[2] === s3[2], JSON.stringify([b3, s3]));
// Leaves and late join
await P[5].click('#menuBtn'); await wait(600); ok('leaver removed', await P[1].evaluate('__pp.players.size') === 5);
await P[6].click('#join'); await P[6].waitForFunction('__pp.phase==="play"', null, { timeout: 15000 }); await wait(400); ok('late join mid-round', await P[2].evaluate('__pp.players.size') === 6);
// Finish
for (const i of [0, 1, 2, 3, 4, 6]) await P[i].evaluate('{const b=__pp.mine.ball;__pp.mine.stun=0;const c=__pp.map.cup;__pp.mine.cop=-1;b.x=c.x;b.z=c.z+1.5;b.y=0;b.vx=0;b.vz=-3.6;b.rest=false}');
await P[4].waitForSelector('#results:not([hidden])', { timeout: 15000 }); await wait(900); ok('next map lined up for everyone', (await Promise.all([0, 1, 2, 3, 4, 6].map(i => P[i].evaluate('__pp.map.id')))).every(x => x === 'suburb')); ok('results shown', true, await P[4].textContent('#rows')); await P[4].evaluate('__pp.render(.016)'); await P[4].screenshot({ path: '/tmp/net-results.png' });
await P[0].click('#again'); await wait(500); ok('second round', await P[6].evaluate('__pp.phase==="play"&&__pp.mine.strokes===0'));
await P[0].context().close(); await P[1].waitForSelector('#err:not([hidden])', { timeout: 20000 }); ok('host leaving explained', true, await P[1].textContent('#err'));
await b.close(); process.exit();
