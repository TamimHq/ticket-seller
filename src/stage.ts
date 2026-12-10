import hotspots from './hotspots.json';
import { media } from './media';
import type { Coach, Deck, Place } from './layouts';

export type View = 'outside' | 'inside' | 'plan' | 'seat';
interface Spot { d: string; x: number; y: number; w: number }
const spots = hotspots as unknown as Record<string, Record<string, Record<string, Spot>>>;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Photoreal stage: film and still layers with every seat as a live outline on top. */
export class Stage {
  view: View = 'outside';
  deck: Deck = 'lower';
  sound = false;
  onPick: (p: Place) => void = () => {};
  onHover: (p: Place | null) => void = () => {};
  private coach!: Coach;
  private plate = document.createElement('div');
  private still = document.createElement('img');
  private film = document.createElement('video');
  private tint: SVGSVGElement;
  private line: SVGSVGElement;
  private run = 0;
  private shot = '';
  private chosen: Place[] = [];

  constructor(private host: HTMLElement) {
    this.plate.className = 'plate';
    this.plate.innerHTML = '<svg class="tint" viewBox="0 0 1536 864" preserveAspectRatio="none" aria-hidden="true"></svg><svg class="line" viewBox="0 0 1536 864" preserveAspectRatio="none" aria-hidden="true"></svg>';
    [this.tint, this.line] = [...this.plate.querySelectorAll('svg')];
    this.still.alt = ''; this.film.playsInline = true; this.film.muted = true; this.film.preload = 'auto';
    this.plate.prepend(this.still, this.film);
    const scroller = document.createElement('div'); scroller.className = 'scroller'; scroller.append(this.plate); host.prepend(scroller);
    const at = (e: Event) => this.coach?.places.find((p) => p.id === (e.target as Element).closest('[data-spot]')?.getAttribute('data-spot')) ?? null;
    this.line.addEventListener('click', (e) => { const p = at(e); if (p) this.onPick(p); });
    this.line.addEventListener('pointerover', (e) => this.onHover(at(e)));
    this.line.addEventListener('pointerleave', () => this.onHover(null));
    this.still.addEventListener('error', () => { if (this.still.getAttribute('src')) host.classList.add('failed'); });
    this.still.addEventListener('load', () => host.classList.remove('failed'));
    if (!calm) host.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = host.getBoundingClientRect();
      this.plate.style.setProperty('--px', ((e.clientX - b.left) / b.width - 0.5).toFixed(3)); this.plate.style.setProperty('--py', ((e.clientY - b.top) / b.height - 0.5).toFixed(3));
    });
  }

  get m() { return media[this.coach.id]; }
  load(c: Coach) {
    this.coach = c; this.deck = 'lower'; this.view = 'outside';
    for (const u of [this.m.in, this.m.map]) new Image().src = u; // ready before they are needed
    void this.outside();
  }

  async go(view: View, place?: Place) {
    const was = this.view; this.view = view;
    this.plate.classList.remove('flip');
    if (view === 'outside') return this.outside();
    if (view === 'inside') { const n = ++this.run; if (was === 'outside') await this.play(this.m.board, this.m.in, n, 'push'); if (n === this.run) await this.show(this.m.in, 'in', n); return; }
    if (view === 'plan') { const n = ++this.run; this.plate.dataset.move = 'lift'; return this.show(this.deck === 'upper' && this.m.mapU ? this.m.mapU : this.m.map, this.deck === 'upper' && this.m.mapU ? 'mapU' : 'map', n); }
    if (view === 'seat' && place) {
      const n = ++this.run, berth = place.kind === 'berth', pic = (berth && this.m.viewBerth) || this.m.view, ride = berth ? this.m.rideBerth ?? (this.m.viewBerth ? undefined : this.m.ride) : this.m.ride;
      if (!(await this.show(pic, 'view', n))) return;
      this.plate.classList.toggle('flip', place.x > 0); // the window is on the other side
      if (ride) void this.loop(ride, n); else this.plate.dataset.move = 'drive';
    }
  }
  private async outside() {
    const n = ++this.run; this.plate.dataset.move = 'drift';
    if ((await this.show(this.m.out, 'out', n)) && this.m.idle) void this.loop(this.m.idle, n);
  }
  setDeck(d: Deck) { this.deck = d; void this.go('plan'); }
  setSound(on: boolean) { this.sound = on; this.film.muted = !on; }
  async depart() {
    this.view = 'outside'; const n = ++this.run; this.plate.classList.remove('flip');
    if (!(await this.show(this.m.out, 'out', n))) return;
    await this.play(this.m.leave, this.m.out, n, 'push');
  }

  /** Cross-fades to a still and lays its seats on top. False if something newer took over. */
  private async show(src: string, shot: string, n: number) {
    if (this.still.src !== src) { const pre = new Image(); pre.src = src; this.host.classList.add('loading'); try { await pre.decode(); } catch { /* the error handler reports it */ } this.host.classList.remove('loading'); if (n !== this.run) return false; }
    if (this.shot && this.shot !== shot && !calm) { this.plate.classList.add('cut'); await new Promise((r) => setTimeout(r, 240)); if (n !== this.run) return false; }
    this.film.pause(); this.film.classList.remove('on'); this.still.src = src; this.shot = shot; this.host.dataset.shot = shot;
    if (shot !== 'out' && shot !== 'map' && shot !== 'mapU' && shot !== 'view') delete this.plate.dataset.move;
    this.draw(); this.plate.classList.remove('cut');
    const sc = this.plate.parentElement!; sc.scrollLeft = shot.startsWith('map') ? 0 : (sc.scrollWidth - sc.clientWidth) / 2;
    return true;
  }
  private clear() { this.tint.innerHTML = this.line.innerHTML = ''; }
  /** Plays a film once, or a short camera push when there is no film. */
  private async play(src: string | undefined, _end: string, n: number, move: string) {
    this.clear();
    if (src && !calm) {
      const v = this.film; v.loop = false; v.src = src; v.muted = !this.sound; v.currentTime = 0;
      try { await v.play(); } catch { return; }
      if (n !== this.run) return; v.classList.add('on');
      await new Promise<void>((r) => { v.onended = v.onerror = () => r(); const t = setInterval(() => { if (n !== this.run) { clearInterval(t); r(); } if (v.ended) clearInterval(t); }, 100); });
      if (n === this.run) this.shot = 'in';
    } else if (!calm) { this.plate.dataset.move = move; await new Promise((r) => setTimeout(r, 1500)); }
  }
  private async loop(src: string, n: number) {
    if (calm) return;
    const v = this.film; v.loop = true; v.src = src; v.muted = !this.sound;
    try { await v.play(); } catch { return; }
    if (n === this.run) v.classList.add('on'); else if (v.src === src) v.pause();
  }

  refresh(selected: Place[], _hover: Place | null) { this.chosen = selected; this.draw(); }
  private draw() {
    const set = spots[this.coach.id]?.[this.shot]; if (!set) { this.clear(); return; }
    const state = (p: Place) => (this.chosen.includes(p) ? 'mine' : p.status);
    const list = this.coach.places.filter((p) => set[p.id]);
    this.tint.innerHTML = list.filter((p) => state(p) !== 'free').map((p) => `<path class="${state(p)}" d="${set[p.id].d}"/>`).join('');
    this.line.innerHTML = [...list].reverse().map((p) => { const s = set[p.id], r = this.shot === 'in' && s.w < 72; return `<g data-spot="${p.id}" class="spot ${state(p)}"><path d="${s.d}"/>${r ? '' : `<text x="${s.x}" y="${s.y}">${esc(p.label)}</text>`}</g>`; }).join('');
  }
}
