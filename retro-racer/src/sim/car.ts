import type { Ghost } from './remote';
import { approach, clamp, lerp, wrap } from './util';
import { newLoc, type Loc } from './track';

export type CarModel = 'kart' | 'ekart' | 'formula' | 'coupe' | 'banger' | 'muscle' | 'monster';
export interface Spec {
  model: CarModel;
  /** m/s, m/s², m/s², m/s² sideways, extra sideways grip at top speed, rad/s */
  vmax: number; acc: number; brake: number; grip: number; aero: number; turn: number;
  mass: number; halfW: number; halfL: number; h: number;
  drift: boolean; tough: number; reverse: number; gears: number;
}
const base: Spec = { model: 'formula', vmax: 94, acc: 19, brake: 38, grip: 22, aero: 22, turn: 1.9, mass: 1, halfW: 1, halfL: 2.4, h: 1, drift: false, tough: 1, reverse: 9, gears: 7 };
const S = (o: Partial<Spec>): Spec => ({ ...base, ...o });
export const SPECS = {
  kart: S({ model: 'kart', vmax: 31, acc: 7, brake: 15, grip: 15, aero: 0, turn: 2.3, mass: 0.5, halfW: 0.7, halfL: 0.95, h: 0.6, gears: 1 }),
  ekart: S({ model: 'ekart', vmax: 37, acc: 11, brake: 17, grip: 17, aero: 0, turn: 2.3, mass: 0.55, halfW: 0.7, halfL: 0.95, h: 0.6, gears: 1 }),
  f4: S({ vmax: 62, acc: 11, brake: 26, grip: 19, aero: 8, gears: 6 }),
  fr: S({ vmax: 70, acc: 13, brake: 29, grip: 20, aero: 12, gears: 6 }),
  f3: S({ vmax: 78, acc: 15, brake: 32, grip: 21, aero: 15, gears: 6 }),
  f2: S({ vmax: 86, acc: 17, brake: 35, grip: 21.5, aero: 18 }),
  f1: S({}),
  dkart: S({ model: 'kart', drift: true, vmax: 27, acc: 9, brake: 14, grip: 13, aero: 0, turn: 2.2, mass: 0.5, halfW: 0.7, halfL: 0.95, h: 0.6, gears: 1 }),
  dstreet: S({ model: 'coupe', drift: true, vmax: 44, acc: 10, brake: 18, grip: 15, aero: 0, turn: 1.7, mass: 1.2, halfW: 0.95, halfL: 2.15, h: 1.3, gears: 5 }),
  dclub: S({ model: 'coupe', drift: true, vmax: 48, acc: 12, brake: 19, grip: 16.5, aero: 0, turn: 1.8, mass: 1.2, halfW: 0.95, halfL: 2.15, h: 1.3, gears: 5 }),
  dpro: S({ model: 'coupe', drift: true, vmax: 53, acc: 14.5, brake: 21, grip: 18.5, aero: 0, turn: 1.9, mass: 1.2, halfW: 1, halfL: 2.15, h: 1.3, gears: 6 }),
  dmax: S({ model: 'coupe', drift: true, vmax: 58, acc: 17, brake: 23, grip: 20.5, aero: 0, turn: 2, mass: 1.2, halfW: 1, halfL: 2.15, h: 1.3, gears: 6 }),
  bmini: S({ model: 'kart', vmax: 20, acc: 7, brake: 14, grip: 11, aero: 0, turn: 2.4, mass: 0.6, halfW: 0.75, halfL: 1, h: 0.7, tough: 0.8, gears: 1, reverse: 11 }),
  bjunior: S({ model: 'banger', vmax: 25, acc: 8, brake: 15, grip: 11.5, aero: 0, turn: 2, mass: 1.2, halfW: 0.95, halfL: 2.1, h: 1.4, tough: 1, reverse: 13, gears: 4 }),
  bbanger: S({ model: 'banger', vmax: 31, acc: 9.5, brake: 17, grip: 12.5, aero: 0, turn: 2, mass: 1.5, halfW: 1, halfL: 2.3, h: 1.4, tough: 1.15, reverse: 15, gears: 4 }),
  bpro: S({ model: 'banger', vmax: 36, acc: 11.5, brake: 19, grip: 13.5, aero: 0, turn: 2.1, mass: 1.7, halfW: 1, halfL: 2.3, h: 1.4, tough: 1.35, reverse: 17, gears: 4 }),
  muscle: S({ model: 'muscle', vmax: 62, acc: 17, brake: 26, grip: 21, aero: 2, turn: 2.1, mass: 1.4, halfW: 1, halfL: 2.3, h: 1.3, tough: 1.4, gears: 5 }),
  monster: S({ model: 'monster', vmax: 46, acc: 15, brake: 22, grip: 18, aero: 0, turn: 2.2, mass: 2.4, halfW: 1.35, halfL: 2.4, h: 2.4, tough: 2.5, gears: 4 }),
};
export type SpecId = keyof typeof SPECS;

export interface Livery { a: string; b: string; c: string; num: number }
export interface Input { steer: number; gas: number; brake: number; hand: boolean; boost: boolean }
export const noInput = (): Input => ({ steer: 0, gas: 0, brake: 0, hand: false, boost: false });

/** Multipliers from team car, driver skill, damage. 1 = standard. */
export interface Mods { power: number; grip: number; brake: number; top: number; tough: number; nerve: number; launch: number }
export const stdMods = (): Mods => ({ power: 1, grip: 1, brake: 1, top: 1, tough: 1, nerve: 1, launch: 1 });

let nextId = 1;
export class Car {
  id = nextId++;
  x = 0; y = 0; z = 0; yaw = 0; vx = 0; vy = 0; vz = 0; yawRate = 0;
  pitch = 0; roll = 0; lean = 0; dive = 0;
  steer = 0; gas = 0; brake = 0; hand = false;
  air = false; airT = 0;
  nerve = 0.25; boosting = false; draft = 0;
  driftDir = 0; slip = 0; pow = 0; skid = 0;
  hp = 1; zones = [1, 1, 1, 1]; // front, rear, left, right
  out = false; stuckT = 0; hitCd = 0;
  /** knock-on speed loss from a big hit, seconds */
  daze = 0;
  loc: Loc = newLoc(); prog = 0; lap = 0; lapT = 0; laps: number[] = []; best = Infinity;
  finished = 0; place = 1;
  isPlayer = false;
  score = 0; wrecks = 0; hits = 0;
  /** WiFi races: driven on another phone / a person, not the computer / index of the car that finished it off */
  remote = false; human = false; by = -1; ghost?: Ghost;
  // Render interpolation
  px = 0; py = 0; pz = 0; pyaw = 0;
  mods: Mods = stdMods();
  constructor(public spec: Spec, public livery: Livery, public name: string) {}
  get speed() { return Math.hypot(this.vx, this.vz); }
  /** Signed speed along the nose. */
  get vf() { return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); }
  place3(x: number, y: number, z: number, yaw: number) { this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z; this.yaw = this.pyaw = yaw; this.vx = this.vy = this.vz = this.yawRate = 0; this.driftDir = 0; this.pitch = this.roll = 0; this.air = false; }
  gear() {
    const v = Math.abs(this.vf), g = this.spec.gears, r = clamp(v / (this.spec.vmax * 1.02), 0, 0.999);
    if (g === 1) return { gear: 1, rpm: 0.15 + 0.85 * r };
    const q = Math.pow(r, 0.8) * g, n = Math.floor(q);
    return { gear: n + 1, rpm: n === 0 ? 0.2 + 0.8 * (q - n) : 0.5 + 0.5 * (q - n) };
  }
}
export interface Surface { grip: number; drag: number; /** top speed multiplier */ top: number }
export const ROAD: Surface = { grip: 1, drag: 0, top: 1 };

/** Advance steering, engine, brakes and tyres. Position is integrated here too; walls and heights are up to the caller. */
export function stepCar(c: Car, inp: Input, dt: number, surf: Surface) {
  const sp = c.spec, m = c.mods;
  c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw;
  c.hitCd = Math.max(0, c.hitCd - dt); c.daze = Math.max(0, c.daze - dt);
  c.steer = approach(c.steer, clamp(inp.steer, -1, 1), dt * (Math.sign(inp.steer) !== Math.sign(c.steer) || inp.steer === 0 ? 9 : 5.5));
  c.gas = c.out ? 0 : inp.gas; c.brake = inp.brake; c.hand = inp.hand && !c.out;
  if (c.air) { integrate(c, dt); return; }
  c.boosting = inp.boost && c.nerve > 0.02 && !c.out && c.gas > 0;
  if (c.boosting) c.nerve = Math.max(0, c.nerve - dt * 0.28);
  const dazed = c.daze > 0 ? 0.45 : 1;
  const vmax = sp.vmax * m.top * surf.top * (1 + c.draft * 0.05 + (c.boosting ? 0.09 : 0));
  const acc = sp.acc * m.power * dazed * (c.boosting ? 1.55 : 1) * (1 + c.draft * 0.25);
  const steerYaw = -c.steer; // positive turns left (yaw up)
  let v = c.speed;
  const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
  let vf = c.vx * s + c.vz * k, vr = -c.vx * k + c.vz * s;

  if (sp.drift && vf > 6) {
    const phi = Math.atan2(c.vx, c.vz); let beta = wrap(c.yaw - phi);
    if (!c.driftDir) {
      const hard = Math.abs(c.steer) > 0.75 && c.gas > 0.6 && v > sp.vmax * 0.28;
      c.pow = hard ? c.pow + dt : 0;
      if (Math.abs(c.steer) > 0.3 && v > 8 && (c.hand || (c.brake > 0.3 && Math.abs(c.steer) > 0.5) || c.pow > 0.45)) c.driftDir = Math.sign(steerYaw);
    }
    if (c.driftDir) {
      const dir = c.driftDir, into = steerYaw * dir;
      let want = (0.5 + (into > 0 ? 0.45 : 0.62) * into) * (0.5 + 0.5 * Math.max(c.gas, c.hand ? 0.9 : 0)) + (c.hand ? 0.2 : 0);
      const cur = beta * dir;
      if (into < -0.55 && cur < 0.2) { if (c.gas > 0.4 && v > 9) c.driftDir = -dir; else c.driftDir = 0; }
      if (v < 6.5 || (c.gas < 0.1 && !c.hand && cur < 0.2)) c.driftDir = 0;
      want = clamp(want, -0.15, 1.12);
      const nb = cur + clamp((want - cur) * 4.2, -3, 2.6) * dt;
      const lat = sp.grip * m.grip * surf.grip;
      const bite = (0.34 + 0.85 * Math.sin(clamp(nb, 0, 1.2))) * (0.86 + 0.3 * into);
      const dphi = dir * (lat * bite) / Math.max(7, v);
      const np = phi + dphi * dt;
      const sb = Math.sin(Math.abs(nb));
      v += (c.gas * acc * Math.cos(nb) * Math.max(0, 1 - (v / vmax) ** 2) * 1.15 - 1.2 - sb * sb * sp.acc * 0.72 - c.brake * sp.brake * 0.45 - (c.hand ? 4.5 : 0) - surf.drag) * dt;
      v = Math.max(0, v);
      const ny = np + nb * dir;
      c.yawRate = wrap(ny - c.yaw) / dt; c.yaw = ny;
      c.vx = Math.sin(np) * v; c.vz = Math.cos(np) * v;
      c.slip = nb; c.skid = clamp(nb * 1.6, 0, 1);
      c.lean = approach(c.lean, dir * nb * 0.12, dt); c.dive = approach(c.dive, -0.02 * c.gas, dt * 0.3);
      integrate(c, dt); return;
    }
  } else if (sp.drift) c.driftDir = 0;

  // Grip driving. Sideways force is limited, so the faster you go the wider you turn: brake for corners.
  const down = clamp(vf / sp.vmax, 0, 1.1);
  const braking = c.brake > 0.05 && vf > 0.5;
  const latMax = (sp.grip + sp.aero * down * down) * m.grip * surf.grip * (braking ? 1 - 0.3 * c.brake : 1) * (c.hand ? 0.45 : 1) * dazed;
  const slip = Math.atan2(-vr, Math.max(4, Math.abs(vf))); // >0: nose left of travel
  let target = steerYaw * Math.min(sp.turn * clamp(Math.abs(vf) / 7, 0, 1), 1.28 * latMax / Math.max(3, Math.abs(vf))) * Math.sign(vf || 1);
  const over = slip * Math.sign(target);
  if (over > 0) target *= clamp(1 - over / (c.hand ? 1.4 : 0.36), 0, 1);
  target -= slip * clamp(v / 12, 0, 1) * 1.4; // self-aligning
  c.yawRate += (target - c.yawRate) * Math.min(1, dt * 11);
  c.yaw += c.yawRate * dt;
  // Engine and brakes
  if (c.gas > 0 && c.brake < 0.05) vf += vf < 0 ? c.gas * sp.brake * dt : c.gas * acc * (vf < vmax ? 1 - (vf / vmax) ** 2 : 0) * dt;
  if (vf > vmax) vf -= Math.min(vf - vmax, (6 + (vf - vmax) * 1.5) * dt);
  if (c.brake > 0.05) {
    if (vf > 0.5) vf = Math.max(0, vf - c.brake * sp.brake * m.brake * (surf.grip * 0.5 + 0.5) * dt);
    else if (!c.out) vf = Math.max(-sp.reverse, vf - c.brake * sp.acc * 1.1 * dt);
  }
  if (c.hand) vf = approach(vf, 0, sp.brake * 0.4 * dt);
  if (c.gas < 0.05 && c.brake < 0.05) vf = approach(vf, 0, (1.2 + Math.abs(vf) * 0.045) * dt);
  vf = approach(vf, 0, (surf.drag + (c.out ? 5 : 0)) * dt);
  // Tyres pull sideways speed back towards zero, and scrub off forward speed while they do it.
  const ns = Math.sin(c.yaw), nk = Math.cos(c.yaw), ox = s * vf - k * vr, oz = k * vf + s * vr;
  vf = ox * ns + oz * nk; vr = -ox * nk + oz * ns;
  const cut = Math.min(Math.abs(vr), latMax * dt);
  vr -= Math.sign(vr) * cut;
  if (Math.abs(vr) > 0.4) vf = approach(vf, 0, Math.min(8, Math.abs(vr) * 1.3) * dt);
  c.slip = slip; c.skid = clamp((Math.abs(vr) - 1.2) / 5, 0, 1) + (c.brake > 0.85 && vf > 12 ? 0.35 : 0);
  c.vx = ns * vf - nk * vr; c.vz = nk * vf + ns * vr;
  c.lean = lerp(c.lean, clamp(c.yawRate * vf * 0.0022, -0.09, 0.09) * (sp.model === 'formula' ? 0.35 : 1), dt * 8);
  c.dive = lerp(c.dive, (braking ? 0.035 * c.brake : -0.016 * c.gas) * (sp.model === 'formula' ? 0.6 : 1), dt * 7);
  integrate(c, dt);
}
function integrate(c: Car, dt: number) { c.x += c.vx * dt; c.z += c.vz * dt; }

export interface Hit { a: Car; b: Car; x: number; z: number; rel: number; nx: number; nz: number; /** closing speed each brought to the crash */ va: number; vb: number }
/** Two circles per car. Returns contacts so the caller can score and damage. */
export function collide(cars: Car[], out: Hit[]) {
  out.length = 0;
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], R = a.spec.halfL + b.spec.halfL + 0.5;
    const dx0 = b.x - a.x, dz0 = b.z - a.z;
    if (a.remote && b.remote) continue; // their own phones sort that out
    if (dx0 * dx0 + dz0 * dz0 > R * R || Math.abs(a.y - b.y) > 1.8) continue;
    let bestP = 0, nx = 0, nz = 0, cx = 0, cz = 0;
    for (const u of [-1, 1]) for (const w of [-1, 1]) {
      const la = (a.spec.halfL - a.spec.halfW) * u, lb = (b.spec.halfL - b.spec.halfW) * w;
      const ax = a.x + Math.sin(a.yaw) * la, az = a.z + Math.cos(a.yaw) * la, bx = b.x + Math.sin(b.yaw) * lb, bz = b.z + Math.cos(b.yaw) * lb;
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || 0.01, p = (a.spec.halfW + b.spec.halfW) * 1.06 - d;
      if (p > bestP) { bestP = p; nx = dx / d; nz = dz / d; cx = (ax + bx) / 2; cz = (az + bz) / 2; }
    }
    if (bestP <= 0) continue;
    const ma = a.spec.mass, mb = b.spec.mass, tot = ma + mb;
    a.x -= nx * bestP * mb / tot; a.z -= nz * bestP * mb / tot; b.x += nx * bestP * ma / tot; b.z += nz * bestP * ma / tot;
    const va = a.vx * nx + a.vz * nz, vb = -(b.vx * nx + b.vz * nz), rel = va + vb;
    if (rel <= 0) continue;
    for (const c of [a, b]) if (c.ghost) c.ghost.hold = 0.12;
    const J = rel * 1.25 * ma * mb / tot;
    a.vx -= nx * J / ma; a.vz -= nz * J / ma; b.vx += nx * J / mb; b.vz += nz * J / mb;
    // Off-centre hits turn the cars.
    const ta = (cx - a.x) * -nz - (cz - a.z) * -nx, tb = (cx - b.x) * nz - (cz - b.z) * nx;
    a.yawRate += clamp(-ta * J / ma * 0.07, -2.2, 2.2); b.yawRate += clamp(-tb * J / mb * 0.07, -2.2, 2.2);
    out.push({ a, b, x: cx, z: cz, rel, nx, nz, va, vb });
  }
  return out;
}
/** Which corner of the car took the hit: 0 front, 1 rear, 2 left, 3 right. */
export function zoneOf(c: Car, x: number, z: number) {
  const dx = x - c.x, dz = z - c.z, f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), r = -dx * Math.cos(c.yaw) + dz * Math.sin(c.yaw);
  return Math.abs(f) / c.spec.halfL > Math.abs(r) / c.spec.halfW * 0.8 ? (f > 0 ? 0 : 1) : r < 0 ? 2 : 3;
}
