import * as THREE from 'three';
import { carGeo, shadowGeo, wheelGeo, WHEELS } from './cars';
import { Fx } from './fx';
import type { World } from './trackworld';
import type { Car } from '../sim/car';
import type { Ev, Sim } from '../sim/sim';
import { clamp, lerp, wrap } from '../sim/util';
import { lightOf } from './themes';

interface CV { tag?: THREE.Sprite; car: Car; body: THREE.Mesh; tilt: THREE.Group; root: THREE.Group; wheels: number; spin: number; shadow: THREE.Mesh; smokeT: number; bob: number }
export type CamMode = 'chase' | 'far' | 'hood';
const lq = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

/** Floating name over a friend's car in WiFi races. */
function nameTag(name: string) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d')!; x.font = '700 34px "Barlow Semi Condensed", sans-serif'; const w = Math.min(250, x.measureText(name).width + 28); x.fillStyle = 'rgba(10,10,12,.78)'; x.fillRect(128 - w / 2, 8, w, 46); x.fillStyle = '#5fe0ff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 128, 32, 230);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 9; return s;
}
export class View {
  gl: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(62, 2, 0.4, 5200); world: World | null = null;
  private cvs: CV[] = []; private wheels: THREE.InstancedMesh | null = null; fx: Fx; private carMat = new THREE.MeshLambertMaterial({ vertexColors: true }); private shMat = new THREE.MeshBasicMaterial({ color: '#0c0a10', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  private hemi = new THREE.HemisphereLight('#fff', '#888', 1); private sun = new THREE.DirectionalLight('#fff', 2);
  mode: CamMode = 'chase'; orbitFree = 0; shake = 0; private cy = 0; private cd = 0; private o = new THREE.Object3D(); private q = new THREE.Object3D(); private camYaw = 0; private snap = true; private fov = 62; private orbit = 0;
  maxDpr: number; dpr: number; private ft: number[] = []; private drops = 0; private calm = 0; fps = 60; ground: ((x: number, z: number, y: number) => number) | null = null;
  smokeCol = '#ddd';
  /** keeps the camera inside an arena */
  bowl: { r: number; l: number } | null = null;
  constructor(canvas: HTMLCanvasElement, quality: number) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false, alpha: false });
    this.gl.info.autoReset = true; this.maxDpr = Math.min(window.devicePixelRatio || 1, quality); this.dpr = this.maxDpr; this.gl.setPixelRatio(this.dpr);
    this.scene.add(this.hemi, this.sun, this.sun.target); this.fx = new Fx(this.scene); this.scene.matrixWorldAutoUpdate = true; this.resize();
  }
  setQuality(q: number) { this.maxDpr = Math.min(window.devicePixelRatio || 1, q); this.dpr = this.maxDpr; this.drops = 0; this.gl.setPixelRatio(this.dpr); this.resize(); }
  resize() { const w = window.innerWidth, h = window.innerHeight; this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  setWorld(w: World) {
    if (this.world) { this.scene.remove(this.world.root); this.world.root.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); if (m.material) { const t = m.material as THREE.MeshBasicMaterial; t.dispose(); } }); const t = this.world.sky.material as THREE.MeshBasicMaterial; t.map?.dispose(); }
    this.world = w; this.scene.add(w.root); const th = w.theme, L = lightOf(th); this.scene.fog = new THREE.Fog(th.fog, th.fogD[0], th.fogD[1]); this.scene.background = new THREE.Color(th.fog);
    this.sun.position.copy(L.dir).multiplyScalar(100); this.sun.color.set(th.sunCol); this.sun.intensity = 2.6 * Math.max(0.75, th.sunK); this.hemi.color.set(th.amb).lerp(new THREE.Color('#fff'), 0.45); this.hemi.groundColor.set(th.road[0]).lerp(new THREE.Color('#fff'), 0.25); this.hemi.intensity = 2.1 * th.carAmb; this.smokeCol = th.smoke; this.snap = true;
    this.fx.skids.geometry.getAttribute('position').array.fill(0 as never); this.fx.skids.geometry.getAttribute('position').needsUpdate = true;
  }
  setCars(cars: Car[], player: Car | null) {
    for (const c of this.cvs) { this.scene.remove(c.root, c.shadow); c.body.geometry.dispose(); c.shadow.geometry.dispose(); if (c.tag) { c.root.remove(c.tag); c.tag.material.map?.dispose(); c.tag.material.dispose(); } } if (this.wheels) { this.scene.remove(this.wheels); this.wheels.geometry.dispose(); this.wheels.dispose(); }
    this.cvs = cars.map((car, i) => { const root = new THREE.Group(), tilt = new THREE.Group(), geo = carGeo(car.spec.model, car.livery), body = new THREE.Mesh(geo, this.carMat); tilt.add(body); root.add(tilt); this.scene.add(root); const shadow = new THREE.Mesh(shadowGeo(geo, WHEELS[car.spec.model]), this.shMat); shadow.renderOrder = 2; this.scene.add(shadow); let tag: THREE.Sprite | undefined; if (car.human && car.remote) root.add(tag = nameTag(car.name)); return { tag, car, body, tilt, root, wheels: i * 4, spin: 0, shadow, smokeT: 0, bob: Math.random() * 9 }; });
    this.wheels = new THREE.InstancedMesh(wheelGeo(), this.carMat, cars.length * 4); this.wheels.frustumCulled = false; this.wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(this.wheels); this.snap = true; void player;
  }
  /** Crumple the bodywork around a contact point. */
  dent(car: Car, x: number, y: number, z: number, f: number) {
    const v = this.cvs.find(c => c.car === car); if (!v) return; const p = v.body.geometry.getAttribute('position') as THREE.BufferAttribute, dx = x - car.x, dz = z - car.z, s = Math.sin(car.yaw), k = Math.cos(car.yaw), lx = dx * k - dz * s, lz = dx * s + dz * k, R = 1.15, amt = clamp(f * 0.016, 0.04, 0.36); void y;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), d = Math.hypot(px - lx, pz - lz); if (d > R) continue; const w = (1 - d / R) * amt, j = Math.sin(px * 13.7 + pz * 9.1 + p.getY(i) * 5) * 0.35 + 0.8, l = Math.hypot(lx, lz) || 1; p.setXYZ(i, px - (lx / l) * w * j, Math.max(0.12, p.getY(i) - w * 0.25 * j), pz - (lz / l) * w * j); }
    p.needsUpdate = true; v.body.geometry.computeVertexNormals();
  }
  events(evs: Ev[], sim: Sim) {
    const p = sim.player;
    for (const e of evs) {
      if (e.t === 'hit') { const near = Math.hypot(e.x - this.cam.position.x, e.z - this.cam.position.z); if (near < 120 && e.f > 2) { this.fx.sparks(e.x, e.y, e.z, Math.min(10, 2 + e.f * 0.5 | 0), e.a.vx, e.a.vz); if (e.f > 9) this.fx.debris(e.x, e.y, e.z, 5, e.a.livery.a, e.a.vx, e.a.vz); } if (e.a === p || e.b === p) this.shake = Math.max(this.shake, clamp(e.f / 26, 0, 1)); if (e.f > 4) { this.dent(e.a, e.x, e.y, e.z, e.f * (sim.kind === 'derby' ? 1 : 0.55)); if (e.b) this.dent(e.b, e.x, e.y, e.z, e.f * (sim.kind === 'derby' ? 1 : 0.55)); } }
      else if (e.t === 'boom') { this.fx.boom(e.x, e.y, e.z, e.r); const d = Math.hypot(e.x - p.x, e.z - p.z); this.shake = Math.max(this.shake, clamp(1 - d / 50, 0, 1)); }
      else if (e.t === 'land') { this.shake = Math.max(this.shake, clamp(e.f / 40, 0, 0.8)); for (let i = 0; i < 6; i++) this.fx.puff(p.x + (Math.random() - 0.5) * 3, p.y + 0.2, p.z + (Math.random() - 0.5) * 3, this.smokeCol, 1); if (e.f > 12) this.fx.sparks(p.x, p.y + 0.3, p.z, 8, p.vx, p.vz); }
      else if (e.t === 'smash') this.fx.debris(e.x, e.y, e.z, 6, e.kind === 'pin' ? '#ffffff' : '#c98a4a', e.vx, e.vz);
    }
  }
  /** a = how far between the last two physics steps we are drawing. */
  frame(sim: Sim, dt: number, a: number, raw: number) {
    const p = sim.player, W = this.wheels!, o = this.o, q = this.q;
    for (const v of this.cvs) {
      const c = v.car, x = lerp(c.px, c.x, a), y = lerp(c.py, c.y, a), z = lerp(c.pz, c.z, a), yaw = c.pyaw + wrap(c.yaw - c.pyaw) * a, vf = c.vf, r = WHEELS[c.spec.model]; v.root.position.set(x, y, z);
      v.root.rotation.set(0, yaw, 0); v.bob += dt * (6 + Math.abs(vf)); const rumble = clamp(Math.abs(vf) / 60, 0, 1) * 0.008 * Math.sin(v.bob * 3.1);
      // In loops and flips the car turns about its middle, not its wheels.
      const flip = Math.abs(c.pitch) > 0.7 || c.air, my = flip ? 0.6 : 0; v.tilt.position.set(0, my, 0); v.tilt.rotation.set(c.pitch, 0, c.roll, 'XZY'); v.body.position.set(0, -my + rumble, 0); v.body.rotation.set(c.dive, 0, c.lean); v.root.updateMatrixWorld(true);
      if (v.tag) { const d = v.tag.position.set(0, c.spec.h + 1.1, 0) && Math.hypot(x - this.cam.position.x, z - this.cam.position.z), k = clamp(d * 0.088, 0.7, 9); v.tag.scale.set(k * 4, k, 1); v.tag.position.y += k * 0.4; v.tag.visible = !c.out && d > 3; }
      v.spin = (v.spin + (vf * dt) / r[2].r) % 6.2832;
      r.forEach((w, i) => { q.position.set(w.x, w.r - my, w.z); q.rotation.set(0, w.front ? clamp(-c.steer * 0.42 - (c.driftDir ? c.slip * c.driftDir * 0.55 : 0), -0.75, 0.75) : 0, 0); q.rotateX(v.spin * (w.r === r[2].r ? 1 : r[2].r / w.r)); q.scale.set(w.w, w.r, w.r); q.updateMatrix(); o.matrix.multiplyMatrices(v.tilt.matrixWorld, q.matrix); W.setMatrixAt(v.wheels + i, o.matrix); });
      const gy = this.ground ? this.ground(x, z, y + 0.5) : y, hgt = clamp((y - gy) / 14, 0, 1); v.shadow.visible = gy > -50 && !flip || (gy > -50 && c.air); v.shadow.position.set(x + 0.18 + hgt * 2, gy + 0.045, z + 0.18); v.shadow.rotation.set(this.ground || flip ? 0 : c.pitch, yaw, 0, 'YXZ'); v.shadow.scale.setScalar((1 - hgt * 0.45) * 1.06);
      // Tyre smoke, skid marks, engine smoke, boost flame
      const near = Math.hypot(x - this.cam.position.x, z - this.cam.position.z) < 140; if (!near) continue; const s = Math.sin(yaw), k = Math.cos(yaw), ps = v.smokeT; v.smokeT += dt; const tickN = v.smokeT > (c.isPlayer ? 0.03 : 0.07); if (tickN) v.smokeT = 0; void ps;
      const skid = c.skid > 0.22 && !c.air && c.speed > 4;
      for (const i of [2, 3]) { const w = r[i], wx = x + w.x * k + w.z * s, wz = z - w.x * s + w.z * k, key = c.id + '-' + i; if (skid) { const vl = c.speed || 1; this.fx.skid(key, wx, y, wz, -c.vz / vl, c.vx / vl, w.w * 0.5); if (tickN && c.skid > 0.4) this.fx.puff(wx, y + 0.25, wz, this.smokeCol, 0.6 + c.skid * (c.driftDir ? 1.05 : 0.6), c.vx, c.vz); } else this.fx.lift(key); }
      if (tickN && c.hp < (sim.kind === 'derby' ? 0.45 : 0.3) && Math.random() < 0.4) this.fx.puff(x + s * c.spec.halfL * 0.6, y + 1, z + k * c.spec.halfL * 0.6, c.hp < 0.2 ? '#2b2628' : '#77747a', sim.kind === 'derby' ? 0.7 : 0.35, c.vx, c.vz);
      if (tickN && c.out && Math.random() < 0.35) this.fx.hard.add(x + s * 1.2, y + 1, z + k * 1.2, 0, 3, 0, 0.5, 0.35, 0.1, 0, '#ff8a1a');
      if (tickN && c.boosting) for (const m of [-0.2, 0.2]) this.fx.hard.add(x - s * c.spec.halfL + m * k, y + 0.35, z - k * c.spec.halfL - m * s, c.vx * 0.75, 0.5, c.vz * 0.75, 0.16, 0.22, 0.05, 0, m > 0 ? '#5fd0ff' : '#fff2a0');
      if (tickN && c.isPlayer && c.spec.model === 'formula' && c.brake > 0.7 && c.vf > 50) this.fx.sparks(x - s * 2, y + 0.1, z - k * 2, 2, c.vx, c.vz);
    }
    W.instanceMatrix.needsUpdate = true; this.fx.step(dt, this.cam.position); this.camera(p, sim, dt, a); this.world!.sky.position.copy(this.cam.position); this.world!.tick?.(sim.time); this.gl.render(this.scene, this.cam); this.adapt(raw);
  }
  private camera(c: Car, sim: Sim, dt: number, a: number) {
    const x = lerp(c.px, c.x, a), y = lerp(c.py, c.y, a), z = lerp(c.pz, c.z, a), yaw = c.pyaw + wrap(c.yaw - c.pyaw) * a, v = c.speed, big = c.spec.halfL / 2.4, f = clamp(v / c.spec.vmax, 0, 1.2), tall = this.cam.aspect < 1;
    const looping = Math.abs(c.pitch) > 1.2 && !c.air; const travel = v > 4 && c.vf > 0 ? c.yaw + wrap(Math.atan2(c.vx, c.vz) - c.yaw) * (c.spec.drift ? 0.62 : 0.35) : yaw;
    if (this.snap) { this.camYaw = yaw; this.cy = y; }
    const done = sim.kind !== 'stunt' && (c.finished > 0 || c.out); this.orbit = done ? this.orbit + dt * 0.45 : 0;
    this.camYaw += wrap(travel - this.camYaw) * (1 - Math.exp(-dt * (c.spec.drift ? 5 : 8))); this.cy = lq(this.cy, y, c.air ? 5 : 14, dt);
    const far = this.mode === 'far' ? 1.45 : 1, dist = (this.mode === 'hood' ? 0 : (4.1 + big * 2.6 + (c.spec.model === 'monster' ? 3 : 0)) * far * (tall ? 1.25 : 1)) + (looping ? 9 : 0); this.cd = this.snap ? dist : lq(this.cd, dist + (c.boosting ? 1.1 : 0) - (c.brake > 0.5 && v > 8 ? 0.6 : 0), 5, dt);
    const h = (1.35 + big * 1.0 + (c.spec.model === 'monster' ? 1.6 : c.spec.model === 'formula' ? 0 : 0.35)) * (far > 1 ? 1.35 : 1), ya = this.camYaw + this.orbit + this.orbitFree, s = Math.sin(ya), k = Math.cos(ya);
    this.shake = Math.max(0, this.shake - dt * 2.2); const sh = this.shake * this.shake * 0.7 + (c.boosting ? 0.03 : 0) + (f > 0.8 ? (f - 0.8) * 0.05 : 0), jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    if (this.mode === 'hood' && !done && !looping) { const s2 = Math.sin(yaw), k2 = Math.cos(yaw), hh = c.spec.h * (c.spec.model === 'formula' ? 1.12 : 1.05) + 0.1; this.cam.position.set(x - s2 * 0.35 + jx, y + hh + jy, z - k2 * 0.35); this.cam.up.set(Math.sin(c.roll) * k2, Math.cos(c.roll), 0); this.cam.lookAt(x + s2 * 20, y + hh - 0.6 - Math.sin(c.pitch) * 20, z + k2 * 20); }
    else { let py = this.cy + h + (c.air ? 0.6 : 0) + jy; if (this.ground) { const g = this.ground(x - s * this.cd, z - k * this.cd, py); if (g > -50) py = Math.max(py, g + 0.8); } const side = looping ? 6 : 0; let px = x - s * this.cd + jx + k * side, pz = z - k * this.cd - s * side; if (this.bowl) { const B = this.bowl, zc = clamp(pz, -B.l, B.l), d = Math.hypot(px, pz - zc), m = B.r - 0.7; if (d > m) { px *= m / d; pz = zc + (pz - zc) * m / d; py += Math.min(3.5, (d - m) * 0.55); } } this.cam.up.set(0, 1, 0); this.cam.position.set(px, py + (looping ? 2 : 0), pz); this.cam.lookAt(x + s * (done || looping ? 0 : 7 + f * 3), this.cy + (looping ? 1 : 0.95 + big * 0.35) + (c.air ? -0.4 : 0), z + k * (done || looping ? 0 : 7 + f * 3)); }
    const fov = (tall ? 78 : 56) + f * 15 + (c.boosting ? 7 : 0) + (this.mode === 'hood' ? 8 : 0); this.fov = this.snap ? fov : lq(this.fov, fov, 4, dt); if (Math.abs(this.cam.fov - this.fov) > 0.02) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); } this.snap = false;
  }
  /** Drop resolution quickly when frames run long, raise it slowly when there is headroom. */
  private adapt(raw: number) {
    if (raw > 0.25) return; this.ft.push(raw); if (this.ft.length < 40) return; const s = this.ft.slice().sort((a, b) => a - b), med = s[20], hi = s[34]; this.fps = lerp(this.fps, 1 / med, 0.5); this.ft.length = 0;
    if ((med > 0.0195 || hi > 0.028) && this.dpr > 0.6) { this.dpr = Math.max(0.6, this.dpr * 0.84); this.drops++; this.calm = 0; this.gl.setPixelRatio(this.dpr); this.resize(); }
    else if (med < 0.0175 && hi < 0.019 && this.dpr < this.maxDpr - 0.01 && ++this.calm > 14 + this.drops * 10) { this.calm = 0; this.dpr = Math.min(this.maxDpr, this.dpr * 1.09); this.gl.setPixelRatio(this.dpr); this.resize(); }
  }
}
