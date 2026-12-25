// Built-in tracks: every one is composed and rendered on the player's device from a seed, so there is nothing to license or download.
(function (root) {
  const SR = 44100;
  // four on the floor, breaks and swung grooves as 16-step rows (x = hit, o = soft hit)
  const S = {
    house:  { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.', s: 'o.o.o.o.o.o.o.o.', b: ['..x..x.x..x..x..', '..x...x..xx...x.', 'x..x..x...x..x..'], stab: ['..x..x....x..x..', 'x..x..x.........', '...x..x...x.....'], pad: 1, lead: 0.5, wave: 'organ', bass: 'sq', drum: 1 },
    deep:   { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.', s: 'o..oo..oo..oo..o', b: ['x..x......x.x...', 'x.....x...x..x..'], stab: ['...x......x.....', '..x.....x..x....'], pad: 1, lead: 0.3, wave: 'ep', bass: 'sub', drum: 0.8 },
    tech:   { k: 'x...x...x...x...', c: '....x.......x..o', h: '..x...x...x...x.', s: 'oxoxoxoxoxoxoxox', b: ['xx.x.xx.xx.x.xx.', '.xx..xx..xx..xx.', 'x.xx..x.x.xx..xx'], stab: ['......x.........', '..x.......x..x..'], pad: 0, lead: 0.25, wave: 'pluck', bass: 'saw', drum: 1.1 },
    techno: { k: 'x...x...x...x...', c: '............x...', h: '..x...x...x...x.', s: 'xoxoxoxoxoxoxoxo', b: ['.xxx.xxx.xxx.xxx', 'x.xxx.xxx.xxx.xx'], stab: ['x..x..x..x..x...', '...x.......x....'], pad: 1, lead: 0.2, wave: 'pluck', bass: 'saw', drum: 1.2 },
    trance: { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.', s: 'o.o.o.o.o.o.o.o.', b: ['..xx..xx..xx..xx', '.xxx.xxx.xxx.xxx'], stab: ['x..x..x..x..x.x.'], pad: 1, lead: 1, wave: 'saw', bass: 'saw', drum: 1 },
    dnb:    { k: 'x.........x.....', c: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', s: '.o.o.oo..o.o.oo.', b: ['x.....x...x.....', 'x..x......x..x..'], stab: ['x.........x.....'], pad: 1, lead: 0.6, wave: 'ep', bass: 'reese', drum: 1.1 },
    garage: { k: 'x.........x..x..', c: '....x.......x...', h: '..x...x...x...x.', s: 'o.oo.o.oo.oo.o.o', b: ['x..x..x....x..x.', 'x.....xx..x...x.'], stab: ['..x..x....x.....', 'x..x....x..x....'], pad: 1, lead: 0.4, wave: 'organ', bass: 'sub', drum: 1, sw: 0.2 },
    disco:  { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.', s: 'xoxxxoxxxoxxxoxx', b: ['x.x.x.x.x.x.x.xx', 'x..xx.x.x..xx.x.'], oct: 1, stab: ['..x.x...x.x...x.', '...x..x....x..x.'], pad: 1, lead: 0.7, wave: 'saw', bass: 'sq', drum: 1 },
    synth:  { k: 'x...x...x...x...', c: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', s: '................', b: ['x.x.x.x.x.x.x.x.', 'xxxxxxxxxxxxxxxx'], stab: ['x...............'], pad: 1, lead: 1, wave: 'saw', bass: 'saw', drum: 1.1 },
    chip:   { k: 'x...x...x...x...', c: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', s: '................', b: ['x.x.x.x.x.x.x.x.', 'x..x..x.x..x..x.'], oct: 1, stab: ['xxxxxxxxxxxxxxxx'], arp: 1, pad: 0, lead: 1, wave: 'chip', bass: 'sq', drum: 0.8 },
    hiphop: { k: 'x......x..x.....', c: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', s: '...............o', b: ['x......x..x.....', 'x..x......x...x.'], stab: ['x.........x.....', 'x.....x.........'], pad: 1, lead: 0.5, wave: 'ep', bass: 'sub', drum: 1, sw: 0.3 },
    rock:   { k: 'x.....x.x.x.....', c: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', s: '................', b: ['x.x.x.x.x.x.x.x.', 'x..xx.x.x..xx.x.'], stab: ['x..x..x.x..x..x.', 'x.xxx.xxx.xxx.xx'], pad: 0, lead: 0.7, wave: 'gtr', bass: 'saw', drum: 1.2 }
  };
  const PROG = [[0, 5, 3, 4], [0, 3, 5, 4], [0, 0, 5, 3], [5, 3, 0, 4], [0, 2, 5, 3], [0, 6, 5, 6], [0, 3, 0, 4], [3, 4, 0, 0]];
  const MIN = [0, 2, 3, 5, 7, 8, 10], MAJ = [0, 2, 4, 5, 7, 9, 11], hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function render(song) {
    const st = S[song.style], R = root.Core.rng(song.seed * 7919 + 13), pick = a => a[Math.floor(R() * a.length)];
    const step = 60 / song.bpm / 4, bars = 4 * Math.round(song.bpm * 92 / 60 / 4 / 4), len = Math.ceil((bars * 16 * step + 2) * SR);
    const dry = new Float32Array(len), wetL = new Float32Array(len), wetR = new Float32Array(len), noise = new Float32Array(SR);
    for (let i = 0; i < SR; i++) noise[i] = R() * 2 - 1;
    const root0 = 33 + Math.floor(R() * 10), scale = R() < (st === S.disco || st === S.chip ? 0.6 : 0.25) ? MAJ : MIN, prog = pick(PROG);
    const note = deg => root0 + scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
    const mix = (out, smp, t, g) => { const p = Math.round(t * SR); for (let i = 0, n = Math.min(smp.length, len - p); i < n; i++) out[p + i] += smp[i] * g; };
    const make = (sec, fn) => { const b = new Float32Array(Math.round(sec * SR)); fn(b); const n = Math.min(b.length, 220); for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n; return b; };
    // drums
    const kf = 44 + R() * 10, kick = make(0.34, b => { let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / SR; ph += (kf + 150 * Math.exp(-t * 38)) / SR; b[i] = Math.sin(6.2832 * ph) * Math.exp(-t * 8) + noise[i] * 0.25 * Math.exp(-t * 400); } });
    const hiss = (sec, dec, soft) => make(sec, b => { let p = 0, q = 0; for (let i = 0; i < b.length; i++) { const x = noise[(i * 3 + 7) % SR]; const y = x - p; p = x; q = q * soft + y * (1 - soft); b[i] = q * Math.exp(-i / SR * dec); } });
    const hat = hiss(0.16, 26, 0), shk = hiss(0.05, 90, 0.2), crash = hiss(1.6, 3, 0);
    const snap = st.k[4] === 'x' || st.sw, clap = make(0.24, b => {
      let lo = 0, bp = 0;
      for (let i = 0; i < b.length; i++) {
        const t = i / SR, x = noise[(i * 5 + 99) % SR]; lo += 0.17 * bp; bp += 0.17 * (x - lo - 0.7 * bp);
        const e = snap ? Math.exp(-(t % 0.011) * 160) * (t < 0.03 ? 1 : 0) + Math.exp(-Math.max(0, t - 0.03) * 24) * (t >= 0.03 ? 1 : 0) : Math.exp(-t * 17);
        b[i] = bp * e * 1.3 + (snap ? 0 : Math.sin(6.2832 * 190 * t) * Math.exp(-t * 26) * 0.7);
      }
    });
    // pitched voices
    const osc = { sq: p => (p % 1 < 0.5 ? 0.7 : -0.7), saw: p => 2 * (p % 1) - 1, sin: p => Math.sin(6.2832 * p) }, cache = {};
    const bass = (m, sec) => cache['b' + m + '_' + sec] ||= make(sec, b => {
      const f = hz(m) / SR; let lo = 0, bp = 0;
      for (let i = 0; i < b.length; i++) {
        const t = i / SR, p = i * f; let x;
        if (st.bass === 'sub') x = osc.sin(p) + 0.25 * osc.sin(p * 2) + 0.1 * osc.sq(p); else if (st.bass === 'reese') x = 0.5 * (osc.saw(p) + osc.saw(p * 1.012)) + 0.5 * osc.sin(p); else x = osc[st.bass](p) * 0.8 + 0.4 * osc.sin(p);
        const cut = st.bass === 'sub' ? 0.12 : 0.035 + 0.16 * Math.exp(-t * 14); lo += cut * bp; bp += cut * (x - lo - 0.8 * bp);
        b[i] = lo * Math.min(1, t * 300) * Math.exp(-t * 2.5) * 0.9;
      }
    });
    const tone = (m, sec, kind) => cache[kind + m + '_' + sec] ||= make(sec, b => {
      const f = hz(m) / SR; let lo = 0, bp = 0;
      for (let i = 0; i < b.length; i++) {
        const t = i / SR, p = i * f; let x, e, cut = 0.3;
        if (kind === 'ep') { x = Math.sin(6.2832 * p + 1.6 * Math.exp(-t * 7) * Math.sin(6.2832 * p * 2)) + 0.12 * osc.sin(p * 7) * Math.exp(-t * 20); e = Math.exp(-t * 3.2); }
        else if (kind === 'organ') { x = osc.sin(p) + 0.6 * osc.sin(p * 2) + 0.35 * osc.sin(p * 3) + 0.2 * osc.sin(p * 4); x *= 0.6; e = Math.exp(-t * 5); }
        else if (kind === 'pluck') { x = osc.saw(p) + osc.sq(p * 1.005); cut = 0.03 + 0.4 * Math.exp(-t * 22); e = Math.exp(-t * 8); }
        else if (kind === 'chip') { x = p % 1 < 0.25 ? 0.6 : -0.6; e = Math.exp(-t * 6); }
        else if (kind === 'gtr') { x = Math.tanh(4 * (osc.saw(p) + 0.8 * osc.saw(p * 1.498)) * Math.exp(-t * 3)) * 0.8; cut = 0.25; e = Math.exp(-t * 4); }
        else if (kind === 'pad') { x = (osc.saw(p) + osc.saw(p * 1.007) + osc.saw(p * 0.994)) / 3; cut = 0.06; e = Math.min(1, t * 3) * Math.min(1, (sec - t) * 4); }
        else { x = (osc.saw(p) + osc.saw(p * 1.009) + osc.saw(p * 0.992)) / 2.2; cut = 0.12 + 0.25 * Math.exp(-t * 9); e = Math.exp(-t * 3); }
        lo += cut * bp; bp += cut * (x - lo - 1.1 * bp); b[i] = lo * e * Math.min(1, t * 400);
      }
    });
    // arrangement: which layers play in each eighth of the track
    const plan = pick([
      ['khb', 'khbcs', 'khbcsS', 'pl', 'khbcsSl', 'khbcsSp', 'pS', 'khbcsSlp', 'khb'],
      ['kh', 'khbs', 'khbcsS', 'khbcsSp', 'pSl', 'khbcsSl', 'khbcsSlp', 'khbs'],
      ['pS', 'khbS', 'khbcsS', 'khbcsSl', 'pl', 'khbcsSp', 'khbcsSlp', 'khs']
    ]);
    const bp1 = pick(st.b), bp2 = pick(st.b), sp1 = pick(st.stab), sp2 = pick(st.stab), kicks = [];
    const motif = () => { const m = []; let d = 14 + Math.floor(R() * 5); for (let i = 0; i < 32; i++) { if (R() < (i % 4 === 0 ? 0.7 : i % 2 === 0 ? 0.42 : 0.12)) { d = Math.max(11, Math.min(22, d + Math.floor(R() * 5) - 2)); m.push([i, d]); } } return m; };
    const m1 = motif(), m2 = motif();
    for (let bar = 0; bar < bars; bar++) {
      const sec = Math.min(plan.length - 1, Math.floor(bar / bars * plan.length)), on = plan[sec], next = Math.min(plan.length - 1, Math.floor((bar + 1) / bars * plan.length));
      const deg = prog[bar % 4], T = bar * 16 * step, fill = next !== sec, vary = bar % 8 >= 4, first = bar === 0 || Math.floor((bar - 1) / bars * plan.length) !== sec;
      if (first && on.includes('c')) mix(wetL, crash, T, 0.22), mix(wetR, crash, T, 0.22);
      for (let i = 0; i < 16; i++) {
        const t = T + (i + (i % 2 ? st.sw || 0 : 0)) * step, lead = fill && i >= 8;
        if (on.includes('k') && st.k[i] === 'x' && !(lead && i >= 12)) { mix(dry, kick, t, 0.85 * Math.min(1.1, st.drum)); kicks.push(t); }
        if (on.includes('c') && st.c[i] !== '.') mix(dry, clap, t, (st.c[i] === 'x' ? 0.5 : 0.2) * st.drum);
        if (lead && (i % 2 === 0 || i > 12)) mix(dry, clap, t, 0.16 + i * 0.018);
        if (on.includes('h') && st.h[i] === 'x') mix(dry, hat, t, 0.17);
        if (on.includes('s') && st.s[i] !== '.') mix(dry, shk, t, st.s[i] === 'x' ? 0.15 : 0.08);
        if (on.includes('b') && (vary ? bp2 : bp1)[i] === 'x') mix(dry, bass(note(deg) + (st.oct && i % 4 === 2 ? 12 : 0) + (note(deg) < 36 ? 12 : 0), +(step * (st.bass === 'sub' || st.bass === 'reese' ? 3 : 1.4)).toFixed(3)), t, 0.5);
        if (on.includes('S') && (vary ? sp2 : sp1)[i] === 'x') {
          const tones = st.arp ? [[0, 2, 4, 7][i % 4]] : st.wave === 'gtr' ? [0] : [0, 2, 4, 6];
          tones.forEach((d, k) => { const v = tone(note(deg + d) + (st.wave === 'gtr' ? 12 : 24), st.arp ? 0.12 : 0.42, st.wave), g = st.arp ? 0.16 : st.wave === 'gtr' ? 0.26 : 0.12; mix(wetL, v, t, g * (k % 2 ? 1.2 : 0.8)); mix(wetR, v, t, g * (k % 2 ? 0.8 : 1.2)); });
        }
      }
      if (on.includes('p') && st.pad) [0, 2, 4].forEach((d, k) => { const v = tone(note(deg + d) + 24, +(16 * step).toFixed(3), 'pad'); mix(wetL, v, T, k === 1 ? 0.07 : 0.11); mix(wetR, v, T, k === 1 ? 0.11 : 0.07); });
      if (on.includes('l') && st.lead > 0.2) for (const [i, d] of vary ? m2 : m1) if ((i >> 4) === bar % 2) { const v = tone(note(d + (deg > 3 ? deg - 7 : deg)) + 24 - (st.wave === 'chip' ? 0 : 12), 0.36, st.wave === 'gtr' ? 'saw' : st.wave), t = T + (i % 16) * step; mix(wetL, v, t, 0.17); mix(wetR, v, t, 0.17); }
    }
    // duck the music under each kick, add a stereo echo, then limit
    const duck = new Float32Array(len).fill(1), dn = Math.round(0.2 * SR), depth = st.k === S.house.k ? 0.65 : 0.3;
    for (const k of kicks) { const p = Math.round(k * SR); for (let i = 0; i < dn && p + i < len; i++) duck[p + i] = Math.min(duck[p + i], 1 - depth * (1 - i / dn)); }
    const e1 = Math.round(3 * step * SR), e2 = Math.round(2 * step * SR); let peak = 0;
    const Lx = new Float32Array(len), Rx = new Float32Array(len), dl = new Float32Array(len), dr = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      dl[i] = wetL[i] + (i >= e1 ? dr[i - e1] * 0.34 : 0); dr[i] = wetR[i] + (i >= e2 ? dl[i - e2] * 0.34 : 0);
      Lx[i] = Math.tanh((dry[i] + dl[i] * duck[i]) * 1.15); Rx[i] = Math.tanh((dry[i] + dr[i] * duck[i]) * 1.15);
      const a = Math.max(Math.abs(Lx[i]), Math.abs(Rx[i])); if (a > peak) peak = a;
    }
    const g = 0.9 / (peak || 1); for (let i = 0; i < len; i++) { Lx[i] *= g; Rx[i] *= g; }
    return { L: Lx, R: Rx, sr: SR };
  }

  const LIST = [
    ['House', 'house', 120, 128, 'Doorstep Disco|Kitchen Till Six|Hands Up Hackney|Vinyl Weather|Second Room|Warm Chrome|Brick Lane Bounce|Sunday Service|Coat Check|Piano In The Rain|Last Bus Home|Bodega Lights|Strobe Garden|Good Neighbours|Lemon Ice|Terrace Season|Velvet Rope|Open Windows|Saturday Knees|Basement Orchard'],
    ['Deep house', 'deep', 116, 124, 'Low Tide|Amber Hours|Slow Lift|Submarine Sofa|Quiet Money|Moss|After The After|Copper Rain|Long Shadow|Night Swim'],
    ['Tech house', 'tech', 124, 129, 'Loose Screw|Rubber Floor|Tool Shed|Wonky Ladder|Concrete Shoes|Snack Machine|Side Door|Pocket Rocket|Grid Lock|Elbow Room'],
    ['Techno', 'techno', 128, 138, 'Pressure Valve|Iron Lung|Substation|Red Light District Line|Cold Storage|Turbine Hall|Hard Hat|Night Shift'],
    ['Trance', 'trance', 132, 140, 'Skyward|Northern Glow|Kite Season|Ten Thousand Feet|Aurora Engine|Glass Horizon|First Light'],
    ['Drum & bass', 'dnb', 170, 176, 'Fox Run|Paper Planes At Dawn|Rollercoaster Ledger|Undergrowth|Slipstream|Tunnel Vision|Quicksilver|Static Bloom'],
    ['UK garage', 'garage', 130, 134, 'Two Step Tuesday|Champagne Bus Stop|Skippy|Estate Agent|Bubble Coat|Sweet Like Static|Corner Shop'],
    ['Disco & funk', 'disco', 112, 122, 'Mirrorball Mechanic|Satin Collar|Roller Rink Romeo|Bass Face|Platform Nine|Sequin Season|Glitter Tax'],
    ['Synthwave', 'synth', 96, 118, 'Neon Lido|Cassette Heart|Coast Road 1986|Chrome Sunset|Arcade Closing Time|Laser Tuesday|Turbo Nights'],
    ['Chiptune', 'chip', 128, 160, 'Extra Life|Boss Door|Pixel Picnic|Coin Slot|Warp Whistle|Save Point'],
    ['Hip hop', 'hiphop', 82, 96, 'Rooftop Tea|Dusty Fingers|Slow Commute|Park Bench Prophet|Rainy Loop'],
    ['Rock', 'rock', 118, 152, 'Garage Door|Broken Amp|Three Chord Trick|Leather Weather|Van Tour']
  ];
  const songs = []; let seed = 1;
  for (const [genre, style, lo, hi, names] of LIST) for (const title of names.split('|')) { const r = root.Core.rng(seed * 101)(); songs.push({ id: 'gen-' + seed, title, artist: 'Built-in', genre, style, seed, bpm: lo + Math.round(r * (hi - lo)), offset: 0, gen: true }); seed++; }
  root.Synth = { render, songs };
  if (typeof module !== 'undefined') module.exports = root.Synth;
})(typeof self !== 'undefined' ? self : globalThis);
