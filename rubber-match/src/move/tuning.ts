// How a body moves, worked out from its skills. Units are metres, seconds and radians.
// The numbers start from track and change-of-direction data: elite runners cover 5 m from standing in about 1 s, push roughly
// 1 g in a hard turn and 2.5 to 3 times body weight through a planted foot.
import { lerp } from './dmath';
export const SKILLS = ['speed', 'accel', 'turning', 'dash', 'jump', 'vault', 'climb', 'slide', 'grip', 'reach'] as const;
export type Skill = (typeof SKILLS)[number];
export type Skills = Record<Skill, number>;
export const evenSkills = (n: number): Skills => Object.fromEntries(SKILLS.map(s => [s, n])) as Skills;

export interface Tuning {
  walk: number; top: number; push: number; brake: number; corner: number; cutTime: number; cutKeep: number; drive: number;
  dashTop: number; dashCool: number; dashRest: number; jumpV: number; jumpSide: number; vaultKeep: number; vaultMin: number; climbTime: number; climbSpeed: number;
  slideBoost: number; slideDrag: number; riseTime: number; spinPull: number; spinKeep: number; grabReach: number; pump: number; tagReach: number; g: number;
}
/** Skills run from 1 to 10. Level 1 is a good club athlete, level 10 the best in the world, so every level is quick to control. */
export function tune(s: Skills): Tuning {
  const k = (n: Skill, a: number, b: number) => lerp(a, b, (s[n] - 1) / 9);
  return {
    walk: 1.75, top: k('speed', 6.35, 7.75), push: k('accel', 9.6, 13.6), brake: k('turning', 10.5, 14), corner: k('turning', 12.5, 18),
    cutTime: k('turning', 1.22, 0.8), cutKeep: k('turning', 0.84, 1.14), drive: k('accel', 1.15, 1.45),
    dashTop: k('dash', 7.5, 9), dashCool: k('dash', 2.4, 1.25), dashRest: k('dash', 0.26, 0.14),
    jumpV: k('jump', 3.15, 3.95), jumpSide: k('jump', 2.4, 3.8), vaultKeep: k('vault', 0.8, 0.98), vaultMin: k('vault', 3.4, 4.6),
    climbTime: k('climb', 1.2, 0.72), climbSpeed: k('climb', 1.7, 2.9), slideBoost: k('slide', 1, 1.07), slideDrag: k('slide', 3.6, 2), riseTime: k('slide', 0.3, 0.17),
    spinPull: k('grip', 34, 58), spinKeep: k('grip', 0.8, 0.97), grabReach: k('grip', 0.9, 1.15), pump: k('grip', 2.4, 4.2), tagReach: k('reach', 0.74, 0.92), g: 10.4,
  };
}
