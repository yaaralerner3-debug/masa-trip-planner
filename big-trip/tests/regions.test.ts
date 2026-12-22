import { describe, expect, it } from 'vitest';
import { COUNTRIES, HOME_REGIONS, FAR_REGIONS, REGIONS, countriesByRegion, visibleRegions } from '../src/modules/destinations/regions';

describe('regions', () => {
  it('shows only Asia and Oceania until other continents are asked for', () => {
    expect(visibleRegions(false).map((r) => r.id)).toEqual(HOME_REGIONS);
  });
  it('adds the other continents after the home regions when asked for', () => {
    expect(visibleRegions(true).map((r) => r.id)).toEqual([...HOME_REGIONS, ...FAR_REGIONS]);
  });
  it('groups countries under their own region and never mixes them', () => {
    const groups = countriesByRegion(['east-asia', 'southeast-asia']);
    expect(groups.map((g) => g.region.id)).toEqual(['southeast-asia', 'east-asia']);
    for (const g of groups) expect(g.countries.every((c) => c.region === g.region.id)).toBe(true);
    expect(groups[1].countries.map((c) => c.he)).toContain('יפן');
  });
  it('sorts countries alphabetically in Hebrew inside a region', () => {
    const [g] = countriesByRegion(['southeast-asia']);
    const names = g.countries.map((c) => c.he);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'he')));
  });
  it('has countries in every region and no country twice', () => {
    for (const r of REGIONS) expect(COUNTRIES.some((c) => c.region === r.id)).toBe(true);
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
  });
});
