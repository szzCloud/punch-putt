// Tow truck and rush hour on every map, against an AI leader placed at several spots: node pullall.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire('/root/pw/')('playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10]].map(async ms => { for (const mi of ms) {
  const p = await b.newPage({ viewport: { width: 500, height: 300 } }); p.on('pageerror', e => console.log('ERR', mi, e.stack.slice(0, 300))); await p.goto('file://' + process.cwd() + '/dist/index.html?test&noloop'); await p.waitForFunction('window.__pp'); await p.click('#solo'); await p.evaluate(`__pp.chooseMap(${mi})`); await p.click('#start');
  console.log(await p.evaluate(`(()=>{const P=__pp,go=n=>{for(let t=0;t<n;t+=1/60){P.t0-=1/60;P.step(1/60)}};go(4);const out=[],L=P.bots.get(1000),O=P.bots.get(1001),me=P.mine,id=P.map.id,tee={x:me.ball.x,z:me.ball.z},full=P.toFlag(0,0);
    const spots=[];{const l=P.map.lanes;for(const k of l){const x=(k.x0+k.x1)/2,z=(k.z0+k.z1)/2,d=P.toFlag(x,z);if(d<full-40&&d>15)spots.push([x,z,d])}}
    let bad=0,moved=0,saved=0,dodged=0,none=0,worst=0;
    for(const kind of ['tow','rush'])for(const[x,z,d]of spots){P.squad.clear();P.reset();document.getElementById('feed').replaceChildren();for(const a of [L,O,me]){a.holed=false;a.tow=a.carry=false;a.truck=null;a.cop=-1;a.mode=0;a.stun=0;a.deal=null;a.dunk=0;a.shield=0;a.safe=9;a.vx=a.vy=a.vz=0}
      for(const a of [O,me]){a.x=a.ball.x=tee.x;a.z=a.ball.z=tee.z;a.y=a.ball.y=0;a.ball.rest=true}
      L.x=x+1;L.z=z+1;L.y=1;Object.assign(L.ball,{x,z,y:.3,vx:0,vy:0,vz:0,rest:true});P.step(1/60);P.give(kind);P.edge.throw=1;P.step(1/60);P.step(1/60);const s=P.squad.list.find(s=>s.to===1000);if(!s){none++;continue}
      let t=0,res='',D=s.D;const f=document.getElementById('feed');for(;t<45&&P.squad.list.includes(s);t+=1/60){O.stun=5;me.stun=5;P.t0-=1/60;P.step(1/60);const tx=f.textContent;if(/back with the crowd/.test(tx))res='moved';else if(/saved the ball/.test(tx))res='saved';else if(/dodged rush|left the ball|left empty/.test(tx))res='dodged';if(res==='moved'&&!s.seen){s.seen=1;worst=Math.max(worst,Math.abs(P.toFlag(L.ball.x,L.ball.z)-D))}}
      if(res==='moved')moved++;else if(res==='saved')saved++;else if(res==='dodged')dodged++;if(!res||L.tow||L.carry||![L.x,L.z,L.ball.x,L.ball.z].every(Number.isFinite)){bad++;out.push(kind+' '+[x,z,d].map(n=>n.toFixed(0))+' '+res+' t'+t.toFixed(0)+' tow'+L.tow+L.carry+' '+s.phase+' '+f.textContent.slice(-80))}}
    return id+' spots '+spots.length+' bad '+bad+' moved '+moved+' saved '+saved+' dodged '+dodged+' refused '+none+' furthest from crowd '+worst.toFixed(0)+' m '+out.slice(0,4).join(' | ')})()`)); await p.close(); } }));
await b.close();
