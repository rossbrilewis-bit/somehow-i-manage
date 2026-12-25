// The app icon: a racket meeting the ball, cut out, to go over green.
import '@fontsource/barlow-condensed/900-italic.css'; import * as THREE from 'three'; import { Paddle } from '../src/gfx/paddle'; import { racket } from '../src/play/skills';
const R = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.8; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
(window as any).icon = (size = 1024) => {
  R.setSize(size, size); R.setClearColor(0, 0); const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.05, 10), p = new Paddle(racket('round')), l = new THREE.DirectionalLight(0xffffff, 3.6), k = new THREE.DirectionalLight(0xffd9a0, 1.6); sc.add(p.mesh, new THREE.HemisphereLight(0xffffff, 0x9a6040, 1.5), l, k); l.position.set(-0.3, 0.6, 0.7); k.position.set(0.6, -0.1, 0.4); l.castShadow = true; Object.assign(l.shadow.camera, { left: -0.2, right: 0.2, top: 0.2, bottom: -0.2, near: 0.1, far: 2 }); l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 5;
  const t = 0.62; p.put([-0.022, 0.03, 0], [-Math.sin(t), Math.cos(t), 0], [0.24, -0.02, 0.97]); p.mesh.traverse(o => { o.receiveShadow = true; }); const b = new THREE.Mesh(new THREE.SphereGeometry(0.036, 64, 48), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 })); b.position.set(0.066, 0.066, 0.07); b.castShadow = true; sc.add(b);
  c.position.set(0, 0, 0.76); c.lookAt(0.012, 0, 0); R.render(sc, c); return R.domElement.toDataURL('image/png');
};
await document.fonts.load('italic 900 22px "Barlow Condensed"').catch(() => 0); (window as any).ready = true;
