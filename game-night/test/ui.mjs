// Browser checks on a phone-sized screen. Run: node test/ui.mjs [500|acre|backblocks|noggin|all] [screenshot folder]
// Each part stands alone, so they can run at the same time.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const www = new URL('../www/', import.meta.url).pathname, part = process.argv[2]||'all', out = process.argv[3], runs = n => part==='all'||part===n;
const type = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'};
const srv = http.createServer((q,r)=>{ const f=path.join(www, path.normalize(q.url.split('?')[0]).replace(/^\/$/,'/index.html')); fs.readFile(f,(e,d)=>{ r.writeHead(e?404:200,{'content-type':type[path.extname(f)]||'text/plain'}); r.end(d); }); }).listen(0);
const base = `http://localhost:${srv.address().port}/`;
const br = await chromium.launch(), ctx = await br.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
// Computer players think for less time here, so whole games finish quickly.
if(part!=='noggin') await ctx.addInitScript(()=>{ const t=window.setTimeout; window.setTimeout=(f,ms,...a)=>t(f,ms>=300&&ms<=750?8:ms,...a); });
const p = await ctx.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&!/favicon/.test(m.text()+m.location().url)&&errs.push(m.text()));
const shot = async n => { if(out) await p.screenshot({path:`${out}/${n}.png`,fullPage:!/stage/.test(n)}); const w=await p.evaluate(()=>document.documentElement.scrollWidth); assert(w<=390,`${n} is ${w}px wide`); };
const click = async q => { const e=await p.$(q); if(e && await e.isEnabled()){ await e.click(); return true; } return false; };
await p.goto(base); await shot('hub');

if(runs('500')){ // 500 call-in
await p.goto(base+'#g500'); await p.click('#modeCallin'); await p.click('#startGameBtn');
await p.click('[data-partner="1"]'); await p.click('[data-suit="hearts"]'); // 6 hearts, 6 tricks: 4 left for two defenders
assert(await p.isDisabled('#addRound'));
for(let i=0;i<3;i++) await p.click('[data-def="2"][data-step="1"]'); await p.click('[data-def="3"][data-step="1"]');
await shot('500'); await p.click('#addRound');
const sc = () => p.$$eval('#playerGrid .sc', e=>e.map(x=>+x.textContent));
assert.deepEqual(await sc(),[100,100,30,10]);
await p.click('[data-partner="0"]'); await p.click('[data-suit="misere"]'); assert(await p.isHidden('#partnerBlock')); await p.click('#addRound');
assert.deepEqual(await sc(),[100,350,30,10]);            // bidder only, even though a partner was tapped first
await p.click('[data-suit="openmisere"]'); await p.click('#tricksUp'); await p.click('#addRound');
assert.deepEqual(await sc(),[100,350,-470,10]);          // broken: nobody else gains
await p.click('#undoBtn'); assert.deepEqual(await sc(),[100,350,30,10]);
// fixed teams: defence still scores together, nothing on misere; an old saved round still adds up
await p.evaluate(()=>localStorage.setItem('500-scoreboard-v2',JSON.stringify({setup:true,mode:'teams',players:['A','B','C','D'],teamOf:[0,0,1,1],teamNames:['Us','Them'],biddingTeam:0,rounds:[{biddingSide:[0,1],defendingSide:[2,3],sideLabel:'Us',oppLabel:'Them',suit:'spades',level:6,tricksWon:7,success:true,sideDelta:40,defDelta:30}]})));
await p.reload(); await p.click('[data-suit="clubs"]'); await p.click('#addRound');
assert.deepEqual([await p.textContent('#score0'),await p.textContent('#score1')],['100','70']);
await p.click('[data-suit="misere"]'); await p.click('#addRound');
assert.deepEqual([await p.textContent('#score0'),await p.textContent('#score1')],['100','320']);

}
if(runs('acre')){ // Quarter Acre: play the human seat through real buttons
await p.goto(base+'#acre'); await shot('acre-setup'); await p.click('[data-opt="15"]'); await p.click('[data-start]');
let n=0, tradeSeen=false;
while(n++<1500){
  if(await p.$('.gwin')) break;
  if(!tradeSeen && await p.$('[data-a="trade"]')){ await p.click('[data-a="trade"]'); await shot('acre-trade'); await p.click('dialog [data-pick="no"]'); tradeSeen=true; }
  if(n===60) await p.click('[data-sq="1"]'), await shot('acre');
  const did = await click('[data-a="buy"]') || await click('[data-a="auction"]') || await click('[data-a="yes"]') || await click('[data-a="drop"]') || await click('[data-a="roll"]') || await click('[data-a="settle"]') || await click('[data-a="end"]');
  if(!did){ if(await p.$('[data-a="settle"]')){ // raise money the way a person would
      const own=await p.$$eval('.aplayers .now .dchip:not(.mort)',e=>e.map(x=>x.dataset.sq)); for(const i of own){ if(!await p.$(`.sq.sel[data-sq="${i}"]`)) await p.click(`.sq[data-sq="${i}"]`); if(await click('[data-a="mortgage"]')) break; } }
    else if(await click('[data-a="bankrupt"]')) await p.click('dialog [data-pick="yes"]'); else await p.waitForTimeout(15); }
}
assert(await p.$('.gwin'),'Quarter Acre did not finish'); await shot('acre-end');

}
if(runs('backblocks')){ // Backblocks: two people and a computer, so the hand-over cover is used
await p.goto(base+'#backblocks'); await p.click('[data-bot="1"]'); await shot('back-setup'); await p.click('[data-start]');
let covers=0, snapped=false, n;
for(n=0;n<420;n++){
  if(await p.$('.gwin')) break;
  if(await p.$('dialog.cover[open]')){ assert.equal(await p.$('.hand'),null,'hand visible under cover'); covers++; await p.click('dialog [data-pick="ok"]'); continue; }
  if(await p.$('[data-spot]')){ const k=await p.$$('[data-spot]'); await k[n%k.length].dispatchEvent('click'); continue; }
  if(!snapped && n>50 && await p.$('[data-mode]')){ await shot('back'); await p.click('[data-a="swap"]'); await shot('back-swap'); await p.click('dialog [data-pick="no"]'); snapped=true; }
  if(await click('[data-a="discard"]')){ const need=+(await p.textContent('dialog h2')).match(/\d+/)[0]; for(let i=0;i<need;i++) await p.click('dialog [data-pick^="a+"]:enabled'); await p.click('dialog [data-pick="ok"]'); continue; }
  if(await click('[data-from]')||await click('[data-mode="station"]')||await click('[data-mode="hut"]')||await click('[data-mode="track"]')) continue;
  if(await click('[data-a="yes"]')||await click('[data-a="no"]')||await click('[data-a="roll"]')||await click('[data-a="end"]')) continue;
  await p.waitForTimeout(15);
}
assert(covers>4&&snapped,`Backblocks: ${covers} hand-overs, snapped ${snapped}, stopped at ${n}: ${await p.textContent('.gact')}`);
await p.reload(); assert(await p.$('.bboard'),'save restored');

}
if(runs('noggin')){ // On Ya Noggin: tilt with synthetic sensor events, in the poses a real phone reports
await p.goto(base+'#noggin'); await shot('nog'); await p.click('[data-deck="kiwi"]'); await shot('nog-stage-ready');
const tilt=(beta,gamma)=>p.evaluate(([b,g])=>window.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta:b,gamma:g})),[beta,gamma]);
await tilt(0,-88); await p.waitForSelector('.nword',{timeout:6000}); await shot('nog-stage-word');
await tilt(0,-88); await tilt(180,-20); assert(await p.$('.nstage.yes')); await p.waitForTimeout(800);
await tilt(180,-20); assert(!await p.$('.nstage.yes'),'must return upright first');
await tilt(0,-88); await tilt(0,-10); assert(await p.$('.nstage.no')); await p.waitForTimeout(800);
await p.click('[data-n="ok"]'); await p.waitForTimeout(800); await p.evaluate(()=>{ const r=Date.now; Date.now=()=>r()+200000; }); await p.waitForSelector('.ndone');
assert.equal(await p.textContent('.ndone h1'),'2'); await shot('nog-done'); await p.click('[data-n="count"]'); assert.equal(await p.textContent('.nteams b'),'2');
}
assert.deepEqual(errs,[]); console.log(`${part}: passed`); await br.close(); srv.close();
