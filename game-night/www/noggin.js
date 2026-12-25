/* On Ya Noggin: hold the phone to your forehead, tilt down when you guess it, tilt up to pass. */
(function(){
  "use strict";
  var DECKS = [
    {id:"kiwi", name:"Proper Kiwi", c:"#1d6b4f", w:"Jandals|Pāua fritter|Number 8 wire|Hāngī|Gumboots|Tūī|Kererū|Pavlova|Long drop|Bach|Chilly bin|Pōhutukawa|Haka|Sausage sizzle|Kiwifruit|Tāne Mahuta|Wētā|Ute|Dairy|Hokey pokey ice cream|Possum|Black sand beach|Woolshed|Sheepdog|Whitebait|Feijoa|Marae|Cheese roll|Lamington|Silver fern|Kapa haka|Mudpool|Glow worm cave|Milking shed|Pounamu|Boil-up|Wharf jump|Tramping hut|Netball bib|Waka|Kina|Fish and chips|Onion dip|Earthquake drill|Swannie|Bungy jump"},
    {id:"act", name:"Act It Out", c:"#c23b22", w:"Changing a nappy|Parallel parking|Threading a needle|Walking a huge dog|Stuck in a lift|Milking a cow|Stepping on a hot beach|Burnt the toast|Riding a horse|Assembling a bookshelf|Sneezing fit|Brain freeze|Swatting a fly|Conducting an orchestra|Landing a plane|Losing a contact lens|Putting up a tent|Tightrope walking|Bad sunburn|Ironing a shirt|Shearing a sheep|Catching a wave|Singing in the shower|Sneaking in late|Opening a jammed jar|Taking a group photo|Walking into a glass door|Learning to skate|Eating spaghetti|Seasick on a ferry|Arm wrestling|Mowing the lawn|Moonwalking|Backing a trailer|Bee in the car|Chopping onions"},
    {id:"animals", name:"Animals", c:"#d98a12", w:"Hedgehog|Orca|Alpaca|Meerkat|Flamingo|Sloth|Octopus|Kākāpō|Giraffe|Platypus|Seagull|Goldfish|Wombat|Peacock|Hammerhead shark|Tuatara|Guinea pig|Rhinoceros|Bumblebee|Stick insect|Pūkeko|Llama|Jellyfish|Chameleon|Porcupine|Blue whale|Ferret|Ostrich|Snail|Sheep|Polar bear|Otter|Bat|Crocodile|Penguin|Camel|Woodpecker|Seahorse|Skunk|Moose|Kea|Stingray"},
    {id:"food", name:"Kai Time", c:"#b0306a", w:"Mince and cheese pie|Sushi|Popcorn|Peanut butter|Roast lamb|Garlic bread|Avocado|Bubble tea|Porridge|Candyfloss|Nachos|Kūmara chips|Pickled onion|Scrambled eggs|Butter chicken|Toasted sandwich|Beetroot|Custard|Pineapple on pizza|Dumplings|Fruit salad|Mussels|Curry|Chocolate fondue|Bacon|Rice pudding|Pancakes|Corn on the cob|Watermelon|Scones|Blue cheese|Laksa|Banana split|Coleslaw|Ginger beer|Fortune cookie|Lasagne|Marshmallow|Soup|Cinnamon bun"},
    {id:"jobs", name:"Day Jobs", c:"#2467c9", w:"Dentist|Shearer|Air traffic controller|Beekeeper|Plumber|Magician|Lifeguard|Crossing guard|Judge|Dairy farmer|Barista|Astronaut|Referee|Hairdresser|Locksmith|Bus driver|Vet|Weather presenter|Accountant|Builder|Midwife|Park ranger|Librarian|Stunt double|Tattoo artist|Firefighter|Real estate agent|Chef|Fishing boat skipper|DJ|Photographer|Baker|Electrician|Teacher|Zookeeper|Detective|Tour guide|Ski instructor|Florist|Pilot"},
    {id:"places", name:"Out and About", c:"#0f7d8c", w:"Airport security|Hot pools|Laundromat|Ski field|Library|Campground|Dentist's waiting room|Swimming pool|Volcano|Tokyo|Paris|Queenstown|Desert|Lighthouse|Casino|Haunted house|Car wash|Museum|Cinema|Rugby stadium|Antarctica|Rainforest|Wellington|Supermarket|Petrol station|Escape room|Farmers' market|Rooftop bar|Theme park|Rotorua|Cave|London|Elevator|Playground|Ferry terminal|Op shop|Hospital|Vineyard|Treehouse|Garden centre"},
    {id:"stuff", name:"Round the House", c:"#6b45a8", w:"Vacuum cleaner|Toothbrush|Ironing board|Remote control|Teapot|Lawnmower|Smoke alarm|Bunk bed|Toilet brush|Spatula|Doorbell|Clothes horse|Umbrella|Tape measure|Hot water bottle|Barbecue tongs|Shower curtain|Wheelie bin|Extension cord|Tin opener|Beanbag|Slippers|Cheese grater|Heat pump|Alarm clock|Junk drawer|Garden hose|Fridge magnet|Pillow fort|Coat hanger|Trampoline|Kettle|Bath plug|Stepladder|Mirror|Rolling pin|Candle|Washing line|Dustpan|Piggy bank"},
    {id:"sport", name:"Good Sports", c:"#3b7a1e", w:"Netball|Rugby scrum|Curling|Table tennis|Surfing|Synchronised swimming|Darts|Cricket umpire|Pole vault|Sumo wrestling|Skateboarding|Golf caddy|Marathon|Tug of war|Snowboarding|Lawn bowls|Archery|Penalty shootout|Fencing|Rowing|Judo|Javelin|Mountain biking|Water polo|Ten-pin bowling|Basketball dunk|Boxing|Badminton|Yoga|Sailing|Weightlifting|Relay race|Triathlon|Gymnastics|Rock climbing|Dodgeball|Hurdles|Touch rugby|Tennis serve|Medal ceremony"}
  ];
  var KEY="gamenight-noggin-v1", root=document.getElementById("screen-noggin"), esc=GN.esc;
  var st=Object.assign({secs:60, teams:["Team 1","Team 2"], scores:[0,0], turn:0, tilt:true, mine:"", used:{}}, GN.load(KEY)||{});
  var view="decks", deck=null, words=[], results=[], left=0, clock=null, end=0, armed=false, flash=0, heard=false, lock=null, audio=null;
  function save(){ GN.save(KEY, st); }
  function shuffle(a){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function mine(){ return st.mine.split("\n").map(function(x){ return x.trim(); }).filter(Boolean); }
  function beep(hz, ms, n){
    if(!audio) return;
    try{ for(var i=0;i<(n||1);i++){ var o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime+i*0.16; o.frequency.value=hz; g.gain.setValueAtTime(0.18,t); g.gain.exponentialRampToValueAtTime(0.001,t+ms/1000); o.connect(g).connect(audio.destination); o.start(t); o.stop(t+ms/1000); } }catch(e){}
  }
  function buzz(p){ try{ if(navigator.vibrate) navigator.vibrate(p); }catch(e){} }

  // cos(beta)*cos(gamma) is how far the screen faces the sky: 1 face up, 0 upright on your forehead, -1 face down.
  // It is the same in portrait and either landscape, and on Android and iPhone.
  function onTilt(e){
    if(e.beta===null || e.gamma===null || view!=="play" && view!=="ready") return;
    heard=true;
    var up=Math.cos(e.beta*Math.PI/180)*Math.cos(e.gamma*Math.PI/180);
    if(view==="ready"){ if(Math.abs(up)<0.35 && !clock) countdown(); return; }
    if(Math.abs(up)<0.35) armed=true;
    else if(armed && up<-0.6) mark(true);
    else if(armed && up>0.6) mark(false);
  }
  // On claude.ai the page must be allowed to use motion first. The Android app has no window.claude and skips this.
  var perms=null, motion="";
  function readMotion(){ return Promise.resolve(perms.state("motion")).then(function(v){ motion=String(v&&v.state||v); if(view==="decks" && !root.hidden) draw(); }); }
  if(window.claude && claude.use) claude.use("permissions").then(function(p){ perms=p; if(p) return readMotion(); }).catch(function(){});
  function allowMotion(){ Promise.resolve(perms.request(["motion"])).then(readMotion).catch(function(){ GN.toast("Tilt isn't available here. Tap the screen instead."); }); }

  function askTilt(){
    if(!st.tilt || !window.DeviceOrientationEvent) return Promise.resolve();
    var ask=DeviceOrientationEvent.requestPermission;
    return (ask ? ask.call(DeviceOrientationEvent) : Promise.resolve("granted")).then(function(r){ if(r!=="denied") window.addEventListener("deviceorientation", onTilt); }).catch(function(){});
  }
  function start(){
    var list=deck.id==="mine"?mine():deck.w.split("|"), used=st.used[deck.id]||[];
    words=list.filter(function(w){ return used.indexOf(w)<0; });
    if(words.length<12){ st.used[deck.id]=[]; words=list.slice(); }
    shuffle(words); results=[]; heard=false; clock=null;
    try{ audio=audio||new (window.AudioContext||window.webkitAudioContext)(); audio.resume(); }catch(e){}
    askTilt();
    try{ if(navigator.wakeLock) navigator.wakeLock.request("screen").then(function(l){ lock=l; }).catch(function(){}); }catch(e){}
    view="ready"; draw();
  }
  function countdown(){
    var n=3, el=root.querySelector(".nbig"); root.querySelector(".nhint").textContent="Get ready"; el.textContent=n; beep(440,120);
    clock=setInterval(function(){ n--; if(n>0){ el.textContent=n; beep(440,120); return; }
      clearInterval(clock); view="play"; end=Date.now()+st.secs*1000; armed=false; flash=0; beep(880,250); clock=setInterval(second,200); left=st.secs; draw(); }, 1000);
  }
  function second(){
    var n=Math.max(0,Math.ceil((end-Date.now())/1000));
    if(n!==left){ left=n; var t=root.querySelector(".ntime"); if(t) t.textContent=n; if(n<=5&&n>0){ beep(520,90); } }
    if(n<=0) finish();
  }
  function mark(ok){
    if(view!=="play" || flash || !words.length) return;
    armed=false; results.push({w:words.pop(), ok:ok}); beep(ok?940:260,160,ok?2:1); buzz(ok?60:[40,40,40]);
    flash=ok?1:2; draw();
    setTimeout(function(){ if(view!=="play") return; flash=0; if(!words.length) finish(); else draw(); }, 650);
  }
  function stop(){ clearInterval(clock); clock=null; window.removeEventListener("deviceorientation", onTilt); if(lock){ try{ lock.release(); }catch(e){} lock=null; } }
  function finish(){
    stop(); beep(330,500); buzz(300);
    if(words.length && !flash) results.push({w:words[words.length-1], ok:false, last:true});
    st.used[deck.id]=(st.used[deck.id]||[]).concat(results.map(function(r){ return r.w; })); save(); flash=0; view="done"; draw();
  }
  function tally(){ return results.filter(function(r){ return r.ok; }).length; }

  function draw(){
    root.oninput=input; root.onclick=click;
    if(view==="ready") root.innerHTML='<div class="nstage" style="--d:'+deck.c+'"><button class="nquit focus-ring" data-n="quit">Quit</button><div class="nturn"><p class="nhint">Hold the phone to your forehead, screen facing your mates</p><div class="nbig">'+esc(deck.name)+'</div><button class="btn nstart focus-ring" data-n="go">Start</button><p class="nsmall">Tilt down when you get it. Tilt up to pass. You can also tap the two halves of the screen.</p></div></div>';
    else if(view==="play"){
      var w=words[words.length-1]||"";
      root.innerHTML='<div class="nstage'+(flash===1?' yes':flash===2?' no':'')+'" style="--d:'+deck.c+'"><button class="nhalf l" data-n="pass" aria-label="Pass"></button><button class="nhalf r" data-n="ok" aria-label="Correct"></button><div class="nturn"><span class="ntime">'+left+'</span><div class="nword'+(w.length>16?' long':'')+'">'+(flash===1?'Got it!':flash===2?'Pass':esc(w))+'</div><div class="nkeys"><span>Pass</span><span>'+tally()+' right</span><span>Got it</span></div></div><button class="nquit focus-ring" data-n="quit">Quit</button></div>';
    }
    else if(view==="done") root.innerHTML='<div class="ndone" style="--d:'+deck.c+'"><p>'+esc(st.teams[st.turn])+'</p><h1>'+tally()+'</h1><p>'+(tally()===1?'word':'words')+' from '+esc(deck.name)+'</p></div><div class="card"><h2>Check the list</h2><p class="sub">Tap a word to change it.</p><div class="nlist">'+results.map(function(r,i){ return '<button class="focus-ring '+(r.ok?'ok':'')+'" data-r="'+i+'" aria-pressed="'+r.ok+'"><span>'+esc(r.w)+'</span><b>'+(r.ok?'Got it':r.last?'Time':'Pass')+'</b></button>'; }).join("")+'</div><div class="grow"><button class="btn btn-ghost focus-ring" data-n="drop">Don\'t count it</button><button class="btn btn-primary focus-ring" data-n="count">Add '+tally()+' to '+esc(st.teams[st.turn])+'</button></div></div>';
    else {
      var all=DECKS.concat([{id:"mine",name:"Your own words",c:"#16211c"}]);
      root.innerHTML='<a class="back-link focus-ring" href="#hub">&larr; All games</a><div class="nhead"><h1>On Ya Noggin</h1><p>Hold the phone to your forehead. Your mates describe the word without saying it. Pick a deck to start.</p></div>'+
        '<div class="nteams">'+[0,1].map(function(i){ return '<div class="'+(st.turn===i?'on':'')+'"><input class="focus-ring" id="noggin-team'+i+'" data-team="'+i+'" maxlength="14" aria-label="Team '+(i+1)+' name" value="'+esc(st.teams[i])+'"><b>'+st.scores[i]+'</b><button class="focus-ring" data-turn="'+i+'">'+(st.turn===i?'Up now':'Make it their go')+'</button></div>'; }).join("")+'</div>'+
        '<div class="ndecks">'+all.map(function(d){ var n=d.id==="mine"?mine().length:d.w.split("|").length; return '<button class="focus-ring" data-deck="'+d.id+'" style="--d:'+d.c+'"><b>'+d.name+'</b><small>'+(n?n+' words':'Tap to add some')+'</small></button>'; }).join("")+'</div>'+
        '<div class="card nset"><span class="field-label">Round length</span><div class="chip-row">'+[30,60,90,120].map(function(n){ return '<button class="chip focus-ring" data-secs="'+n+'" aria-pressed="'+(st.secs===n)+'"><span>'+n+' sec</span></button>'; }).join("")+'</div><span class="field-label">Controls</span><div class="chip-row"><button class="chip focus-ring" data-tilt="1" aria-pressed="'+st.tilt+'"><span>Tilt or tap</span></button><button class="chip focus-ring" data-tilt="0" aria-pressed="'+!st.tilt+'"><span>Tap only</span></button></div>'+(st.tilt&&motion==="prompt"?'<p class="sub">This page needs your OK to sense tilting.</p><button class="btn btn-primary focus-ring" data-n="motion" style="margin-bottom:12px">Turn on tilt</button>':st.tilt&&(motion==="unavailable"||motion==="denied")?'<p class="sub">Tilt isn\'t available here, so tap the screen instead. It works in the Android app.</p>':'')+'<button class="btn btn-ghost btn-small focus-ring" data-n="edit">Edit your own words</button> <button class="btn btn-ghost btn-small focus-ring" data-n="zero">Reset scores</button></div>';
    }
    document.body.classList.toggle("nfull", view==="ready"||view==="play");
  }
  function edit(){
    GN.ask('<h2>Your own words</h2><p>One per line. Family names, in-jokes, anything. You need at least 5.</p><textarea id="noggin-mine" class="player-input" rows="9" aria-label="Your words">'+esc(st.mine)+'</textarea><div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Cancel</button><button class="btn btn-primary focus-ring" data-pick="ok">Save words</button></div>', function(v,d){ if(v==="ok"){ st.mine=d.querySelector("textarea").value; st.used.mine=[]; save(); draw(); } });
  }
  function input(e){ var t=e.target.dataset.team; if(t!==undefined){ st.teams[t]=e.target.value; save(); } }
  function click(e){
    var b=e.target.closest("button"); if(!b) return; var d=b.dataset;
    if(d.deck){ deck=DECKS.filter(function(x){ return x.id===d.deck; })[0]||{id:"mine",name:"Your own words",c:"#16211c"}; if(deck.id==="mine"&&mine().length<5){ edit(); return; } st.teams=st.teams.map(function(t,i){ return t.trim()||"Team "+(i+1); }); start(); }
    else if(d.secs){ st.secs=Number(d.secs); save(); draw(); }
    else if(d.tilt){ st.tilt=d.tilt==="1"; save(); draw(); }
    else if(d.turn){ st.turn=Number(d.turn); save(); draw(); }
    else if(d.r){ var r=results[d.r]; r.ok=!r.ok; draw(); }
    else if(d.n==="go"){ if(!clock) countdown(); }
    else if(d.n==="ok") mark(true); else if(d.n==="pass") mark(false);
    else if(d.n==="quit"||d.n==="drop"){ stop(); view="decks"; draw(); }
    else if(d.n==="count"){ st.scores[st.turn]+=tally(); st.turn=1-st.turn; save(); view="decks"; draw(); window.scrollTo(0,0); }
    else if(d.n==="motion") allowMotion();
    else if(d.n==="edit") edit();
    else if(d.n==="zero") GN.confirm("Reset scores?","Both teams go back to zero.","Reset",function(){ st.scores=[0,0]; st.turn=0; save(); draw(); });
  }
  document.addEventListener("gn:route", function(e){ if(e.detail==="noggin") draw(); else { stop(); if(view!=="done") view="decks"; document.body.classList.remove("nfull"); } });
})();
