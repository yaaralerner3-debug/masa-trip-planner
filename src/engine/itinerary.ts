import type { Destination, Leg, Plan } from '../types';
import { DEST } from '../data';

export type Energy = 'low' | 'mid' | 'high';
export const ENERGY_HE: Record<Energy, string> = { low: 'רגוע', mid: 'בינוני', high: 'תובעני' };

export interface DayRow { n: number; date: string; stop: string; energy: Energy; travel: boolean }
export interface StopRow { stop: string; nights: number; arrive: string; leave: string; legIn?: Leg; days: DayRow[]; high: number }

const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Energy of a full day spent at a place. An estimate from the kind of place and its interests, not a measured value. */
export function placeEnergy(d: Destination | undefined, indexInStop: number): Energy {
  if (!d) return 'mid';
  if (d.kind === 'trek') return 'high';
  if (d.kind === 'island' || d.kind === 'beach') return indexInStop === 0 && d.interests?.includes('adventure') ? 'mid' : 'low';
  const heavy = d.interests?.some((i) => i === 'adventure' || i === 'trekking' || i === 'motorbike' || i === 'diving' || i === 'surf');
  const calm = d.interests?.some((i) => i === 'relax' || i === 'spiritual');
  if (heavy && indexInStop % 2 === 0) return 'high';
  if (calm && !heavy) return indexInStop % 3 === 2 ? 'low' : 'mid';
  return indexInStop === 0 ? 'high' : 'mid';
}

/** The day of arrival is tiring in proportion to the journey that precedes it. */
export function travelEnergy(hoursOnTheRoad: number): Energy {
  return hoursOnTheRoad >= 7 ? 'high' : hoursOnTheRoad >= 3.5 ? 'mid' : 'low';
}

/** Day by day view of a plan: which place, how demanding (estimate), and the journey in. */
export function journey(plan: Plan): StopRow[] {
  const all: DayRow[] = []; // every day so far, so the rest-day rule also works across stops
  return plan.stops.map((st, i) => {
    const legIn = plan.legs.find((l) => l.to === st.id && (i === 0 ? true : l.from === plan.stops[i - 1].id));
    const d = DEST[st.id];
    const days: DayRow[] = [];
    for (let k = 0; k < Math.max(1, st.days); k++) {
      const travel = k === 0 && !!legIn;
      let energy: Energy = travel ? travelEnergy(legIn!.chosen.hours) : placeEnergy(d, travel ? 0 : k - (legIn ? 1 : 0));
      // never more than two tiring days in a row: the next one is a rest day
      const prev = all.slice(-2);
      if (energy === 'high' && prev.length === 2 && prev.every((x) => x.energy === 'high')) energy = 'low';
      const row: DayRow = { n: 0, date: addDays(st.arrive, k), stop: st.id, energy, travel };
      days.push(row); all.push(row);
    }
    return { stop: st.id, nights: st.days, arrive: st.arrive, leave: st.leave, legIn, days, high: days.filter((x) => x.energy === 'high').length };
  });
}

/** Flat day numbering across the plan, and runs of consecutive demanding days to warn about. */
export function numbered(rows: StopRow[]): { rows: StopRow[]; total: number; counts: Record<Energy, number>; longestHighRun: number } {
  let n = 0; const counts: Record<Energy, number> = { low: 0, mid: 0, high: 0 }; let run = 0, best = 0;
  for (const r of rows) for (const d of r.days) {
    d.n = ++n; counts[d.energy]++;
    run = d.energy === 'high' ? run + 1 : 0; best = Math.max(best, run);
  }
  return { rows, total: n, counts, longestHighRun: best };
}
