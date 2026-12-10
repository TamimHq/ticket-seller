import * as THREE from 'three';

const mat = (c: string, r = 0.95) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function add(to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o;
}

const trunk = mat('#7a5a3e'), leafs = [mat('#3f7d45'), mat('#5a9448'), mat('#2f6b45')], tin = mat('#b7a79a'), hut = mat('#c98d5b');
function tree() {
  const g = new THREE.Group(), h = rnd(2.4, 4.5), leaf = leafs[Math.floor(rnd(0, 3))];
  add(g, new THREE.CylinderGeometry(0.1, 0.18, h, 7), trunk, 0, h / 2);
  if (Math.random() < 0.4) for (let i = 0; i < 7; i++) { // palm
    const f = add(g, new THREE.ConeGeometry(0.28, 2, 4).translate(0, 1, 0), leaf, 0, h, 0); f.rotation.set(1.75, (i / 7) * 6.28, 0, 'YXZ'); f.scale.z = 0.25;
  } else for (let i = 0; i < 3; i++) add(g, new THREE.IcosahedronGeometry(rnd(0.9, 1.5), 1), leaf, rnd(-0.6, 0.6), h + rnd(-0.1, 1), rnd(-0.6, 0.6));
  return g;
}
function house() {
  const g = new THREE.Group(); add(g, new THREE.BoxGeometry(3, 2, 4), hut, 0, 1);
  const r = add(g, new THREE.ConeGeometry(3.3, 1.4, 4), tin, 0, 2.7); r.rotation.y = Math.PI / 4; r.scale.z = 1.2; return g;
}

export class World {
  group = new THREE.Group();
  terminal = new THREE.Group();
  private left = new THREE.Group();
  private right = new THREE.Group();
  private dashes = new THREE.Group();

  constructor() {
    const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256;
    const g = sky.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#4e9cc9'); gr.addColorStop(0.36, '#9fd0e0'); gr.addColorStop(0.5, '#ffe9cb'); gr.addColorStop(1, '#ffe9cb'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const st = new THREE.CanvasTexture(sky); st.colorSpace = THREE.SRGBColorSpace;
    this.group.add(new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false })));
    add(this.group, new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), mat('#9dbb6a'), 0, -0.03).castShadow = false;
    add(this.group, new THREE.PlaneGeometry(9, 400).rotateX(-Math.PI / 2), mat('#565b60'), 2.4, 0).castShadow = false;
    for (let i = 0; i < 40; i++) add(this.dashes, new THREE.PlaneGeometry(0.16, 1.8).rotateX(-Math.PI / 2), mat('#f5efe0'), 2.6, 0.012, i * 5 - 100).castShadow = false;
    this.group.add(this.dashes);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.28, r = rnd(120, 150); const h = add(this.group, new THREE.ConeGeometry(rnd(22, 38), rnd(12, 26), 7), mat('#7fa58a'), Math.cos(a) * r, 4, Math.sin(a) * r); h.castShadow = false; }
    for (let i = 0; i < 64; i++) {
      const o = Math.random() < 0.12 ? house() : tree();
      const side = i % 2 ? 1 : -1; o.position.set(side > 0 ? rnd(10, 40) : rnd(-32, -6), 0, rnd(-90, 90)); (side > 0 ? this.right : this.left).add(o);
    }
    this.group.add(this.left, this.right, this.terminal);
    this.buildTerminal();
  }

  private buildTerminal() {
    const t = this.terminal;
    const paving = document.createElement('canvas'); paving.width = paving.height = 128; const g = paving.getContext('2d')!;
    g.fillStyle = '#d9c4a5'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c3ab89'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); g.strokeRect(64, 0, 64, 64); g.strokeRect(0, 64, 64, 64);
    const tex = new THREE.CanvasTexture(paving); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(12, 60); tex.colorSpace = THREE.SRGBColorSpace;
    add(t, new THREE.BoxGeometry(18, 0.16, 90), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }), -11.1, 0.06, 8).castShadow = false;
    add(t, new THREE.BoxGeometry(0.2, 0.18, 90), mat('#f2c14e'), -2.15, 0.06, 8);
    // Ticket counter hall
    add(t, new THREE.BoxGeometry(4.5, 3.2, 16), mat('#f1e4cc'), -10.5, 1.7, 13);
    add(t, new THREE.BoxGeometry(7.2, 0.22, 17.5), mat('#b5432f'), -9.3, 3.4, 13);
    for (let i = 0; i < 4; i++) {
      add(t, new THREE.CylinderGeometry(0.1, 0.1, 3.3), mat('#f7f2e8'), -6, 1.7, 5.4 + i * 5);
      add(t, new THREE.BoxGeometry(0.1, 1.1, 2.4), new THREE.MeshStandardMaterial({ color: '#4d7f94', roughness: 0.2, emissive: '#23424f', emissiveIntensity: 0.4 }), -8.22, 1.9, 7.2 + i * 3.8);
      add(t, new THREE.BoxGeometry(0.5, 0.12, 2.6), mat('#8a5a3c'), -8.05, 1.25, 7.2 + i * 3.8);
    }
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 110; const c = cv.getContext('2d')!;
    c.fillStyle = '#b5432f'; c.fillRect(0, 0, 1024, 110); c.fillStyle = '#fff4dc'; c.font = '700 72px "Baloo Da 2","Hind Siliguri",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TICKETS  ·  টিকিট', 512, 60);
    const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.86), new THREE.MeshBasicMaterial({ map: ct })); s.rotation.y = Math.PI / 2; s.position.set(-5.66, 3.85, 13); t.add(s);
    for (let i = 0; i < 3; i++) { add(t, new THREE.BoxGeometry(0.5, 0.08, 2.4), mat('#8a5a3c'), -5, 0.6, 7 + i * 4.5); add(t, new THREE.BoxGeometry(0.4, 0.4, 0.1), mat('#3b4348'), -5, 0.36, 6.2 + i * 4.5); add(t, new THREE.BoxGeometry(0.4, 0.4, 0.1), mat('#3b4348'), -5, 0.36, 7.8 + i * 4.5); }
  }

  /** riding: the roadside streams past; otherwise the bus is at the terminal. */
  update(dt: number, speed: number, riding: boolean) {
    this.terminal.visible = !riding; this.left.visible = riding;
    if (!speed) return;
    for (const g of [this.left, this.right]) for (const o of g.children) { o.position.z += speed * dt; if (o.position.z > 90) o.position.z -= 180; }
    this.dashes.position.z = (this.dashes.position.z + speed * dt) % 5;
  }
}
