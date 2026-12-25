/* Quarter Acre: screen. All rules live in acre-engine.js. */
(function(){
  "use strict";
  var E = AcreEngine, B = E.BOARD, KEY = "gamenight-acre-v1", root = document.getElementById("screen-acre");
  var COL = ["#d6452f","#1f73b7","#e0a011","#2f8f57","#8a4fbf","#d2558f"];
  var s = GN.load(KEY), sel = null, tab = "deeds", timer = null, live = false;
  if(s && (s.v !== 1 || !Array.isArray(s.players))) s = null;
  var esc = GN.esc, $$ = E.money;
  var ART = '<svg viewBox="0 0 320 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 92 62 44l44 30 66-54 60 48 40-22 48 38v56H0Z" fill="#2f6b52"/><path d="m172 20-27 22 14 5 12-7 14 9 12-9Z" fill="#fff"/><path d="M0 104h320v26H0Z" fill="#e7b84b"/><path d="M196 74l34-22 34 22v40h-68Z" fill="#fdf6e6"/><path d="m188 78 42-30 42 30-5 6-37-26-37 26Z" fill="#c4412d"/><path d="M222 86h16v28h-16Z" fill="#1f5f78"/><path d="M202 84h12v12h-12ZM246 84h12v12h-12Z" fill="#9fd0e0"/><path d="M30 118V82m0 4c-12-14-20-8-20-8m20 8c12-14 20-8 20-8m-20 8c-4-16-14-16-14-16m14 16c4-16 14-16 14-16" stroke="#153226" stroke-width="4" fill="none" stroke-linecap="round"/></svg>';
  var RULES = '<p>Roll and move clockwise. Land on a town, ferry or power plant nobody owns and you can buy it. If you pass, it goes to auction. Land on someone else\'s and you pay them.</p>'+
    '<p>Own every town in a region and bare-land rent doubles. You can then build baches there, spread evenly. After four baches a town takes one lodge. Buildings sell back for half price.</p>'+
    '<p>Short of cash? Sell buildings, mortgage property for half its price or make a trade. Paying off a mortgage costs 10% extra. If you still can\'t pay, you\'re out.</p>'+
    '<p>Rolling a double earns another turn, but three in a row leaves you fogged in. To get out, roll a double, pay $60k or use a card. After three failed rolls you must pay. Passing Payday earns $180k.</p>'+
    '<p>Last player standing wins. In a timed game, the most cash, property and buildings wins. Place names are real. Prices and rents are made up for the game.</p>';

  function save(){ GN.save(KEY, s); }
  function human(){ return s && s.phase !== "over" && !s.players[E.decider(s)].bot; }
  function go(a){
    var err = E.act(s, a, GN.rng);
    if(err){ GN.toast(err); return false; }
    save(); if(a.type === "roll" || a.type === "end") sel = null; draw(); return true;
  }
  function tick(){
    clearTimeout(timer);
    if(!live || !s || s.phase === "over" || human()) return;
    timer = setTimeout(function(){ if(GN.isAsking()){ tick(); return; } go(E.bot(s, GN.rng)); }, GN.calm() ? 350 : 750);
  }

  function setup(){
    GN.setup(root, {key:"gamenight-acre-setup", min:2, max:6, cls:"acre", title:"Quarter Acre", tag:"Own a slice of Aotearoa. Then charge your mates to visit.", art:ART, colors:COL, rules:RULES,
      players:[{name:"Player 1",bot:false},{name:"Kiri",bot:true},{name:"Tama",bot:true}],
      options:[{v:0,t:"Last one standing"},{v:15,t:"15 rounds"},{v:30,t:"30 rounds"}],
      start:function(p, o){ s = E.create(p, {maxRounds:o}, GN.rng); tab = "deeds"; save(); draw(); window.scrollTo(0,0); }});
  }

  function cell(i){ // 10 x 10 ring, Payday bottom right, clockwise
    if(i <= 9) return [10, 10-i]; if(i <= 18) return [19-i, 1]; if(i <= 27) return [1, i-17]; return [i-26, 10];
  }
  var ICON = {card:'<b class="yn">?</b>', ferry:'<svg viewBox="0 0 24 24"><path d="M3 14h18l-3 6H6ZM6 12V8h9l3 4ZM8 7V4h3v3Z"/></svg>', power:'<svg viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 9-13h-6Z"/></svg>', bill:'<svg viewBox="0 0 24 24"><path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2ZM8 7h8v2H8Zm0 4h8v2H8Z" fill-rule="evenodd"/></svg>',
    payday:'<b>$</b>', fog:'<svg viewBox="0 0 24 24"><path d="M3 7h13v2H3Zm5 4h13v2H8Zm-5 4h14v2H3Z"/></svg>', rest:'<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 1 9 8h-8v8a1 1 0 0 0 2 0h2a3 3 0 0 1-6 0v-8H3a9 9 0 0 1 9-8Z"/></svg>'};
  ICON.gofog = ICON.fog;
  function board(){
    var cells = B.map(function(b, i){
      var c = cell(i), o = s.owner[i], h = s.houses[i];
      var toks = s.players.map(function(p, k){ return !p.out && p.pos === i ? '<i class="tok'+(k===s.turn?' now':'')+'" style="background:'+COL[k]+'"></i>' : ''; }).join("");
      var label = b.name + (o >= 0 ? ", owned by " + s.players[o].name : "") + (h ? ", " + (h===5 ? "lodge" : h + " baches") : "");
      return '<button class="sq focus-ring t-'+b.type+(sel===i?' sel':'')+(s.mort[i]?' mort':'')+'" data-sq="'+i+'" aria-label="'+esc(label)+'" style="grid-area:'+c[0]+'/'+c[1]+(b.type==="town"?';--g:'+E.GROUPS[b.group].color:'')+(o>=0?';--o:'+COL[o]:'')+'">'+
        (b.type==="town" ? '<span class="bar">'+(h===5?'<em class="lodge"></em>':new Array(h+1).join('<em></em>'))+'</span><span class="cd">'+b.code+'</span>' : '<span class="ic">'+ICON[b.type]+'</span>')+
        (o>=0?'<span class="own"></span>':'')+(toks?'<span class="toks">'+toks+'</span>':'')+'</button>';
    }).join("");
    var p = s.players[s.turn];
    return '<div class="aboard">'+cells+'<div class="amid"><div class="who" style="--p:'+COL[s.turn]+'"><b>'+esc(p.name)+'</b><span>'+$$(p.cash)+'</span></div><div class="dice">'+GN.die(s.dice[0])+GN.die(s.dice[1])+'</div><p class="last">'+esc(s.card || s.log[s.log.length-1] || "")+'</p><small>Round '+(s.maxRounds?Math.min(s.round,s.maxRounds):s.round)+(s.maxRounds?' of '+s.maxRounds:'')+'</small></div></div>';
  }
  function btn(a, t, cls, off){ return '<button class="btn '+(cls||'btn-primary')+' focus-ring" data-a="'+a+'"'+(off?' disabled':'')+'>'+t+'</button>'; }

  function actions(){
    var p = s.players[s.turn], b = B[p.pos], h = "";
    if(s.phase === "over"){
      var rank = s.players.map(function(_,i){ return i; }).sort(function(x,y){ return E.worth(s,y)-E.worth(s,x); });
      return '<div class="gwin"><h2>'+esc(s.players[s.winner].name)+' wins!</h2><p>'+rank.map(function(i){ return esc(s.players[i].name)+' '+(s.players[i].out?'went broke':$$(E.worth(s,i))); }).join(' · ')+'</p>'+btn("new","Play again")+'</div>';
    }
    if(!human()) return '<p class="wait">'+esc(s.players[E.decider(s)].name)+' is thinking&hellip;</p>';
    if(s.offer) return offerCard();
    if(s.phase === "roll"){
      if(p.fog) h += '<p>You\'re fogged in. Roll a double to leave, or get out now.</p><div class="grow">'+btn("payfog","Pay "+$$(E.FOG_FEE),"btn-ghost",p.cash<E.FOG_FEE)+(p.passes?btn("passfog","Use fog card","btn-ghost"):'')+'</div>';
      return h + btn("roll","Roll the dice");
    }
    if(s.phase === "buy") return '<p><b>'+esc(b.name)+'</b> is for sale. You have '+$$(p.cash)+'.</p><div class="grow">'+btn("auction","Auction it","btn-ghost")+btn("buy","Buy for "+$$(b.price),"btn-primary",p.cash<b.price)+'</div>';
    if(s.phase === "auction"){
      var a = s.auction, w = a.live[a.at], c = s.players[w].cash;
      return '<p>Auction for <b>'+esc(B[a.space].name)+'</b>, list price '+$$(B[a.space].price)+'. '+(a.high>=0?'<b>'+esc(s.players[a.high].name)+'</b> leads on <b>'+$$(a.bid)+'</b>.':'No bids yet.')+'</p>'+
        '<p class="turnof" style="--p:'+COL[w]+'">'+esc(s.players[w].name)+' to bid, with '+$$(c)+'</p><div class="grow">'+
        [5,20,50].map(function(u){ return '<button class="btn btn-primary focus-ring" data-up="'+u+'"'+(a.bid+u>c?' disabled':'')+'>'+$$(a.bid+u)+'</button>'; }).join("")+btn("drop","Drop out","btn-ghost")+'</div>';
    }
    if(s.phase === "debt"){
      var need = s.debt.amount - p.cash, can = p.cash + E.raisable(s, s.turn) >= s.debt.amount;
      return '<p>You owe <b>'+$$(s.debt.amount)+'</b> for '+esc(s.debt.why)+'. '+(need<=0?'You have enough now.':can?'You need another <b>'+$$(need)+'</b>. Tap your property to sell or mortgage.':'Selling everything won\'t cover it.')+'</p>'+
        (can?btn("settle","Pay "+$$(s.debt.amount),"btn-primary",need>0):btn("bankrupt","Go broke","btn-danger"));
    }
    return '<div class="grow">'+btn("trade","Trade","btn-ghost")+btn("end", s.again ? "Roll again" : "End turn")+'</div>';
  }
  function offerCard(){
    var o = s.offer, side = function(list, cash){ return list.map(function(i){ return esc(B[i].name)+(s.mort[i]?' (mortgaged)':''); }).concat(cash?[$$(cash)]:[]).join(", ") || "nothing"; };
    return '<p class="turnof" style="--p:'+COL[o.to]+'">'+esc(s.players[o.to].name)+', you have an offer</p><p><b>'+esc(s.players[o.from].name)+'</b> gives '+side(o.give,o.giveCash)+'.<br>You give '+side(o.get,o.getCash)+'.</p><div class="grow">'+btn("no","No thanks","btn-ghost")+btn("yes","Accept")+'</div>';
  }
  function detail(){
    if(sel === null) return "";
    var i = sel, b = B[i], o = s.owner[i], h = '<div class="deed" style="--g:'+(b.type==="town"?E.GROUPS[b.group].color:'var(--felt)')+'"><header><h3>'+esc(b.name)+'</h3><span>'+(b.type==="town"?E.GROUPS[b.group].name:b.type==="ferry"?"Ferry":b.type==="power"?"Power":"")+'</span></header>';
    if(b.price){
      var facts = {town:function(){ var L=["Bare land","1 bach","2 baches","3 baches","4 baches","Lodge"]; return '<table>'+L.map(function(l,n){ return '<tr'+(s.houses[i]===n&&o>=0?' class="on"':'')+'><td>'+l+'</td><td>'+$$(E.townRent(i,n))+'</td></tr>'; }).join("")+'</table><p>Bare land is doubled when one player owns all of '+E.GROUPS[b.group].name+'. Each building costs '+$$(E.GROUPS[b.group].build)+'.</p>'; },
        ferry:function(){ return '<p>Rent is $25k, $55k, $110k or $210k when its owner has 1, 2, 3 or 4 ferries.</p>'; },
        power:function(){ return '<p>Rent is 4 times the dice in $k, or 10 times if one player owns both plants.</p>'; }}[b.type]();
      h += facts + '<p>'+(o<0?'For sale at '+$$(b.price):'Owned by '+esc(s.players[o].name)+(s.mort[i]?', mortgaged':''))+'</p>';
      if(o === s.turn && human() && !s.offer && ["act","roll","debt"].indexOf(s.phase) >= 0){
        var full = b.type==="town" && E.hasGroup(s,o,b.group), bt = "";
        if(full && s.phase!=="debt" && s.houses[i]<5) bt += btn("build", s.houses[i]===4?"Build lodge":"Build bach");
        if(s.houses[i]) bt += btn("sell","Sell building","btn-ghost");
        if(s.mort[i]){ if(s.phase!=="debt") bt += btn("unmortgage","Pay off "+$$(E.unmortCost(i)),"btn-ghost"); }
        else if(!E.groupBuilt(s,i)) bt += btn("mortgage","Mortgage for "+$$(E.mortValue(i)),"btn-ghost");
        h += '<div class="grow">'+bt+'</div>';
      }
    } else h += '<p>'+{payday:"Pass or land here to collect "+$$(E.PAYDAY)+".",fog:"Just visiting, unless the fog has rolled in on you.",rest:"Put your feet up. Nothing happens here.",gofog:"Go straight to Fogged In.",card:"Draw a card. Could go either way.",bill:"Pay "+$$(b.cost||0)+" to the bank."}[b.type]+'</p>';
    return h+'</div>';
  }
  function people(){
    return '<div class="aplayers">'+s.players.map(function(p,i){
      var list = E.propsOf(s,i);
      return '<section class="'+(i===s.turn?'now':'')+(p.out?' out':'')+'" style="--p:'+COL[i]+'"><header><b>'+esc(p.name)+'</b><span>'+(p.out?'Out':$$(p.cash))+'</span></header>'+
        (p.out?'':'<div class="chips">'+(list.length?list.map(function(j){ return '<button class="dchip focus-ring'+(s.mort[j]?' mort':'')+'" data-sq="'+j+'" style="--g:'+(B[j].type==="town"?E.GROUPS[B[j].group].color:'var(--ink-soft)')+'">'+esc(B[j].name)+(s.houses[j]?' <b>'+(s.houses[j]===5?'Lodge':'×'+s.houses[j])+'</b>':'')+'</button>'; }).join(""):'<small>No property yet</small>')+(p.passes?'<small>'+p.passes+' fog card'+(p.passes>1?'s':'')+'</small>':'')+'</div>')+'</section>'; }).join("")+'</div>';
  }
  function draw(){
    if(!s){ setup(); return; }
    root.oninput = null; root.onclick = click;
    root.innerHTML = '<div class="gtop"><a class="back-link focus-ring" href="#hub">&larr; All games</a><button class="btn btn-ghost btn-small focus-ring" data-a="new">New game</button></div><h1 class="sr">Quarter Acre</h1>'+
      '<div class="alayout"><div>'+board()+'</div><div class="aside"><div class="card gact">'+actions()+'</div>'+detail()+
      '<div class="gtabs" role="group" aria-label="Show"><button class="focus-ring" data-tab="deeds" aria-pressed="'+(tab==="deeds")+'">Players</button><button class="focus-ring" data-tab="log" aria-pressed="'+(tab==="log")+'">What happened</button><button class="focus-ring" data-tab="rules" aria-pressed="'+(tab==="rules")+'">Rules</button></div>'+
      (tab==="deeds"?people():tab==="log"?'<ol class="glog">'+s.log.slice().reverse().map(function(l){ return '<li>'+esc(l)+'</li>'; }).join("")+'</ol>':'<div class="rules gr">'+RULES+'</div>')+'</div></div>';
    tick();
  }
  function trade(){
    var me = s.turn, others = s.players.map(function(_,i){ return i; }).filter(function(i){ return i!==me && !s.players[i].out; }), to = others[0], give = [], get = [];
    function picks(p, list, k){ var ps = E.propsOf(s,p).filter(function(i){ return !E.groupBuilt(s,i); });
      return ps.length ? ps.map(function(i){ return '<button class="dchip focus-ring" data-pick="'+k+i+'" aria-pressed="'+(list.indexOf(i)>=0)+'" style="--g:'+(B[i].type==="town"?E.GROUPS[B[i].group].color:'var(--ink-soft)')+'">'+esc(B[i].name)+'</button>'; }).join("") : '<small>Nothing to trade</small>'; }
    var gc = 0, tc = 0;
    function show(){
      GN.ask('<h2>Make an offer</h2><div class="chip-row">'+others.map(function(i){ return '<button class="chip focus-ring" data-pick="t'+i+'" aria-pressed="'+(i===to)+'"><span>'+esc(s.players[i].name)+'</span></button>'; }).join("")+'</div>'+
        '<h3>You give</h3><div class="chips">'+picks(me,give,"g")+'</div><label class="cash">Cash ($k) <input id="acre-give" class="player-input" type="number" inputmode="numeric" min="0" value="'+gc+'"></label>'+
        '<h3>You get</h3><div class="chips">'+picks(to,get,"r")+'</div><label class="cash">Cash ($k) <input id="acre-get" class="player-input" type="number" inputmode="numeric" min="0" value="'+tc+'"></label>'+
        '<div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Cancel</button><button class="btn btn-primary focus-ring" data-pick="ok">Send offer</button></div>', function(v, d){
          gc = Math.max(0, Math.floor(Number(d.querySelector("#acre-give").value)||0)); tc = Math.max(0, Math.floor(Number(d.querySelector("#acre-get").value)||0));
          if(v==="no") return;
          if(v==="ok") return go({type:"offer",to:to,give:give,get:get,giveCash:gc,getCash:tc});
          var n = Number(v.slice(1)), l = v[0]==="g"?give:get;
          if(v[0]==="t"){ to = n; get = []; } else if(l.indexOf(n)>=0) l.splice(l.indexOf(n),1); else l.push(n);
          show(); return false;
        });
    }
    show();
  }
  function click(e){
    var b = e.target.closest("button"); if(!b) return; var d = b.dataset;
    if(d.sq !== undefined){ var n = Number(d.sq); sel = sel===n ? null : n; draw(); return; }
    if(d.tab){ tab = d.tab; draw(); return; }
    if(d.a === "new"){ if(s.phase==="over"){ s=null; save(); draw(); } else GN.confirm("Start a new game?","This game will be lost.","New game",function(){ s=null; save(); draw(); }); return; }
    if(!human()) return;
    if(d.up){ go({type:"bid",up:Number(d.up)}); return; }
    if(d.a === "trade") trade();
    else if(d.a === "yes" || d.a === "no") go({type:"answer",yes:d.a==="yes"});
    else if(d.a === "bankrupt") GN.confirm("Go broke?","You'll be out of the game.","Go broke",function(){ go({type:"bankrupt"}); });
    else if(d.a) go({type:d.a, i:sel});
  }
  document.addEventListener("gn:route", function(e){ live = e.detail === "acre"; if(live) draw(); else clearTimeout(timer); });
})();
