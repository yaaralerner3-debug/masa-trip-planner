import { describe, expect, it } from 'vitest';
import { distance } from './geo';
import { places } from './catalog';
import { closest, linkOf, savedSpots, SPOTS } from './spots';

describe('points on the map', () => {
  it('every point has a name, a kind, a place and a position near that place', () => {
    expect(new Set(SPOTS.map((s) => s.id)).size).toBe(SPOTS.length);
    for (const s of SPOTS) {
      expect(s.name.length, s.id).toBeGreaterThan(1);
      expect(s.text, s.id).toBeTruthy();
      if (s.kind !== 'sight' || /^x\d+$/.test(s.id)) expect(distance(s.at, s.place!.at), s.id).toBeLessThan(35);
    }
  });
  it('holds hotels, food, shopping and attractions in the big cities', () => {
    for (const id of ['bangkok', 'hanoi', 'tokyo', 'chiang-mai']) for (const k of ['stay', 'food', 'shop', 'sight']) expect(SPOTS.some((s) => s.place?.id === id && s.kind === k), `${id} ${k}`).toBe(true);
  });
  it('a hotel on the map is a hotel from the page, with its dates', () => {
    const s = SPOTS.find((x) => x.kind === 'stay' && x.link?.url.includes('booking.com'))!;
    expect(places.find((p) => p.id === s.place!.id)!.stays.some((x) => x.name === s.name)).toBe(true);
    expect(linkOf(s, { from: '2027-03-10', to: '2027-03-12' })!.url).toContain('checkin=2027-03-10');
  });
  it('the closest ones come first', () => {
    const l = closest([13.7563, 100.5018], 'stay');
    expect(l.length).toBeGreaterThan(2);
    expect(l.map((x) => x.km)).toEqual(l.map((x) => x.km).sort((a, b) => a - b));
    expect(closest([0, 0], 'stay')).toEqual([]);
  });
  it('saved places without a position are left out', () => {
    expect(savedSpots([{ id: 'a', name: 'A', type: 'cafe', country: 'IT' }, { id: 'b', name: 'B', type: 'cafe', country: 'IT', at: [41.9, 12.5] }]).map((s) => s.name)).toEqual(['B']);
  });
});
