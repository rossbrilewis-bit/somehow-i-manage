// How far a thumb or a tilt turns the wheel. Kept apart from the page so that test/turn.ts can steer like a person.
import { clamp } from '../sim/num';
/** how far a thumb slides for full lock, in points */
export const REACH = 58;
/** how far the phone is turned for full lock: 23 degrees */
export const LEAN = 0.4;
/** a little soft in the middle, so a straight road stays easy */
const shape = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k;
export const thumb = (px: number, sens: number) => shape(clamp(px / (REACH / sens), -1, 1), 1.22);
export const tilt = (lean: number, sens: number) => { const a = lean / (LEAN / sens), d = 0.045; return Math.abs(a) < d ? 0 : clamp(shape(Math.sign(a) * (Math.abs(a) - d) / (1 - d), 1.18), -1, 1); };
