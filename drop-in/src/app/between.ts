// The ride moves 120 times a second, and the screen draws whenever it likes. This draws the exact moment in between, for everything that turns as well as everything that travels.
// Without it a screen at the same speed as the ride shows "no step, two steps, one step", and tricks judder.
import type { Ride } from '../sim/ride';
/** what is blended, and how far each can really move in one step: anything more is a jump (back on after a fall, or half a turn counted off on landing) and is not blended */
const KEYS: [string, number][] = [['s', 1], ['u', 0.6], ['y', 0.6], ['psi', 0.06], ['pitch', 0.15], ['roll', 0.15], ['spin', 0.6], ['flip', 0.6], ['lean', 0.6], ['revA', 0.6], ['steer', 1], ['poseW', 0.5], ['airW', 0.5], ['squash', 0.7], ['crouch', 1], ['wheel', 1], ['vy', 1], ['v', 1], ['fumbled', 0.2]], AX = ['bars', 'whip', 'roll', 'yaw', 'pitch'] as const, N = KEYS.length;
export class Between {
  private a = new Float64Array(N + AX.length); private b = new Float64Array(N + AX.length); private who: Ride | null = null;
  /** call just before each step */
  keep(r: Ride) { this.who = r; this.read(r, this.a); }
  private read(r: any, o: Float64Array) { for (let k = 0; k < N; k++) o[k] = r[KEYS[k][0]]; for (let k = 0; k < AX.length; k++) o[N + k] = r.ax[AX[k]]; }
  /** draws with the ride part way (0 to 1) from the last step but one to the last */
  draw(r: Ride, part: number, f: () => void) {
    if (this.who !== r) { f(); return; } const { a, b } = this, q = r as any, k = part < 0 ? 0 : part > 1 ? 1 : part; this.read(r, b); if (Math.abs(b[0] - a[0]) > 1) { f(); return; }
    for (let j = 0; j < N; j++) if (Math.abs(b[j] - a[j]) < KEYS[j][1]) q[KEYS[j][0]] = a[j] + (b[j] - a[j]) * k; for (let j = 0; j < AX.length; j++) if (Math.abs(b[N + j] - a[N + j]) < 0.2) q.ax[AX[j]] = a[N + j] + (b[N + j] - a[N + j]) * k;
    f(); for (let j = 0; j < N; j++) q[KEYS[j][0]] = b[j]; for (let j = 0; j < AX.length; j++) q.ax[AX[j]] = b[N + j];
  }
}
