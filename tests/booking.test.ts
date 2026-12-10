import { expect, test } from 'vitest';
import { coaches } from '../src/layouts';
import { Booking, HOLD_SECONDS, MAX_SEATS } from '../src/booking';

test('seat plans match the reference pictures', () => {
  const [classic, sleeper, hybrid] = coaches;
  expect(new Booking(classic).left).toBe(36);
  expect(new Booking(sleeper).left).toBe(29);
  expect(new Booking(hybrid).left).toBe(43);
  expect(sleeper.places.map((p) => p.id)).toEqual(expect.arrayContaining(['L-A1', 'L-E4', 'U-F1', 'U-J4']));
  expect(hybrid.places.map((p) => p.id)).toEqual(expect.arrayContaining(['S-A1', 'S-H3', 'U-A4', 'U-E6']));
  for (const c of coaches) {
    expect(new Set(c.places.map((p) => p.id)).size).toBe(c.places.length);
    for (const p of c.places) expect(p.z).toBeLessThan(c.length);
  }
});

test('booking limits, holds and taken seats', () => {
  const b = new Booking(coaches[0]);
  coaches[0].places.slice(0, MAX_SEATS).forEach((p) => expect(b.toggle(p, 0)).toBe('added'));
  expect(b.toggle(coaches[0].places[9], 0)).toBe('full');
  expect(b.total).toBe(MAX_SEATS * 950);
  expect(b.expire(HOLD_SECONDS * 1000 - 1)).toBe(false);
  expect(b.expire(HOLD_SECONDS * 1000)).toBe(true);
  expect(b.selected).toHaveLength(0);
  const p = coaches[0].places[0];
  b.toggle(p, 0); b.confirm();
  expect(b.toggle(p, 0)).toBe('taken');
  p.status = 'free';
  expect(new Booking(coaches[1]).toggle(coaches[1].places.find((x) => x.id === 'L-B1')!)).toBe('taken');
});
