// Pictures of each map from the player's view. node shot.mjs <map numbers>
import { createRequire } from 'node:module'; const { chromium } = createRequire('/root/pw/')('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500))); p.on('console', m => m.type() === 'error' && console.log('C', m.text().slice(0, 600)));
await p.goto('file://' + process.cwd() + '/dist/index.html?test&noloop'); await p.waitForFunction('window.__pp', null, { timeout: 30000 });
await p.fill('#name', 'Dev'); await p.click('#solo');
for (const i of (process.argv[2] || '0,1,2,3,4,5').split(',')) {
  if (await p.evaluate('__pp.phase') === 'play') { await p.evaluate('document.exitPointerLock()'); await p.waitForTimeout(300); await p.click('#menuBtn'); await p.click('#solo'); } await p.evaluate(`__pp.chooseMap(${i})`); await p.click('#start'); await p.evaluate('__pp.t0-=9;for(let i=0;i<30;i++)__pp.step(.016)');
  const V = await p.evaluate(`(()=>{const m=__pp.map,o=[];for(const l of m.lanes){o.push([(l.x0+l.x1)/2,l.z1-l.z0>l.x1-l.x0?l.z1-4:(l.z0+l.z1)/2,0])}return o})()`);
  for (const [k, [x, z]] of V.slice(0, 4).entries()) { await p.evaluate(`{const a=__pp.mine,l=__pp.map.lanes[${k}],n=__pp.map.lanes[${k}+1]||{x0:__pp.map.cup.x,x1:__pp.map.cup.x,z0:__pp.map.cup.z,z1:__pp.map.cup.z};a.x=${x};a.z=${z};a.stun=0;a.mode=0;a.y=0;const tx=(n.x0+n.x1)/2-a.x,tz=(n.z0+n.z1)/2-a.z;__pp.setYaw(Math.atan2(-tx,-tz));__pp.setPitch(.5);a.safe=9;a.shield=0;for(let i=0;i<3;i++)__pp.step(.016);__pp.render(.016)}`); await p.screenshot({ path: `/tmp/map${i}-${k}.jpg`, quality: 80, type: 'jpeg' }); }
  if (i == 0) console.log(JSON.stringify(await p.evaluate('__pp.renderer.info.render')));
}
await b.close();
