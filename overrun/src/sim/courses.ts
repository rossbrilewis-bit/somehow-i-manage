// The four places to race. Each is a list of corners: x, z, how tight (radius), height. Straight lines join them.
export type Look = 'forest' | 'ring' | 'desert' | 'town';
export type Wall = 'none' | 'rail' | 'concrete' | 'tyres' | 'stone';
export interface Course {
  id: string; name: string; where: string; about: string; look: Look; /** half the road's width */ hw: number; seed: number;
  pts: [x: number, z: number, r: number, y: number][]; /** where the start line is, as a share of the lap */ start: number;
  /** how far from the edge of the road the barrier stands */ gap: number; wall: Wall; /** hills beyond the road, in metres */ hills: number; /** banking, as a share of the corner's own demand */ bank: number;
  /** medal times for the time trial, in seconds: gold, silver, bronze, then the same backwards. Set by dev/medals.ts */ medals: [number, number, number, number, number, number];
}
export const COURSES: Course[] = [
  { id: 'cedar', name: 'Cedar Pass', where: 'Mountain forest', about: 'Narrow, quick and always turning. The leaves by the edge are as slippery as they look.', look: 'forest', hw: 4.6, seed: 11, start: 0.02, gap: 2.1, wall: 'rail', hills: 34, bank: 0.35, medals: [0, 0, 0, 0, 0, 0],
    pts: [[-20, -20, 260, 0], [10, 210, 170, 2], [-50, 330, 70, 5], [60, 440, 75, 9], [30, 575, 62, 14], [130, 700, 24, 19], [215, 600, 60, 23], [345, 640, 80, 26], [400, 480, 95, 28], [265, 400, 45, 30], [290, 270, 58, 32], [430, 215, 60, 32], [520, 330, 90, 30], [560, 470, 80, 27], [735, 520, 90, 22], [800, 370, 62, 17], [650, 270, 21, 14], [745, 130, 95, 11], [640, -30, 105, 8], [500, 70, 58, 9], [370, 20, 60, 8], [400, -130, 70, 5], [240, -200, 58, 2], [170, -90, 24, 1], [60, -210, 62, -2]] },
  { id: 'halden', name: 'Halden Ring', where: 'Race circuit', about: 'Wide, smooth and fast. Big stops, long corners and room to pass.', look: 'ring', hw: 6.3, seed: 23, start: 0.055, gap: 9, wall: 'tyres', hills: 11, bank: 0.3, medals: [0, 0, 0, 0, 0, 0],
    pts: [[0, 0, 300, 0], [0, 640, 24, 1], [120, 610, 34, 1], [190, 800, 150, 4], [380, 960, 170, 8], [590, 830, 130, 11], [470, 650, 27, 9], [640, 560, 110, 6], [820, 690, 120, 7], [985, 520, 110, 10], [850, 330, 150, 12], [650, 390, 36, 9], [600, 190, 58, 6], [860, 130, 95, 4], [880, -120, 75, 2], [640, -170, 260, 1], [430, 10, 32, 2], [330, -40, 40, 2], [260, -260, 90, 1], [60, -230, 110, 0]] },
  { id: 'mesa', name: 'Red Mesa', where: 'Desert canyon', about: 'Long climbs between red cliffs. Sand on the road where the wind gets in.', look: 'desert', hw: 5.4, seed: 37, start: 0.03, gap: 3.4, wall: 'rail', hills: 46, bank: 0.4, medals: [0, 0, 0, 0, 0, 0],
    pts: [[0, 0, 500, 0], [-50, 400, 300, 5], [70, 690, 180, 13], [340, 760, 120, 20], [420, 560, 110, 24], [270, 420, 28, 28], [450, 260, 120, 33], [640, 340, 160, 38], [690, 590, 130, 36], [900, 700, 260, 30], [1130, 620, 105, 24], [1070, 420, 80, 20], [910, 370, 60, 18], [930, 180, 90, 14], [1110, 60, 75, 10], [1020, -150, 150, 6], [740, -60, 230, 7], [560, 90, 80, 10], [400, -20, 90, 7], [380, -230, 95, 3], [100, -270, 200, 0]] },
  { id: 'quay', name: 'Lantern Quay', where: 'City streets', about: 'Between the walls at night. Nothing to run on to, so nothing to give away.', look: 'town', hw: 5.7, seed: 53, start: 0.04, gap: 1.0, wall: 'concrete', hills: 0, bank: 0, medals: [0, 0, 0, 0, 0, 0],
    pts: [[0, 0, 30, 0], [0, 440, 20, 0], [150, 440, 18, 1], [150, 590, 24, 2], [390, 590, 26, 4], [390, 450, 20, 4], [290, 450, 18, 3], [290, 300, 30, 2], [480, 230, 70, 2], [640, 330, 60, 3], [640, 520, 28, 4], [800, 520, 26, 3], [800, 180, 32, 1], [660, 90, 40, 0], [660, -60, 24, 0], [420, -60, 22, 0], [420, 90, 20, 1], [230, 90, 20, 1], [230, -110, 28, 0], [70, -130, 50, 0]] },
];
export const course = (id: string) => COURSES.find(c => c.id === id) ?? COURSES[0];
