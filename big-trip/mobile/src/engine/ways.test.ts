import { describe, expect, it } from 'vitest';
import { place } from './catalog';
import { formatPrice, formatRange, ways, pick } from './ways';
import fixture from './ways.fixture.json';

type Row = { m: string; t: number[] | null; p: number[] | null; best: boolean; only: boolean; fast: boolean; low: boolean; air?: string[] };

describe('ways between places', () => {
  it('recommends the plane over more than half a day on the road, unless sleeping on the way was asked for', () => {
    const [a, b] = [place('ho-chi-minh-city')!, place('hoi-an')!];
    expect(pick(ways(a, b))!.mode).toBe('fly');
    expect(pick(ways(a, b, { leg: 3 }))!.mode).not.toBe('fly');
  });
  it('gives the same answers as the approved prototype on every known leg', () => {
    const wrong: string[] = [];
    let checked = 0;
    for (const [key, rows] of Object.entries(fixture as unknown as Record<string, Row[]>)) {
      const [a, b] = key.split('~').map(place);
      if (!a || !b) continue;
      // Given a driving time from Mapbox on 30.12.2026, where the prototype had none.
      if (key === 'jeti-oguz~karakol' || key === 'issyk-kul-south-shore~jeti-oguz') continue;
      // Prices found again on 1.1.2027. What is recommended must still be the same, but for Chiang Rai: the bus costs more now, so the plane wins. Bangkok to Siem Reap has its own test: the border is shut.
      if (key === 'bangkok~siem-reap') continue;
      if (['bangkok~chiang-rai', 'bangkok~chiang-mai', 'chiang-mai~pai'].includes(key)) {
        expect(pick(ways(a, b))!.mode).toBe(key === 'bangkok~chiang-rai' ? 'fly' : rows.find((r) => r.best || r.only)!.m);
        continue;
      }
      checked++;
      const got = ways(a, b).map((w) => ({
        m: w.mode, t: w.time?.map(Math.round) ?? null, p: w.price?.map(Math.round) ?? null,
        best: !!w.best, only: !!w.only, fast: !!w.fastest, low: !!w.cheapest, ...(w.airports ? { air: w.airports } : {}),
      }));
      const norm = (l: Row[]) => JSON.stringify(l.map((r) => ({ m: r.m, t: r.t ?? null, p: r.p ?? null, best: r.best, only: r.only, fast: r.fast, low: r.low, ...(r.air ? { air: r.air } : {}) })));
      // Decided after the prototype: over 12 hours on the road, when there is a plane with a time, the plane is recommended.
      const best = rows.find((r) => r.best || r.only), plane = rows.find((r) => r.m === 'fly' && r.t);
      const want = best && plane && best !== plane && (best.t![0] + best.t![1]) / 2 > 720 ? rows.map((r) => ({ ...r, best: r === plane, only: false })) : rows;
      const order = (l: Row[]) => [...l].sort((x, y) => x.m.localeCompare(y.m));
      if (norm(order(got as Row[])) !== norm(order(want))) wrong.push(key);
    }
    expect(checked).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  });

  it('never invents a price or a time', () => {
    const l = ways(place('nakasendo-kiso')!, place('kamikochi')!);
    expect(l.every((w) => w.price === null)).toBe(true);
  });

  it('has a source for every price', () => {
    for (const key of Object.keys(fixture)) {
      const [a, b] = key.split('~').map(place);
      if (!a || !b) continue;
      for (const w of ways(a, b)) if (w.price) expect(w.url || w.flight, `${key} ${w.mode}`).toBeTruthy();
    }
  });

  it('returns nothing for the same place', () => {
    const p = place('tokyo')!;
    expect(ways(p, p)).toEqual([]);
  });

  it('writes time and money in Hebrew', () => {
    expect(formatRange([60, 60])).toBe('שעה');
    expect(formatRange([120, 180])).toBe('שעתיים עד 3 שעות');
    expect(formatRange([240, 300])).toBe('4 עד 5 שעות');
    expect(formatPrice([53, 53])).toBe('55\u00a0₪');
    expect(formatPrice([1234, 1290])).toBe('1,230 עד 1,290\u00a0₪');
  });
});

describe('a land border that is shut', () => {
  it('only flies between Thailand and Cambodia', () => {
    for (const [a, b] of [['bangkok', 'siem-reap'], ['siem-reap', 'bangkok'], ['koh-chang', 'phnom-penh']]) {
      const l = ways(place(a)!, place(b)!);
      expect(l.length).toBeGreaterThan(0);
      expect(l.every((w) => w.mode === 'fly' && w.note?.includes('סגור'))).toBe(true);
    }
  });
  it('still drives from Cambodia to Vietnam', () => expect(ways(place('koh-rong')!, place('ho-chi-minh-city')!).some((w) => w.mode === 'bus')).toBe(true));
});
describe('a way with a time and no price', () => {
  it('is still the one shown', () => {
    const w = pick(ways(place('auckland')!, place('rotorua')!));
    expect(w?.time).not.toBeNull();
    expect(w?.price).toBeNull();
    expect(w?.checked).toBe('2026-12-30');
  });
});
