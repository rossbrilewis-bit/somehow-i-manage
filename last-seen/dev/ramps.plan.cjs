// Every kind of ramp and the stairs down
const V = (kind) => new Function('S', 'g', 'at', 'yaw', 'x', 'z', `S.sit(S.add('${kind}', x, z, yaw, { kind: 'left' }, 0xb01f24));`), fast = v => new Function('S', 't', 'I', `I.gas = 1; if (t < 0.03) { const c = S.you.inCar.car; c.body.setLinvel({ x: Math.sin(c.yaw) * ${v}, y: 0, z: Math.cos(c.yaw) * ${v} }, true); }`);
module.exports = [
  { name: 'heron', x: -93, z: -460, yaw: 90, run: V('ute'), secs: 0.3 }, { name: 'heronfly', x: -93, z: -460, yaw: 90, run: V('ute'), secs: 1.7, input: fast(38) }, { name: 'heronside', x: -66, z: -444, yaw: 180, run: () => {}, secs: 0.3 },
  { name: 'pier', x: 658, z: -20, yaw: 0, run: V('moto'), secs: 0.3 }, { name: 'coral', x: 516, z: -505, yaw: 25, run: () => {}, secs: 0.3 }, { name: 'boxes', x: -690, z: 432, yaw: 90, run: V('moto'), secs: 1.6, input: fast(20) },
  { name: 'grove', x: -345, z: -400, yaw: 90, run: V('moto'), secs: 0.3 }, { name: 'mall', x: 478, z: -182, yaw: 0, run: V('sports'), secs: 0.3 },
  { name: 'stairtop', x: -192, z: -13, yaw: 0, run: () => {}, secs: 0.3 }, { name: 'stairin', x: -192, z: 12, yaw: 180, h: -3, run: () => {}, secs: 0.3 }, { name: 'stairmall', x: 382.5, z: -78, yaw: 180, run: () => {}, secs: 0.3 }, { name: 'smoke', x: -330, z: 50, yaw: -25, run: () => {}, secs: 0.3 },
];
module.exports.push({ name: 'grove2', x: -322, z: -389, yaw: 215, run: () => {}, secs: 0.3 }, { name: 'stairdown', x: -192, z: -5, yaw: 0, run: () => {}, secs: 0.3, look: 0, pitch: 25 }, { name: 'steel2', x: -92, z: 90, yaw: 90, run: () => {}, secs: 0.3 });
