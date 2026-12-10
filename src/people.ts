import * as THREE from 'three';

const skin = ['#8d5a3b', '#a56c47', '#7a4a30', '#b98058'], cloth = ['#1f7a8c', '#c8553d', '#e0a458', '#43658b', '#6b8f71', '#b23a48', '#f2efe9', '#394a51'];
const any = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const mesh = (g: THREE.BufferGeometry, c: string) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); m.castShadow = true; return m; };
function head(y: number) {
  const g = new THREE.Group(), h = mesh(new THREE.SphereGeometry(0.12, 16, 12), any(skin)), hair = mesh(new THREE.SphereGeometry(0.13, 16, 10, 0, 7, 0, 1.5), '#1d1714');
  hair.position.set(0, 0.015, 0.02); g.add(h, hair); g.position.y = y; return g;
}

export class Person {
  group = new THREE.Group();
  private legs: THREE.Object3D[] = [];
  goal = new THREE.Vector3();
  speed = 1.15 + Math.random() * 0.4;
  private t = Math.random() * 6;
  constructor() {
    const dress = Math.random() < 0.4, c = any(cloth);
    if (dress) { const d = mesh(new THREE.CylinderGeometry(0.17, 0.3, 0.95, 14), c); d.position.y = 0.5; this.group.add(d); }
    else for (const s of [-1, 1]) { const p = new THREE.Group(), l = mesh(new THREE.CapsuleGeometry(0.075, 0.62, 4, 8), '#2f3a44'); l.position.y = -0.38; p.add(l); p.position.set(s * 0.09, 0.82, 0); this.group.add(p); this.legs.push(p); }
    const torso = mesh(new THREE.CapsuleGeometry(0.18, 0.36, 6, 14), c); torso.position.y = 1.15; torso.scale.z = 0.75; this.group.add(torso, head(1.6));
    for (const s of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(0.05, 0.45, 4, 8), c); a.position.set(s * 0.24, 1.1, 0); a.rotation.z = s * 0.12; this.group.add(a); }
    if (Math.random() < 0.6) { const b = mesh(new THREE.BoxGeometry(0.3, 0.42, 0.18), any(cloth)); b.position.set(0.36, 0.35, 0); this.group.add(b); }
    this.group.scale.setScalar(0.93 + Math.random() * 0.12);
  }
  /** Walks towards its goal. Returns true on arrival. */
  step(dt: number) {
    const d = this.goal.clone().sub(this.group.position); d.y = 0;
    const far = d.length();
    this.t += dt;
    if (far < 0.06) { this.legs.forEach((l) => (l.rotation.x *= 0.8)); this.group.rotation.y += Math.sin(this.t * 0.7) * 0.002; return true; }
    this.group.position.addScaledVector(d.normalize(), Math.min(far, this.speed * dt));
    this.group.rotation.y = Math.atan2(-d.x, -d.z);
    this.legs.forEach((l, i) => (l.rotation.x = Math.sin(this.t * 7 + i * Math.PI) * 0.5));
    return false;
  }
}

export function seatedFigure(lying: boolean, female: boolean) {
  const g = new THREE.Group(), c = female ? '#d6619a' : any(cloth);
  if (lying) {
    const body = mesh(new THREE.CapsuleGeometry(0.19, 0.95, 6, 14), c); body.rotation.x = Math.PI / 2; body.position.set(0, 0.24, -0.05); body.scale.z = 0.7;
    const h = head(0.34); h.position.z = 0.66; h.rotation.x = -1.2; g.add(body, h);
  } else {
    const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.32, 6, 14), c); torso.position.set(0, 0.82, 0.08); g.add(torso);
    const h = head(1.24); h.position.z = 0.08; g.add(h);
    for (const s of [-1, 1]) { const l = mesh(new THREE.CapsuleGeometry(0.08, 0.34, 4, 8), '#2f3a44'); l.rotation.x = Math.PI / 2; l.position.set(s * 0.1, 0.55, -0.14); g.add(l); }
  }
  return g;
}
