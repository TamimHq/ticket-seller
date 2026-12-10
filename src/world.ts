import hotspots from './hotspots.json';
import { coaches, type Coach, type Deck, type Place } from './layouts';

interface Spot { d: string; x: number; y: number; w: number }
const spots = hotspots as unknown as Record<string, Record<string, Record<string, Spot>>>;
export const img = (n: string) => new URL('media/' + n, document.baseURI).href;

// World units are the road picture at 1.4 times its size: 43.4 units make one metre.
const M = 43.4, ROAD_W = 2304 * 1.4, ROAD_H = 1520 * 1.4, LANE_Y = 1151, GAP = 110;
export interface Cam { x: number; y: number; s: number }
interface Body { coach: Coach; el: HTMLElement; svg: SVGSVGElement; lower: HTMLImageElement; upper?: HTMLImageElement; x: number; y: number; w: number; h: number; k: number }
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** The live bird's-eye scene: a moving road with three open-topped coaches and every seat clickable. */
export class World {
  cam: Cam = { x: 0, y: LANE_Y, s: 1 };
  bodies: Body[] = [];
  onSeat: (p: Place | null, picked: boolean) => void = () => {};
  onCoach: (c: Coach | null, picked: boolean) => void = () => {};
  onMove: () => void = () => {};
  active: Coach | null = null;
  deck: Deck = 'lower';
  private road = document.createElement('div');
  private from: Cam = this.cam;
  private to: Cam = this.cam;
  private t = 1;
  private dur = 1;
  private done: (() => void) | null = null;
  private roadX = 0;
  private total = 0;
  private last = 0;
  running = false;

  constructor(private view: HTMLElement, private el: HTMLElement, private calm: boolean) {
    this.road.className = 'road'; this.road.style.cssText = `width:${ROAD_W * 5}px;height:${ROAD_H * 3}px;left:${-ROAD_W * 2}px;top:${-ROAD_H}px`;
    // The forest repeats, mirrored, beyond the edges of the picture
    this.road.innerHTML = [0, 1, 2].map((i) => `<i style="top:${i * ROAD_H}px;height:${ROAD_H}px;background-image:url(${img('road.webp')});background-size:${ROAD_W}px ${ROAD_H}px;${i === 1 ? '' : 'transform:scaleY(-1)'}"></i>`).join('');
    el.append(this.road);
    let x = 0;
    for (const coach of coaches) {
      const w = (coach.length + 2.2) * M, h = (w * 9) / 16, b = document.createElement('div');
      b.className = 'bus'; b.dataset.coach = coach.id; b.style.cssText = `left:${x}px;top:${LANE_Y - h / 2}px;width:${w}px;height:${h}px`;
      const two = coach.places.some((p) => p.deck === 'upper');
      b.innerHTML = `<div class="shade"></div><img class="lo" src="${img(coach.id + '-top.webp')}" alt="">${two ? `<img class="up" src="${img(coach.id + '-topu.webp')}" alt="">` : ''}<svg viewBox="0 0 1536 864" aria-hidden="true"></svg><img class="roof" src="${img(coach.id + '-roof.webp')}" alt=""><button class="hit" aria-label="${coach.name} coach"></button>`;
      el.append(b);
      const body: Body = { coach, el: b, svg: b.querySelector('svg')!, lower: b.querySelector('.lo')!, upper: b.querySelector<HTMLImageElement>('.up') ?? undefined, x: x + w / 2, y: LANE_Y, w, h, k: w / 1536 };
      this.bodies.push(body); x += w + GAP;
      const hit = b.querySelector('.hit')!;
      hit.addEventListener('pointerenter', (e) => { if ((e as PointerEvent).pointerType === 'mouse') this.onCoach(coach, false); });
      hit.addEventListener('focus', () => this.onCoach(coach, false));
      hit.addEventListener('click', () => this.onCoach(coach, true));
      body.svg.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { const p = this.find(body, e); if (p) this.onSeat(p, false); } });
      body.svg.addEventListener('click', (e) => { const p = this.find(body, e); if (p) this.onSeat(p, true); });
    }
    this.total = x - GAP;
    addEventListener('resize', () => { if (this.lastShot) this.set(this.lastShot()); });
    requestAnimationFrame((t) => this.frame(t));
  }
  private find(b: Body, e: Event) { const id = (e.target as Element).closest('[data-spot]')?.getAttribute('data-spot'); return b.coach.places.find((p) => p.id === id) ?? null; }
  private lastShot: (() => Cam) | null = null;
  get portrait() { return this.view.clientHeight > this.view.clientWidth; }
  private get long() { return this.portrait ? this.view.clientHeight : this.view.clientWidth; }

  shotAll = (): Cam => { const s = (this.long * (this.portrait ? 0.66 : 0.94)) / this.total; return { x: this.total / 2 + (this.portrait ? (this.long * 0.08) / s : 0), y: LANE_Y - 40, s }; };
  shotCoach = (c: Coach) => (): Cam => { const b = this.body(c); return { x: b.x, y: LANE_Y, s: (this.long * (this.portrait ? 0.74 : 0.9)) / b.w }; };
  shotSeat = (c: Coach, p: Place) => (): Cam => { const q = this.seatAt(c, p), s = this.shotCoach(c)(); return { x: q.x, y: q.y, s: s.s * 2.1 }; };
  body(c: Coach) { return this.bodies.find((b) => b.coach === c)!; }
  private shotKey(p: Place) { return p.deck === 'upper' ? 'topU' : 'top'; }
  seatAt(c: Coach, p: Place) { const b = this.body(c), s = spots[c.id][this.shotKey(p)][p.id]; return { x: b.x - b.w / 2 + s.x * b.k, y: b.y - b.h / 2 + s.y * b.k, r: (s.w / 2) * b.k }; }
  project(x: number, y: number) {
    const W = this.view.clientWidth, H = this.view.clientHeight, dx = (x - this.cam.x) * this.cam.s, dy = (y - this.cam.y) * this.cam.s;
    return this.portrait ? { x: W / 2 - dy, y: H / 2 + dx } : { x: W / 2 + dx, y: H / 2 + dy };
  }
  set(c: Cam) { this.cam = { ...c }; this.t = 1; this.apply(); }
  /** Glides the camera to a shot. Resolves false if another move replaced it. */
  fly(shot: () => Cam, seconds = 1.5) {
    this.done?.(); this.lastShot = shot; this.from = { ...this.cam }; this.to = shot(); this.t = 0; this.dur = this.calm ? 0.01 : seconds;
    return new Promise<void>((r) => (this.done = r));
  }
  jump(shot: () => Cam) { this.lastShot = shot; this.set(shot()); }
  private apply() {
    const W = this.view.clientWidth, H = this.view.clientHeight, c = this.cam;
    this.el.style.transform = `translate(${W / 2}px,${H / 2}px) rotate(${this.portrait ? 90 : 0}deg) scale(${c.s}) translate(${-c.x}px,${-c.y}px)`;
    this.onMove();
  }
  private frame(now: number) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0); this.last = now;
    if (this.running) {
      if (this.t < 1) {
        this.t = Math.min(1, this.t + dt / this.dur); const e = ease(this.t), a = this.from, b = this.to;
        this.cam = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, s: a.s * (b.s / a.s) ** e }; this.apply();
        if (this.t === 1) { const d = this.done; this.done = null; d?.(); }
      }
      if (!this.calm) { this.roadX = (this.roadX + dt * 330) % ROAD_W; this.road.style.transform = `translate3d(${this.roadX}px,0,0)`; }
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  roofs(on: boolean) { this.el.classList.toggle('open', !on); }
  focus(c: Coach | null) { this.active = c; for (const b of this.bodies) { b.el.classList.toggle('on', b.coach === c); b.el.classList.toggle('dim', !!c && b.coach !== c); } if (c) this.draw(); }
  hover(c: Coach | null) { for (const b of this.bodies) b.el.classList.toggle('hover', b.coach === c); }
  setDeck(d: Deck) { this.deck = d; if (this.active) this.draw(); }
  private marked: Place | null = null;
  private chosen: Place[] = [];
  mark(p: Place | null, chosen: Place[]) { this.marked = p; this.chosen = chosen; if (this.active) this.draw(); }
  private draw() {
    const b = this.body(this.active!), list = this.active!.places.filter((p) => p.deck === this.deck), set = spots[this.active!.id][this.deck === 'upper' ? 'topU' : 'top'];
    b.el.classList.toggle('upper', this.deck === 'upper');
    const html = list.map((p) => `<path data-spot="${p.id}" class="${p.status}${this.chosen.includes(p) ? ' mine' : ''}${this.marked === p ? ' mark' : ''}" d="${set[p.id].d}"/>`).join('');
    if (b.svg.dataset.k !== html) { b.svg.innerHTML = html; b.svg.dataset.k = html; }
  }
}
