import { createRequire } from 'node:module'; import { PeerServer } from 'peer'; const { chromium } = createRequire('/root/pw/')('playwright');
const srv = PeerServer({ port: 9101, host: '127.0.0.1', path: '/' }), wait = ms => new Promise(r => setTimeout(r, ms)), ok = (n, c, x = '') => console.log(c ? 'PASS' : 'FAIL', n, x);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const open = async n => { const p = await (await b.newContext({ viewport: { width: 1100, height: 700 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('file://' + process.cwd() + '/dist/index.html?test&noloop&broker=127.0.0.1:9101'); await p.waitForFunction('window.__pp'); await p.fill('#name', n); return p; };
const loop = p => p.evaluate('window.__l=performance.now();setInterval(()=>{const n=performance.now();__pp.step(Math.min(.1,(n-__l)/1000));__l=n},16)');
await Promise.all([1, 2, 3, 4].map(async g => { // whole rounds at high speed; I stand at the tee lining up putts
  const p = await open('Me'); await p.click('#solo'); if (g === 1) { await p.evaluate('__pp.render(.016)'); await p.screenshot({ path: '/tmp/ai-lobby.png' }); }
  if (g === 4) await p.click('#aiN button:nth-child(2)'); const n = await p.evaluate('__pp.bots.size,[...__pp.players.keys()].filter(k=>k>=1000).length'); await p.click('#start');
  const r = await p.evaluate(`(()=>{const log=[],o=new MutationObserver(()=>{});let hits={},seen=new Set();__pp.t0-=4;const f=document.getElementById('feed');let meHit=0,prev=0,t=0,done={};
    const orig=f.append.bind(f);f.append=e=>{log.push(e.textContent);orig(e)};
    for(;t<330;t+=1/60){__pp.t0-=1/60;__pp.endAt-=0;__pp.hold((t%4)>1.5&&(t%4)<3.9);if(__pp.mine.mode===1&&(t%4)>3.8){__pp.mine.mode=0;}__pp.step(1/60);if(__pp.mine.stun>1.6&&prev<=1.6)meHit++;prev=__pp.mine.stun;for(const[i,a]of __pp.bots)if(a.holed&&!done[i])done[i]=[Math.round(t),a.strokes];if(Object.keys(done).length===__pp.bots.size)break}
    const c=k=>log.filter(x=>x.includes(k)).length;return{done,meHit,punched:c('punched'),thrown:c('with a'),tomato:c('tomatoed'),taxi:c('taxi'),pond:c('pond')}})()`);
  ok(`round ${g}: ${n} AI all finish`, Object.keys(r.done).length === n && n === (g === 4 ? 1 : 2), JSON.stringify(r)); await p.context().close();
}));
const h = await open('Host'), F = []; for (let i = 0; i < 5; i++) F.push(await open('F' + i)); for (const p of [h, ...F]) await loop(p);
await h.click('#create'); await h.waitForSelector('#lobby:not([hidden])'); await h.click('#aiN button:nth-child(3)'); const code = await h.textContent('#plate');
const join = async p => { await p.fill('#code', code); await p.click('#join'); await p.waitForFunction('__pp.phase!=="menu"', null, { timeout: 15000 }); };
await join(F[0]); await wait(300); ok('friend sees both AI', /Bunty.*Pinky/.test(await F[0].textContent('#roster')) && await F[0].isHidden('#ai'));
await h.click('#start'); await wait(8000); const sb = p => p.evaluate('[...__pp.players.values()].filter(q=>q.id>=1000).map(q=>[q.s.bx,q.s.bz,q.s.strokes])'); const [A, B] = [await sb(h), await sb(F[0])]; ok('AI play is visible to the friend', B.every((q, i) => q[2] === A[i][2]) && B.some(q => q[2] > 0), JSON.stringify([A, B]));
await F[0].evaluate('{const a=__pp.mine,b=__pp.players.get(1000).s;a.x=b.x+1.2;a.z=b.z;a.stun=0;a.mode=0;__pp.setYaw(1.57);}'); let hit = false; for (let i = 0; i < 12 && !hit; i++) { await F[0].evaluate('{const a=__pp.mine,b=__pp.players.get(1000).s;if(!a.stun){a.x=b.x+1.2;a.z=b.z;a.mode=0;a.safe=9;__pp.setYaw(1.57);__pp.edge.punch=1}}'); for (let k = 0; k < 14 && !hit; k++) { await wait(100); await F[0].evaluate('{const a=__pp.mine,b=__pp.players.get(1000).s;if(!a.stun){a.x=b.x+1.2;a.z=b.z;__pp.setYaw(1.57)}}'); hit = await h.evaluate('__pp.bot.mode===3'); } await wait(700); } ok('friend can punch an AI', hit);
for (let i = 1; i < 5; i++) await join(F[i]); await wait(500); ok('friends take AI places when full', await h.evaluate('__pp.players.size===6&&__pp.bots.size===0'), await h.textContent('#board'));
await b.close(); process.exit();
