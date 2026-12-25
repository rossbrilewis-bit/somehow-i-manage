/* Quarter Acre: rules engine. No DOM here, so test/sim.mjs can play whole games in Node.
   All money is in thousands of dollars. Every action returns an error string, or null when it worked. */
(function(root){
  "use strict";
  var FOG = 9, PAYDAY = 180, FOG_FEE = 60, MAX_BACH = 32, MAX_LODGE = 10;
  var GROUPS = [
    {name:"Southland",      color:"#5b4a8a", build:50},
    {name:"West Coast",     color:"#2b8a83", build:60},
    {name:"Lower North",    color:"#c65a86", build:90},
    {name:"East Coast",     color:"#e0862a", build:100},
    {name:"Volcanic centre",color:"#b83a2c", build:130},
    {name:"Main centres",   color:"#d8b01f", build:150},
    {name:"Southern Lakes", color:"#2f7fc1", build:180},
    {name:"Auckland",       color:"#23694a", build:210}
  ];
  function town(name, code, group, price){ return {type:"town", name:name, code:code, group:group, price:price}; }
  function ferry(name, code){ return {type:"ferry", name:name, code:code, price:190}; }
  function power(name, code){ return {type:"power", name:name, code:code, price:140}; }
  function card(){ return {type:"card", name:"Yeah, Nah", code:"?"}; }
  function bill(name, code, cost){ return {type:"bill", name:name, code:code, cost:cost}; }
  var BOARD = [
    {type:"payday", name:"Payday", code:"PAY"},
    town("Bluff","BLUF",0,60), card(), town("Gore","GORE",0,70), town("Invercargill","INV",0,85),
    ferry("Foveaux Strait Ferry","FOV"), town("Westport","WEST",1,100), bill("Rates bill","RATE",120), town("Greymouth","GREY",1,110),
    {type:"fog", name:"Fogged In", code:"FOG"},
    town("Hokitika","HOKI",1,125), power("Wind Farm","WIND"), town("Whanganui","WHAN",2,145), town("Palmerston North","PALM",2,160),
    ferry("Cook Strait Ferry","COOK"), card(), town("Gisborne","GIS",3,175), town("Napier","NAPR",3,190),
    {type:"rest", name:"Long Weekend", code:"REST"},
    town("Ohakune","OHAK",4,205), card(), town("Rotorua","ROTO",4,220), town("Taupō","TAUP",4,235),
    ferry("Waiheke Ferry","WAIH"), town("Dunedin","DUN",5,250), town("Christchurch","CHCH",5,265), town("Wellington","WELL",5,285),
    {type:"gofog", name:"Fog Rolls In", code:"FOG!"},
    town("Wānaka","WANA",6,310), power("Geothermal Plant","GEO"), town("Queenstown","QTN",6,335),
    ferry("Bay of Islands Ferry","BAY"), card(), town("Devonport","DEVO",7,370), bill("Leaky roof","LEAK",90), town("Herne Bay","HERN",7,420)
  ];
  var CARDS = [
    {t:"Your sourdough stall sells out at the farmers' market.", cash:60},
    {t:"The neighbour's trampoline lands on your fence. Insurance pays up.", cash:110},
    {t:"You find a roll of notes in an old gumboot.", cash:30},
    {t:"Your bach photo wins a calendar competition.", cash:80},
    {t:"Tax refund. A real one, for once.", cash:140},
    {t:"You sell the boat. Best day of boat ownership.", cash:160},
    {t:"The ute fails its warrant.", cash:-70},
    {t:"You shout the whole rugby club fish and chips.", cash:-50},
    {t:"Seagulls got into the solar panels.", cash:-90},
    {t:"The heat pump gives up in July.", cash:-120},
    {t:"Speed camera on the Desert Road.", cash:-40},
    {t:"Builder finds something behind the wallboard. Pay $25k a bach and $90k a lodge.", perBach:25, perLodge:90},
    {t:"Council wants every deck re-inspected. Pay $15k a bach and $60k a lodge.", perBach:15, perLodge:60},
    {t:"Road trip to the capital. Go to Wellington.", to:26},
    {t:"Someone has a spare lift pass. Go to Queenstown.", to:30},
    {t:"Oysters are in season. Go to Bluff.", to:1},
    {t:"Mudpools and hot chips. Go to Rotorua.", to:21},
    {t:"You're needed on the next boat. Go to the nearest ferry.", nearest:"ferry"},
    {t:"Payday comes early. Go straight to Payday.", to:0},
    {t:"Wrong turn at the roundabout. Go back three spaces.", back:3},
    {t:"The runway disappears. You're fogged in.", fog:true},
    {t:"The pilot owes you one. Keep this to get out of the fog for free.", pass:true},
    {t:"A mate at the airport saves you a seat. Keep this to get out of the fog for free.", pass:true}
  ];
  function townRent(i, n){ // n: 0 land, 1-4 baches, 5 lodge
    var k = [0.08, 0.4, 1.1, 2.3, 3.0, 3.7][n];
    return Math.max(4, Math.round(BOARD[i].price * k * (0.75 + BOARD[i].group * 0.05) / 2) * 2);
  }
  function groupOf(g){ var out=[]; BOARD.forEach(function(s,i){ if(s.type==="town" && s.group===g) out.push(i); }); return out; }
  function ownable(i){ return !!BOARD[i].price; }

  function create(players, opts, rng){
    var s = { v:1, players: players.map(function(p){ return {name:p.name, bot:!!p.bot, cash:1500, pos:0, fog:0, passes:0, out:false}; }),
      owner: BOARD.map(function(){ return -1; }), houses: BOARD.map(function(){ return 0; }), mort: BOARD.map(function(){ return false; }),
      turn:0, round:1, maxRounds:(opts && opts.maxRounds)||0, phase:"roll", dice:[0,0], doubles:0, again:false,
      deck:[], card:null, auction:null, debt:null, offer:null, offered:false, winner:-1, log:[] };
    s.turn = Math.floor(rng() * players.length);
    say(s, s.players[s.turn].name + " goes first.");
    return s;
  }
  function say(s, t){ s.log.push(t); if(s.log.length > 60) s.log.shift(); }
  function cur(s){ return s.players[s.turn]; }
  function money(n){ return (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("en-NZ") + "k"; }
  function propsOf(s, p){ var o=[]; s.owner.forEach(function(w,i){ if(w===p) o.push(i); }); return o; }
  function hasGroup(s, p, g){ return groupOf(g).every(function(i){ return s.owner[i]===p; }); }
  function groupBuilt(s, i){ return BOARD[i].type==="town" && groupOf(BOARD[i].group).some(function(j){ return s.houses[j] > 0; }); }
  function supply(s){ var b=MAX_BACH, l=MAX_LODGE; s.houses.forEach(function(h){ if(h===5) l--; else b-=h; }); return {bach:b, lodge:l}; }
  function mortValue(i){ return Math.floor(BOARD[i].price/2); }
  function unmortCost(i){ return Math.ceil(mortValue(i)*1.1); }
  function rent(s, i, roll, boosted){
    var o = s.owner[i], b = BOARD[i];
    if(o < 0 || s.mort[i]) return 0;
    if(b.type==="town"){
      var n = s.houses[i];
      return townRent(i, n) * (n===0 && hasGroup(s, o, b.group) ? 2 : 1);
    }
    var same = propsOf(s, o).filter(function(j){ return BOARD[j].type===b.type; }).length;
    if(b.type==="ferry") return [0,25,55,110,210][same] * (boosted ? 2 : 1);
    return roll * (same === 2 ? 10 : 4);
  }
  function worth(s, p){
    if(s.players[p].out) return 0;
    var w = s.players[p].cash;
    propsOf(s,p).forEach(function(i){
      w += s.mort[i] ? mortValue(i) : BOARD[i].price;
      if(BOARD[i].type==="town") w += s.houses[i]*GROUPS[BOARD[i].group].build;
    });
    return w;
  }
  function raisable(s, p){
    var w = 0;
    propsOf(s,p).forEach(function(i){
      if(!s.mort[i]) w += mortValue(i);
      if(BOARD[i].type==="town") w += s.houses[i]*GROUPS[BOARD[i].group].build/2;
    });
    return w;
  }

  function settled(s){ s.phase = "act"; }
  function charge(s, amount, to, why, after){
    var p = cur(s);
    if(p.cash >= amount){
      p.cash -= amount; if(to >= 0) s.players[to].cash += amount;
      say(s, p.name + " pays " + money(amount) + (to >= 0 ? " to " + s.players[to].name : "") + " for " + why + ".");
      if(after) after(s); else settled(s);
      return;
    }
    s.debt = {amount:amount, to:to, why:why, move: after ? s.dice[0]+s.dice[1] : 0};
    s.phase = "debt";
    say(s, p.name + " owes " + money(amount) + " for " + why + " and is short.");
  }
  function toFog(s){
    var p = cur(s); p.pos = FOG; p.fog = 1; s.again = false; s.doubles = 0; settled(s);
    say(s, p.name + " is fogged in at the airport.");
  }
  function advance(s, n){
    var p = cur(s), np = p.pos + n;
    if(np >= BOARD.length){ p.cash += PAYDAY; say(s, p.name + " passes Payday and collects " + money(PAYDAY) + "."); }
    p.pos = np % BOARD.length;
  }
  function land(s, rng, boosted){
    var p = cur(s), i = p.pos, b = BOARD[i];
    if(ownable(i)){
      if(s.owner[i] < 0){ s.phase = "buy"; return; }
      if(s.owner[i] !== s.turn){
        var r = rent(s, i, s.dice[0]+s.dice[1], boosted);
        if(r > 0){ charge(s, r, s.owner[i], (b.type==="ferry" ? "a ticket on the " : b.type==="power" ? "power from the " : "a stay in ") + b.name); return; }
        say(s, b.name + " is mortgaged, so " + p.name + " stays free.");
      }
      settled(s); return;
    }
    if(b.type==="bill"){ charge(s, b.cost, -1, "the " + b.name.toLowerCase()); return; }
    if(b.type==="gofog"){ toFog(s); return; }
    if(b.type==="card"){ draw(s, rng); return; }
    settled(s);
  }
  function draw(s, rng){
    if(!s.deck.length){
      var held = s.players.reduce(function(a,p){ return a + p.passes; }, 0);
      CARDS.forEach(function(c, i){ if(c.pass && held > 0){ held--; return; } s.deck.push(i); });
      for(var k=s.deck.length-1;k>0;k--){ var j=Math.floor(rng()*(k+1)), t=s.deck[k]; s.deck[k]=s.deck[j]; s.deck[j]=t; }
    }
    var c = CARDS[s.deck.pop()], p = cur(s);
    s.card = c.t; say(s, p.name + " draws: " + c.t);
    if(c.cash > 0){ p.cash += c.cash; settled(s); }
    else if(c.cash < 0) charge(s, -c.cash, -1, "that");
    else if(c.perBach){
      var due = 0; propsOf(s, s.turn).forEach(function(i){ due += s.houses[i]===5 ? c.perLodge : s.houses[i]*c.perBach; });
      if(due) charge(s, due, -1, "repairs"); else settled(s);
    }
    else if(c.pass){ p.passes++; settled(s); }
    else if(c.fog) toFog(s);
    else if(c.back){ p.pos = (p.pos - c.back + BOARD.length) % BOARD.length; land(s, rng); }
    else if(c.nearest){ var n=1; while(BOARD[(p.pos+n)%BOARD.length].type!==c.nearest) n++; advance(s, n); land(s, rng, true); }
    else { advance(s, (c.to - p.pos + BOARD.length) % BOARD.length || BOARD.length); land(s, rng); }
  }

  function finish(s){
    var best = -1; s.players.forEach(function(p,i){ if(!p.out && (best < 0 || worth(s,i) > worth(s,best))) best = i; });
    s.winner = best; s.phase = "over"; say(s, s.players[best].name + " wins with " + money(worth(s,best)) + ".");
  }
  function nextTurn(s){
    if(s.players.filter(function(p){ return !p.out; }).length === 1){ finish(s); return; }
    s.card = null; s.doubles = 0; s.again = false; s.offered = false; s.offer = null;
    do {
      s.turn = (s.turn + 1) % s.players.length;
      if(s.turn === 0){ s.round++; if(s.maxRounds && s.round > s.maxRounds){ finish(s); return; } }
    } while(s.players[s.turn].out);
    s.phase = "roll";
  }
  function auctionNext(s){
    var a = s.auction;
    if(a.live.length === 0 || (a.live.length === 1 && a.high === a.live[0])){
      if(a.high >= 0){
        s.players[a.high].cash -= a.bid; s.owner[a.space] = a.high;
        say(s, s.players[a.high].name + " wins " + BOARD[a.space].name + " at auction for " + money(a.bid) + ".");
      } else say(s, "Nobody wanted " + BOARD[a.space].name + ".");
      s.auction = null; settled(s); return;
    }
    a.at = a.at % a.live.length;
    if(a.live[a.at] === a.high) a.at = (a.at + 1) % a.live.length;
  }

  function tradeProblem(s, o){
    var A = s.players[o.from], B = s.players[o.to];
    if(!B || B.out || A.out || o.from === o.to) return "Pick someone to trade with.";
    if(!o.give.length && !o.get.length) return "Put at least one property in the deal.";
    if([o.giveCash,o.getCash].some(function(n){ return !(n >= 0) || n % 1; })) return "Use whole dollar amounts.";
    if(o.giveCash > A.cash) return A.name + " doesn't have that much cash.";
    if(o.getCash > B.cash) return B.name + " doesn't have that much cash.";
    if(o.give.some(function(i){ return s.owner[i]!==o.from; }) || o.get.some(function(i){ return s.owner[i]!==o.to; })) return "Someone no longer owns that property.";
    if(o.give.concat(o.get).some(function(i){ return groupBuilt(s,i); })) return "Sell the buildings in that region before trading it.";
    return null;
  }

  function act(s, a, rng){
    var p = cur(s), i = a.i, b = BOARD[i], g;
    if(s.phase === "over") return "The game is over.";
    if(s.offer && a.type !== "answer") return "Answer the offer first.";
    switch(a.type){
    case "roll":
      if(s.phase !== "roll") return "You can't roll now.";
      s.card = null;
      s.dice = [1+Math.floor(rng()*6), 1+Math.floor(rng()*6)];
      var dbl = s.dice[0]===s.dice[1], sum = s.dice[0]+s.dice[1];
      s.again = false;
      if(p.fog){
        if(dbl){ p.fog = 0; say(s, p.name + " rolls a double and the fog lifts."); }
        else if(p.fog < 3){ p.fog++; say(s, p.name + " is still fogged in."); settled(s); return null; }
        else { p.fog = 0; charge(s, FOG_FEE, -1, "a rental car out", function(st){ advance(st, sum); land(st, rng); }); return null; }
      } else if(dbl){
        s.doubles++;
        if(s.doubles === 3){ say(s, "Three doubles in a row."); toFog(s); return null; }
        s.again = true;
      }
      advance(s, sum); say(s, p.name + " rolls " + sum + " and lands on " + BOARD[p.pos].name + ".");
      land(s, rng); return null;
    case "payfog": case "passfog":
      if(s.phase !== "roll" || !p.fog) return "You're not fogged in.";
      if(a.type === "payfog"){ if(p.cash < FOG_FEE) return "Not enough cash."; p.cash -= FOG_FEE; }
      else { if(!p.passes) return "You have no fog card."; p.passes--; }
      p.fog = 0; say(s, p.name + " gets out of the fog."); return null;
    case "buy":
      if(s.phase !== "buy") return "Nothing to buy.";
      i = p.pos; if(p.cash < BOARD[i].price) return "Not enough cash.";
      p.cash -= BOARD[i].price; s.owner[i] = s.turn; say(s, p.name + " buys " + BOARD[i].name + " for " + money(BOARD[i].price) + ".");
      settled(s); return null;
    case "auction":
      if(s.phase !== "buy") return "Nothing to auction.";
      var live = []; for(var k=0;k<s.players.length;k++){ var q=(s.turn+k)%s.players.length; if(!s.players[q].out) live.push(q); }
      s.auction = {space:p.pos, bid:0, high:-1, live:live, at:0}; s.phase = "auction";
      say(s, BOARD[p.pos].name + " goes to auction."); return null;
    case "bid":
      if(s.phase !== "auction") return "There's no auction.";
      var au = s.auction, who = au.live[au.at], nb = au.bid + a.up;
      if(!(a.up >= 5)) return "Raise by at least $5k.";
      if(nb > s.players[who].cash) return "Not enough cash.";
      au.bid = nb; au.high = who; au.at++; auctionNext(s); return null;
    case "drop":
      if(s.phase !== "auction") return "There's no auction.";
      s.auction.live.splice(s.auction.at, 1); auctionNext(s); return null;
    case "build":
      if(s.phase !== "act" && s.phase !== "roll") return "You can't build now.";
      if(!b || b.type !== "town" || s.owner[i] !== s.turn) return "You don't own that.";
      g = groupOf(b.group);
      if(!hasGroup(s, s.turn, b.group)) return "Own the whole region first.";
      if(g.some(function(j){ return s.mort[j]; })) return "Pay off the mortgages in this region first.";
      if(s.houses[i] === 5) return "That town is full.";
      if(g.some(function(j){ return s.houses[j] < s.houses[i]; })) return "Build evenly across the region.";
      if(s.houses[i] === 4 ? !supply(s).lodge : !supply(s).bach) return "There are none left to buy.";
      if(p.cash < GROUPS[b.group].build) return "Not enough cash.";
      p.cash -= GROUPS[b.group].build; s.houses[i]++;
      say(s, p.name + " builds a " + (s.houses[i]===5 ? "lodge" : "bach") + " in " + b.name + "."); return null;
    case "sell":
      if(["act","roll","debt"].indexOf(s.phase) < 0) return "You can't sell now.";
      if(!b || b.type !== "town" || s.owner[i] !== s.turn || !s.houses[i]) return "There's nothing to sell there.";
      if(groupOf(b.group).some(function(j){ return s.houses[j] > s.houses[i]; })) return "Sell evenly across the region.";
      // A lodge comes back as four baches, or as many as the supply has left.
      var left = s.houses[i] === 5 ? Math.min(4, supply(s).bach) : s.houses[i]-1, sold = s.houses[i]-left;
      s.houses[i] = left; p.cash += sold*GROUPS[b.group].build/2; say(s, p.name + " sells a building in " + b.name + "."); return null;
    case "mortgage":
      if(["act","roll","debt"].indexOf(s.phase) < 0) return "You can't mortgage now.";
      if(s.owner[i] !== s.turn || s.mort[i]) return "You can't mortgage that.";
      if(groupBuilt(s, i)) return "Sell the buildings in this region first.";
      s.mort[i] = true; p.cash += mortValue(i); say(s, p.name + " mortgages " + b.name + "."); return null;
    case "unmortgage":
      if(s.phase !== "act" && s.phase !== "roll") return "You can't do that now.";
      if(s.owner[i] !== s.turn || !s.mort[i]) return "That isn't mortgaged.";
      if(p.cash < unmortCost(i)) return "Not enough cash.";
      p.cash -= unmortCost(i); s.mort[i] = false; say(s, p.name + " pays off " + b.name + "."); return null;
    case "settle":
      if(s.phase !== "debt") return "You don't owe anything.";
      if(p.cash < s.debt.amount) return "Still " + money(s.debt.amount - p.cash) + " short.";
      var d = s.debt; s.debt = null;
      charge(s, d.amount, d.to, d.why, d.move ? function(st){ advance(st, d.move); land(st, rng); } : null); return null;
    case "bankrupt":
      if(s.phase !== "debt") return "You don't owe anything.";
      if(p.cash + raisable(s, s.turn) >= s.debt.amount) return "You can still cover this by selling or mortgaging.";
      var to = s.debt.to;
      propsOf(s, s.turn).forEach(function(j){
        if(s.houses[j]){ p.cash += s.houses[j]*GROUPS[BOARD[j].group].build/2; s.houses[j] = 0; }
        s.owner[j] = to; if(to < 0) s.mort[j] = false;
      });
      if(to >= 0){ s.players[to].cash += p.cash; s.players[to].passes += p.passes; }
      p.cash = 0; p.passes = 0; p.out = true; s.debt = null;
      say(s, p.name + " is broke" + (to >= 0 ? " and hands everything to " + s.players[to].name + "." : ". Their land goes back on the market."));
      nextTurn(s); return null;
    case "offer":
      if(s.phase !== "act" && s.phase !== "roll") return "You can't trade now.";
      var o = {from:s.turn, to:a.to, give:a.give||[], get:a.get||[], giveCash:a.giveCash||0, getCash:a.getCash||0};
      var bad = tradeProblem(s, o); if(bad) return bad;
      s.offer = o; s.offered = true; return null;
    case "answer":
      if(!s.offer) return "There's no offer.";
      var of = s.offer; s.offer = null;
      if(!a.yes){ say(s, s.players[of.to].name + " turns down " + s.players[of.from].name + "'s offer."); return null; }
      var pb = tradeProblem(s, of); if(pb) return pb;
      of.give.forEach(function(j){ s.owner[j] = of.to; }); of.get.forEach(function(j){ s.owner[j] = of.from; });
      s.players[of.from].cash += of.getCash - of.giveCash; s.players[of.to].cash += of.giveCash - of.getCash;
      say(s, s.players[of.from].name + " and " + s.players[of.to].name + " shake on a deal."); return null;
    case "end":
      if(s.phase !== "act") return "Finish your move first.";
      if(s.again){ s.again = false; s.phase = "roll"; say(s, p.name + " rolled a double and goes again."); return null; }
      nextTurn(s); return null;
    }
    return "Unknown move.";
  }

  // ---------- computer players ----------
  function valueTo(s, p, i){
    var b = BOARD[i], v = b.price;
    if(b.type === "town"){
      var g = groupOf(b.group), mine = g.filter(function(j){ return j!==i && s.owner[j]===p; }).length;
      if(mine === g.length-1) v *= 2; else if(mine) v *= 1.3;
      if(g.some(function(j){ return s.owner[j] >= 0 && s.owner[j] !== p; }) && !mine) v *= 0.85;
    } else if(b.type === "ferry") v *= 1 + 0.15*propsOf(s,p).filter(function(j){ return BOARD[j].type==="ferry"; }).length;
    return s.mort[i] ? v*0.6 : v;
  }
  function breaksSet(s, from, i){ return BOARD[i].type==="town" && hasGroup(s, from, BOARD[i].group); }
  function likesOffer(s, o){
    var p = o.to, gain = o.giveCash - o.getCash;
    o.give.forEach(function(i){ gain += valueTo(s, p, i); });
    o.get.forEach(function(i){ gain -= valueTo(s, p, i) * (breaksSet(s,p,i) ? 2.2 : 1); });
    // Handing somebody a full region is worth charging extra for.
    o.get.forEach(function(i){
      if(BOARD[i].type==="town" && groupOf(BOARD[i].group).every(function(j){ return s.owner[j]===o.from || o.get.indexOf(j)>=0; })) gain -= BOARD[i].price*0.7;
    });
    return gain > 0 && s.players[p].cash - o.getCash + o.giveCash >= 60;
  }
  function botOffer(s, rng){
    var me = s.turn, best = null;
    GROUPS.forEach(function(_, gi){
      var missing = groupOf(gi).filter(function(i){ return s.owner[i] !== me; });
      if(missing.length !== 1) return;
      var i = missing[0], o = s.owner[i];
      if(o < 0 || groupBuilt(s, i)) return;
      var pay = Math.round(BOARD[i].price * (1.75 + rng()*0.6) / 5) * 5;
      var offer = {from:me, to:o, give:[], get:[i], giveCash:pay, getCash:0};
      var swap = propsOf(s, me).filter(function(j){ return BOARD[j].type==="town" && BOARD[j].group!==gi && !groupBuilt(s,j) && !breaksSet(s,me,j) && valueTo(s,o,j) > BOARD[j].price*1.2; })[0];
      if(swap !== undefined){ offer.give = [swap]; offer.giveCash = Math.max(0, pay - BOARD[swap].price); }
      if(offer.giveCash + 100 <= s.players[me].cash) best = offer;
    });
    return best;
  }
  function bot(s, rng){
    if(s.offer) return {type:"answer", yes:likesOffer(s, s.offer)};
    var p = cur(s), me = s.turn;
    if(s.phase === "auction"){
      var a = s.auction, w = a.live[a.at], max = Math.min(s.players[w].cash - 40, valueTo(s, w, a.space) * 0.95);
      var up = max - a.bid > 80 ? 25 : 10;
      return a.bid + up <= max ? {type:"bid", up:up} : {type:"drop"};
    }
    if(s.phase === "buy"){
      var pr = BOARD[p.pos].price, keep = valueTo(s, me, p.pos) > pr*1.25 ? 10 : 70;
      return p.cash - pr >= keep ? {type:"buy"} : {type:"auction"};
    }
    if(s.phase === "debt"){
      if(p.cash >= s.debt.amount) return {type:"settle"};
      var mine = propsOf(s, me);
      var m = mine.filter(function(i){ return !s.mort[i] && !groupBuilt(s,i); }).sort(function(x,y){ return valueTo(s,me,x)-valueTo(s,me,y); });
      if(m.length) return {type:"mortgage", i:m[0]};
      var h = mine.filter(function(i){ return s.houses[i]; }).sort(function(x,y){ return s.houses[y]-s.houses[x]; });
      if(h.length) return {type:"sell", i:h[0]};
      return {type:"bankrupt"};
    }
    var reserve = 90 + Math.min(220, s.round*8);
    if(s.phase === "roll"){
      if(p.fog && s.owner.some(function(o){ return o < 0; })){ if(p.passes) return {type:"passfog"}; if(p.cash > 250) return {type:"payfog"}; }
      return {type:"roll"};
    }
    var sites = propsOf(s, me).filter(function(i){
      if(BOARD[i].type!=="town" || s.houses[i]===5 || !hasGroup(s,me,BOARD[i].group)) return false;
      var g = groupOf(BOARD[i].group);
      return g.every(function(j){ return !s.mort[j] && s.houses[j] >= s.houses[i]; }) && p.cash - GROUPS[BOARD[i].group].build >= reserve &&
        (s.houses[i]===4 ? supply(s).lodge : supply(s).bach) > 0;
    }).sort(function(x,y){ return s.houses[x]-s.houses[y] || BOARD[y].price-BOARD[x].price; });
    if(sites.length) return {type:"build", i:sites[0]};
    var un = propsOf(s, me).filter(function(i){ return s.mort[i] && p.cash - unmortCost(i) >= reserve; })
      .sort(function(x,y){ return valueTo(s,me,y)-valueTo(s,me,x); });
    if(un.length) return {type:"unmortgage", i:un[0]};
    if(!s.offered && rng() < 0.35){ var o = botOffer(s, rng); if(o) return Object.assign({type:"offer"}, o); s.offered = true; }
    return {type:"end"};
  }
  // Whose decision is it? Used for bots and for "pass the phone" prompts.
  function decider(s){ return s.offer ? s.offer.to : s.phase === "auction" ? s.auction.live[s.auction.at] : s.turn; }

  root.AcreEngine = {BOARD:BOARD, GROUPS:GROUPS, FOG:FOG, FOG_FEE:FOG_FEE, PAYDAY:PAYDAY, create:create, act:act, bot:bot, decider:decider, rent:rent, townRent:townRent,
    worth:worth, raisable:raisable, propsOf:propsOf, groupOf:groupOf, hasGroup:hasGroup, groupBuilt:groupBuilt, mortValue:mortValue, unmortCost:unmortCost, supply:supply, money:money, ownable:ownable};
})(typeof window === "undefined" ? globalThis : window);
