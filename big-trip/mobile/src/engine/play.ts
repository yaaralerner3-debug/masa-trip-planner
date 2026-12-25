import packing from '../data/packing.json';
import { place } from './catalog';

export type Address = 'f' | 'm';
export type PlayCard = { text: string; safety?: string };
type Dare = { text: string; where: string; countries?: string[]; safety?: string };

/** Turns "את/ה מרגיש/ה" into the right words for the person. */
export function address(text: string, how: Address): string {
  return text.replaceAll('בן/בת', how === 'f' ? 'בת' : 'בן').replaceAll('/לו', '').replaceAll('הסבר/י', how === 'f' ? 'הסבירי' : 'הסבר').replace(/([א-ת]+)\/([התי])(?![א-ת])/g, (_, word: string, end: string) => {
    if (word.endsWith('את') && end === 'ה') return how === 'f' ? word : `${word.slice(0, -1)}תה`;
    if (how === 'm') return word;
    return end === 'י' ? `${word.replace(/ה$/, '')}י` : word + end;
  });
}
export function cards(kind: 'truth' | 'dare', how: Address, here?: string): PlayCard[] {
  const p = here ? place(here) : undefined;
  const fill = (s: string) => address(s.replaceAll('{place}', p?.name ?? 'המקום שבו אתם').replaceAll('ב{lang}', 'בשפה המקומית').replaceAll('{lang}', 'השפה המקומית'), how);
  if (kind === 'truth') return packing.truth.map((t) => ({ text: fill(t) }));
  return (packing.dare as Dare[]).filter((d) => (!d.countries || (p && d.countries.includes(p.country))) && (p || d.where === 'any')).map((d) => ({ text: fill(d.text), ...(d.safety ? { safety: fill(d.safety) } : {}) }));
}
