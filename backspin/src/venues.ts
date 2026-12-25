// The places you play. Metres: x across the table, z along it, y up. The net is z = 0. Team 0 plays from z < 0, team 1 from z > 0.
// The same numbers feed the match, the computer players and the 3D build (tools/arena.py).

/** The table and net are the regulation size. */
export const HL = 1.37, HW = 0.7625, TH = 0.76, NET = 0.1525, OVER = 0.1525;
/** The playing area inside the barriers. */
export const W = 8, D = 13;
export type HallKind = 'gym' | 'warehouse' | 'arena' | 'neon';
export interface Venue {
  id: string; name: string; blurb: string; hall: HallKind; accent: string;
  /** size of the room, where it has walls of its own */ hw: number; hd: number;
  /** floor colours: the playing area, round the outside */ floor: [string, string];
  /** table top */ table: string;
  /** other tables standing about the room */ extra: [number, number][];
  /** how loud the place is, 0 to 1 */ crowd: number;
}
export const VENUES: Venue[] = [
  { id: 'club', name: 'Parish Hall', blurb: 'Thursday nights, bring your own water.', hall: 'gym', accent: '#1f7a5c', hw: 17, hd: 20, floor: ['wood', 'wood'], table: '#1d6b45', extra: [[-6.2, 0.5], [6.2, -1], [6.2, 5.6]], crowd: 0 },
  { id: 'works', name: 'The Works', blurb: 'A cold workshop, a good table.', hall: 'warehouse', accent: '#e07b1f', hw: 16, hd: 20, floor: ['#6f7476', '#5d6062'], table: '#2b3036', extra: [[-6, 3.4]], crowd: 0.25 },
  { id: 'open', name: 'Riverside Arena', blurb: 'Red floor, blue table, full stands.', hall: 'arena', accent: '#e8452c', hw: 0, hd: 0, floor: ['#a8322a', '#1d2f4d'], table: '#1b4fa3', extra: [], crowd: 0.85 },
  { id: 'neon', name: 'Afterglow', blurb: 'Lights down, lines glowing.', hall: 'neon', accent: '#ff3d8b', hw: 0, hd: 0, floor: ['#151326', '#0e0d18'], table: '#16131f', extra: [], crowd: 0.8 },
  { id: 'final', name: 'Grand Hall', blurb: 'One table. The whole world watching.', hall: 'arena', accent: '#f0b41c', hw: 0, hd: 0, floor: ['#16575a', '#141a22'], table: '#3b2467', extra: [], crowd: 1 },
];
export const venue = (id: string) => VENUES.find(v => v.id === id) ?? VENUES[0];
