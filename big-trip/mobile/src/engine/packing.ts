import packing from '../data/packing.json';
import { place } from './catalog';

const COLD = ['nepal', 'mongolia', 'kyrgyzstan', 'tajikistan', 'kazakhstan', 'new-zealand', 'japan', 'bhutan'];
export const GROUPS = packing.groups as Record<string, string>;
/** What to pack, by the places on the route. */
export function gearFor(ids: string[]) {
  const when = new Set(['base']);
  for (const id of ids) {
    const p = place(id);
    if (!p) continue;
    if (p.kind === 'trek' || p.tags.includes('trekking')) when.add('trek');
    if (p.kind === 'island' || p.kind === 'beach') when.add('beach');
    if (p.tags.includes('diving')) when.add('dive');
    if (p.tags.includes('motorbike')) when.add('moto');
    if (COLD.includes(p.country)) when.add('cold');
  }
  return packing.items.filter((i) => when.has(i.when));
}
