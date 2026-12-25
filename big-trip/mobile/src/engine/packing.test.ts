import { expect, it } from 'vitest';
import { GROUPS, gearFor } from './packing';

it('starts with the basics and grows with the route', () => {
  const base = gearFor([]), more = gearFor(['koh-tao', 'karakol']);
  expect(base.some((g) => g.id === 'passport')).toBe(true);
  expect(more.length).toBeGreaterThan(base.length);
  expect(more.some((g) => g.when === 'beach')).toBe(true);
  expect(more.some((g) => g.when === 'cold')).toBe(true);
  expect(more.every((g) => GROUPS[g.group])).toBe(true);
});
