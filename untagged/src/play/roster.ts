// The professionals. Everyone has the same number of skill points, spent very differently.
import type { Kit } from '../gfx/athlete';
import { SKILLS, evenSkills, type Skills } from '../move/tuning';
export interface Star { id: string; name: string; kind: string; line: string; skills: Skills; kit: Kit }
const sk = (...n: number[]) => Object.fromEntries(SKILLS.map((s, i) => [s, n[i]])) as Skills; // speed accel turning dash jump vault climb slide grip reach
export const STARS: Star[] = [
  { id: 'leo', name: 'Leo Marsh', kind: 'All-rounder', line: 'No weak side to run at.', skills: sk(7, 7, 7, 6, 6, 7, 6, 6, 6, 7), kit: { shirt: '#e8452c', legs: '#1d2128', shoes: '#f4f4f4', trim: '#ffffff', num: 7, style: 5 } },
  { id: 'finn', name: 'Finn Adair', kind: 'Sprinter', line: 'Give him a straight and he is gone.', skills: sk(10, 8, 5, 6, 6, 7, 5, 6, 4, 8), kit: { shirt: '#f2f2ee', legs: '#0f2f6b', shoes: '#e8452c', trim: '#0f2f6b', num: 11, style: 2 } },
  { id: 'dre', name: 'Dre Okoro', kind: 'Flyer', line: 'Spends half the chase off the floor.', skills: sk(7, 7, 6, 5, 10, 8, 6, 4, 6, 6), kit: { shirt: '#f0b41c', legs: '#17181c', shoes: '#17181c', trim: '#17181c', num: 23, style: 6 } },
  { id: 'mia', name: 'Mia Santos', kind: 'Cutter', line: 'Changes direction before you have blinked.', skills: sk(6, 8, 10, 8, 5, 6, 5, 7, 6, 4), kit: { shirt: '#0f8f7f', legs: '#16181d', shoes: '#ffffff', trim: '#f5e9c8', num: 4, style: 3 } },
  { id: 'kai', name: 'Kai Tanaka', kind: 'Climber', line: 'Every wall is a ladder.', skills: sk(5, 6, 7, 5, 7, 8, 10, 5, 8, 4), kit: { shirt: '#5a35b0', legs: '#1b1b22', shoes: '#d9d9e2', trim: '#ffffff', num: 9, style: 4 } },
  { id: 'axel', name: 'Axel Berg', kind: 'Hunter', line: 'Long arms and a longer lunge.', skills: sk(7, 5, 4, 9, 6, 6, 5, 6, 7, 10), kit: { shirt: '#14171d', legs: '#2a2f3a', shoes: '#e8452c', trim: '#e8452c', num: 1, style: 1 } },
  { id: 'zane', name: 'Zane Cole', kind: 'Slider', line: 'Goes under what others go round.', skills: sk(8, 6, 7, 6, 5, 5, 4, 10, 7, 7), kit: { shirt: '#1b6fd8', legs: '#101a2a', shoes: '#ffffff', trim: '#ffffff', num: 88, style: 1 } },
  { id: 'theo', name: 'Theo Grant', kind: 'Swinger', line: 'One hand on a pole and he is behind you.', skills: sk(6, 6, 6, 5, 7, 6, 8, 6, 10, 5), kit: { shirt: '#8a1f2b', legs: '#22242a', shoes: '#efe6d0', trim: '#efe6d0', num: 16, style: 2 } },
  { id: 'juno', name: 'Juno Hale', kind: 'Burst', line: 'Top speed in three steps.', skills: sk(6, 10, 8, 9, 5, 6, 5, 7, 5, 4), kit: { shirt: '#ff5fa2', legs: '#1c1c24', shoes: '#ffffff', trim: '#1c1c24', num: 21, style: 6 } },
  { id: 'isla', name: 'Isla Winter', kind: 'Vaulter', line: 'Obstacles make her faster.', skills: sk(7, 7, 7, 5, 7, 10, 7, 6, 5, 4), kit: { shirt: '#c7e23b', legs: '#20262b', shoes: '#ffffff', trim: '#20262b', num: 13, style: 5 } },
];
export const star = (id: string) => STARS.find(s => s.id === id) || STARS[0];
export const TENS = evenSkills(10);
export const SKILL_NAMES: Record<keyof Skills, [string, string]> = {
  speed: ['Speed', 'Top running speed'], accel: ['Acceleration', 'How fast you get there'], turning: ['Turning', 'Sharper cuts, less speed lost'], dash: ['Dash', 'A faster lunge, ready again sooner'], jump: ['Jumping', 'Higher, and further to the side'],
  vault: ['Vaulting', 'Keep your speed over boxes and rails'], climb: ['Climbing', 'Up walls and poles quicker'], slide: ['Sliding', 'Slide further, get up faster'], grip: ['Grip', 'Swing faster on poles and bars'], reach: ['Reach', 'Tag from further away'],
};
export const LEVELS = [{ name: 'Club', wits: 0.12 }, { name: 'Pro', wits: 0.42 }, { name: 'Elite', wits: 0.7 }, { name: 'World class', wits: 0.95 }];
export const lastName = (n: string) => n.trim().split(/\s+/).pop() || n;
/** two kits that would look the same on court */
export const clash = (a: Kit, b: Kit) => { const f = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const x = f(a.shirt), y = f(b.shirt); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 90; };
export const awayKit = (k: Kit): Kit => { const f = (c: string) => [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0); return f(k.shirt) > 380 ? { ...k, shirt: '#1a1d24', trim: k.shirt, legs: '#111318' } : { ...k, shirt: '#eef0f2', trim: k.shirt, legs: k.legs }; };
