import type { Coach, Place } from './layouts';

export const MAX_SEATS = 4;
export const HOLD_SECONDS = 10 * 60;

/** Booking rules, kept free of 3D and DOM so the server can reuse and test them. */
export class Booking {
  selected: Place[] = [];
  holdUntil = 0;
  constructor(public coach: Coach) {}

  toggle(p: Place, now = Date.now()): 'added' | 'removed' | 'taken' | 'full' {
    if (this.selected.includes(p)) {
      this.selected = this.selected.filter((s) => s !== p);
      if (!this.selected.length) this.holdUntil = 0;
      return 'removed';
    }
    if (p.status !== 'free') return 'taken';
    if (this.selected.length >= MAX_SEATS) return 'full';
    if (!this.selected.length) this.holdUntil = now + HOLD_SECONDS * 1000;
    this.selected.push(p);
    return 'added';
  }
  get total() { return this.selected.reduce((s, p) => s + p.price, 0); }
  get left() { return this.coach.places.filter((p) => p.status === 'free').length; }
  secondsLeft(now = Date.now()) { return this.holdUntil ? Math.max(0, Math.ceil((this.holdUntil - now) / 1000)) : 0; }
  /** Releases the seats when the hold runs out. */
  expire(now = Date.now()) {
    if (this.holdUntil && now >= this.holdUntil) { this.selected = []; this.holdUntil = 0; return true; }
    return false;
  }
  confirm() { const s = this.selected; s.forEach((p) => (p.status = 'taken')); this.selected = []; this.holdUntil = 0; return s; }
}

export const taka = (n: number) => '৳' + n.toLocaleString('en-IN');
