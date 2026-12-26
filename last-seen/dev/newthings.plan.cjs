// The things that came with version 2, one picture each
const V = (kind, o = '') => new Function('S', 'g', 'at', 'yaw', 'x', 'z', `S.sit(S.add('${kind}', x, z, yaw, { kind: 'left' }, 0xb01f24)); ${o}`);
module.exports = [
  { name: 'moto', x: -330, z: -42, yaw: -90, hour: 16.5, run: V('moto'), secs: 3, input: (S, t, I) => { I.gas = 0.7; if (t > 2.4) I.sx = 0.9; } },
  { name: 'motonear', x: -330, z: -42, yaw: -90, hour: 14, run: V('moto'), secs: 0.6, cam: [-2.4, 1.1, 1.6, 0, 0.75, 0], fov: 42 },
  { name: 'policemoto', x: -330, z: -42, yaw: -90, hour: 14, run: (S, g, at, yaw) => { const [x, z] = at(2.2, 1); const d = S.add('policemoto', x, z, yaw, { kind: 'left' }, 0xe9ebec); }, secs: 0.4, cam: [-0.5, 1.2, 4, 2, 0.7, 1], fov: 42 },
  { name: 'mouth', x: -650, z: 20, yaw: 90, run: V('ute'), secs: 0.6 },
  { name: 'tunnel', x: -400, z: 20, yaw: 90, h: -3, run: (S, g, at, yaw, x, z) => { S.sit(S.add('ute', x, z, yaw, { kind: 'left' }, 0xe2b11e, -2)); }, secs: 2, input: (S, t, I) => { I.gas = 0.6; } },
  { name: 'station', x: -180, z: 20, yaw: 90, h: -3, run: () => {}, secs: 0.5 },
  { name: 'carpark', x: 372, z: -120, yaw: 90, h: -3, run: () => {}, secs: 0.5 },
  { name: 'pump', x: -372, z: 30, yaw: 0, h: -3, run: () => {}, secs: 0.5 },
  { name: 'dock', x: -56, z: -255, yaw: 90, run: () => {}, secs: 0.4 },
  { name: 'pier', x: 720, z: 20, yaw: 90, run: () => {}, secs: 0.4 },
  { name: 'boat', x: -30, z: -230, yaw: 0, run: V('boat'), secs: 5, input: (S, t, I) => { I.gas = 1; if (t > 4) I.sx = 0.5; } },
  { name: 'chopper', x: 130, z: 262, yaw: 20, run: V('chopper'), secs: 9, input: (S, t, I) => { I.gas = t < 7 ? 1 : 0.4; I.sy = t > 5 ? 0.6 : 0; } },
  { name: 'choppernear', x: 130, z: 262, yaw: 20, run: V('chopper'), secs: 0.4, cam: [-7, 2, 7, 0, 1.3, 0], fov: 45 },
  { name: 'guns', x: -330, z: -48, yaw: -90, run: (S, g, at) => { S.arms.give('rifle', 90); S.arms.hold('rifle'); [['pistol', -1.5], ['smg', -0.5], ['shotgun', 0.5], ['rifle', 1.5], ['cash', 2.4], ['vest', -2.4], ['med', 3.2], ['ammo', -3.2]].forEach(([k, a]) => { const [X, Z] = at(a, 4); S.arms.picks.push({ id: 999 + a, k, x: X, y: S.floor(X, Z), z: Z, n: 5, due: 0, left: 60 }); }); }, secs: 0.5 },
  { name: 'aim', x: -330, z: -48, yaw: -90, run: (S, g, at, yaw) => { S.arms.give('rifle', 90); S.arms.hold('rifle'); const [X, Z] = at(1, 14); const m = S.man('swat', X, Z, yaw + 3.1); m.cop = 2; S.law.set(4); }, secs: 0.6, input: (S, t, I) => { I.fire = true; } },
  { name: 'kick', x: -330, z: -48, yaw: -90, run: (S, g, at, yaw) => { const [X, Z] = at(0, 1.1); const m = S.man('hood', X, Z, yaw); m.mood = 'down'; m.t = 0; m.play('knock', 1, true); }, secs: 1.35, input: (S, t, I) => { I.hit = t > 1; }, cam: [-2.6, 1.3, 1, 0, 0.7, 0.6] },
  { name: 'army', x: -560, z: 220, yaw: 0, run: (S, g, at, yaw) => { S.sit(S.add('ute', ...at(0, 0), yaw, { kind: 'left' }, 0xe2b11e)); const a = at(4, 11); S.add('apc', a[0], a[1], yaw + 2.6, { kind: 'left' }); [1, 2, 3].forEach(i => { const [X, Z] = at(-3 + i * 1.4, 7 + i); const m = S.man('soldier', X, Z, yaw + Math.PI); m.cop = 3; }); }, secs: 0.1 },
  { name: 'night', x: -450, z: 20, yaw: 90, h: -3, hour: 23, run: () => {}, secs: 0.4 },
  { name: 'rainmoto', x: -330, z: -42, yaw: -90, hour: 21.5, wet: 1, run: V('moto'), secs: 3, input: (S, t, I) => { I.gas = 0.7; } },
];
