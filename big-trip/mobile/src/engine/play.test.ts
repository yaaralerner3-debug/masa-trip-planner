import { describe, expect, it } from 'vitest';
import { address, cards } from './play';

describe('truth or dare', () => {
  it('speaks to the person the way they asked', () => {
    expect(address('מה את/ה עושה', 'f')).toBe('מה את עושה');
    expect(address('מה את/ה עושה', 'm')).toBe('מה אתה עושה');
    expect(address('איך את/ה מרגיש/ה', 'm')).toBe('איך אתה מרגיש');
    expect(address('איך את/ה מרגיש/ה', 'f')).toBe('איך את מרגישה');
  });
  it('leaves no holes or slashes in any card', () => {
    for (const how of ['f', 'm'] as const) for (const kind of ['truth', 'dare'] as const) for (const here of ['tokyo', undefined])
      for (const c of cards(kind, how, here)) expect(`${c.text} ${c.safety ?? ''}`).not.toMatch(/[{}]|[א-ת]\/[א-ת]/);
  });
  it('offers only what fits the country', () => expect(cards('dare', 'f', 'hanoi').length).toBeGreaterThan(cards('dare', 'f').length));
});
