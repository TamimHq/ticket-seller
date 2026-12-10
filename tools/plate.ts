/**
 * Renders the layout plates that the photoreal pictures are made from, and the
 * matching seat masks. Open /plate.html?coach=classic&shot=in&mode=rgb|id
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bus, FLOOR, deckY } from './blockout/bus';
import { coaches } from '../src/layouts';

const q = new URLSearchParams(location.search);
const coach = coaches.find((c) => c.id === (q.get('coach') ?? 'classic'))!, shot = q.get('shot') ?? 'in', id = q.get('mode') === 'id';
const W = 1536, H = 864, L = coach.length;
const r = new THREE.WebGLRenderer({ antialias: !id, preserveDrawingBuffer: true });
r.setSize(W, H); r.localClippingEnabled = true; document.body.append(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(id ? '#000' : '#cfd8dc');
for (const p of coach.places) p.status = 'free';
const bus = new Bus(coach); scene.add(bus.group);
const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 200), x = coach.id === 'classic' ? 0 : -0.3;
const upper = coach.places.find((p) => p.deck === 'upper');
if (shot === 'out') { cam.fov = 40; cam.position.set(-6.2, 1.7, -4.6); cam.lookAt(0, 1.9, L * 0.3); }
if (shot === 'in') { cam.fov = 60; cam.position.set(x, FLOOR + (upper ? 1.28 : 1.8), 1.75); cam.lookAt(x, FLOOR + (upper ? 0.95 : 0.6), L * 0.7); }
if (shot.startsWith('map')) {
  const up = shot === 'mapU' && upper;
  bus.showDeck(up ? 'all' : 'lower');
  bus.clip.constant = up ? deckY(coach, upper!) + 0.42 : upper ? FLOOR + 1.0 : FLOOR + 1.42;
  cam.fov = 26;
  const far = (L + 1.3) / 2 / (Math.tan((13 * Math.PI) / 180) * (W / H)), y = FLOOR + (up ? 1.3 : 0.4), tilt = (62 * Math.PI) / 180;
  cam.position.set(-0.2 - Math.cos(tilt) * far, y + Math.sin(tilt) * far, L / 2); cam.lookAt(-0.2, y, L / 2);
}
cam.updateProjectionMatrix();
// No labels, no passengers: the plate shows the vehicle only
const drop: THREE.Object3D[] = [];
bus.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; if (m?.map) drop.push(o); });
drop.forEach((o) => o.removeFromParent());

if (id) {
  const black = new THREE.MeshBasicMaterial({ color: '#000', side: THREE.DoubleSide, clippingPlanes: [bus.clip] }), white = new THREE.MeshBasicMaterial({ color: '#fff', clippingPlanes: [bus.clip] });
  bus.group.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; if ((m.material as THREE.Material).transparent) m.visible = false; m.material = m.isInstancedMesh && bus.picks.includes(m) ? white : black; });
  for (const m of bus.picks) (m.userData.places as typeof coach.places).forEach((p, i) => m.setColorAt(i, new THREE.Color().setHex(0x000100 * (coach.places.indexOf(p) + 1) * 4 + 0xff0000, THREE.LinearSRGBColorSpace)));
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
} else {
  r.toneMapping = THREE.ACESFilmicToneMapping;
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
  scene.add(new THREE.HemisphereLight('#fff', '#b9ad95', 1));
  const sun = new THREE.DirectionalLight('#fff0d8', 2); sun.position.set(-10, 14, -8); scene.add(sun);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b8f92' })); scene.add(g);
}
r.render(scene, cam);
document.title = 'ready';
