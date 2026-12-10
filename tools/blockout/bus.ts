import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Coach, Deck, Place } from '../../src/layouts';
import { seatedFigure } from './people';

export const FLOOR = 1.05;
const HALF = 1.25; // half the body width
const GLASS = new THREE.MeshStandardMaterial({ color: '#a9cfdd', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });

const COLORS = { selected: '#ffb21a', taken: '#7d858c', female: '#f08ab8' };
const std = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z);

export const deckY = (c: Coach, p: { deck: Deck; kind: string }) =>
  p.deck === 'upper' ? FLOOR + (c.id === 'hybrid' ? 1.55 : 1.35) : p.kind === 'berth' ? FLOOR + 0.28 : FLOOR;

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function seatParts() {
  const back = box(0.43, 0.74, 0.12, 0, 0.37, 0).rotateX(0.16).translate(0, 0.44, 0.2);
  const head = box(0.3, 0.2, 0.1, 0, 0.1, 0).rotateX(0.16).translate(0, 1.13, 0.3);
  return {
    fabric: mergeGeometries([box(0.43, 0.15, 0.48, 0, 0.42, -0.02, 0.05), back, head]),
    frame: mergeGeometries([box(0.3, 0.34, 0.3, 0, 0.17, 0), box(0.05, 0.06, 0.4, -0.225, 0.63, 0), box(0.05, 0.06, 0.4, 0.225, 0.63, 0)]),
  };
}
function berthParts() {
  return {
    fabric: mergeGeometries([box(0.58, 0.13, 1.74, 0, 0.1, 0, 0.05), box(0.46, 0.12, 0.3, 0, 0.21, 0.68, 0.05)]),
    frame: mergeGeometries([box(0.62, 0.08, 1.82, 0, 0, 0), box(0.62, 0.3, 0.05, 0, 0.14, 0.89), box(0.62, 0.2, 0.05, 0, 0.09, -0.89)]),
  };
}

interface PickData { places: Place[] }

export class Bus {
  group = new THREE.Group();
  door = new THREE.Group();
  wheels: THREE.Object3D[] = [];
  clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
  picks: THREE.InstancedMesh[] = [];
  private deckGroups: Record<Deck, THREE.Group> = { lower: new THREE.Group(), upper: new THREE.Group() };
  private where = new Map<string, { mesh: THREE.InstancedMesh; i: number }>();
  private figures = new Map<string, THREE.Object3D>();

  constructor(public coach: Coach) {
    this.shell();
    this.interior();
    this.seats();
    this.group.add(this.deckGroups.lower, this.deckGroups.upper);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const solid = !(m.material as THREE.Material).transparent;
      m.castShadow = solid; m.receiveShadow = solid;
    });
    this.applyClip(this.group);
    this.refresh([], null);
  }

  private applyClip(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.clippingPlanes = [this.clip]; m.clipShadows = true; }
    });
  }
  private add(g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = this.group) { const x = new THREE.Mesh(g, m); to.add(x); return x; }

  private windowBands(): [number, number][] {
    if (this.coach.id === 'sleeper') return [[0.5, 1.12], [1.55, 2.15]];
    if (this.coach.id === 'hybrid') return [[0.72, 1.36], [1.72, 2.28]];
    return [[0.78, 1.72]];
  }

  private wall(side: -1 | 1, paint: THREE.Material) {
    const { length: L, height: H } = this.coach, top = FLOOR + H - 0.12, s = new THREE.Shape();
    const axles = [2.55, L - 2.5], r = 0.56;
    s.moveTo(0.06, 0.42);
    for (const a of axles) { s.lineTo(a - r, 0.42); s.absarc(a, 0.5, r, Math.PI, 0, true); s.lineTo(a + r, 0.42); }
    s.lineTo(L, 0.42); s.lineTo(L, top); s.lineTo(0.06, top); s.closePath();
    const hole = (z0: number, z1: number, y0: number, y1: number) => {
      const p = new THREE.Path(), q = 0.08;
      p.moveTo(z0 + q, y0); p.lineTo(z1 - q, y0); p.quadraticCurveTo(z1, y0, z1, y0 + q); p.lineTo(z1, y1 - q); p.quadraticCurveTo(z1, y1, z1 - q, y1);
      p.lineTo(z0 + q, y1); p.quadraticCurveTo(z0, y1, z0, y1 - q); p.lineTo(z0, y0 + q); p.quadraticCurveTo(z0, y0, z0 + q, y0);
      s.holes.push(p);
    };
    const start = side < 0 ? 1.85 : 1.85, n = Math.round((L - 0.45 - start) / 1.5), w = (L - 0.45 - start) / n;
    const curtain = std(this.coach.trim, 0.9);
    for (const [a, b] of this.windowBands()) for (let i = 0; i < n; i++) {
      hole(start + i * w + 0.05, start + (i + 1) * w - 0.05, FLOOR + a, FLOOR + b);
      this.add(box(0.05, b - a + 0.1, 0.11, side * 1.13, FLOOR + (a + b) / 2, start + i * w + 0.08), curtain);
    }
    if (side < 0) hole(0.7, 1.65, 0.62, FLOOR + 1.92); // passenger door, kerb side
    else hole(0.35, 1.65, FLOOR + 0.7, FLOOR + 1.6); // driver's window
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2).translate(side > 0 ? HALF : -HALF + 0.07, 0, 0);
    this.add(g, paint);
    for (const [a, b] of this.windowBands()) this.add(new THREE.PlaneGeometry(L - start - 0.4, b - a).rotateY(Math.PI / 2).translate(side * (HALF - 0.05), FLOOR + (a + b) / 2, (L + start) / 2 - 0.2), GLASS.clone());
    // Painted sweep along the body
    const t = new THREE.Shape(), ox = side * (HALF + 0.006);
    t.moveTo(1.9, 1.32); t.bezierCurveTo(L * 0.4, 1.28, L * 0.55, 1.1, L - 0.02, FLOOR + 0.44); t.lineTo(L - 0.02, 1.2); t.bezierCurveTo(L * 0.6, 1.02 + 0.1, L * 0.4, 1.2, 1.9, 1.32);
    const sweep = std(this.coach.trim, 0.35); sweep.side = THREE.DoubleSide;
    this.add(new THREE.ShapeGeometry(t, 24).rotateY(-Math.PI / 2).translate(ox, 0, 0), sweep);
    // Interior lining under the windows
    this.add(box(0.03, this.windowBands()[0][0], L - 1.9, side * 1.16, FLOOR + this.windowBands()[0][0] / 2, (L + 1.8) / 2, 0.01), std('#e9e0cf', 0.9));
    for (const a of axles) {
      const wheel = new THREE.Group();
      this.add(new THREE.CylinderGeometry(0.48, 0.48, 0.28, 28).rotateZ(Math.PI / 2), std('#1d2023', 0.9), wheel);
      this.add(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 8).rotateZ(Math.PI / 2), std('#c9ced2', 0.3, 0.8), wheel);
      wheel.position.set(side * 1.08, 0.48, a); this.group.add(wheel); this.wheels.push(wheel);
    }
  }

  private mask(z: number, y0: number, y1: number, wy0: number, wy1: number, paint: THREE.Material) {
    const s = new THREE.Shape(), q = 0.22;
    s.moveTo(-HALF, y0); s.lineTo(HALF, y0); s.lineTo(HALF, y1 - q); s.quadraticCurveTo(HALF, y1, HALF - q, y1); s.lineTo(-HALF + q, y1); s.quadraticCurveTo(-HALF, y1, -HALF, y1 - q); s.closePath();
    const h = new THREE.Path(), w = HALF - 0.12;
    h.moveTo(-w, wy0); h.lineTo(w, wy0); h.lineTo(w, wy1); h.lineTo(-w, wy1); h.closePath(); s.holes.push(h);
    this.add(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0, z), paint);
    this.add(new THREE.PlaneGeometry(w * 2, wy1 - wy0).translate(0, (wy0 + wy1) / 2, z + 0.03), GLASS.clone());
  }

  private shell() {
    const { length: L, height: H, paint: pc, trim } = this.coach, top = FLOOR + H;
    const paint = new THREE.MeshPhysicalMaterial({ color: pc, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    this.wall(-1, paint); this.wall(1, paint);
    const sign = this.coach.places.some((p) => p.deck === 'upper') ? 0.62 : 0.42;
    this.mask(0, 0.42, top + 0.1, FLOOR + 0.42, top - sign, paint);
    this.mask(L - 0.04, 0.42, top + 0.1, FLOOR + 1.0, top - 0.5, paint);
    // Roof
    const r = new THREE.Shape(); r.moveTo(-HALF, 0); r.quadraticCurveTo(-HALF, 0.22, -0.95, 0.22); r.lineTo(0.95, 0.22); r.quadraticCurveTo(HALF, 0.22, HALF, 0); r.lineTo(1.18, 0); r.quadraticCurveTo(1.15, 0.15, 0.92, 0.15); r.lineTo(-0.92, 0.15); r.quadraticCurveTo(-1.15, 0.15, -1.18, 0); r.closePath();
    this.add(new THREE.ExtrudeGeometry(r, { depth: L - 0.1, bevelEnabled: false }).translate(0, top - 0.12, 0.05), paint);
    this.add(new THREE.PlaneGeometry(2.3, L - 0.3).rotateX(Math.PI / 2).translate(0, top - 0.005, L / 2), std('#f3ecdf', 0.9));
    const lamp = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff1d6', emissiveIntensity: 1.4 });
    this.add(box(0.16, 0.03, L - 2.6, 0, top - 0.03, L / 2 + 0.7, 0.01), lamp);
    if (this.coach.ac) this.add(box(1.5, 0.22, 2.4, 0, top + 0.18, L * 0.55, 0.08), std('#e8ebec', 0.5));
    // Bumpers, lights, mirrors, number plate, destination board
    const dark = std('#23282c', 0.6);
    this.add(box(2.44, 0.3, 0.2, 0, 0.5, -0.02, 0.08), dark); this.add(box(2.44, 0.3, 0.16, 0, 0.5, L + 0.02, 0.06), dark);
    const head = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff3cf', emissiveIntensity: 1.2 }), red = new THREE.MeshStandardMaterial({ color: '#a11', emissive: '#e11', emissiveIntensity: 0.6 });
    for (const s of [-1, 1]) {
      this.add(box(0.5, 0.2, 0.08, s * 0.86, 0.9, -0.03, 0.08), head);
      this.add(box(0.16, 0.7, 0.06, s * 1.08, 1.25, L + 0.08, 0.04), red);
      this.add(box(0.06, 0.06, 0.5, s * 1.3, top - 0.35, -0.2, 0.02), dark);
      this.add(box(0.2, 0.46, 0.12, s * 1.36, top - 0.62, -0.42, 0.05), dark);
    }
    this.add(box(1.5, 0.05, 0.06, 0, 1.02, -0.05, 0.02), std(trim, 0.3));
    this.add(box(1.2, 0.05, 0.06, 0, 1.12, -0.05, 0.02), std(trim, 0.3));
    const board = canvasTexture(512, 80, (g) => { g.fillStyle = '#14181b'; g.fillRect(0, 0, 512, 80); g.fillStyle = '#ffd65a'; g.font = '600 46px "Hind Siliguri","Noto Sans Bengali",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DHAKA – TEKNAF', 256, 42); });
    this.add(new THREE.PlaneGeometry(1.9, 0.3).rotateY(Math.PI).translate(0, top - sign / 2 + 0.03, -0.045), new THREE.MeshBasicMaterial({ map: board }));
    const name = canvasTexture(512, 96, (g) => { g.fillStyle = trim; g.font = '700 66px "Baloo Da 2","Hind Siliguri",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.coach.name.toUpperCase(), 256, 52); });
    const bands = this.windowBands(), ny = bands.length > 1 ? FLOOR + (bands[0][1] + bands[1][0]) / 2 : FLOOR + 0.52;
    for (const s of [-1, 1]) this.add(new THREE.PlaneGeometry(1.9, bands.length > 1 ? 0.34 : 0.36).rotateY(s * Math.PI / 2).translate(s * (HALF + 0.012), ny, L * 0.5), new THREE.MeshStandardMaterial({ map: name, transparent: true, roughness: 0.5 }));
    // Door
    this.add(box(0.05, FLOOR + 1.92 - 0.66, 0.93, 0, (FLOOR + 1.92 + 0.62) / 2, 0.47, 0.02), new THREE.MeshStandardMaterial({ color: '#30424b', transparent: true, opacity: 0.55, roughness: 0.1 }), this.door);
    this.door.position.set(-HALF - 0.01, 0, 0.7); this.group.add(this.door);
  }

  private interior() {
    const { length: L, fabric } = this.coach;
    this.add(box(2.36, 0.08, L - 0.2, 0, FLOOR - 0.05, L / 2, 0.01), std('#8c8377', 0.95));
    const aisle = this.coach.id === 'classic' ? 0 : -0.3;
    this.add(box(0.42, 0.012, L - 1.6, aisle, FLOOR, L / 2 + 0.6, 0.005), std('#a3352b', 0.95));
    this.add(box(0.8, 0.3, 0.9, -0.8, 0.7, 1.17, 0.02), std('#6a635a', 0.9)); // step well
    const dark = std('#2a2f33', 0.7);
    this.add(box(2.2, 0.34, 0.45, 0, FLOOR + 0.4, 0.36, 0.1), dark); // dashboard
    const wheel = this.add(new THREE.TorusGeometry(0.23, 0.022, 10, 32).rotateX(-0.9).translate(0.62, FLOOR + 0.72, 0.72), dark); wheel.castShadow = true;
    const p = seatParts();
    for (const g of [p.fabric, p.frame]) this.add(g.translate(0.62, 0.05 + FLOOR, 1.35), g === p.fabric ? std(fabric, 0.9) : dark);
    if (this.coach.id === 'classic') for (const s of [-1, 1]) this.add(box(0.42, 0.04, L - 3, s * 0.95, FLOOR + 1.86, L / 2 + 1.1, 0.02), std('#c4c9cc', 0.3, 0.6));
  }

  private seats() {
    const c = this.coach, groups = new Map<string, Place[]>();
    for (const p of c.places) { const k = p.kind + p.deck; groups.set(k, [...(groups.get(k) ?? []), p]); }
    const frameMat = std('#4b5358', 0.5, 0.3);
    for (const list of groups.values()) {
      const berth = list[0].kind === 'berth', parts = berth ? berthParts() : seatParts(), deck = this.deckGroups[list[0].deck];
      const fab = new THREE.InstancedMesh(parts.fabric, std('#ffffff', 0.85), list.length), frame = new THREE.InstancedMesh(parts.frame, frameMat, list.length);
      const m = new THREE.Matrix4();
      list.forEach((p, i) => {
        const y = deckY(c, p);
        m.makeTranslation(p.x, y, p.z); fab.setMatrixAt(i, m); frame.setMatrixAt(i, m);
        this.where.set(p.id, { mesh: fab, i });
        const tex = canvasTexture(128, 64, (g) => { g.fillStyle = '#fffdf7'; g.beginPath(); g.roundRect(2, 2, 124, 60, 16); g.fill(); g.fillStyle = '#1b2430'; g.font = '700 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.label, 64, 35, 112); });
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
        const a = new THREE.PlaneGeometry(berth ? 0.44 : 0.34, berth ? 0.22 : 0.17).rotateX(-Math.PI / 2).translate(p.x, y + (berth ? 0.175 : 0.503), p.z - (berth ? 0.35 : 0.03));
        const b = new THREE.PlaneGeometry(0.22, 0.11).rotateY(Math.PI).rotateX(0.16).translate(p.x, y + (berth ? 0.1 : 1.24), p.z - (berth ? 0.92 : -0.24));
        deck.add(new THREE.Mesh(a, mat), new THREE.Mesh(b, mat));
      });
      fab.userData = { places: list } satisfies PickData;
      fab.computeBoundingSphere();
      deck.add(fab, frame); this.picks.push(fab);
    }
  }

  showDeck(deck: Deck | 'all') { this.deckGroups.upper.visible = deck !== 'lower'; this.deckGroups.lower.visible = true; }

  pick(ray: THREE.Raycaster, deck: Deck | 'all'): Place | null {
    const hit = ray.intersectObjects(this.picks.filter((m) => deck === 'all' || (m.userData as PickData).places[0].deck === deck))[0] as THREE.Intersection | undefined;
    return hit?.instanceId === undefined ? null : (hit.object.userData as PickData).places[hit.instanceId];
  }

  /** Repaints every seat from its booking state. */
  refresh(selected: Place[], hover: Place | null) {
    const c = new THREE.Color(), white = new THREE.Color('#fff');
    for (const p of this.coach.places) {
      const at = this.where.get(p.id)!;
      c.set(selected.includes(p) ? COLORS.selected : p.status === 'free' ? this.coach.fabric : COLORS[p.status]);
      if (hover === p && p.status === 'free') c.lerp(white, 0.35);
      at.mesh.setColorAt(at.i, c); at.mesh.instanceColor!.needsUpdate = true;
      if (p.status !== 'free' && !this.figures.has(p.id)) {
        const f = seatedFigure(p.kind === 'berth', p.status === 'female'); f.position.set(p.x, deckY(this.coach, p), p.z);
        this.applyClip(f); this.deckGroups[p.deck].add(f); this.figures.set(p.id, f);
      }
    }
  }

  /** Eye position for "view from this seat". */
  eye(p: Place) {
    const y = deckY(this.coach, p);
    return p.kind === 'berth' ? new THREE.Vector3(p.x * 0.85, y + 0.62, p.z + 0.5) : new THREE.Vector3(p.x, y + 1.2, p.z + 0.02);
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh; m.geometry?.dispose();
      const mat = m.material as THREE.MeshStandardMaterial | undefined; mat?.map?.dispose(); mat?.dispose();
    });
  }
}
