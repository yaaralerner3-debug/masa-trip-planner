import { describe, expect, it } from 'vitest';
import { placesOf, places } from './catalog';
import { feed, KINDS, kindsIn, tagsIn } from './feed';

describe('what there is, by kind', () => {
  it('every kind has results, each with its own key', () => {
    for (const [k] of KINDS) { const l = feed(places, k); expect(l.length, k).toBeGreaterThan(10); expect(new Set(l.map((x) => x.key)).size, k).toBe(l.length); }
  });
  it('activities and attractions together are all the sights, once', () => {
    expect(feed(places, 'sights').length + feed(places, 'do').length).toBe(places.reduce((n, p) => n + p.sights.length, 0));
  });
  it('takes turns between places', () => {
    const l = feed(placesOf('thailand'), 'sights').slice(0, 8);
    expect(new Set(l.map((x) => x.place.id)).size).toBe(8);
  });
  it('a tag leaves only what fits it', () => {
    for (const [t, n] of tagsIn(placesOf('japan'), 'sights')) expect(feed(placesOf('japan'), 'sights', t)).toHaveLength(n);
  });
  it('offers only kinds that have something', () => expect(kindsIn([])).toEqual([]));
});
