// Packing list helpers: what to suggest for this route, weights per bag, what's still missing.
import type { AppState, GearBag, GearItem, Plan } from '../types';
import { DEST } from '../data';
import { GEAR, type GearTag } from '../data/gear';

// Countries / places where at least part of a typical route is cold or high.
const COLD = new Set(['nepal', 'bhutan', 'mongolia', 'kyrgyzstan', 'tajikistan', 'kazakhstan', 'uzbekistan', 'turkmenistan', 'new-zealand', 'china', 'japan', 'south-korea', 'pakistan']);

/** Which kinds of gear this route needs, with the reason for each. */
export function routeTags(plan: Plan | null, activities: AppState['activities'] = {}): Partial<Record<GearTag, string>> {
  const out: Partial<Record<GearTag, string>> = {};
  for (const st of plan?.stops ?? []) {
    const d = DEST[st.id]; if (!d) continue;
    if (d.kind === 'trek' && !out.trek) out.trek = d.he;
    if ((d.kind === 'island' || d.kind === 'beach') && !out.beach) out.beach = d.he;
    if (COLD.has(d.country) && !out.cold) out.cold = DEST[d.country]?.he ?? d.he;
    for (const a of d.activities.filter((x) => (activities[d.id] ?? []).includes(x.id))) {
      if (a.tags.includes('trekking') && a.days >= 2 && !out.trek) out.trek = a.he;
      if (a.tags.includes('diving') && !out.dive) out.dive = a.he;
      if (a.tags.includes('motorbike') && !out.moto) out.moto = a.he;
    }
  }
  return out;
}

export function fromTemplate(tags: GearTag[], existing: GearItem[], id: () => string): GearItem[] {
  const have = new Set(existing.map((g) => g.tpl).filter(Boolean));
  return GEAR.filter((t) => (t.tag === 'base' || tags.includes(t.tag)) && !have.has(t.id))
    .map((t) => ({ id: id(), name: t.name, cat: t.cat, bag: t.bag, rec: t.rec, qty: t.rec, grams: t.grams, have: false, packed: false, note: t.note, tpl: t.id }));
}

export interface GearTotals { items: number; packed: number; toBuy: number; kg: Record<GearBag, number> }
export function totals(g: GearItem[]): GearTotals {
  const kg: Record<GearBag, number> = { big: 0, day: 0, body: 0 };
  for (const x of g) kg[x.bag] += ((x.grams ?? 0) * x.qty) / 1000;
  return { items: g.length, packed: g.filter((x) => x.packed).length, toBuy: g.filter((x) => !x.have).length, kg };
}
