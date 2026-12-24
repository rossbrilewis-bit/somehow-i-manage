import { play, told, trace, evenSkills, speedOf, S } from './kit';
const at = (deg: number) => ({ x: Math.sin(deg * Math.PI / 180), z: Math.cos(deg * Math.PI / 180) });
for (const lv of [1, 6, 10]) {
  const sk = { skills: evenSkills(lv) }, f = play([], [], () => at(0), 3, sk), five = f.find(q => q.b.z > 5)!.t, ten = f.find(q => q.b.z > 10)!.t, top = Math.max(...f.map(q => speedOf(q.b)));
  let line = `L${lv} 5m ${five.toFixed(2)} 10m ${ten.toFixed(2)} top ${top.toFixed(2)}`;
  const st = play([], [], t => t < 2 ? at(0) : {}, 4, sk), i0 = 120, stop = st.findIndex((q, i) => i > i0 && speedOf(q.b) < 0.1); line += ` | stop ${((stop - i0) / 60).toFixed(2)}s ${(st[stop].b.z - st[i0].b.z).toFixed(2)}m`;
  for (const d of [45, 90, 135, 180]) { const c = play([], [], t => at(t < 2 ? 0 : d), 4, sk), k = at(d); let out = 0, mn = 9; for (let i = i0; i < c.length; i++) { const v = c[i].b.vx * k.x + c[i].b.vz * k.z; mn = Math.min(mn, speedOf(c[i].b)); if (v > 5) { out = (i - i0) / 60; break; } } line += ` | ${d}: ${out.toFixed(2)}s low ${mn.toFixed(1)}`; }
  console.log(line);
}
const box = (h: number, d: number, z = 9) => ({ x: 0, y: 0, z, w: 3, h, d });
const show = (n: string, f: any, tr = 0) => { console.log('\n== ' + n + '\n' + told(f).join(' | ')); if (tr) console.log(trace(f, tr)); };
const press = (z: number, k: string, hold = 0.1, deg = 0) => { let t0 = -1; return (t: number, b: any) => { if (t0 < 0 && b.z >= z) t0 = t; return { ...at(deg), [k]: t0 >= 0 && t - t0 < hold }; }; };
for (const h of [0.6, 0.9, 1.2]) show(`vault ${h}`, play([box(h, 0.4)], [], press(6.8, 'jump'), 2.2), h === 0.9 ? 4 : 0);
show('vault early', play([box(0.9, 0.4)], [], press(5.6, 'jump'), 2.2)); show('vault deep', play([box(0.9, 1.2)], [], press(6.8, 'jump'), 2.2)); show('vault onto', play([box(1, 4, 11)], [], press(7.2, 'jump'), 2.6), 8);
show('mantle 1.8', play([box(1.8, 3, 10.5)], [], press(7.6, 'jump'), 2.6), 8); show('hang 2.7', play([box(2.7, 3, 10.5)], [], press(7.6, 'jump'), 3.4), 8); show('high wall kick', play([{ x: 0, y: 0, z: 10, w: 4, h: 4, d: 1 }], [], (t, b) => (b.z > 8 ? { ...at(160), jump: true } : at(0)), 2.4), 8);
show('rail vault', play([], [{ a: [-1, 0.95, 8], b: [1, 0.95, 8] }], press(6.5, 'jump'), 2)); show('slide rail', play([], [{ a: [-1, 0.9, 8], b: [1, 0.9, 8] }], press(6.4, 'slide'), 2.2)); show('under', play([], [{ a: [-1, 1.5, 8], b: [1, 1.5, 8] }], press(6.6, 'grab'), 2.2));
const pole = [{ a: [0.5, 0, 8] as any, b: [0.5, 3.5, 8] as any, r: 0.03 }];

show('bar tap', play([], [{ a: [-1, 2.5, 8], b: [1, 2.5, 8] }], press(7, 'grab', 0.1), 2.6), 5); show('bar hold', play([], [{ a: [-1, 2.5, 8], b: [1, 2.5, 8] }], press(7, 'grab', 1.6), 3.4), 10);
