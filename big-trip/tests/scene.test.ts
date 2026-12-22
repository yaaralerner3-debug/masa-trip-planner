import { describe, expect, it } from 'vitest';
import { anchorX, fishFor, sceneSize } from '../src/ui/pond/layout';

describe('pond layout', () => {
  it('matches the reference on an iPhone', () => {
    expect(sceneSize(390, 844)).toEqual({ w: 390, h: 844, scale: 1 });
  });
  it('widens the pond on a computer instead of blowing up the fish', () => {
    const s = sceneSize(1440, 900);
    expect(s.h).toBe(844); expect(s.w).toBeCloseTo(1350.4, 1); expect(s.scale).toBeCloseTo(1.066, 3);
  });
  it('keeps plants on the edge they grow from', () => {
    expect(anchorX(26, 1350)).toBe(26); expect(anchorX(362, 1350)).toBe(1322);
  });
  it('keeps every fish below the title', () => {
    for (const w of [390, 1350]) for (const f of fishFor(w)) expect(f.cy - f.ry).toBeGreaterThan(270);
  });
  it('adds fish only on wide screens, and keeps every path near the pond', () => {
    expect(fishFor(390)).toHaveLength(4); expect(fishFor(1350).length).toBeGreaterThan(4);
    for (const f of fishFor(1350)) { expect(f.cx).toBeGreaterThan(0); expect(f.cx).toBeLessThan(1350); }
  });
});
