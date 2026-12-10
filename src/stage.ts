import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bus, FLOOR, deckY } from './bus';
import { Person } from './people';
import { World } from './world';
import type { Coach, Deck, Place } from './layouts';

export type View = 'outside' | 'inside' | 'plan' | 'seat';
interface Shot { pos: THREE.Vector3; at: THREE.Vector3; open?: number; time?: number }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Stage {
  view: View = 'outside';
  deck: Deck = 'lower';
  onPick: (p: Place) => void = () => {};
  onHover: (p: Place | null) => void = () => {};
  onBoard: () => void = () => {};
  bus!: Bus;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(46, 1, 0.05, 500);
  private orbit: OrbitControls;
  private world = new World();
  private clock = new THREE.Clock();
  private queue: Person[] = [];
  private walkers: Person[] = [];
  private at = V(0, 1.8, 5);
  private path: Shot[] = [];
  private from: Shot | null = null;
  private k = 0;
  private yaw = Math.PI;
  private pitch = 0;
  private walk = 0;
  private doorTo = 0;
  private slice = 99;
  private leaving = -1;
  private board = 7;

  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.localClippingEnabled = true;
    host.append(r.domElement);
    this.scene.fog = new THREE.Fog('#ffe9cb', 60, 190);
    const pm = new THREE.PMREMGenerator(r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.45;
    this.scene.add(new THREE.HemisphereLight('#cfe8f5', '#c9b58f', 1.1));
    const sun = new THREE.DirectionalLight('#ffe2b5', 2.6); sun.position.set(-14, 16, -10); sun.target.position.set(0, 0, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target, this.world.group);
    for (const z of [3.5, 9]) { const l = new THREE.PointLight('#fff0d8', 2.5, 9, 1.6); l.position.set(0, FLOOR + 1.9, z); this.scene.add(l); }
    this.orbit = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.orbit, { enableDamping: true, maxPolarAngle: 1.5, minDistance: 4, maxDistance: 26 });
    this.pointer();
    new ResizeObserver(() => this.resize()).observe(host); this.resize();
    for (let i = 0; i < 5; i++) this.join(true);
    for (let i = 0; i < 6; i++) { const p = new Person(); p.group.position.set(-5 - Math.random() * 3, 0.14, Math.random() * 16); this.roam(p); this.walkers.push(p); this.world.terminal.add(p.group); }
    r.setAnimationLoop(() => this.frame());
  }

  load(coach: Coach) {
    if (this.bus) { this.scene.remove(this.bus.group); this.bus.dispose(); }
    this.bus = new Bus(coach); this.scene.add(this.bus.group); this.leaving = -1; this.slice = 99; this.deck = 'lower';
    this.go('outside', undefined, true);
  }

  get busy() { return this.path.length > 0; }

  go(view: View, place?: Place, jump = false) {
    const was = this.view, L = this.bus.coach.length, H = this.bus.coach.height, narrow = this.camera.aspect < 1;
    this.view = view; this.orbit.enabled = false; this.path = []; this.walk = 0;
    const entry: Shot[] = was === 'outside' && (view === 'inside' || view === 'seat') ? [{ pos: V(-3.4, 1.9, 1.15), at: V(0, 1.9, 1.15), time: 1.5 }, { pos: V(-0.3, FLOOR + 1.5, 1.25), at: V(0.2, FLOOR + 1.35, 2.5), time: 1.2 }] : [];
    const exit: Shot[] = view === 'outside' && (was === 'inside' || was === 'seat') ? [{ pos: V(-0.3, FLOOR + 1.5, 1.3), at: V(-3, 1.9, 1.15), time: 0.9 }, { pos: V(-3.4, 1.9, 1.15), at: V(-5, 1.9, 1), time: 0.8 }] : [];
    this.doorTo = entry.length || exit.length || view === 'inside' ? 1 : 0;
    if (view === 'outside') this.path = [...exit, { pos: narrow ? V(-9.5, 3.6, -8.5) : V(-7.2, 3, -5.6), at: V(-0.6, 1.75, L * 0.36) }];
    if (view === 'inside') { const x = this.bus.coach.id === 'classic' ? 0 : -0.3; this.path = [...entry, { pos: V(x, FLOOR + 1.5, 1.7), at: V(x, FLOOR + 1.15, L) }]; }
    if (view === 'plan') {
      const half = Math.tan((this.camera.fov * Math.PI) / 360), far = Math.max((L / 2 + 1.9) / half, 2 / half / this.camera.aspect);
      this.path = [{ pos: V(0, FLOOR + far * 0.97, L / 2 + 0.9 + far * 0.25), at: V(0, FLOOR, L / 2 + 0.9) }];
    }
    if (view === 'seat' && place) {
      const e = this.bus.eye(place), side = Math.sign(place.x), yaw = place.kind === 'berth' ? side * 0.75 : side * 0.5;
      this.path = [...entry, { pos: e, at: e.clone().add(V(Math.sin(yaw) * 3, -0.15, -Math.cos(yaw) * 3)) }];
    }
    const up = this.bus.coach.places.find((p) => p.deck === 'upper');
    this.sliceTo = view !== 'plan' ? FLOOR + H + 1 : this.deck === 'upper' && up ? deckY(this.bus.coach, up) + 0.4 : up ? FLOOR + 1.22 : FLOOR + 1.45;
    if (view === 'plan' && this.slice > 20) this.slice = FLOOR + H + 0.5;
    this.bus.showDeck(view === 'plan' ? this.deck : 'all');
    if (jump || calm) { const s = this.path[this.path.length - 1]; this.camera.position.copy(s.pos); this.at.copy(s.at); this.path = []; this.settle(); }
    else { this.from = { pos: this.camera.position.clone(), at: this.at.clone() }; this.k = 0; }
  }
  private sliceTo = 99;

  setDeck(d: Deck) { this.deck = d; this.go('plan'); }
  stride(dir: number) { this.walk = dir; }
  depart() { this.go('outside'); this.leaving = 0; }

  private settle() {
    const o = this.orbit;
    if (this.view === 'outside' || this.view === 'plan') {
      o.target.copy(this.at); o.enabled = true; o.maxPolarAngle = this.view === 'plan' ? 0.9 : 1.5; o.enablePan = this.view === 'plan'; o.update();
    } else {
      const d = this.at.clone().sub(this.camera.position).normalize(); this.yaw = Math.atan2(d.x, -d.z); this.pitch = Math.asin(d.y);
    }
  }

  private pointer() {
    const el = this.renderer.domElement, ray = new THREE.Raycaster(), p = new THREE.Vector2();
    let down: { x: number; y: number; px: number; py: number } | null = null;
    el.style.touchAction = 'none';
    const pick = (e: PointerEvent) => {
      const b = el.getBoundingClientRect(); p.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(p, this.camera);
      return this.bus.pick(ray, this.view === 'plan' ? this.deck : 'all');
    };
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY }; });
    el.addEventListener('pointermove', (e) => {
      if (down && (this.view === 'inside' || this.view === 'seat') && !this.busy) {
        this.yaw -= (e.clientX - down.px) * 0.004; this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - down.py) * 0.003, -1, 0.7); down.px = e.clientX; down.py = e.clientY;
      } else if (!down && e.pointerType === 'mouse' && this.view !== 'outside') { const h = pick(e); el.style.cursor = h ? 'pointer' : 'grab'; this.onHover(h); }
    });
    addEventListener('pointerup', (e) => {
      const d = down; down = null; this.walk = 0;
      if (!d || e.target !== el || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || this.busy || this.view === 'outside') return;
      const h = pick(e); if (h) this.onPick(h);
    });
    addEventListener('pointercancel', () => { down = null; this.walk = 0; });
    el.addEventListener('wheel', (e) => { if (this.view === 'inside') { e.preventDefault(); this.stepAisle(Math.sign(e.deltaY) * -0.25); } }, { passive: false });
  }

  /** Walk along the aisle in the direction the camera faces. */
  private stepAisle(d: number) {
    const way = -Math.sign(Math.cos(this.yaw)) || 1;
    this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z + d * way, 1.5, this.bus.coach.length - 0.9);
  }

  private join(placed = false) {
    const p = new Person(), i = this.queue.length; this.queue.push(p); this.world.terminal.add(p.group);
    if (placed) p.group.position.copy(this.spot(i)); else p.group.position.set(-9, 0.14, 4 + Math.random() * 6);
    p.goal.copy(this.spot(i)); p.group.rotation.y = -Math.PI / 2;
  }
  private spot(i: number) { return V(-2.75 - i * 0.16, 0.14, 1.15 + i * 0.95); }
  private roam(p: Person) { p.goal.set(-4.6 - Math.random() * 3, 0.14, -2 + Math.random() * 18); }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.fov = w < h ? 56 : 46; this.camera.updateProjectionMatrix();
    if (this.bus && !this.busy && (this.view === 'plan' || this.view === 'outside')) this.go(this.view, undefined, true);
  }

  private frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.bus) return;
    if (this.path.length && this.from) {
      const s = this.path[0]; this.k = Math.min(1, this.k + dt / (s.time ?? 1.6)); const e = ease(this.k);
      this.camera.position.lerpVectors(this.from.pos, s.pos, e); this.at.lerpVectors(this.from.at, s.at, e); this.camera.lookAt(this.at);
      if (this.k >= 1) { this.from = { pos: s.pos.clone(), at: s.at.clone() }; this.k = 0; this.path.shift(); if (!this.path.length) { this.settle(); if (this.view === 'outside') this.doorTo = 0; } }
    } else if (this.orbit.enabled) { this.orbit.update(); this.at.copy(this.orbit.target); }
    else {
      if (this.walk && this.view === 'inside') this.stepAisle(this.walk * dt * 1.8);
      const c = Math.cos(this.pitch); this.at.copy(this.camera.position).add(V(Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c)); this.camera.lookAt(this.at);
    }
    const riding = this.view === 'seat' && !this.busy, speed = riding ? (calm ? 2 : 13) : 0;
    this.world.update(dt, speed, riding);
    if (riding && !calm) this.camera.position.y += Math.sin(this.clock.elapsedTime * 9) * 0.0006;
    const door = this.bus.door.position; door.z += (0.7 + this.doorTo * 0.95 - door.z) * Math.min(1, dt * 4); door.x = -1.26 - (door.z - 0.7) * 0.07;
    this.slice += (this.sliceTo - this.slice) * Math.min(1, dt * 3); this.bus.clip.constant = this.view === 'plan' || this.slice < FLOOR + this.bus.coach.height + 0.8 ? this.slice : 99;
    if (this.leaving >= 0) { this.leaving += dt; const t = Math.max(0, this.leaving - 2); this.bus.group.position.z = -Math.min(90, t * t * 1.6); }
    if (speed || this.leaving > 2) for (const w of this.bus.wheels) w.rotation.x -= dt * 9;
    if (!riding) this.people(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private people(dt: number) {
    if (calm) return;
    for (const w of this.walkers) if (w.step(dt) && Math.random() < dt * 0.4) this.roam(w);
    this.queue.forEach((p) => p.step(dt));
    this.board -= dt;
    if (this.board < 0 && this.queue.length && this.leaving < 0) {
      this.board = 9 + Math.random() * 5;
      const p = this.queue.shift()!; p.goal.set(-1.5, 0.14, 1.15); this.walkers.push(p); this.doorTo = 1;
      setTimeout(() => { this.walkers = this.walkers.filter((w) => w !== p); this.world.terminal.remove(p.group); if (this.view === 'outside') this.doorTo = 0; this.onBoard(); }, 1800);
      this.queue.forEach((q, i) => q.goal.copy(this.spot(i))); this.join();
    }
  }
}
