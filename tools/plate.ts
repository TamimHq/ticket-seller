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
if (shot.startsWith('top') || shot === 'roof') {
  // straight down, front of the bus to the left, driver's side up
  const up = shot === 'topU' && upper;
  bus.showDeck(up || shot === 'roof' ? 'all' : 'lower');
  bus.clip.constant = shot === 'roof' ? 99 : up ? deckY(coach, upper!) + 0.42 : upper ? FLOOR + 1.25 : FLOOR + 1.5;
  cam.fov = 18; cam.up.set(1, 0, 0);
  cam.position.set(0, FLOOR + (L + 2.2) / 2 / (Math.tan((9 * Math.PI) / 180) * (W / H)), L / 2); cam.lookAt(0, FLOOR, L / 2);
}
cam.updateProjectionMatrix();
// No labels, no passengers: the plate shows the vehicle only
const drop: THREE.Object3D[] = [];
bus.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; if (m?.map) drop.push(o); });
drop.forEach((o) => o.removeFromParent());

const mask = q.get('mode') === 'mask';
if (shot === 'pano') {
  const place = coach.places.find((p) => p.id === ({ classic: 'D-1', sleeper: 'L-C1', hybrid: 'S-D1' } as Record<string, string>)[coach.id])!, eye = new THREE.Vector3(place.kind === 'berth' ? -0.78 : -0.72, deckY(coach, place) + (place.kind === 'berth' ? 0.75 : 1.2), place.z + (place.kind === 'berth' ? 0.62 : -0.05));
  scene.background = new THREE.Color('#bcd4e6'); scene.add(new THREE.HemisphereLight('#fff', '#b9ad95', 1.6)); const l = new THREE.PointLight('#fff', 6, 9, 1.5); l.position.set(0, FLOOR + 1.9, place.z); scene.add(l);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c9b48c' })));
  const rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 300, rt); cc.position.copy(eye); scene.add(cc); cc.update(r, scene);
  r.setSize(2048, 1024); r.toneMapping = THREE.ACESFilmicToneMapping;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: rt.texture } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform samplerCube c;varying vec2 v;void main(){float a=v.x*6.2831853,b=(v.y-.5)*3.14159265;vec3 d=vec3(-cos(a)*cos(b),sin(b),-sin(a)*cos(b));gl_FragColor=vec4(textureCube(c,vec3(-d.x,d.y,d.z)).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  scene.clear(); scene.add(quad); cam.position.set(0, 0, 1);
} else if (mask) {
  scene.background = new THREE.Color('#000'); const w = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, clippingPlanes: [bus.clip] });
  bus.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = w; });
} else if (id) {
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
