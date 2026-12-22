// Plays full computer-only games of both board games and checks the rules hold at every step.
// Run: node test/sim.mjs [games]
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
for (const f of ['acre-engine.js','backblocks-engine.js']) vm.runInThisContext(fs.readFileSync(new URL('../www/'+f, import.meta.url),'utf8'),{filename:f});
const A = globalThis.AcreEngine, B = globalThis.BackblocksEngine, N = Number(process.argv[2]||300);
const mk = seed => () => { seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const names = n => Array.from({length:n},(_,i)=>({name:'P'+i,bot:true}));

let rounds=[], unfinished=0, capped=0;
for (let g=0; g<N; g++) {
  const rng=mk(g+1), cap=g%3===0?25:0; let s=A.create(names(2+g%5),{maxRounds:cap},rng), n=0;
  while (s.phase!=='over' && n++<40000) {
    if (n%50===0) s=JSON.parse(JSON.stringify(s)); // saves must round-trip
    const a=A.bot(s,rng), err=A.act(s,a,rng);
    assert.equal(err,null,`acre ${g}: ${JSON.stringify(a)} -> ${err}`);
    s.players.forEach(p=>assert(p.cash>=0&&Number.isFinite(p.cash),'cash'));
    const sup=A.supply(s); assert(sup.bach>=0&&sup.lodge>=0,'supply');
    A.GROUPS.forEach((_,gi)=>{const G=A.groupOf(gi),h=G.map(i=>s.houses[i]); if(Math.max(...h)>0) assert(G.every(i=>s.owner[i]===s.owner[G[0]]&&!s.mort[i]),'built on a broken region');});
    s.owner.forEach(o=>assert(o<0||!s.players[o].out,'owned by someone who is out'));
  }
  if (s.phase!=='over') unfinished++; else if (cap) { assert(s.round<=cap+1); capped++; } else rounds.push(s.round);
}
rounds.sort((a,b)=>a-b);
console.log(`Quarter Acre: ${N} games, ${capped} short, ${rounds.length} to the last player (median ${rounds[rounds.length>>1]} rounds, max ${rounds.at(-1)}), ${unfinished} unfinished`);

let turns=[], un=0, wins=[0,0,0,0], swaps=0;
for (let g=0; g<N; g++) {
  const rng=mk(g+9001), np=2+g%3; let s=B.create(names(np),{},rng), n=0;
  B.GEO.hexes.forEach((h,i)=>{ if(B.pips(s.num[i])===5) h.n.forEach(j=>assert(B.pips(s.num[j])<5,'red numbers touch')); });
  while (s.phase!=='over' && n++<20000) {
    if (n%50===0) s=JSON.parse(JSON.stringify(s));
    const a=B.bot(s,rng), err=B.act(s,a,rng);
    assert.equal(err,null,`back ${g}: ${s.phase} ${JSON.stringify(a)} -> ${err}`);
    if (a.type==='answer'&&a.yes) swaps++;
    B.RES.forEach(r=>{ assert(s.bank[r]>=0); s.players.forEach(p=>assert(p.res[r]>=0)); assert.equal(s.bank[r]+s.players.reduce((t,p)=>t+p.res[r],0),20,'cards conserved'); });
    Object.keys(s.vert).forEach(v=>B.GEO.verts[v].n.forEach(m=>assert(!s.vert[m],'huts too close')));
  }
  if (s.phase!=='over') un++; else { turns.push(Math.ceil(s.turns/np)); wins[(s.winner-s.order[0]+np)%np]++; assert(B.points(s,s.winner)>=B.GOAL); }
}
turns.sort((a,b)=>a-b);
console.log(`Backblocks: ${N} games, median ${turns[turns.length>>1]} rounds, max ${turns.at(-1)}, ${un} unfinished, wins by seat ${wins}, ${swaps} player swaps; coast ${B.GEO.coast.length} edges`);
assert.equal(un,0); assert(unfinished<=N*0.02);
