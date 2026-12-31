// Film strips of the body moves: node pose.mjs → /tmp/pose-*.jpg
import { createRequire } from 'node:module'; const { chromium } = createRequire('/root/pw/')('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1400, height: 460 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
await p.goto('file://' + process.cwd() + '/dist/index.html?test&noloop'); await p.waitForFunction('window.__pp');
for (const k of ['run', 'walk', 'punch', 'miss', 'jump']) { await p.evaluate(`__pp.strip('${k}')`); await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/pose-${k}.jpg`, type: 'jpeg', quality: 80 }); }
await b.close();
