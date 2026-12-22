/* Helpers shared by the playable games: saving, setup screen, dialogs, dice. */
(function(){
  "use strict";
  var GN = window.GN = {};
  GN.esc = function(s){ return String(s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); };
  GN.load = function(key){ try{ return JSON.parse(localStorage.getItem(key)); }catch(e){ return null; } };
  GN.save = function(key, v){ try{ localStorage.setItem(key, JSON.stringify(v)); }catch(e){} };
  GN.rng = Math.random;
  GN.calm = function(){ return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };

  var PIPS = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
  GN.die = function(n){
    var dots = (PIPS[n]||[]).map(function(i){ return '<circle cx="'+(9+(i%3)*11)+'" cy="'+(9+Math.floor(i/3)*11)+'" r="3.6"/>'; }).join("");
    return '<svg class="gdie" viewBox="0 0 40 40" role="img" aria-label="'+(n||"not rolled")+'"><rect x="1.5" y="1.5" width="37" height="37" rx="9"/>'+dots+'</svg>';
  };

  // One dialog is reused for every question. fn runs with the button's value; returning false keeps it open.
  var dlg = document.createElement("dialog"); dlg.className = "gdlg"; document.body.appendChild(dlg);
  var onPick = null, locked = false;
  dlg.addEventListener("cancel", function(e){ if(locked) e.preventDefault(); });
  dlg.addEventListener("click", function(e){
    var b = e.target.closest("[data-pick]"); if(!b || b.disabled) return;
    var fn = onPick; if(!fn || fn(b.dataset.pick, dlg) !== false) GN.close();
  });
  GN.ask = function(html, fn, opts){
    onPick = fn; locked = !!(opts && opts.locked); dlg.innerHTML = html;
    dlg.classList.toggle("cover", !!(opts && opts.cover));
    if(!dlg.open) dlg.showModal();
    if(opts && opts.ready) opts.ready(dlg);
    return dlg;
  };
  GN.close = function(){ onPick = null; locked = false; if(dlg.open) dlg.close(); };
  GN.isAsking = function(){ return dlg.open; };
  document.addEventListener("gn:route", GN.close);
  GN.confirm = function(title, text, yes, fn){
    GN.ask('<h2>'+GN.esc(title)+'</h2><p>'+GN.esc(text)+'</p><div class="grow"><button class="btn btn-ghost focus-ring" data-pick="no">Cancel</button><button class="btn btn-primary focus-ring" data-pick="yes">'+GN.esc(yes)+'</button></div>',
      function(v){ if(v==="yes") fn(); });
  };
  var toast = document.createElement("div"); toast.className = "gtoast"; toast.setAttribute("role","status"); document.body.appendChild(toast);
  var tt; GN.toast = function(t){ toast.textContent = t; toast.classList.add("on"); clearTimeout(tt); tt = setTimeout(function(){ toast.classList.remove("on"); }, 2600); };

  // Player names with a person/computer switch. Remembers the last line-up.
  GN.setup = function(root, o){
    var st = GN.load(o.key) || {}, list = Array.isArray(st.players) && st.players.length >= o.min ? st.players.slice(0,o.max) : o.players;
    var opt = st.opt === undefined ? (o.options ? o.options[0].v : null) : st.opt;
    function keep(){ GN.save(o.key, {players:list, opt:opt}); }
    function draw(){
      root.innerHTML =
        '<a class="back-link focus-ring" href="#hub">&larr; All games</a>'+
        '<div class="ghero '+o.cls+'">'+o.art+'<div><h1>'+o.title+'</h1><p>'+o.tag+'</p></div></div>'+
        '<div class="card"><h2>Who\'s playing?</h2><p class="sub">'+o.min+'&ndash;'+o.max+' players. Pass one phone around, or fill seats with computer players.</p>'+
        list.map(function(p,i){ return '<div class="player-row"><span class="pdot" style="background:'+o.colors[i]+'"></span>'+
          '<input class="player-input focus-ring" data-i="'+i+'" maxlength="16" aria-label="Player '+(i+1)+' name" value="'+GN.esc(p.name)+'">'+
          '<button class="btn btn-ghost btn-small focus-ring bot-btn" data-bot="'+i+'" aria-pressed="'+!!p.bot+'" aria-label="Player '+(i+1)+' is a '+(p.bot?'computer':'person')+'. Tap to change.">'+(p.bot?'Computer':'Person')+'</button>'+
          '<button class="remove-btn focus-ring" data-rm="'+i+'" aria-label="Remove player '+(i+1)+'"'+(list.length<=o.min?' disabled':'')+'>&times;</button></div>'; }).join("")+
        (list.length<o.max?'<button class="btn btn-ghost btn-small add-player focus-ring" data-add>+ Add player</button>':'')+
        (o.options?'<span class="field-label">Game length</span><div class="chip-row">'+o.options.map(function(x){ return '<button class="chip focus-ring" data-opt="'+x.v+'" aria-pressed="'+(x.v===opt)+'"><span>'+x.t+'</span></button>'; }).join("")+'</div>':'')+
        '<p class="error-text" role="alert"></p><button class="btn btn-primary focus-ring" data-start>Start game</button></div>'+
        '<details class="rules"><summary>How to play</summary>'+o.rules+'</details>';
    }
    root.oninput = function(e){ if(e.target.dataset.i!==undefined){ list[e.target.dataset.i].name = e.target.value; keep(); } };
    root.onclick = function(e){
      var b = e.target.closest("button"); if(!b) return; var d = b.dataset;
      if(d.bot!==undefined){ list[d.bot].bot = !list[d.bot].bot; keep(); draw(); }
      else if(d.rm!==undefined){ list.splice(Number(d.rm),1); keep(); draw(); }
      else if(d.add!==undefined){ var pool=["Kiri","Tama","Moana","Jack","Aroha","Finn"].filter(function(n){ return !list.some(function(p){ return p.name===n; }); }); list.push({name:pool[0], bot:true}); keep(); draw(); }
      else if(d.opt!==undefined){ opt = Number(d.opt); keep(); draw(); }
      else if(d.start!==undefined){
        list.forEach(function(p){ p.name = p.name.trim(); });
        var names = list.map(function(p){ return p.name.toLowerCase(); }), err = root.querySelector(".error-text");
        if(names.some(function(n){ return !n; })){ err.textContent = "Give every player a name."; return; }
        if(new Set(names).size < names.length){ err.textContent = "Two players have the same name."; return; }
        keep(); o.start(list.map(function(p){ return {name:p.name, bot:!!p.bot}; }), opt);
      }
    };
    draw();
  };
})();
