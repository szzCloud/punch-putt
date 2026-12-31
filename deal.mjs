// Pictures of the police and the bribe games, on a desktop and a small phone
import { createRequire } from 'node:module'; const { chromium, devices } = createRequire('/root/pw/')('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([['a', { viewport: { width: 800, height: 500 } }], ['b', { ...devices['iPhone SE landscape'], deviceScaleFactor: 1.5 }], ['c', { ...devices['iPhone 14'], deviceScaleFactor: 1 }]].map(async ([n, d], k) => {
  const c = await b.newContext({ ...d, defaultBrowserType: undefined }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500))); await p.goto('file://' + process.cwd() + '/dist/index.html?test&noloop'); await p.waitForFunction('window.__pp'); await p.click('#solo'); await p.evaluate(`__pp.chooseMap(${[6, 0, 8][k]})`); await p.click('#start');
  const E = s => p.evaluate(s); await E(`__pp.t0-=9;for(let i=0;i<20;i++)__pp.step(.016);{const a=__pp.mine,c=__pp.map.cops[0];a.safe=99;a.shield=99;a.x=c.x+c.ux*6.5;a.z=c.z+c.uz*6.5;const b=a.ball;b.x=c.x+c.ux*3.4;b.z=c.z+c.uz*3.4;b.vx=-c.ux*5;b.vz=-c.uz*5;b.rest=false;__pp.setYaw(Math.atan2(c.ux,c.uz)+.25);for(let i=0;i<30;i++){__pp.step(.016)}for(let i=0;i<20;i++)__pp.render(.03)}`);
  console.log(n, await E('[__pp.mine.cop,__pp.mine.ball.y,document.getElementById("hint").textContent]')); await p.screenshot({ path: `/tmp/d-${n}0.jpg`, type: 'jpeg', quality: 85 });
  await E(`{const a=__pp.mine,c=__pp.map.cops[0];a.x=c.x+c.ux*2.4;a.z=c.z+c.uz*2.4;for(let i=0;i<4;i++)__pp.step(.016)}`);
  for (const [q, kind] of ['note', 'amount', 'chai'].entries()) { await E(`__pp.mine.deal=__pp.makeDeal(0,'${kind}');for(let i=0;i<40;i++){__pp.step(.016);__pp.hold(${q !== 1} && i>18);__pp.render(.016)}__pp.hold(false)`); await p.screenshot({ path: `/tmp/d-${n}${q + 1}.jpg`, type: 'jpeg', quality: 85 }); }
  await c.close();
})); await b.close();
