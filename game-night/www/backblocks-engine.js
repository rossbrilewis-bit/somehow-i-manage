/* Backblocks: rules engine. No DOM here, so test/sim.mjs can play whole games in Node.
   The island is a tall block of 21 hexes that suits a phone screen. */
(function(root){
  "use strict";
  var RES = ["timber","ironsand","wool","kumara","stone"];
  var NAMES = {timber:"Timber", ironsand:"Ironsand", wool:"Wool", kumara:"Kūmara", stone:"Stone"};
  var COST = { track:{timber:1,ironsand:1}, hut:{timber:1,ironsand:1,wool:1,kumara:1}, station:{kumara:2,stone:3}, kit:{wool:1,kumara:1,stone:1} };
  var KIT = {
    ranger:  {name:"Ranger", text:"Move the possum and take a card from someone beside it."},
    landmark:{name:"Landmark", text:"Worth 1 point. It counts by itself."},
    crew:    {name:"Track crew", text:"Cut 2 tracks for free."},
    bulk:    {name:"Bulk order", text:"Take any 2 resources from the store."},
    corner:  {name:"Corner the market", text:"Name a resource. Everyone hands you all of theirs."}
  };
  var LIMIT = {track:15, hut:5, station:4}, GOAL = 10, ROWS = [3,4,3,4,3,4];

  // ---------- fixed geometry ----------
  var GEO = (function(){
    var hexes=[], verts=[], edges=[], vk={}, ek={}, W=Math.sqrt(3);
    ROWS.forEach(function(n, r){ for(var c=0;c<n;c++) hexes.push({x:(c + (n===3 ? 1 : 0.5))*W, y:r*1.5+1, v:[], e:[]}); });
    hexes.forEach(function(h, hi){
      for(var k=0;k<6;k++){
        var a=Math.PI/3*k - Math.PI/2, x=h.x+Math.cos(a), y=h.y+Math.sin(a), key=Math.round(x*50)+","+Math.round(y*50);
        if(vk[key]===undefined){ vk[key]=verts.length; verts.push({x:x,y:y,h:[],e:[],n:[]}); }
        h.v.push(vk[key]); verts[vk[key]].h.push(hi);
      }
      for(k=0;k<6;k++){
        var p=h.v[k], q=h.v[(k+1)%6], id=Math.min(p,q)+"-"+Math.max(p,q);
        if(ek[id]===undefined){ ek[id]=edges.length; edges.push({a:p,b:q,h:[]}); verts[p].e.push(ek[id]); verts[q].e.push(ek[id]); verts[p].n.push(q); verts[q].n.push(p); }
        edges[ek[id]].h.push(hi); h.e.push(ek[id]);
      }
    });
    hexes.forEach(function(h){ h.n=[]; h.e.forEach(function(e){ edges[e].h.forEach(function(o){ if(hexes[o]!==h) h.n.push(o); }); }); });
    // walk the coast in order so wharves are evenly spread
    var coast=edges.map(function(e,i){ return i; }).filter(function(i){ return edges[i].h.length===1; });
    var loop=[coast[0]], at=edges[coast[0]].b;
    while(loop.length<coast.length){
      var nx=verts[at].e.filter(function(i){ return edges[i].h.length===1 && loop.indexOf(i)<0; })[0];
      if(nx===undefined) break; loop.push(nx); at=edges[nx].a===at?edges[nx].b:edges[nx].a;
    }
    return {hexes:hexes, verts:verts, edges:edges, coast:loop, w:4.5*W, h:ROWS.length*1.5+0.5};
  })();

  function shuffle(a, rng){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rng()*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function rep(o){ var out=[]; Object.keys(o).forEach(function(k){ for(var i=0;i<o[k];i++) out.push(k); }); return out; }
  function empty(){ return {timber:0,ironsand:0,wool:0,kumara:0,stone:0}; }
  function count(h){ return RES.reduce(function(a,r){ return a+(h[r]||0); },0); }
  function has(h, c){ return Object.keys(c).every(function(r){ return h[r] >= c[r]; }); }
  function pips(n){ return n ? 6-Math.abs(7-n) : 0; }
  function say(s,t){ s.log.push(t); if(s.log.length>60) s.log.shift(); }
  function listRes(o){ return RES.filter(function(r){ return o[r]; }).map(function(r){ return o[r]+" "+NAMES[r].toLowerCase(); }).join(", "); }

  function create(players, opts, rng){
    var terr = shuffle(rep({timber:4,ironsand:4,wool:4,kumara:4,stone:4,wetland:1}), rng), nums, ok, tries=0;
    do {
      nums = shuffle([2,3,3,4,4,5,5,5,6,6,8,8,9,9,9,10,10,11,11,12], rng);
      var k=0, layout=terr.map(function(t){ return t==="wetland" ? 0 : nums[k++]; });
      ok = GEO.hexes.every(function(h,i){ return pips(layout[i])<5 || h.n.every(function(j){ return pips(layout[j])<5; }); });
    } while(!ok && ++tries<4000);
    var kinds=shuffle(["any","any","any","any"].concat(RES), rng), step=GEO.coast.length/kinds.length;
    var start=Math.floor(rng()*players.length), order=players.map(function(_,i){ return (start+i)%players.length; });
    var s={ v:1, terr:terr, num:layout, wharves:kinds.map(function(t,i){ return {e:GEO.coast[Math.floor(i*step)], t:t}; }), possum:terr.indexOf("wetland"),
      players:players.map(function(p){ return {name:p.name, bot:!!p.bot, res:empty(), kit:[], fresh:[], rangers:0}; }),
      vert:{}, edge:{}, bank:{timber:20,ironsand:20,wool:20,kumara:20,stone:20},
      deck:shuffle(rep({ranger:12,landmark:4,crew:3,bulk:3,corner:2}), rng),
      turn:start, order:order.concat(order.slice().reverse()), step:0, lastHut:-1,
      phase:"setupHut", dice:[0,0], played:false, free:0, discards:{}, afterPossum:"main", offer:null, offers:0, longest:-1, longLen:0, ranger:-1, winner:-1, log:[], turns:0 };
    say(s, s.players[start].name+" places first."); return s;
  }
  function owned(s,p,kind){ return Object.keys(s.vert).filter(function(v){ return s.vert[v].p===p && s.vert[v].k===kind; }).map(Number); }
  function tracks(s,p){ return Object.keys(s.edge).filter(function(e){ return s.edge[e]===p; }).map(Number); }
  function points(s,p,open){
    var n=owned(s,p,"hut").length + 2*owned(s,p,"station").length + (s.longest===p?2:0) + (s.ranger===p?2:0);
    if(!open) n+=s.players[p].kit.concat(s.players[p].fresh).filter(function(c){ return c==="landmark"; }).length;
    return n;
  }
  function canHut(s,p,v,setup){
    if(s.vert[v] || GEO.verts[v].n.some(function(n){ return s.vert[n]; })) return false;
    return !!setup || GEO.verts[v].e.some(function(e){ return s.edge[e]===p; });
  }
  function canTrack(s,p,e){
    if(s.edge[e]!==undefined) return false;
    if(s.phase==="setupTrack") return GEO.edges[e].a===s.lastHut || GEO.edges[e].b===s.lastHut;
    return [GEO.edges[e].a,GEO.edges[e].b].some(function(v){
      if(s.vert[v]) return s.vert[v].p===p;
      return GEO.verts[v].e.some(function(x){ return s.edge[x]===p; });
    });
  }
  function spots(s,kind){
    var p=s.turn, out=[];
    if(kind==="hut") GEO.verts.forEach(function(_,v){ if(canHut(s,p,v,s.phase==="setupHut")) out.push(v); });
    if(kind==="track") GEO.edges.forEach(function(_,e){ if(canTrack(s,p,e)) out.push(e); });
    if(kind==="station") out=owned(s,p,"hut");
    if(kind==="possum") GEO.hexes.forEach(function(_,h){ if(h!==s.possum) out.push(h); });
    return out;
  }
  function rate(s,p,r){
    var best=4;
    s.wharves.forEach(function(w){
      var E=GEO.edges[w.e];
      if([E.a,E.b].some(function(v){ return s.vert[v] && s.vert[v].p===p; })) best=Math.min(best, w.t==="any"?3:w.t===r?2:4);
    });
    return best;
  }
  function longestFor(s,p){
    var mine=tracks(s,p), best=0;
    function walk(v,used,len){
      best=Math.max(best,len);
      if(len && s.vert[v] && s.vert[v].p!==p) return;
      GEO.verts[v].e.forEach(function(e){
        if(s.edge[e]===p && !used[e]){ used[e]=1; walk(GEO.edges[e].a===v?GEO.edges[e].b:GEO.edges[e].a, used, len+1); used[e]=0; }
      });
    }
    mine.forEach(function(e){ walk(GEO.edges[e].a,{},0); walk(GEO.edges[e].b,{},0); });
    return best;
  }
  function updateLongest(s){
    var L=s.players.map(function(_,p){ return longestFor(s,p); }), max=Math.max.apply(null,L), was=s.longest;
    if(max<5){ s.longest=-1; s.longLen=0; }
    else if(was<0 || L[was]<max){ var top=L.reduce(function(a,l,i){ if(l===max) a.push(i); return a; },[]); s.longest=top.length===1?top[0]:-1; s.longLen=max; }
    else s.longLen=max;
    if(s.longest!==was && s.longest>=0) say(s, s.players[s.longest].name+" now has the longest haul ("+max+" tracks).");
  }
  function pay(s,p,c){ Object.keys(c).forEach(function(r){ s.players[p].res[r]-=c[r]; s.bank[r]+=c[r]; }); }
  function gain(s,p,r,n){ n=Math.min(n,s.bank[r]); s.bank[r]-=n; s.players[p].res[r]+=n; return n; }
  function checkWin(s){ if(s.phase!=="over" && points(s,s.turn)>=GOAL){ s.winner=s.turn; s.phase="over"; s.offer=null; say(s, s.players[s.turn].name+" wins with "+points(s,s.turn)+" points."); } }
  function produce(s,n){
    var due={};
    s.num.forEach(function(x,h){
      if(x!==n || s.possum===h) return;
      GEO.hexes[h].v.forEach(function(v){ var b=s.vert[v]; if(b){ var r=s.terr[h]; due[r]=due[r]||{}; due[r][b.p]=(due[r][b.p]||0)+(b.k==="station"?2:1); } });
    });
    var got={};
    Object.keys(due).forEach(function(r){
      var ps=Object.keys(due[r]), tot=ps.reduce(function(a,p){ return a+due[r][p]; },0);
      if(tot>s.bank[r] && ps.length>1){ say(s,"The store is out of "+NAMES[r].toLowerCase()+"."); return; }
      ps.forEach(function(p){ var g=gain(s,Number(p),r,due[r][p]); if(g){ got[p]=got[p]||{}; got[p][r]=g; } });
    });
    Object.keys(got).forEach(function(p){ say(s, s.players[p].name+" collects "+listRes(got[p])+"."); });
    if(!Object.keys(got).length) say(s,"Nobody collects anything.");
  }
  function victims(s){
    var seen={}; GEO.hexes[s.possum].v.forEach(function(v){ var b=s.vert[v]; if(b && b.p!==s.turn && count(s.players[b.p].res)) seen[b.p]=1; });
    return Object.keys(seen).map(Number);
  }
  function steal(s,from,rng){
    var bag=rep(s.players[from].res), r=bag[Math.floor(rng()*bag.length)];
    s.players[from].res[r]--; s.players[s.turn].res[r]++; say(s, s.players[s.turn].name+" takes a card from "+s.players[from].name+".");
  }
  function validBundle(o){ return o && RES.every(function(r){ var n=o[r]||0; return n>=0 && n%1===0; }); }

  function act(s,a,rng){
    var p=s.turn, P=s.players[p], i=a.i, r;
    if(s.phase==="over") return "The game is over.";
    if(s.offer && a.type!=="answer") return "Answer the offer first.";
    switch(a.type){
    case "hut":
      if(s.phase==="setupHut"){
        if(!canHut(s,p,i,true)) return "Huts need a gap of two tracks between them.";
        s.vert[i]={p:p,k:"hut"}; s.lastHut=i; s.phase="setupTrack";
        if(s.step>=s.players.length) GEO.verts[i].h.forEach(function(h){ if(s.terr[h]!=="wetland") gain(s,p,s.terr[h],1); });
        return null;
      }
      if(s.phase!=="main") return "You can't build now.";
      if(owned(s,p,"hut").length>=LIMIT.hut) return "All your huts are on the island. Upgrade one to a station.";
      if(!has(P.res,COST.hut)) return "You can't afford a hut yet.";
      if(!canHut(s,p,i)) return "A hut must touch your track and be two tracks from any other.";
      pay(s,p,COST.hut); s.vert[i]={p:p,k:"hut"}; say(s,P.name+" builds a hut."); updateLongest(s); checkWin(s); return null;
    case "track":
      if(["setupTrack","main","crew"].indexOf(s.phase)<0) return "You can't build now.";
      if(tracks(s,p).length>=LIMIT.track) return "You've used all your tracks.";
      if(!canTrack(s,p,i)) return "Tracks must join up with your own.";
      if(s.phase==="setupTrack"){
        s.edge[i]=p; s.step++;
        if(s.step>=s.order.length){ s.phase="roll"; s.turn=s.order[0]; s.turns=1; say(s,"The island is settled. "+s.players[s.turn].name+" rolls first."); }
        else { s.turn=s.order[s.step]; s.phase="setupHut"; }
        return null;
      }
      if(s.phase==="main"){ if(!has(P.res,COST.track)) return "You can't afford a track yet."; pay(s,p,COST.track); }
      s.edge[i]=p; say(s,P.name+" cuts a track.");
      if(s.phase==="crew"){ s.free--; if(!s.free || tracks(s,p).length>=LIMIT.track || !spots(s,"track").length){ s.free=0; s.phase=s.afterPossum; } }
      updateLongest(s); checkWin(s); return null;
    case "station":
      if(s.phase!=="main") return "You can't build now.";
      if(!s.vert[i] || s.vert[i].p!==p || s.vert[i].k!=="hut") return "Pick one of your huts.";
      if(owned(s,p,"station").length>=LIMIT.station) return "You've built all your stations.";
      if(!has(P.res,COST.station)) return "You can't afford a station yet.";
      pay(s,p,COST.station); s.vert[i].k="station"; say(s,P.name+" upgrades to a station."); checkWin(s); return null;
    case "kit":
      if(s.phase!=="main") return "You can't buy now.";
      if(!s.deck.length) return "There are no kit cards left.";
      if(!has(P.res,COST.kit)) return "You can't afford a kit card yet.";
      pay(s,p,COST.kit); P.fresh.push(s.deck.pop()); say(s,P.name+" buys a kit card."); checkWin(s); return null;
    case "play":
      if(s.phase!=="main" && s.phase!=="roll") return "You can't play a card now.";
      if(s.played) return "One kit card a turn.";
      if(a.card==="landmark" || P.kit.indexOf(a.card)<0) return "You can't play that yet.";
      if(a.card==="bulk"){
        if(!validBundle(a.take) || count(a.take)!==2) return "Pick exactly 2 resources.";
        if(!has(s.bank,a.take)) return "The store doesn't have that.";
      }
      if(a.card==="corner" && RES.indexOf(a.res)<0) return "Pick a resource.";
      if(a.card==="crew" && (tracks(s,p).length>=LIMIT.track || !spots(s,"track").length)) return "There's nowhere to cut a track.";
      P.kit.splice(P.kit.indexOf(a.card),1); s.played=true; say(s,P.name+" plays "+KIT[a.card].name+".");
      s.afterPossum=s.phase;
      if(a.card==="ranger"){
        P.rangers++; s.phase="possum";
        if(P.rangers>=3 && (s.ranger<0 || P.rangers>s.players[s.ranger].rangers) && s.ranger!==p){ s.ranger=p; say(s,P.name+" is now head ranger."); }
        checkWin(s);
      }
      if(a.card==="crew"){ s.phase="crew"; s.free=Math.min(2,LIMIT.track-tracks(s,p).length); }
      if(a.card==="bulk") RES.forEach(function(x){ gain(s,p,x,a.take[x]||0); });
      if(a.card==="corner"){ var n=0; s.players.forEach(function(q,j){ if(j!==p){ n+=q.res[a.res]; P.res[a.res]+=q.res[a.res]; q.res[a.res]=0; } }); say(s,P.name+" takes "+n+" "+NAMES[a.res].toLowerCase()+"."); }
      return null;
    case "roll":
      if(s.phase!=="roll") return "You can't roll now.";
      s.dice=[1+Math.floor(rng()*6),1+Math.floor(rng()*6)]; var sum=s.dice[0]+s.dice[1];
      say(s,P.name+" rolls "+sum+".");
      if(sum!==7){ s.phase="main"; produce(s,sum); return null; }
      s.discards={}; s.afterPossum="main";
      s.players.forEach(function(q,j){ var c=count(q.res); if(c>7) s.discards[j]=Math.floor(c/2); });
      s.phase=Object.keys(s.discards).length?"discard":"possum"; return null;
    case "discard":
      var w=decider(s);
      if(s.phase!=="discard") return "Nobody needs to discard.";
      if(!validBundle(a.give) || count(a.give)!==s.discards[w]) return "Pick exactly "+s.discards[w]+" cards.";
      if(!has(s.players[w].res,a.give)) return "You don't have those cards.";
      pay(s,w,a.give); say(s,s.players[w].name+" loses "+s.discards[w]+" cards."); delete s.discards[w];
      if(!Object.keys(s.discards).length) s.phase="possum"; return null;
    case "possum":
      if(s.phase!=="possum") return "The possum is staying put.";
      if(i===s.possum || !GEO.hexes[i]) return "Move the possum somewhere new.";
      s.possum=i; var vs=victims(s); s.phase=s.afterPossum;
      if(vs.length===1) steal(s,vs[0],rng); else if(vs.length>1) s.phase="steal";
      return null;
    case "steal":
      if(s.phase!=="steal" || victims(s).indexOf(a.from)<0) return "You can't take from them.";
      steal(s,a.from,rng); s.phase=s.afterPossum; return null;
    case "store":
      if(s.phase!=="main") return "You can't trade now.";
      r=rate(s,p,a.give); if(a.give===a.get || P.res[a.give]<r) return "You need "+r+" "+NAMES[a.give].toLowerCase()+" for that.";
      if(!s.bank[a.get]) return "The store is out of "+NAMES[a.get].toLowerCase()+".";
      P.res[a.give]-=r; s.bank[a.give]+=r; gain(s,p,a.get,1); say(s,P.name+" swaps "+r+" "+NAMES[a.give].toLowerCase()+" for 1 "+NAMES[a.get].toLowerCase()+"."); return null;
    case "offer":
      if(s.phase!=="main") return "You can't trade now.";
      if(!s.players[a.to] || a.to===p) return "Pick someone to trade with.";
      if(!validBundle(a.give)||!validBundle(a.get)||!count(a.give)||!count(a.get)) return "Both sides need to give something.";
      if(RES.some(function(x){ return a.give[x] && a.get[x]; })) return "Don't swap a resource for itself.";
      if(!has(P.res,a.give)) return "You don't have that to give.";
      s.offer={to:a.to,give:a.give,get:a.get}; s.offers++; return null;
    case "answer":
      if(!s.offer) return "There's no offer.";
      var o=s.offer, T=s.players[o.to];
      if(a.yes && !has(T.res,o.get)) return T.name+" doesn't have those cards.";
      s.offer=null;
      if(!a.yes){ say(s,T.name+" says no to the swap."); return null; }
      RES.forEach(function(x){ var g=o.give[x]||0,t=o.get[x]||0; P.res[x]+=t-g; T.res[x]+=g-t; });
      say(s,P.name+" swaps "+listRes(o.give)+" for "+listRes(o.get)+" with "+T.name+"."); return null;
    case "end":
      if(s.phase!=="main") return "Finish your move first.";
      P.kit=P.kit.concat(P.fresh); P.fresh=[]; s.played=false; s.offers=0; s.turns++;
      s.turn=(p+1)%s.players.length; s.phase="roll"; checkWin(s); return null;
    }
    return "Unknown move.";
  }
  function decider(s){ return s.offer ? s.offer.to : s.phase==="discard" ? Number(Object.keys(s.discards)[0]) : s.turn; }

  // ---------- computer players ----------
  function spotValue(s,p,v){
    var have={}, val=0;
    owned(s,p,"hut").concat(owned(s,p,"station")).forEach(function(x){ GEO.verts[x].h.forEach(function(h){ have[s.terr[h]]=1; }); });
    GEO.verts[v].h.forEach(function(h){ val+=pips(s.num[h])*(have[s.terr[h]]?1:1.35); have[s.terr[h]]=1; });
    s.wharves.forEach(function(w){ if(GEO.edges[w.e].a===v||GEO.edges[w.e].b===v) val+=1; });
    return val;
  }
  function top(list,f){ var b=null,bv=-1e9; list.forEach(function(x){ var v=f(x); if(v>bv){ bv=v; b=x; } }); return b; }
  function reachScore(s,p,e){ // how good is the best hut site this track leads to, within two steps
    var best=0;
    [GEO.edges[e].a,GEO.edges[e].b].forEach(function(v){
      if(s.vert[v] && s.vert[v].p!==p) return;
      if(canHut(s,p,v,true)) best=Math.max(best,spotValue(s,p,v));
      GEO.verts[v].n.forEach(function(n){ if(canHut(s,p,n,true)) best=Math.max(best,spotValue(s,p,n)*0.6); });
    });
    return best;
  }
  function lack(h,c){ var o={}; Object.keys(c).forEach(function(r){ if(h[r]<c[r]) o[r]=c[r]-h[r]; }); return o; }
  function goalOf(s,p){
    var huts=owned(s,p,"hut"), out=[];
    if(huts.length<LIMIT.hut && spots(s,"hut").length) out.push("hut");
    if(huts.length && owned(s,p,"station").length<LIMIT.station) out.push("station");
    if(!spots(s,"hut").length && tracks(s,p).length<LIMIT.track && spots(s,"track").some(function(e){ return reachScore(s,p,e)>0; })) out.push("track");
    if(s.deck.length) out.push("kit");
    return top(out,function(g){ return -count(lack(s.players[p].res,COST[g]))-(g==="kit"?0.6:0)+(g==="station"?0.2:0); });
  }
  function bot(s,rng){
    var w=decider(s), P=s.players[w], p=s.turn;
    if(s.offer){
      var o=s.offer; if(!has(P.res,o.get) || points(s,p,true)>=GOAL-2) return {type:"answer",yes:false};
      var g=goalOf(s,p===w?p:w), need=g?lack(P.res,COST[g]):{}, helps=RES.some(function(r){ return o.give[r]&&need[r]; });
      var hurts=g&&RES.some(function(r){ return o.get[r] && P.res[r]-o.get[r]<(COST[g][r]||0); });
      return {type:"answer",yes:!hurts && (helps ? count(o.give)>=count(o.get) : count(o.give)>count(o.get))};
    }
    if(s.phase==="discard"){
      var give=empty(), left=Object.assign({},P.res);
      for(var k=0;k<s.discards[w];k++){ var r=top(RES,function(x){ return left[x]; }); left[r]--; give[r]++; }
      return {type:"discard",give:give};
    }
    if(s.phase==="setupHut") return {type:"hut",i:top(spots(s,"hut"),function(v){ return spotValue(s,p,v)+rng(); })};
    if(s.phase==="setupTrack" || s.phase==="crew") return {type:"track",i:top(spots(s,"track"),function(e){ return reachScore(s,p,e)+rng(); })};
    if(s.phase==="possum") return {type:"possum",i:top(spots(s,"possum"),function(h){
      var v=0; GEO.hexes[h].v.forEach(function(x){ var b=s.vert[x]; if(b) v+=(b.p===p?-3:1+points(s,b.p,true)/5)*(b.k==="station"?2:1); }); return v*pips(s.num[h])+rng(); })};
    if(s.phase==="steal") return {type:"steal",from:top(victims(s),function(j){ return points(s,j,true)*10+count(s.players[j].res); })};
    if(s.phase==="roll"){
      var blocked=GEO.hexes[s.possum].v.some(function(v){ return s.vert[v]&&s.vert[v].p===p; });
      if(!s.played && P.kit.indexOf("ranger")>=0 && blocked) return {type:"play",card:"ranger"};
      return {type:"roll"};
    }
    var hs=spots(s,"hut");
    if(has(P.res,COST.station) && owned(s,p,"hut").length && owned(s,p,"station").length<LIMIT.station)
      return {type:"station",i:top(owned(s,p,"hut"),function(v){ return spotValue(s,p,v); })};
    if(has(P.res,COST.hut) && hs.length && owned(s,p,"hut").length<LIMIT.hut) return {type:"hut",i:top(hs,function(v){ return spotValue(s,p,v); })};
    var goal=goalOf(s,p), miss=goal?lack(P.res,COST[goal]):{}, nMiss=count(miss);
    if(!s.played){
      if(P.kit.indexOf("ranger")>=0) return {type:"play",card:"ranger"};
      if(P.kit.indexOf("crew")>=0 && tracks(s,p).length<=LIMIT.track-2 && spots(s,"track").length) return {type:"play",card:"crew"};
      if(P.kit.indexOf("bulk")>=0 && nMiss && nMiss<=2 && has(s.bank,miss)){
        var take=Object.assign(empty(),miss); if(nMiss===1){ var ex=top(RES,function(x){ return s.bank[x]-take[x]*50; }); take[ex]++; }
        return {type:"play",card:"bulk",take:take};
      }
      if(P.kit.indexOf("corner")>=0){
        var cr=top(RES,function(x){ return s.players.reduce(function(a,q,j){ return a+(j===p?0:q.res[x]); },0); });
        if(s.players.reduce(function(a,q,j){ return a+(j===p?0:q.res[cr]); },0)>=3) return {type:"play",card:"corner",res:cr};
      }
    }
    if(goal==="track" && !nMiss){ var e=top(spots(s,"track"),function(x){ return reachScore(s,p,x)+rng()*0.1; }); return {type:"track",i:e}; }
    if(goal==="kit" && !nMiss) return {type:"kit"};
    if(nMiss){
      var want=Object.keys(miss)[0], spare=RES.filter(function(x){ return P.res[x]-(COST[goal][x]||0)>=rate(s,p,x); });
      if(spare.length && s.bank[want]) return {type:"store",give:spare[0],get:want};
      var extra=top(RES,function(x){ return P.res[x]-(COST[goal][x]||0); });
      if(s.offers<2 && P.res[extra]-(COST[goal][extra]||0)>=2 && extra!==want){
        var others=s.players.map(function(_,j){ return j; }).filter(function(j){ return j!==p && count(s.players[j].res)>0; });
        if(others.length){ var gv=empty(),gt=empty(); gv[extra]=s.offers?2:1; gt[want]=1; return {type:"offer",to:others[Math.floor(rng()*others.length)],give:gv,get:gt}; }
      }
    }
    if(count(P.res)>7){
      if(s.deck.length && has(P.res,COST.kit)) return {type:"kit"};
      if(has(P.res,COST.track) && tracks(s,p).length<LIMIT.track && spots(s,"track").length) return {type:"track",i:top(spots(s,"track"),function(x){ return reachScore(s,p,x)+rng(); })};
    }
    return {type:"end"};
  }

  root.BackblocksEngine={GEO:GEO,RES:RES,NAMES:NAMES,COST:COST,KIT:KIT,LIMIT:LIMIT,GOAL:GOAL,create:create,act:act,bot:bot,decider:decider,points:points,spots:spots,rate:rate,has:has,count:count,
    empty:empty,victims:victims,longestFor:longestFor,owned:owned,tracks:tracks,pips:pips,listRes:listRes};
})(typeof window==="undefined"?globalThis:window);
