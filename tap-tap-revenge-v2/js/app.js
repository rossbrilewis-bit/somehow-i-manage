// Library, dialogs and the play loop.
{
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const cfg = { speed: 1, music: 0.9, tap: 0.25, off: 0, strict: true };
  let mine = [], charts = [], scores = {}, genre = 'All', picked = null, play = null;
  const shipped = [...window.SONGS, ...Synth.songs], group = s => s.mine ? 'My music' : s.gen ? 'Generated' : s.genre, all = () => [...mine, ...shipped], find = id => all().find(s => s.id === id);
  const save = (k, v) => Store.set('kv', k, v).catch(() => toast('Could not save. This browser is out of storage or has it switched off.'));
  const note = $('toast'), lift2top = () => (document.querySelector('dialog[open]') || document.body).append(note); // dialogs cover everything outside them
  function toast(m) { note.textContent = m; clearTimeout(toast.t); toast.t = setTimeout(() => { note.textContent = ''; }, 4500); lift2top(); }
  const busy = m => { $('busy').hidden = !m; $('busy-text').textContent = m || ''; };
  const KEYS = { 3: [['KeyA', 'KeyJ', 'ArrowLeft'], ['KeyS', 'KeyK', 'ArrowDown'], ['KeyD', 'KeyL', 'ArrowRight']], 4: [['KeyD', 'ArrowLeft'], ['KeyF', 'ArrowDown'], ['KeyJ', 'ArrowUp'], ['KeyK', 'ArrowRight']], 5: [['KeyD'], ['KeyF'], ['Space'], ['KeyJ'], ['KeyK']] };
  const laneOf = (e, n) => KEYS[n].findIndex(k => k.includes(e.code));

  // ---------- library ----------
  const bestOf = id => { let b = null; for (const k in scores) if (k.startsWith(id + '|') && (!b || scores[k].acc > b.acc)) b = scores[k]; return b; };
  function list() {
    const names = ['All', ...(mine.length ? ['My music'] : []), ...new Set(shipped.map(group))]; if (!names.includes(genre)) genre = 'All';
    $('genres').innerHTML = names.map(n => `<button data-g="${esc(n)}" aria-pressed="${n === genre}">${esc(n)}</button>`).join('');
    const q = $('search').value.trim().toLowerCase(), rows = all().filter(s => (genre === 'All' || group(s) === genre) && (!q || `${s.title} ${s.artist} ${s.genre}`.toLowerCase().includes(q)));
    $('list').innerHTML = rows.map(s => { const b = bestOf(s.id); return `<li><button data-id="${esc(s.id)}"><span class="disc" style="--h:${hueOf(s)}"></span><span><b>${esc(s.title)}</b><small>${esc([s.artist, s.mine ? 'My music' : s.genre, s.bpm ? Math.round(s.bpm) + ' BPM' : ''].filter(Boolean).join(' · '))}</small></span><span class="grade">${b ? b.grade : ''}</span></button></li>`; }).join('');
    $('none').hidden = rows.length > 0;
  }
  $('search').oninput = list;
  $('genres').onclick = e => { const b = e.target.closest('button'); if (b) { genre = b.dataset.g; list(); } };
  $('list').onclick = e => { const b = e.target.closest('button'); if (b) openSong(find(b.dataset.id)); };
  $('random').onclick = () => { const a = window.SONGS.length ? window.SONGS : shipped, s = a[Math.floor(Math.random() * a.length)]; openSong(s); };

  let prev = null;
  function hush() { if (prev) { prev.stop(); prev = null; const b = $('pv'); if (b) b.textContent = 'Listen'; } }
  function openSong(s) {
    hush(); picked = s; const own = charts.filter(c => c.song === s.id), d = $('song');
    d.innerHTML = `<div class="top"><span class="disc" style="--h:${hueOf(s)}"></span><div><h2>${esc(s.title)}</h2><p>${esc([s.artist, s.genre, s.bpm ? Math.round(s.bpm) + ' BPM' : ''].filter(Boolean).join(' · '))}</p></div></div>
      <div class="diffs">${Object.entries(Core.DIFFS).map(([k, D]) => { const b = scores[s.id + '|' + k]; return `<button data-play="${k}" ${k === 'medium' ? 'class="go"' : ''}><span>${D.name}</span><span class="grade" ${k === 'medium' ? 'style="color:inherit"' : ''}>${b ? b.grade : ''}</span></button>`; }).join('')}</div>
      <div class="row"><button id="pv">Listen</button><button id="mk">Make your own chart</button></div>
      ${own.length ? `<h3>Your charts</h3><ul class="mine">${own.map(c => { const b = scores[s.id + '|' + c.id]; return `<li data-c="${esc(c.id)}"><span>${esc(c.name)}<small>${c.notes.length} orbs${b ? ', best ' + b.score.toLocaleString() : ''}</small></span><button data-a="play" class="go">Play</button><button data-a="edit">Edit</button><button data-a="copy">Copy code</button><button data-a="del">Delete</button></li>`; }).join('')}</ul>` : ''}
      ${s.licence ? `<p class="credit">${esc(s.title)} by ${esc(s.artist)}, ${s.licenceUrl ? `<a href="${esc(s.licenceUrl)}" target="_blank" rel="noopener">${esc(s.licence)}</a>` : esc(s.licence)}${s.page ? `, <a href="${esc(s.page)}" target="_blank" rel="noopener">source</a>` : ''}. The game's copy is ${esc(s.edited)}.</p>` : s.gen ? '<p class="credit">Composed by the game itself, so it is free of copyright.</p>' : ''}
      <div class="row" style="margin-top:14px"><button data-close>Close</button>${s.mine ? '<button id="rm">Remove from library</button>' : ''}</div>`;
    if (!d.open) d.showModal(); lift2top();
  }
  $('song').addEventListener('close', hush);
  $('song').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const s = picked; if (b.dataset.play) return begin(s, b.dataset.play);
    if (b.id === 'pv') { if (prev) return hush(); const a = await fetchSong(s); if (!a) return; prev = new Sound.Player(a.buffer); prev.start(Math.min(30, a.buffer.duration * 0.3)); if ($('pv')) $('pv').textContent = 'Stop'; return; }
    if (b.id === 'mk') return edit(s, { id: 'c' + Date.now().toString(36), song: s.id, title: s.title, name: 'My chart', lanes: 3, notes: [] });
    if (b.id === 'rm') { if (b.dataset.sure) { mine = mine.filter(m => m.id !== s.id); charts = charts.filter(c => c.song !== s.id); await save('mine', mine); await save('charts', charts); await Store.del('songs', s.id).catch(() => {}); Sound.drop(s.id); $('song').close(); list(); } else { b.dataset.sure = 1; b.textContent = 'Remove it and its charts?'; } return; }
    const li = b.closest('[data-c]'), c = li && charts.find(x => x.id === li.dataset.c); if (!c) return;
    if (b.dataset.a === 'play') begin(s, c); else if (b.dataset.a === 'edit') edit(s, c);
    else if (b.dataset.a === 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Really delete?'; return; } charts = charts.filter(x => x !== c); await save('charts', charts); openSong(s); }
    else if (b.dataset.a === 'copy') { const code = Core.encode(c); try { await navigator.clipboard.writeText(code); toast('Chart code copied. Send it to anyone who has this track.'); } catch (x) { const t = document.createElement('textarea'); t.value = code; t.rows = 3; t.readOnly = true; li.append(t); t.select(); toast('Copy the code from the box.'); } }
  };
  async function fetchSong(s) {
    try { const a = await Sound.load(s, busy); busy(); if (s.mine && !s.bpm) { s.bpm = a.A.bpm; save('mine', mine); list(); } return a; } catch (e) { busy(); toast(e.message); return null; }
  }

  // ---------- adding music ----------
  function tags(buf) { // title and artist from an MP3's ID3v2 header
    const u = new Uint8Array(buf), out = {}; if (u[0] !== 73 || u[1] !== 68 || u[2] !== 51) return out; const v = u[3], ss = i => (u[i] << 21) | (u[i + 1] << 14) | (u[i + 2] << 7) | u[i + 3], end = Math.min(u.length, 10 + ss(6));
    if (v < 3) return out; let p = 10;
    while (p + 10 < end) { const id = String.fromCharCode(...u.slice(p, p + 4)); if (!/^[A-Z0-9]{4}$/.test(id)) break; const n = v === 4 ? ss(p + 4) : ((u[p + 4] << 24) | (u[p + 5] << 16) | (u[p + 6] << 8) | u[p + 7]) >>> 0;
      if (id === 'TIT2' || id === 'TPE1') { const enc = u[p + 10], raw = u.slice(p + 11, Math.min(end, p + 10 + n)); try { out[id] = new TextDecoder(['windows-1252', 'utf-16', 'utf-16be', 'utf-8'][enc] || 'utf-8').decode(raw).split('\0')[0].trim(); } catch (e) {} } p += 10 + n; }
    return out;
  }
  async function addFiles(files) {
    const ok = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i.test(f.name)); if (!ok.length) { toast('No audio files there. Choose MP3, WAV, OGG, FLAC or M4A.'); return; }
    let n = 0, dup = 0;
    for (const f of ok) {
      busy(`Adding ${n + dup + 1} of ${ok.length}`); const id = 'my-' + Core.hash(f.name + '|' + f.size).toString(36); if (mine.some(m => m.id === id)) { dup++; continue; }
      try {
        const T = tags(await f.slice(0, 262144).arrayBuffer()), stem = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\d{1,3}[\s.-]+/, ''), sp = stem.split(' - ');
        await Store.set('songs', id, new Blob([await f.arrayBuffer()], { type: f.type })); mine.unshift({ id, title: T.TIT2 || (sp[1] ? sp.slice(1).join(' - ') : stem), artist: T.TPE1 || (sp[1] ? sp[0] : ''), genre: 'My music', mine: true }); n++;
      } catch (e) { toast('The browser ran out of storage. Remove some tracks and try again.'); break; }
    }
    busy(); if (n || dup) { await save('mine', mine); try { navigator.storage?.persist?.(); } catch (e) {} genre = 'My music'; $('search').value = ''; list(); $('add').close(); toast(n ? `Added ${n} ${n === 1 ? 'track' : 'tracks'}.` : 'Already in your library.'); if (n === 1) openSong(mine[0]); if (!await Store.lasting) toast('Added for this visit only: this browser is not letting the game save files.'); }
  }
  for (const i of ['files', 'folder']) $(i).onchange = e => { const f = [...e.target.files]; e.target.value = ''; addFiles(f); };
  if (!('webkitdirectory' in $('folder')) || matchMedia('(pointer:coarse)').matches) $('folder-label').hidden = true;
  addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); }); addEventListener('dragleave', () => $('drop').classList.remove('over'));
  addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); if (e.dataTransfer.files.length && $('game').hidden && $('editor').hidden) addFiles(e.dataTransfer.files); });
  $('code-go').onclick = async () => {
    try {
      const c = Core.decode($('code').value), s = find(c.song) || all().find(x => x.title.toLowerCase() === c.title.toLowerCase());
      if (!s) throw new Error(`That chart is for "${c.title || 'an unknown track'}". Add the track to your library first.`); if (!c.notes.length) throw new Error('That chart has no orbs in it.');
      charts.push({ ...c, id: 'c' + Date.now().toString(36), song: s.id, title: s.title }); await save('charts', charts); $('code').value = ''; $('add').close(); openSong(s); toast('Chart added.');
    } catch (e) { toast(e.message); }
  };

  // ---------- settings ----------
  const FIELDS = { 's-speed': ['speed', v => v.toFixed(1) + 'x'], 's-music': ['music', v => Math.round(v * 100) + '%'], 's-tap': ['tap', v => v ? Math.round(v * 100) + '%' : 'Off'], 's-off': ['off', v => (v > 0 ? '+' : '') + v + ' ms'] };
  function showCfg() { for (const id in FIELDS) { const [k, f] = FIELDS[id]; $(id).value = cfg[k]; $(id).closest('label').querySelector('output').textContent = f(cfg[k]); } $('s-strict').checked = cfg.strict; Sound.setVol(cfg); }
  for (const id in FIELDS) $(id).oninput = e => { cfg[FIELDS[id][0]] = +e.target.value; showCfg(); save('cfg', cfg); };
  $('s-strict').onchange = e => { cfg.strict = e.target.checked; save('cfg', cfg); };
  let cal = null;
  $('cal').addEventListener('pointerdown', e => { if (cal) { e.preventDefault(); calTap(e); } });
  $('cal').addEventListener('keydown', e => { if (cal && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); calTap(e); } });
  $('cal').onclick = async () => {
    if (cal) return; const x = Sound.init(); if (x.state !== 'running') await x.resume().catch(() => {}); const t0 = x.currentTime + 0.8, P = 0.6, n = 16; cal = { t0, P, n, d: [], osc: [...Array(n)].map((_, i) => Sound.tick(t0 + i * P, i % 4 === 0)) }; $('cal').textContent = 'Tap here on every click'; $('cal-text').textContent = 'Listen for four clicks, then join in.';
    cal.end = setTimeout(() => { const d = cal.d.sort((a, b) => a - b); if (d.length >= 6) { cfg.off = Math.max(-200, Math.min(350, Math.round(d[d.length >> 1] * 1000))); save('cfg', cfg); showCfg(); $('cal-text').textContent = `Set to ${cfg.off} ms from ${d.length} taps.`; } else $('cal-text').textContent = 'Not enough taps to measure. Try again.'; stopCal(); }, (0.8 + n * P + 0.2) * 1000);
  };
  function stopCal() { if (!cal) return; clearTimeout(cal.end); cal.osc.forEach(o => { try { o.stop(); } catch (e) {} }); cal = null; $('cal').textContent = 'Tap along to set timing'; }
  function calTap(e) { const x = Sound.ctx, t = x.currentTime - (x.outputLatency || x.baseLatency || 0) - Math.max(0, performance.now() - e.timeStamp) / 1000 - cal.t0, i = Math.round(t / cal.P - 0.15), d = t - i * cal.P; if (i >= 3 && i < cal.n) { cal.d.push(d); $('cal-text').textContent = `${cal.d.length} taps`; } }
  $('settings').addEventListener('close', stopCal);
  for (const [b, d] of [['settings-open', 'settings'], ['add-open', 'add'], ['help-open', 'help']]) $(b).onclick = () => { $(d).showModal(); lift2top(); if (d === 'settings') showCfg(); };
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });
  $('tiers').innerHTML = [...Core.TIERS].reverse().map(([s, m], i) => `<div style="height:${36 + i * 16}%">x${m}<small>${s ? s + ' streak' : 'start'}</small></div>`).join('');

  // ---------- playing ----------
  const stage = new Stage($('stage'));
  async function begin(s, what, back) {
    const a = await fetchSong(s); if (!a) return; hush(); if ($('song').open) $('song').close();
    const custom = typeof what === 'object', c = custom ? what : Core.autoChart(a.A, what, Core.hash(s.id)); if (!c.notes.length) { toast('This chart has no orbs yet.'); return; }
    const beats = (c.grid && (c.grid.beats || Core.steady(c.grid.bpm, c.grid.offset, a.buffer.duration)) || a.A.beats).map((t, i) => ({ t, bar: (i - (c.bar ?? a.A.bar) + 400) % 4 === 0 }));
    stop(); play = { s, a, c, what, back, beats, key: s.id + '|' + (custom ? c.id : what), name: custom ? c.name : Core.DIFFS[what].name, player: new Sound.Player(a.buffer), ptr: {}, keys: {}, b0: 0, t: -2 };
    $('game').hidden = false; $('paused').hidden = $('result').hidden = true; $('pause').hidden = false; demo.stop(); stage.setup(c.lanes, hueOf(s)); restart(back && back.pos ? Math.max(0, back.pos) : 0);
  }
  function restart(from) {
    const p = play; clearTimeout(p.cd); p.player.stop(); p.from = from || 0; p.run = new Core.Run({ notes: p.c.notes.filter(n => n.t >= p.from - 0.01) }, cfg.strict); p.dt = 0; p.b0 = 0; p.over = false; p.paused = false; p.ptr = {}; p.keys = {}; stage.setup(p.c.lanes, hueOf(p.s)); $('paused').hidden = $('result').hidden = true; $('pause').hidden = false; $('count').textContent = '';
    p.end = Math.min(p.a.buffer.duration, Math.max(...p.c.notes.map(n => n.t + n.d)) + 2.2); p.player.start(p.from - 2.2); hud(true); cancelAnimationFrame(p.raf); loop();
  }
  const songT = () => play.player.time() - cfg.off / 1000;
  let shown = {};
  function hud(force) { const r = play.run, v = { 'h-score': Math.round(r.score).toLocaleString(), 'h-streak': r.streak, 'h-acc': Math.floor(r.accuracy * 100) }; for (const k in v) if (force || shown[k] !== v[k]) $(k).textContent = shown[k] = v[k]; }
  function events(t) {
    const p = play; p.run.update(t); for (const e of p.run.take()) {
      if (e.k === 'hit') { p.dt = e.dt; stage.hit(e.l, e.g !== 'ok', t); if (e.up) stage.say('x' + e.up, '#ffd23f', t, true); else if (!(stage.word && stage.word.big && t - stage.word.t < 0.5)) stage.say(e.g === 'perfect' ? 'Perfect' : e.g === 'great' ? 'Great' : e.dt < 0 ? 'Early' : 'Late', e.g === 'perfect' ? '#6dff74' : e.g === 'great' ? '#7fd0ff' : '#ffc91f', t); }
      else if (e.k === 'miss') stage.say('Miss', '#ff5a5a', t); else if (e.k === 'drop') stage.say('Let go early', '#ffc91f', t); else if (e.k === 'held') { stage.hit(e.l, true, t); }
      else if (e.k === 'stray') stage.say('Streak lost', '#ff5a5a', t);
    }
  }
  function loop() {
    const p = play; if (!p || p.paused || p.over) return; p.raf = requestAnimationFrame(loop); const t = p.t = songT(); events(t); hud();
    while (p.b0 < p.beats.length && p.beats[p.b0].t < t - 0.3) p.b0++;
    let i = p.run.head; while (i > 0 && p.run.notes[i - 1].t + p.run.notes[i - 1].d > t - 0.3 && p.run.head - i < 12) i--;
    stage.draw(t, p.run.notes, i, { look: 1.9 / cfg.speed, beats: p.beats.slice(p.b0, p.b0 + 40), mult: p.run.mult, streak: p.run.streak, dt: p.dt, held: Object.values(p.run.held) });
    $('h-prog').style.transform = `scaleX(${Math.max(0, Math.min(1, t / p.end))})`; if (t >= p.end) finish();
  }
  const evT = e => songT() - Math.max(0, Math.min(200, performance.now() - e.timeStamp)) / 1000;
  function press(l, e) { const p = play; if (!p || p.paused || p.over) return; const t = evT(e); stage.down[l] = true; p.run.update(t); Sound.tap(); p.run.press(l, t); }
  function release(l, e) { const p = play; if (!p) return; stage.down[l] = false; if (!p.paused && !p.over) p.run.release(l, evT(e)); }
  $('stage').addEventListener('pointerdown', e => { e.preventDefault(); if (!play) return; const l = stage.laneAt(e.clientX - $('stage').getBoundingClientRect().left); play.ptr[e.pointerId] = l; press(l, e); });
  const lift = e => { if (play && e.pointerId in play.ptr) { const l = play.ptr[e.pointerId]; delete play.ptr[e.pointerId]; if (!Object.values(play.ptr).includes(l)) release(l, e); } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  addEventListener('keydown', e => { if (!play || $('game').hidden || play.over) return; if (e.code === 'Escape') { e.preventDefault(); play.paused ? resume() : pause(); return; } if (play.paused) return; const l = laneOf(e, play.c.lanes); if (l < 0) return; e.preventDefault(); if (e.repeat || play.keys[e.code]) return; play.keys[e.code] = 1; press(l, e); });
  addEventListener('keyup', e => { if (!play || $('game').hidden) return; const l = laneOf(e, play.c.lanes); if (l < 0) return; delete play.keys[e.code]; release(l, e); });
  function pause() { const p = play; if (!p || p.paused || p.over) return; const t = songT(); events(t); p.player.stop(); p.paused = true; clearTimeout(p.cd); $('count').textContent = ''; for (const l in p.run.held) p.run.release(+l, t); p.ptr = {}; p.keys = {}; stage.down.fill(false); $('paused').hidden = false; $('pause').hidden = true; $('resume').focus(); }
  function resume() { const p = play; if (!p || !p.paused || $('paused').hidden) return; $('paused').hidden = true; $('pause').hidden = false; let n = 3; const at = p.player.at, step = () => { if (play !== p) return; $('count').textContent = n || ''; if (n--) p.cd = setTimeout(step, 550); else { p.paused = false; p.player.start(at); loop(); } }; step(); }
  $('pause').onclick = () => { if (play.paused) { clearTimeout(play.cd); $('count').textContent = ''; $('paused').hidden = false; $('pause').hidden = true; } else pause(); }; $('resume').onclick = resume; $('restart').onclick = () => restart(play.from); $('quit').onclick = leave;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Editor.pause(); hush(); } });
  function stop() { if (play) { play.player.stop(); cancelAnimationFrame(play.raf); clearTimeout(play.cd); play.over = true; play = null; } }
  function leave() { const p = play; stop(); $('game').hidden = true; if (p.back) { Editor.open(p.s, p.a, { ...p.c, unsaved: true }, p.back.pos); return; } demo.start(); list(); openSong(p.s); }
  function finish() {
    const p = play, r = p.run; p.over = true; p.player.stop(); $('pause').hidden = true; const sc = Math.round(r.score), old = scores[p.key], best = !p.back && (!old || sc > old.score);
    if (best) { scores[p.key] = { score: sc, acc: r.accuracy, grade: r.grade, streak: r.best }; save('scores', scores); }
    const n = r.notes.length, C = [['Perfect', r.count.perfect, '#35e03f'], ['Great', r.count.great, '#28a8ff'], ['OK', r.count.ok, '#ffc91f'], ['Miss', r.count.miss, '#ff3b3b']];
    $('result').innerHTML = `<p>${esc(p.s.title)}, ${esc(p.name)}</p><div class="grade">${r.grade}</div><div class="score">${sc.toLocaleString()}</div><p>${best ? (old ? `New best, up from ${old.score.toLocaleString()}` : 'First score on the board') : old ? `Best ${old.score.toLocaleString()}` : ''}</p><p>${(r.accuracy * 100).toFixed(1)}% accuracy, longest streak ${r.best}</p>
      <div class="tally">${C.map(([k, v, c]) => `<div style="--c:${c}"><span>${k}</span><i style="width:${v / n * 100}%"></i><span>${v}</span></div>`).join('')}</div><div class="row"><button id="again" class="go">Play again</button><button id="done">${p.back ? 'Back to editor' : 'Done'}</button></div>`;
    $('result').hidden = false; $('again').onclick = () => restart(p.from); $('done').onclick = leave;
  }

  // ---------- editor hand-offs ----------
  async function edit(s, c, pos) { const a = await fetchSong(s); if (!a) return; hush(); if ($('song').open) $('song').close(); demo.stop(); Editor.open(s, a, c, pos); }
  Editor.use({
    offset: () => cfg.off / 1000, lane: laneOf,
    exit: s => { demo.start(); list(); showDraft(); openSong(s); },
    test: (s, c, pos) => begin(s, c, { pos: pos > 1 ? pos : 0 }),
    save: async c => { const i = charts.findIndex(x => x.id === c.id); if (i < 0) charts.push(c); else charts[i] = c; await save('charts', charts); toast('Saved. Find it under the track\u2019s own charts.'); }
  });
  async function showDraft() {
    const d = await Store.get('kv', 'draft').catch(() => null), s = d && find(d.song), n = $('draft'); n.hidden = !s; if (!s) return;
    n.innerHTML = `You have unsaved changes to "${esc(d.name)}" for ${esc(s.title)}.<div class="row"><button id="dr-go" class="go">Keep editing</button><button id="dr-no">Discard</button></div>`;
    $('dr-go').onclick = () => { n.hidden = true; edit(s, { ...d, unsaved: true }); }; $('dr-no').onclick = () => { n.hidden = true; Store.del('kv', 'draft').catch(() => {}); };
  }

  // ---------- the poster on the front page: a self-playing highway ----------
  const demo = (() => {
    const st = new Stage($('attract')); st.demo = true; let raf = 0, notes = [], beats = []; const R = Core.rng(4), P = 0.5;
    for (let i = 0; i < 240; i++) { beats.push({ t: i * P, bar: i % 4 === 0 }); if (R() < 0.8) notes.push({ t: i * P, l: Math.floor(R() * 3), d: i % 8 === 4 ? P * 1.5 : 0, s: 0 }); if (R() < 0.3) notes.push({ t: (i + 0.5) * P, l: Math.floor(R() * 3), d: 0, s: 0 }); }
    let t0 = performance.now() / 1000;
    const frame = () => { let t = calm.matches ? 8.2 : (performance.now() / 1000 - t0) % 110 + 4; let i = 0; while (i < notes.length && notes[i].t + notes[i].d < t) { const n = notes[i++]; if (!n.s && t - n.t < 0.5) st.hit(n.l, true, t); n.s = 1; } if (i === 0 || t < 4.1) notes.forEach(n => { n.s = 0; }); for (const n of notes) if (!n.s && n.t <= t && n.d) { n.s = 3; st.hit(n.l, true, t); } st.draw(t, notes, i, { look: 2, beats }); if (!calm.matches) raf = requestAnimationFrame(frame); };
    return { start() { cancelAnimationFrame(raf); st.setup(3, 24); if (st.w) frame(); else raf = requestAnimationFrame(() => { st.size(); frame(); }); }, stop() { cancelAnimationFrame(raf); } };
  })();

  // Android app: the back button steps back through the game before it leaves
  const app = window.Capacitor?.Plugins?.App;
  if (app) app.addListener('backButton', () => {
    const d = document.querySelector('dialog[open]');
    if (!$('busy').hidden) return;
    if (!$('game').hidden) { if (play.over || !$('paused').hidden) leave(); else if (!play.paused) pause(); }
    else if (!$('editor').hidden) $('ed-back').click(); else if (d) d.close(); else app.exitApp();
  });

  async function boot() {
    list(); demo.start();
    const g = k => Store.get('kv', k).catch(() => null); Object.assign(cfg, await g('cfg')); mine = await g('mine') || []; charts = await g('charts') || []; scores = await g('scores') || {}; showCfg(); list(); showDraft();
  }
  boot();
  window.TTR = { get play() { return play; }, songT, cfg }; // for tests
}
