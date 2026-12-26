// A body on the floor: where it is, how fast it is going and where it is in its stride. The animator turns this into a person.
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2)), headingOf = (x: number, z: number) => Math.atan2(x, z), len = (x: number, z: number) => Math.hypot(x, z);
export const TALL = 1.78;
export interface Body {
  x: number; y: number; z: number; vx: number; vz: number; yaw: number; h: number;
  /** stride position: 0 left foot lands, 0.5 right foot lands */ ph: number; foot: number;
  /** 1 while the eyes lead and the legs go any way. rev: legs are going backward */ free: number; rev: number; who: number;
}
export const newBody = (who: number, x: number, z: number, yaw: number): Body => ({ x, y: 0, z, vx: 0, vz: 0, yaw, h: TALL, ph: (who * 0.37) % 1, foot: 1, free: 1, rev: 0, who });
export const copyBody = (to: Body, from: Body) => Object.assign(to, from);
/** metres covered by a full stride at this speed */
export const strideLen = (sp: number) => (sp < 2 ? lerp(0.75, 1.55, sp / 2) : sp < 5 ? lerp(1.55, 2.9, (sp - 2) / 3) : lerp(2.9, 3.75, Math.min(1, (sp - 5) / 3)));
/** moves the legs on; true when a foot lands */
export function stride(b: Body, dt: number): boolean {
  const sp = len(b.vx, b.vz); if (sp < 0.15) return false; const off = Math.abs(wrap(headingOf(b.vx, b.vz) - b.yaw)); b.rev = b.rev ? +(off > 1.6) : +(off > 1.95); const was = b.ph, k = (sp / strideLen(sp)) * dt; b.ph = (b.ph + (b.rev ? -k : k) + 1) % 1;
  if (Math.abs(b.ph - was) > 0.5) { b.foot = 1; return true; } if (was < 0.5 !== b.ph < 0.5) { b.foot = -1; return true; } return false;
}
