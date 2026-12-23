import * as THREE from 'three';
import type { Light } from './geo';
export interface Theme {
  sky: [string, string, string]; clouds: number; cloudCol: string; stars?: boolean; fog: string; fogD: [number, number];
  sun: [number, number, number]; sunCol: string; sunK: number; amb: string; ambK: number;
  grass: string[]; high: string[]; hill: number; hillStart: number; road: string[]; line: string; edge: string; shoulder: string[]; wall: string; wallTop: string; curb: [string, string];
  trees: { k: 'pine' | 'cactus' | 'palm' | 'round' | 'snowpine' | 'rock' | 'dead'; n: number; c: string[] }[]; city?: 'night' | 'day'; sea?: string; peaks: string[]; smoke: string; carAmb: number;
}
const pineRoad = ['#5d5148', '#594d45', '#61554b'];
export const THEMES: Record<string, Theme> = {
  pine: { sky: ['#0a5fd8', '#3f9ff2', '#c4e8ff'], clouds: 0.55, cloudCol: '#ffffff', fog: '#a9d8f5', fogD: [420, 1700], sun: [0.55, 0.72, -0.42], sunCol: '#fff3cf', sunK: 1.15, amb: '#8fb4d8', ambK: 0.62,
    grass: ['#5fc91c', '#54bb16', '#6cd626', '#4bab18'], high: ['#49a81a', '#58b91f'], hill: 62, hillStart: 5, road: pineRoad, line: '#f4f1ea', edge: '#ffd500', shoulder: ['#e2c3a0', '#dcbc98'], wall: '#d9b893', wallTop: '#f3ddc0', curb: ['#d8261c', '#f4f1ea'],
    trees: [{ k: 'pine', n: 620, c: ['#1f7a2c', '#2a8f33', '#176325'] }, { k: 'round', n: 90, c: ['#3fae22', '#58c22d'] }], peaks: ['#3f8f3a', '#4d9c52'], smoke: '#d9d4cc', carAmb: 0.95 },
  mesa: { sky: ['#1467cf', '#58b1ec', '#ffe3b8'], clouds: 0.25, cloudCol: '#fff6e8', fog: '#f7d5a8', fogD: [420, 1700], sun: [0.6, 0.6, 0.4], sunCol: '#ffe9bd', sunK: 1.2, amb: '#b9a0a8', ambK: 0.62,
    grass: ['#e89a4e', '#df8d42', '#efa75c'], high: ['#c9562a', '#d9672f', '#b94a24', '#e07a3c'], hill: 78, hillStart: 8, road: ['#6b5a52', '#66554d', '#705f56'], line: '#fff4e0', edge: '#ffd21f', shoulder: ['#f0c485', '#eabb79'], wall: '#d9833f', wallTop: '#f7c98b', curb: ['#c62d1e', '#fff2dd'],
    trees: [{ k: 'cactus', n: 200, c: ['#3f8f3c', '#4c9e44'] }, { k: 'rock', n: 220, c: ['#c65f30', '#b04f27'] }], peaks: ['#c8643a', '#b7553a', '#d98350'], smoke: '#ecd2ae', carAmb: 0.95 },
  neon: { sky: ['#0a0a2a', '#2a1258', '#d1347f'], clouds: 0.3, cloudCol: '#5b2c86', stars: true, fog: '#3d1a5e', fogD: [240, 1100], sun: [-0.3, 0.8, 0.45], sunCol: '#9db4ff', sunK: 0.62, amb: '#7a62c8', ambK: 0.72,
    grass: ['#26233f', '#2b2747', '#221f3a'], high: ['#2b2747'], hill: 0, hillStart: 20, road: ['#3c3a4e', '#393749', '#403e53'], line: '#f2f4ff', edge: '#ff2fa0', shoulder: ['#56527a', '#504c72'], wall: '#1f9fd6', wallTop: '#7ff3ff', curb: ['#ff2f8e', '#f2f4ff'],
    trees: [], city: 'night', peaks: ['#20184a', '#2a1f5c'], smoke: '#b7a9d8', carAmb: 1.15 },
  snow: { sky: ['#2476d2', '#7cc0f0', '#eef8ff'], clouds: 0.6, cloudCol: '#ffffff', fog: '#d9ecf9', fogD: [380, 1600], sun: [-0.55, 0.6, -0.45], sunCol: '#fff4e2', sunK: 0.95, amb: '#9dbbe6', ambK: 0.68,
    grass: ['#f3f8ff', '#e6f0fb', '#ffffff'], high: ['#dfeaf8', '#8d97a8', '#ffffff', '#f3f8ff'], hill: 92, hillStart: 6, road: ['#565a68', '#525664', '#5b5f6d'], line: '#ffffff', edge: '#ffb400', shoulder: ['#dbe6f3', '#d2dfee'], wall: '#4a78b8', wallTop: '#ffffff', curb: ['#1e66c9', '#ffffff'],
    trees: [{ k: 'snowpine', n: 620, c: ['#2a6a58', '#1f5a4b'] }, { k: 'rock', n: 70, c: ['#7f8898'] }], peaks: ['#c9dcf2', '#b3cbe8', '#e8f2fd'], smoke: '#ffffff', carAmb: 1 },
  coast: { sky: ['#0672dc', '#39b2f5', '#d8f6ff'], clouds: 0.5, cloudCol: '#ffffff', fog: '#bfeaff', fogD: [480, 1900], sun: [0.5, 0.78, 0.35], sunCol: '#fff6d4', sunK: 1.15, amb: '#93bcd8', ambK: 0.64,
    grass: ['#5ccb3a', '#50bd33', '#70d646'], high: ['#3fa83a', '#4eb845'], hill: 44, hillStart: 12, road: ['#5b5a5e', '#57565a', '#605f63'], line: '#ffffff', edge: '#ffd500', shoulder: ['#ffe3a3', '#fbdb95'], wall: '#f2f2ee', wallTop: '#ff6a3c', curb: ['#0f8fd6', '#ffffff'],
    trees: [{ k: 'palm', n: 300, c: ['#2fae3c', '#49c04a'] }, { k: 'round', n: 130, c: ['#38a836'] }], sea: '#0f9fd8', peaks: ['#4fa866', '#65b47c'], smoke: '#e8e2d2', carAmb: 0.95 },
  sakura: { sky: ['#4b3aa0', '#e06a9a', '#ffd9a0'], clouds: 0.55, cloudCol: '#ffc9c9', fog: '#f7b6b0', fogD: [360, 1500], sun: [-0.7, 0.42, 0.45], sunCol: '#ffcf9a', sunK: 1.15, amb: '#a287c4', ambK: 0.66,
    grass: ['#6fae3a', '#62a035', '#7dba45'], high: ['#4f8a40', '#5d9a45'], hill: 70, hillStart: 5, road: ['#5a4f5a', '#564b56', '#5f545f'], line: '#fff2e8', edge: '#ffc933', shoulder: ['#dcb9a4', '#d6b09b'], wall: '#d98a70', wallTop: '#ffe9d6', curb: ['#d8264c', '#fff2e8'],
    trees: [{ k: 'round', n: 420, c: ['#ff8fbf', '#ffa9cf', '#f573ab', '#ffc0dc'] }, { k: 'pine', n: 200, c: ['#2c6a3c', '#35784a'] }], peaks: ['#8a5a90', '#a26c9a'], smoke: '#f0d6d6', carAmb: 1 },
  autumn: { sky: ['#1b6ccb', '#6db5ea', '#ffeccb'], clouds: 0.6, cloudCol: '#fffaf0', fog: '#eed9b2', fogD: [380, 1500], sun: [0.65, 0.5, 0.35], sunCol: '#ffe6ad', sunK: 1.15, amb: '#a4a2ba', ambK: 0.64,
    grass: ['#a9b53a', '#b9a938', '#97ab35'], high: ['#c98a2e', '#b99a35', '#a88432'], hill: 54, hillStart: 5, road: ['#57504c', '#534c48', '#5c5551'], line: '#f7f1e4', edge: '#f7f1e4', shoulder: ['#c8a268', '#c09a60'], wall: '#8c8f96', wallTop: '#d8dade', curb: ['#d8261c', '#f7f1e4'],
    trees: [{ k: 'round', n: 520, c: ['#e8671b', '#f29a1f', '#d1431a', '#f2bf2c'] }, { k: 'pine', n: 150, c: ['#2f6b2c', '#3a7a34'] }], peaks: ['#b98a4c', '#a87a4a'], smoke: '#dcc9a6', carAmb: 0.95 },
  metro: { sky: ['#0f63cf', '#56aef0', '#dff2ff'], clouds: 0.5, cloudCol: '#ffffff', fog: '#c5dcec', fogD: [320, 1400], sun: [0.5, 0.75, -0.4], sunCol: '#fff4da', sunK: 1.1, amb: '#93abc8', ambK: 0.68,
    grass: ['#8d949c', '#868d95', '#949ba3'], high: ['#8d949c'], hill: 0, hillStart: 20, road: ['#504f56', '#4c4b52', '#55545b'], line: '#ffffff', edge: '#ffd500', shoulder: ['#b9b4ac', '#b1aca4'], wall: '#d8dce0', wallTop: '#f2433c', curb: ['#d8261c', '#ffffff'],
    trees: [{ k: 'round', n: 90, c: ['#46a838', '#58ba44'] }], city: 'day', peaks: ['#8fb0c8', '#a3c0d4'], smoke: '#d8d8d8', carAmb: 0.95 },
  dirt: { sky: ['#2b67b5', '#8fb9d8', '#ffe2b0'], clouds: 0.7, cloudCol: '#fff3e0', fog: '#e8cfa4', fogD: [320, 1300], sun: [0.6, 0.55, -0.4], sunCol: '#ffe2ac', sunK: 1.15, amb: '#a59ab0', ambK: 0.64,
    grass: ['#a8a04a', '#9c9444', '#b5aa52'], high: ['#8a8a42', '#9a8a46'], hill: 26, hillStart: 14, road: ['#9a6a42', '#92633d', '#a37249', '#8a5c38'], line: '#9a6a42', edge: '#92633d', shoulder: ['#7f5433', '#875a38'], wall: '#c9ccd2', wallTop: '#f0b01c', curb: ['#92633d', '#8a5c38'],
    trees: [{ k: 'dead', n: 60, c: ['#6b4c34'] }, { k: 'pine', n: 160, c: ['#4d7a35', '#5a8a3c'] }], peaks: ['#8f8a5c', '#a0946a'], smoke: '#c9a06e', carAmb: 0.95 },
};
// Stunt and arena moods reuse a base and change what matters.
Object.assign(THEMES, {
  canyon: { ...THEMES.mesa }, sky: { ...THEMES.coast, fog: '#cdefff', clouds: 0.8 }, city: { ...THEMES.neon }, volcano: { ...THEMES.mesa, sky: ['#1c0a14', '#6a1420', '#ff7a2a'], fog: '#7a2418', clouds: 0.6, cloudCol: '#5a2028', sunCol: '#ffb070', amb: '#8a5a6a', grass: ['#3a2a2e', '#332428'], high: ['#4a3034'], peaks: ['#3a1c20', '#4a2224'], trees: [], carAmb: 1.1 },
  stadium: { ...THEMES.neon }, scrap: { ...THEMES.dirt }, ice: { ...THEMES.snow },
});
export const lightOf = (t: Theme): Light => ({ dir: new THREE.Vector3(...t.sun).normalize(), sun: new THREE.Color(t.sunCol).multiplyScalar(t.sunK), amb: new THREE.Color(t.amb).multiplyScalar(t.ambK) });
