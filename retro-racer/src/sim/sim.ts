import type { Car, Input } from './car';
/** Things that happened this step, for sound, particles and the HUD. */
export type Ev =
  | { t: 'hit'; x: number; y: number; z: number; f: number; a: Car; b?: Car }
  | { t: 'boom'; x: number; y: number; z: number; r: number }
  | { t: 'lap'; car: Car; time: number; best: boolean }
  | { t: 'msg'; text: string; sub?: string; tone?: 'good' | 'bad' | 'info' }
  | { t: 'count'; n: number }
  | { t: 'nerve'; text: string }
  | { t: 'wreck'; car: Car }
  | { t: 'land'; f: number }
  | { t: 'score'; pts: number; text: string }
  | { t: 'smash'; x: number; y: number; z: number; vx: number; vz: number; kind: string }
  | { t: 'pass' }
  | { t: 'done' };
export interface Sim {
  kind: 'race' | 'drift' | 'derby' | 'stunt';
  cars: Car[]; player: Car; time: number; ev: Ev[]; over: boolean;
  step(inp: Input, dt: number): void;
}
