/* Backblocks: screen. All rules live in backblocks-engine.js. */
(function(){
  "use strict";
  var E = BackblocksEngine, G = E.GEO, KEY = "gamenight-backblocks-v1", root = document.getElementById("screen-backblocks");
  var COL = ["#d6362b","#2467c9","#f4f1e8","#7b3fa6"], INK = ["#fff","#fff","#16211c","#fff"];
  var TER = {timber:"#2c6e49", ironsand:"#4b4a52", wool:"#9cc75b", kumara:"#c9772b", stone:"#93a3ad", wetland:"#5e8f8a"};
  var TNAME = {timber:"Bush", ironsand:"Black sand", wool:"Paddock", kumara:"Garden", stone:"Ranges", wetland:"Wetland"};
  var s = GN.load(KEY), mode = null, tab = "log", timer = null, live = false, seen = -1, esc = GN.esc;
  if(s && (s.v !== 1 || !s.terr)) s = null;
  var MOTIF = { // drawn around 0,0 in a hex of radius 1
    timber:'<g fill="#a9d18e"><path d="M-.45-.62-.2-.2h-.14l.18.3h-.58l.18-.3h-.14Z"/><path d="M.42-.6.67-.18H.53l.18.3H.13l.18-.3H.17Z"/></g>',
    ironsand:'<g fill="none" stroke="#8d8a99" stroke-width=".07" stroke-linecap="round"><path d="M-.6-.45q.2-.14.4 0t.4 0 .4 0M-.6-.2q.2-.14.4 0t.4 0 .4 0"/></g>',
    wool:'<g><circle cx="-.33" cy="-.38" r=".17" fill="#fff"/><circle cx="-.12" cy="-.4" r=".15" fill="#fff"/><circle cx=".05" cy="-.42" r=".08" fill="#2a2a2a"/><circle cx=".35" cy="-.2" r=".14" fill="#fff"/><circle cx=".5" cy="-.23" r=".07" fill="#2a2a2a"/></g>',
    kumara:'<g stroke="#7a3d12" stroke-width=".09" stroke-linecap="round"><path d="M-.55-.5h1.1M-.62-.28h1.24"/></g><g fill="#f0d27a"><circle cx="-.3" cy="-.5" r=".07"/><circle cx=".1" cy="-.5" r=".07"/><circle cx="-.1" cy="-.28" r=".07"/><circle cx=".35" cy="-.28" r=".07"/></g>',
    stone:'<path d="M-.65-.1-.25-.65l.22.3L.2-.6l.45.5Z" fill="#5f6f79"/><path d="m-.25-.65-.14.2.12.05.1-.06.05.02ZM.2-.6.08-.45l.14.04.13-.03Z" fill="#fff"/>',
    wetland:'<g stroke="#d9e6b5" stroke-width=".06" stroke-linecap="round"><path d="M-.3-.1v-.45M-.12-.1v-.6M.1-.1v-.5M.3-.1v-.38"/></g><path d="M-.6.05h1.2" stroke="#b5d9d6" stroke-width=".08" stroke-linecap="round"/>' };
  var ART = '<svg viewBox="0 0 320 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+[["timber",60,42],["wool",130,42],["stone",200,42],["kumara",270,42],["ironsand",95,103],["wetland",165,103],["timber",235,103]].map(function(h){ return '<g transform="translate('+h[1]+' '+h[2]+') scale(39)"><path d="M0-1 .866-.5V.5L0 1-.866.5V-.5Z" fill="'+TER[h[0]]+'" stroke="#f3e3bd" stroke-width=".09"/>'+MOTIF[h[0]]+'</g>'; }).join("")+'</svg>';
  function costLine(c){ return E.RES.filter(function(r){ return c[r]; }).map(function(r){ return c[r]+' '+E.NAMES[r].toLowerCase(); }).join(", "); }
  var RULES = '<p>First to 10 points on their own turn wins. A hut is worth 1 and a station is worth 2.</p>'+
    '<p>To start, everyone places a hut and a track, then a second pair in reverse order. The second hut collects one card from each hex it touches.</p>'+
    '<p>Each turn, roll the dice. Every hut beside a hex with that number collects one resource, and stations collect two. Then build and trade as much as you like.</p>'+
    '<table class="costs"><tr><td>Track</td><td>'+costLine(E.COST.track)+'</td></tr><tr><td>Hut</td><td>'+costLine(E.COST.hut)+'</td></tr><tr><td>Station</td><td>'+costLine(E.COST.station)+'</td></tr><tr><td>Kit card</td><td>'+costLine(E.COST.kit)+'</td></tr></table>'+
    '<p>Roll a 7 and the possum moves. Anyone holding more than 7 cards loses half. The roller picks the possum\'s new hex, which stops producing, and takes a card from someone beside it.</p>'+
    '<p>Swap 4 of one resource for any 1 at the store. Huts on a wharf get a better rate: 3 to 1, or 2 to 1 for the resource shown.</p>'+
    '<p>The longest haul (5 or more connected tracks) is worth 2 points, and so is head ranger (3 or more rangers played). Both can be taken off you.</p><p>Kit cards: '+Object.keys(E.KIT).map(function(k){ return '<b>'+E.KIT[k].name+'</b>. '+E.KIT[k].text; }).join(' ')+' You can play one a turn, but not on the turn you buy it.</p>';

  function save(){ GN.save(KEY, s); }
  function people(){ return s.players.filter(function(p){ return !p.bot; }).length; }
  function human(){ return s && s.phase!=="over" && !s.players[E.decider(s)].bot; }
  // Hands are secret, so with two or more people the screen is covered until the right person has the phone.
  function viewer(){
    if(people()===1) return s.players.findIndex(function(p){ return !p.bot; });
    return human() && (seen===E.decider(s)) ? seen : -1;
  }
  function go(a){
    var before = s.turn, err = E.act(s, a, GN.rng);
    if(err){ GN.toast(err); return false; }
    if(s.turn!==before || ["track","hut","station"].indexOf(a.type)>=0) mode = null;
    save(); draw(); return true;
  }
  function tick(){
    clearTimeout(timer);
    if(!live || !s || s.phase==="over") return;
    if(human()){ if(people()>1 && seen!==E.decider(s) && !GN.isAsking()) cover(); return; }
    timer = setTimeout(function(){ if(GN.isAsking()){ tick(); return; } go(E.bot(s, GN.rng)); }, GN.calm()?300:s.phase.indexOf("setup")===0?450:700);
  }
  function cover(){
    var w = E.decider(s), n = esc(s.players[w].name);
    GN.ask('<h2>Pass the phone to '+n+'</h2><p>'+(s.offer?'There\'s a swap to look at.':s.phase==="discard"?'The possum got in. Time to lose some cards.':'It\'s your turn.')+'</p><button class="btn btn-primary focus-ring" data-pick="ok">I\'m '+n+'</button>', function(){ seen = w; draw(); }, {locked:true, cover:true});
  }
  function setup(){
    GN.setup(root, {key:"gamenight-backblocks-setup", min:2, max:4, cls:"back", title:"Backblocks", tag:"Carve a living out of a wild island. Mind the possum.", art:ART, colors:COL, rules:RULES,
      players:[{name:"Player 1",bot:false},{name:"Moana",bot:true},{name:"Jack",bot:true}],
      start:function(p){ s = E.create(p, {}, GN.rng); seen = -1; mode = null; tab = "log"; save(); draw(); window.scrollTo(0,0); }});
  }
  function targets(){
    if(!human() || s.offer) return null;
    if(s.phase==="setupHut") return "hut"; if(s.phase==="setupTrack"||s.phase==="crew") return "track"; if(s.phase==="possum") return "possum";
    return s.phase==="main" ? mode : null;
  }
  function f(n){ return n.toFixed(3); }
  function board(){
    var t = targets(), P = 0.62, o = '<svg class="bboard" viewBox="'+[-P,-P,G.w+2*P,G.h+2*P].map(f).join(" ")+'" role="group" aria-label="Island map">';
    var cx = G.w/2, cy = G.h/2;
    s.wharves.forEach(function(w){
      var a=G.verts[G.edges[w.e].a], b=G.verts[G.edges[w.e].b], h=G.hexes[G.edges[w.e].h[0]], mx=(a.x+b.x)/2, my=(a.y+b.y)/2, dx=mx-h.x, dy=my-h.y, x=mx+dx*.45, y=my+dy*.45;
      o+='<g><path d="M'+f(a.x)+' '+f(a.y)+'L'+f(x)+' '+f(y)+'L'+f(b.x)+' '+f(b.y)+'" fill="none" stroke="#8a5a2b" stroke-width=".07"/><circle cx="'+f(x)+'" cy="'+f(y)+'" r=".25" fill="'+(w.t==="any"?"#fff8e6":TER[w.t])+'" stroke="#fff8e6" stroke-width=".05"/><text x="'+f(x)+'" y="'+f(y+.08)+'" font-size=".23" fill="'+(w.t==="any"?"#16211c":"#fff")+'">'+(w.t==="any"?"3:1":"2:1")+'</text><title>'+(w.t==="any"?"Any resource, 3 to 1":E.NAMES[w.t]+", 2 to 1")+'</title></g>';
    });
    G.hexes.forEach(function(h,i){
      var n=s.num[i], hot=E.pips(n)===5, hit=s.phase==="main" && n===s.dice[0]+s.dice[1];
      o+='<g transform="translate('+f(h.x)+' '+f(h.y)+')"><path d="M0-1 .866-.5V.5L0 1-.866.5V-.5Z" fill="'+TER[s.terr[i]]+'" stroke="#f3e3bd" stroke-width=".09"/>'+MOTIF[s.terr[i]]+
        (n?'<circle cy=".32" r=".34" fill="'+(hit?"#ffe45c":"#fff8e6")+'"/><text y=".43" font-size=".38" fill="'+(hot?"#b3261e":"#16211c")+'">'+n+'</text><g fill="'+(hot?"#b3261e":"#16211c")+'">'+new Array(E.pips(n)+1).join("x").split("").map(function(_,k){ return '<circle cx="'+f((k-(E.pips(n)-1)/2)*.09)+'" cy=".54" r=".03"/>'; }).join("")+'</g>':'')+
        (s.possum===i?'<g transform="translate(0 .28)"><path d="M.2.2q.45.1.35-.3" stroke="#3a2418" stroke-width=".11" fill="none" stroke-linecap="round"/><ellipse cy=".1" rx=".32" ry=".28" fill="#6d4a33"/><path d="m-.26-.22-.06-.24.22.12ZM.26-.22l.06-.24-.22.12Z" fill="#6d4a33"/><circle cy="-.16" r=".25" fill="#8a6246"/><circle cx="-.1" cy="-.19" r=".055"/><circle cx=".1" cy="-.19" r=".055"/><circle cy="-.06" r=".045" fill="#e58f8f"/></g>':'')+'</g>';
    });
    Object.keys(s.edge).forEach(function(e){ var a=G.verts[G.edges[e].a], b=G.verts[G.edges[e].b], q=.16, d='x1="'+f(a.x+(b.x-a.x)*q)+'" y1="'+f(a.y+(b.y-a.y)*q)+'" x2="'+f(b.x+(a.x-b.x)*q)+'" y2="'+f(b.y+(a.y-b.y)*q)+'"';
      o+='<line '+d+' stroke="#16211c" stroke-width=".23" stroke-linecap="round"/><line '+d+' stroke="'+COL[s.edge[e]]+'" stroke-width=".15" stroke-linecap="round"/>'; });
    Object.keys(s.vert).forEach(function(v){ var g=G.verts[v], b=s.vert[v];
      o+='<g transform="translate('+f(g.x)+' '+f(g.y)+')" fill="'+COL[b.p]+'" stroke="#16211c" stroke-width=".05" stroke-linejoin="round"><path d="'+(b.k==="hut"?'M-.2.18V-.05L0-.24.2-.05V.18Z':'M-.32.22V-.06L-.14-.34.04-.1H.32V.22Z')+'"/><title>'+esc(s.players[b.p].name)+(b.k==="hut"?' hut':' station')+'</title></g>'; });
    if(t) E.spots(s,t).forEach(function(i){
      var x,y,r=.2; if(t==="track"){ x=(G.verts[G.edges[i].a].x+G.verts[G.edges[i].b].x)/2; y=(G.verts[G.edges[i].a].y+G.verts[G.edges[i].b].y)/2; } else if(t==="possum"){ x=G.hexes[i].x; y=G.hexes[i].y; r=.3; } else { x=G.verts[i].x; y=G.verts[i].y; }
      o+='<g class="spot" role="button" tabindex="0" data-spot="'+i+'" aria-label="'+(t==="possum"?'Move possum to '+TNAME[s.terr[i]]+' '+(s.num[i]||''):'Place '+t+' here')+'"><circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+(t==="possum"?.8:.36)+'" fill="transparent"/><circle class="ring" cx="'+f(x)+'" cy="'+f(y)+'" r="'+r+'"/></g>'; });
    return o+'</svg>';
  }
  function btn(a,t,cls,off){ return '<button class="btn '+(cls||'btn-primary')+' focus-ring" data-a="'+a+'"'+(off?' disabled':'')+'>'+t+'</button>'; }
  function swatch(r){ return '<svg class="rsw" viewBox="-1 -1 2 2" aria-hidden="true"><path d="M0-1 .866-.5V.5L0 1-.866.5V-.5Z" fill="'+TER[r]+'"/>'+MOTIF[r]+'</svg>'; }
  function actions(){
    if(s.phase==="over") return '<div class="gwin"><h2>'+esc(s.players[s.winner].name)+' wins!</h2><p>'+s.players.map(function(p,i){ return esc(p.name)+' '+E.points(s,i); }).join(' · ')+'</p>'+btn("new","Play again")+'</div>';
    var w=E.decider(s), P=s.players[s.turn];
    if(!human()) return '<p class="wait">'+esc(s.players[w].name)+' is thinking&hellip;</p>';
    if(people()>1 && seen!==w) return '<p class="wait">Pass the phone to '+esc(s.players[w].name)+'.</p>'+btn("cover","Ready");
    if(s.offer) return '<p><b>'+esc(P.name)+'</b> offers you <b>'+E.listRes(s.offer.give)+'</b> for <b>'+E.listRes(s.offer.get)+'</b>.</p><div class="grow">'+btn("no","No thanks","btn-ghost")+btn("yes","Swap","btn-primary",!E.has(s.players[w].res,s.offer.get))+'</div>';
    switch(s.phase){
      case "setupHut": return '<p><b>'+esc(P.name)+'</b>, tap a corner to place your '+(s.step<s.players.length?'first':'second')+' hut. More dots under a number means it comes up more often.</p>';
      case "setupTrack": return '<p>Now tap an edge beside that hut to cut a track.</p>';
      case "crew": return '<p>Tap the map to cut '+s.free+' free track'+(s.free>1?'s':'')+'.</p>';
      case "possum": return '<p>Tap a hex to send the possum there.</p>';
      case "steal": return '<p>Take a card from:</p><div class="grow">'+E.victims(s).map(function(v){ return '<button class="btn btn-primary focus-ring" data-from="'+v+'">'+esc(s.players[v].name)+'</button>'; }).join("")+'</div>';
      case "discard": return '<p>The possum got into your stores. Lose '+s.discards[w]+' cards.</p>'+btn("discard","Choose cards");
      case "roll": return btn("roll","Roll the dice");
    }
    var kinds=[["track","Track"],["hut","Hut"],["station","Station"]];
    return '<div class="bbuild">'+kinds.map(function(k){ var ok=E.has(P.res,E.COST[k[0]]) && E.spots(s,k[0]).length>0;
        return '<button class="focus-ring" data-mode="'+k[0]+'" aria-pressed="'+(mode===k[0])+'"'+(ok?'':' disabled')+'><b>'+k[1]+'</b><small>'+costLine(E.COST[k[0]])+'</small></button>'; }).join("")+
      '<button class="focus-ring" data-a="kit"'+(E.has(P.res,E.COST.kit)&&s.deck.length?'':' disabled')+'><b>Kit card</b><small>'+costLine(E.COST.kit)+'</small></button></div>'+
      (mode?'<p>Tap a glowing spot on the map.</p>':'')+'<div class="grow">'+btn("store","Store","btn-ghost")+btn("swap","Swap with a player","btn-ghost")+btn("end","End turn")+'</div>';
  }
  function hand(){
    var v=viewer(); if(v<0) return "";
    var P=s.players[v], kit=P.kit.concat(P.fresh);
    return '<div class="card hand"><h2>'+(people()>1?esc(P.name)+'\'s hand':'Your hand')+'</h2><div class="rhand">'+E.RES.map(function(r){ return '<div class="'+(P.res[r]?'':'none')+'">'+swatch(r)+'<b>'+P.res[r]+'</b><small>'+E.NAMES[r]+'</small></div>'; }).join("")+'</div>'+
      (kit.length?'<div class="chips">'+kit.map(function(c,i){ var ok=c!=="landmark" && i<P.kit.length && !s.played && v===s.turn && human() && !s.offer && (s.phase==="main"||s.phase==="roll"); return '<button class="dchip focus-ring" style="--g:var(--gold)" data-card="'+c+'"'+(ok?'':' aria-disabled="true"')+'>'+E.KIT[c].name+(i>=P.kit.length&&c!=="landmark"?' (next turn)':'')+'</button>'; }).join("")+'</div>':'')+'</div>';
  }
  function scores(){
    var v=viewer();
    return '<div class="bplayers">'+s.players.map(function(p,i){ return '<section class="'+(i===s.turn?'now':'')+'" style="--p:'+COL[i]+';--pi:'+INK[i]+'"><b class="pts">'+E.points(s,i,s.phase!=="over"&&i!==v)+'</b><div><b>'+esc(p.name)+'</b><small>'+E.count(p.res)+' in hand · '+(p.kit.length+p.fresh.length)+' kit<br>Rangers played: '+p.rangers+'</small>'+(s.longest===i?'<em>Longest haul</em>':'')+(s.ranger===i?'<em>Head ranger</em>':'')+'</div></section>'; }).join("")+'</div>';
  }
  function draw(){
    if(!s){ setup(); return; }
    root.oninput=null; root.onclick=click;
    root.innerHTML='<div class="gtop"><a class="back-link focus-ring" href="#hub">&larr; All games</a><button class="btn btn-ghost btn-small focus-ring" data-a="new">New game</button></div><h1 class="sr">Backblocks</h1>'+
      '<div class="alayout"><div>'+scores()+'<div class="sea">'+board()+'<div class="dice">'+GN.die(s.dice[0])+GN.die(s.dice[1])+'</div></div></div><div class="aside"><div class="card gact">'+actions()+'</div>'+hand()+
      '<div class="gtabs" role="group" aria-label="Show"><button class="focus-ring" data-tab="log" aria-pressed="'+(tab==="log")+'">What happened</button><button class="focus-ring" data-tab="rules" aria-pressed="'+(tab==="rules")+'">Rules and costs</button></div>'+
      (tab==="log"?'<ol class="glog">'+s.log.slice(-14).reverse().map(function(l){ return '<li>'+esc(l)+'</li>'; }).join("")+'</ol>':'<div class="rules gr">'+RULES+'</div>')+'</div></div>';
    tick();
  }
  // Count picker used for discards, bulk orders and swaps.
  function counter(id, o, max){ return '<div class="cnt">'+E.RES.map(function(r){ return '<div>'+swatch(r)+'<span>'+E.NAMES[r]+(max?' <small>of '+max[r]+'</small>':'')+'</span><button class="stepper-btn focus-ring" data-pick="'+id+'-'+r+'" aria-label="Fewer '+E.NAMES[r]+'"'+(o[r]?'':' disabled')+'>&minus;</button><b>'+o[r]+'</b><button class="stepper-btn focus-ring" data-pick="'+id+'+'+r+'" aria-label="More '+E.NAMES[r]+'"'+(max&&o[r]>=max[r]?' disabled':'')+'>+</button></div>'; }).join("")+'</div>'; }
  function step(o, v){ o[v.slice(2)] = Math.max(0, o[v.slice(2)] + (v[1]==="+"?1:-1)); }
  function pickN(title, n, max, done){
    var o=E.empty(); (function show(){
      GN.ask('<h2>'+title+'</h2>'+counter("a",o,max)+'<div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Back</button><button class="btn btn-primary focus-ring" data-pick="ok"'+(E.count(o)===n?'':' disabled')+'>'+E.count(o)+' of '+n+' chosen</button></div>', function(v){
        if(v==="no") return; if(v==="ok") return done(o); step(o,v); show(); return false; });
    })();
  }
  function store(){
    var P=s.players[s.turn], give=null, get=null; (function show(){
      GN.ask('<h2>Trade at the store</h2><h3>Give</h3><div class="chip-row">'+E.RES.map(function(r){ var n=E.rate(s,s.turn,r); return '<button class="chip focus-ring" data-pick="g'+r+'" aria-pressed="'+(give===r)+'"'+(P.res[r]<n?' disabled':'')+'><span>'+n+' '+E.NAMES[r]+'</span><span class="val">you have '+P.res[r]+'</span></button>'; }).join("")+'</div><h3>Get</h3><div class="chip-row">'+E.RES.map(function(r){ return '<button class="chip focus-ring" data-pick="r'+r+'" aria-pressed="'+(get===r)+'"'+(r===give||!s.bank[r]?' disabled':'')+'><span>1 '+E.NAMES[r]+'</span></button>'; }).join("")+'</div><div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Cancel</button><button class="btn btn-primary focus-ring" data-pick="ok"'+(give&&get?'':' disabled')+'>Trade</button></div>', function(v){
        if(v==="no") return; if(v==="ok") return go({type:"store",give:give,get:get});
        if(v[0]==="g"){ give=v.slice(1); if(get===give) get=null; } else get=v.slice(1); show(); return false; });
    })();
  }
  function swap(){
    var others=s.players.map(function(_,i){ return i; }).filter(function(i){ return i!==s.turn; }), to=others[0], g=E.empty(), t=E.empty(); (function show(){
      GN.ask('<h2>Offer a swap</h2><div class="chip-row">'+others.map(function(i){ return '<button class="chip focus-ring" data-pick="t'+i+'" aria-pressed="'+(i===to)+'"><span>'+esc(s.players[i].name)+'</span></button>'; }).join("")+'</div><h3>You give</h3>'+counter("a",g,s.players[s.turn].res)+'<h3>You get</h3>'+counter("b",t)+'<div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Cancel</button><button class="btn btn-primary focus-ring" data-pick="ok">Send offer</button></div>', function(v){
        if(v==="no") return; if(v==="ok") return go({type:"offer",to:to,give:g,get:t});
        if(v[0]==="t") to=Number(v.slice(1)); else step(v[0]==="a"?g:t,v); show(); return false; });
    })();
  }
  function card(c, el){
    if(el.getAttribute("aria-disabled")){ GN.toast(E.KIT[c].text+(c==="landmark"?"":" You can't play it right now.")); return; }
    GN.ask('<h2>'+E.KIT[c].name+'</h2><p>'+E.KIT[c].text+'</p>'+(c==="corner"?'<div class="chip-row">'+E.RES.map(function(r){ return '<button class="chip focus-ring" data-pick="'+r+'"><span>'+E.NAMES[r]+'</span></button>'; }).join("")+'</div>':'')+'<div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Keep it</button>'+(c==="corner"?'':'<button class="btn btn-primary focus-ring" data-pick="ok">Play it</button>')+'</div>', function(v){
      if(v==="no") return;
      if(c==="bulk"){ pickN("Take any 2", 2, s.bank, function(o){ return go({type:"play",card:c,take:o}); }); return false; }
      return go({type:"play",card:c,res:v});
    });
  }
  function click(e){
    var sp=e.target.closest("[data-spot]");
    if(sp){ if(human()) go({type:targets(), i:Number(sp.dataset.spot)}); return; }
    var b=e.target.closest("button"); if(!b) return; var d=b.dataset;
    if(d.tab){ tab=d.tab; draw(); return; }
    if(d.a==="new"){ if(s.phase==="over"){ s=null; save(); draw(); } else GN.confirm("Start a new game?","This game will be lost.","New game",function(){ s=null; save(); draw(); }); return; }
    if(d.a==="cover"){ cover(); return; }
    if(d.card){ card(d.card,b); return; }
    if(!human()) return;
    if(d.mode){ mode=mode===d.mode?null:d.mode; draw(); }
    else if(d.from) go({type:"steal",from:Number(d.from)});
    else if(d.a==="discard"){ var w=E.decider(s); pickN("Lose "+s.discards[w]+" cards", s.discards[w], s.players[w].res, function(o){ return go({type:"discard",give:o}); }); }
    else if(d.a==="store") store(); else if(d.a==="swap") swap();
    else if(d.a==="yes"||d.a==="no") go({type:"answer",yes:d.a==="yes"});
    else if(d.a) go({type:d.a});
  }
  root.addEventListener("keydown", function(e){ if((e.key==="Enter"||e.key===" ") && e.target.dataset && e.target.dataset.spot!==undefined){ e.preventDefault(); go({type:targets(), i:Number(e.target.dataset.spot)}); } });
  document.addEventListener("gn:route", function(e){ live=e.detail==="backblocks"; seen=-1; if(live) draw(); else clearTimeout(timer); });
})();
