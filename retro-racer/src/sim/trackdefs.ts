export type ThemeId = 'pine' | 'mesa' | 'neon' | 'snow' | 'coast' | 'sakura' | 'autumn' | 'metro' | 'dirt';
export type TrackKind = 'circuit' | 'kart' | 'drift' | 'oval';
export interface TrackDef {
  id: string; name: string; place: string; kind: TrackKind; theme: ThemeId;
  /** half the road width, and the wall distance from the centre line, in metres */
  hw: number; wall: number;
  scale: number;
  /** x, z, height */
  pts: [number, number, number?][];
  tunnel?: [number, number]; // start / end as a fraction of the lap
  bridge?: number;           // overpass position as a fraction of the lap
  dirt?: boolean;
}

// Control points are joined with a closed spline. The first point is the start line; the lap runs in listed order.
export const TRACKS: TrackDef[] = [
  { id: 'pine', name: 'Pine Valley', place: 'Green hills, fast sweepers', kind: 'circuit', theme: 'pine', hw: 10, wall: 17, scale: 1.22,
    pts: [[0, 0], [0, 180, 0], [0, 350, 4], [-50, 455, 9], [-165, 470, 12], [-235, 400, 12], [-225, 310, 9], [-290, 235, 6], [-400, 255, 6], [-500, 190, 9], [-505, 70, 12], [-420, 0, 9], [-330, -20, 5], [-300, -100, 2], [-355, -190, 0], [-330, -300, 0], [-215, -345, 2], [-75, -330, 2], [-5, -230, 0], [0, -110, 0]],
    tunnel: [0.3, 0.36], bridge: 0.63 },
  { id: 'mesa', name: 'Redrock Canyon', place: 'Desert, heavy braking', kind: 'circuit', theme: 'mesa', hw: 10, wall: 16, scale: 1.28,
    pts: [[0, 0], [0, 200], [0, 420, 2], [0, 560, 6], [70, 620, 8], [150, 580, 8], [160, 460, 5], [210, 370, 3], [320, 360, 3], [420, 400, 6], [510, 340, 10], [500, 230, 12], [400, 190, 10], [290, 180, 6], [240, 110, 3], [290, 30, 0], [400, 10, 0], [470, -70, 0], [430, -180, 4], [300, -210, 8], [150, -200, 6], [40, -210, 2], [0, -130, 0]],
    bridge: 0.28 },
  { id: 'neon', name: 'Neon Harbour', place: 'Night streets, close walls', kind: 'circuit', theme: 'neon', hw: 9, wall: 11.5, scale: 1.22,
    pts: [[0, 0], [0, 160], [0, 330], [35, 395], [110, 400], [230, 400], [310, 430], [330, 510], [390, 560], [470, 530], [490, 440], [490, 300], [470, 215], [390, 190], [290, 200], [225, 160], [230, 80], [310, 40], [420, 50], [495, 10], [500, -90], [440, -150], [310, -160], [170, -160], [50, -165], [0, -110]],
    tunnel: [0.44, 0.51] },
  { id: 'snow', name: 'Frostpeak', place: 'Alpine climb, long corners', kind: 'circuit', theme: 'snow', hw: 9.5, wall: 16, scale: 1.28,
    pts: [[0, 0, 0], [30, 160, 4], [80, 310, 12], [60, 430, 20], [-40, 490, 26], [-150, 440, 30], [-180, 330, 32], [-260, 260, 34], [-370, 290, 36], [-460, 230, 34], [-470, 110, 28], [-390, 40, 22], [-290, 80, 18], [-200, 70, 14], [-190, -30, 10], [-280, -110, 8], [-270, -230, 5], [-150, -280, 2], [-40, -230, 0], [-10, -110, 0]],
    tunnel: [0.4, 0.46] },
  { id: 'coast', name: 'Palm Coast', place: 'Seaside, flat out', kind: 'circuit', theme: 'coast', hw: 11, wall: 18, scale: 1.34,
    pts: [[0, 0], [0, 200], [10, 400], [60, 540], [180, 590], [300, 540], [330, 420], [290, 310], [320, 210], [430, 170], [540, 100], [560, -30], [490, -120], [370, -110], [270, -40], [180, -60], [170, -170], [110, -260], [20, -230], [0, -120]] },
  { id: 'sakura', name: 'Sakura Pass', place: 'Twisty hillside at dusk', kind: 'circuit', theme: 'sakura', hw: 9.5, wall: 15, scale: 1.28,
    pts: [[0, 0], [0, 140], [-30, 260, 3], [-110, 310, 8], [-190, 260, 12], [-250, 180, 15], [-340, 200, 18], [-370, 300, 20], [-310, 390, 22], [-330, 490, 22], [-440, 530, 20], [-540, 470, 16], [-560, 350, 12], [-500, 240, 9], [-520, 120, 6], [-470, 20, 4], [-360, 10, 3], [-250, 20, 2], [-190, -60, 1], [-210, -170, 0], [-130, -240, 0], [-30, -200, 0], [0, -100, 0]],
    bridge: 0.86 },
  { id: 'autumn', name: 'Amber Forest', place: 'Old-school, narrow and quick', kind: 'circuit', theme: 'autumn', hw: 9, wall: 14.5, scale: 1.34,
    pts: [[0, 0], [0, 190], [0, 380, 3], [60, 450, 5], [150, 420, 6], [170, 320, 5], [250, 260, 5], [350, 300, 8], [390, 400, 11], [490, 430, 12], [580, 360, 12], [580, 230, 8], [500, 150, 5], [390, 130, 3], [320, 60, 1], [350, -40, 0], [440, -110, 0], [420, -220, 0], [300, -260, 0], [170, -210, 0], [60, -240, 0], [0, -140, 0]],
    tunnel: [0.62, 0.66] },
  { id: 'metro', name: 'Metro Park', place: 'City centre in daylight', kind: 'circuit', theme: 'metro', hw: 10, wall: 13.5, scale: 1.28,
    pts: [[0, 0], [0, 210], [0, 400], [-50, 460], [-140, 460], [-190, 400], [-200, 300], [-260, 250], [-350, 270], [-390, 360], [-470, 410], [-560, 360], [-570, 240], [-530, 140], [-430, 110], [-330, 100], [-290, 30], [-330, -50], [-440, -90], [-450, -190], [-350, -240], [-200, -240], [-60, -235], [0, -160]],
    bridge: 0.2 },

  { id: 'kart1', name: 'Hayfield Karting', place: 'Farm track, first laps', kind: 'kart', theme: 'pine', hw: 5.5, wall: 9, scale: 1,
    pts: [[0, 0], [0, 60], [0, 120], [-30, 155], [-70, 145], [-85, 105], [-110, 75], [-150, 85], [-175, 125], [-215, 125], [-230, 85], [-215, 40], [-170, 20], [-120, 15], [-95, -20], [-105, -65], [-75, -95], [-30, -85], [-2, -50]] },
  { id: 'kart2', name: 'Dockside Indoor', place: 'Night e-kart circuit', kind: 'kart', theme: 'neon', hw: 5.5, wall: 7.5, scale: 1,
    pts: [[0, 0], [0, 80], [15, 130], [60, 150], [100, 125], [105, 80], [135, 50], [180, 55], [215, 25], [210, -25], [170, -45], [120, -40], [85, -65], [90, -110], [60, -140], [15, -125], [0, -70]] },
  { id: 'kart3', name: 'Sandpit Raceway', place: 'Desert kart track', kind: 'kart', theme: 'mesa', hw: 6, wall: 10, scale: 1.1,
    pts: [[0, 0], [0, 90], [-20, 150], [-70, 165], [-105, 130], [-100, 80], [-125, 45], [-170, 55], [-195, 100], [-240, 105], [-265, 60], [-245, 10], [-190, -15], [-180, -60], [-205, -105], [-165, -140], [-100, -125], [-50, -140], [-10, -100], [0, -50]] },
  { id: 'kart4', name: 'Snowline Karts', place: 'Alpine kart school', kind: 'kart', theme: 'snow', hw: 6, wall: 9.5, scale: 1.15,
    pts: [[0, 0], [5, 80], [40, 135, 2], [95, 130, 4], [115, 85, 5], [165, 65, 6], [205, 95, 7], [250, 80, 6], [260, 30, 4], [220, -5, 3], [160, 0, 2], [130, -40, 1], [150, -85, 0], [115, -125, 0], [55, -115, 0], [10, -75, 0]] },

  { id: 'drift1', name: 'Car Park Nine', place: 'Late-night concrete', kind: 'drift', theme: 'neon', hw: 9, wall: 12, scale: 1,
    pts: [[0, 0], [0, 90], [-10, 160], [-65, 205], [-130, 180], [-150, 115], [-205, 80], [-265, 110], [-320, 85], [-330, 20], [-285, -30], [-215, -30], [-165, -70], [-150, -135], [-90, -170], [-25, -140], [0, -70]] },
  { id: 'drift2', name: 'Blossom Touge', place: 'Mountain hairpins', kind: 'drift', theme: 'sakura', hw: 8.5, wall: 12.5, scale: 1.05,
    pts: [[0, 0], [10, 100, 3], [60, 170, 7], [130, 160, 10], [160, 90, 12], [220, 55, 14], [280, 90, 16], [290, 165, 18], [345, 215, 18], [410, 175, 16], [415, 95, 13], [370, 30, 10], [385, -45, 7], [335, -105, 5], [260, -85, 3], [205, -30, 2], [140, -50, 1], [120, -125, 0], [55, -150, 0], [5, -90, 0]] },
  { id: 'drift3', name: 'Container Yard', place: 'Industrial sweepers', kind: 'drift', theme: 'metro', hw: 9.5, wall: 13, scale: 1.1,
    pts: [[0, 0], [0, 110], [35, 180], [105, 190], [150, 135], [205, 100], [265, 130], [290, 200], [355, 230], [420, 190], [425, 110], [380, 50], [310, 20], [290, -45], [325, -110], [290, -170], [210, -175], [150, -130], [85, -145], [30, -150], [0, -90]] },
  { id: 'drift4', name: 'Sunset Stadium', place: 'The big show', kind: 'drift', theme: 'mesa', hw: 10, wall: 14, scale: 1.1,
    pts: [[0, 0], [0, 120], [-45, 200], [-130, 205], [-175, 140], [-165, 65], [-215, 15], [-290, 40], [-315, 115], [-385, 145], [-445, 95], [-435, 15], [-370, -35], [-300, -75], [-290, -145], [-220, -190], [-130, -170], [-60, -185], [-5, -120]] },

  { id: 'oval', name: 'Rustbelt Oval', place: 'Dirt oval banger racing', kind: 'oval', theme: 'dirt', hw: 11, wall: 14, scale: 1, dirt: true,
    pts: [[0, 0], [0, 80], [-15, 135], [-60, 170], [-110, 170], [-155, 135], [-170, 80], [-170, 0], [-170, -80], [-155, -135], [-110, -170], [-60, -170], [-15, -135], [0, -80]] },
  { id: 'peanut', name: 'Peanut Speedway', place: 'Dirt, with a kink in it', kind: 'oval', theme: 'autumn', hw: 11, wall: 14.5, scale: 1.05, dirt: true,
    pts: [[0, 0], [0, 90], [-20, 150], [-75, 180], [-135, 155], [-150, 95], [-130, 35], [-135, -30], [-165, -90], [-150, -155], [-90, -185], [-30, -155], [-5, -90]] },
];
export const trackById = (id: string) => TRACKS.find(t => t.id === id)!;
