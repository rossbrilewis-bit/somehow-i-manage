// What an athlete is good at, and what that means on the court. Metres, seconds, radians.
// Speeds and times start from the real game: hard throws are 60 to 95 km/h, the court is 9 by 18, a good player reacts in 0.2 s.
import { lerp } from '../move/dmath';
export const SKILLS = ['arm', 'aim', 'release', 'hands', 'reach', 'dodge', 'speed', 'agility'] as const;
export type Skill = (typeof SKILLS)[number];
export type Skills = Record<Skill, number>;
export const SKILL_NAMES: Record<Skill, [string, string]> = {
  arm: ['Arm', 'How hard you throw'], aim: ['Aim', 'How small the ring is'], release: ['Release', 'How fast the power bar fills'], hands: ['Hands', 'How long a catch stays open'],
  reach: ['Reach', 'How far out you can catch and pick up'], dodge: ['Dodge', 'How far and how often you can dodge'], speed: ['Speed', 'How fast you run'], agility: ['Agility', 'How fast you change direction'],
};
export const even = (n: number): Skills => Object.fromEntries(SKILLS.map(s => [s, n])) as Skills;
export const rating = (s: Skills) => SKILLS.reduce((a, k) => a + s[k], 0) / SKILLS.length;
export interface Tune {
  fwd: number; side: number; back: number; push: number; stop: number; dashV: number; dashCool: number; jumpV: number;
  throwV: number; spread: number; fill: number; window: number; catchR: number; pick: number; recover: number;
}
export function tune(s: Skills): Tune {
  const k = (n: Skill, a: number, b: number) => lerp(a, b, (s[n] - 1) / 9), fwd = k('speed', 4.7, 6.1);
  return {
    fwd, side: fwd * 0.84, back: fwd * 0.74, push: k('agility', 20, 34), stop: k('agility', 24, 40), dashV: k('dodge', 6.4, 8.2), dashCool: k('dodge', 1.7, 0.85), jumpV: k('agility', 3.4, 3.9),
    throwV: k('arm', 11.8, 17.4), spread: k('aim', 0.115, 0.045), fill: k('release', 0.9, 0.52), window: k('hands', 0.34, 0.56), catchR: k('reach', 0.62, 0.86), pick: k('reach', 0.78, 1.02), recover: k('hands', 0.5, 0.3),
  };
}
