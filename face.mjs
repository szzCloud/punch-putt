import { createRequire } from 'node:module'; const { chromium, devices } = createRequire('/root/pw/')('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), u = 'file://' + process.cwd() + '/dist/index.html?test&noloop';
await Promise.all([(async () => { const p = await b.newPage({ viewport: { width: 1200, height: 600 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400))); await p.goto(u); await p.waitForFunction('window.__pp'); await p.fill('#name', 'Dev');
  // line everyone up facing the camera, in different moods
  await p.click('#solo'); await p.evaluate('__pp.lineup()'); await new Promise(r => setTimeout(r, 1500)); await p.screenshot({ path: '/tmp/faces.jpg', type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 1200, height: 600 } }); })(),
 (async () => { for (const [n, d] of [['land', 'Pixel 7 landscape'], ['port', 'iPhone 14']]) { const c = await b.newContext({ ...devices[d], defaultBrowserType: undefined }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400))); await p.goto(u); await p.waitForFunction('window.__pp'); const S = async k => { await p.evaluate('__pp.render(.016)'); await p.screenshot({ path: `/tmp/${n}-${k}.jpg`, type: 'jpeg', quality: 80 }); };
  await S('menu'); await p.tap('#solo'); await S('lobby'); await p.tap('#start'); await p.evaluate('__pp.t0-=5;for(let i=0;i<30;i++)__pp.step(.016)'); await S('play'); } })()]);
await b.close();
