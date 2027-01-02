import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countries, places, placesOf, search } from './catalog';
import credits from '../data/credits.json';

describe('information inside the app', () => {
  it('has every place in a known country, with a position and an explanation', () => {
    const ids = new Set(countries.map((c) => c.id));
    for (const p of places) {
      expect(ids.has(p.country), p.id).toBe(true);
      expect(Math.abs(p.at[0]) <= 90 && Math.abs(p.at[1]) <= 180, p.id).toBe(true);
      expect(p.about.length, p.id).toBeGreaterThan(20);
    }
  });
  it('leaves India out', () => expect(countries.some((c) => c.id === 'india')).toBe(false));
  it('has a file and a credit for every picture', () => {
    const list = readFileSync(new URL('../data/photos.ts', import.meta.url), 'utf8');
    const c = credits.photos as Record<string, unknown>;
    for (const p of places) for (const k of [...p.photos, ...p.sights.map((s) => s.photo), ...p.food.map((f) => f.photo)]) {
      if (!k) continue;
      expect(list.includes(`'${k}'`), k).toBe(true);
      expect(existsSync(new URL(`../../assets/photos/${k}.webp`, import.meta.url)), k).toBe(true);
      if (!k.startsWith('j-')) expect(c[k], k).toBeTruthy();
    }
  });
  it('has a source for every quoted number', () => {
    for (const p of places) {
      for (const x of p.sights) if (x.fee?.url) expect(x.fee.url, x.id).toMatch(/^https:/);
      for (const f of p.food) expect(f.url, f.name).toMatch(/^https:/);
      for (const s of p.stays) expect(s.url, s.name).toMatch(/^https:/);
      for (const t of p.trails) expect(t.url, t.name).toMatch(/^https:/);
    }
  });
  it('holds nothing private', () => {
    for (const f of ['countries', 'places', 'ways', 'packing', 'credits'])
      expect(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8')).not.toMatch(/(^|[^א-ת])ו?[לשבמ]?(יערה|זיו)(?![א-ת])|yaara/i);
  });
  it('finds by Hebrew, English and attraction name', () => {
    expect(search('טוקיו')[0].place?.id).toBe('tokyo');
    expect(search('CHIANG')[0].place?.country).toBe('thailand');
    expect(search('יפן')[0].country?.id).toBe('japan');
    expect(search('סנסו').some((r) => r.place?.id === 'tokyo')).toBe(true);
    expect(search('רומנטי').length).toBe(40); expect(search('רומנטי').every((r) => r.sight?.tags.includes('romantic') || r.sight?.name.includes('רומנטי'))).toBe(true);
    expect(search(' ')).toEqual([]);
    expect(search('זזזזז')).toEqual([]);
  });
  it('lists the places of a country', () => expect(placesOf('thailand').length).toBeGreaterThan(10));
});
