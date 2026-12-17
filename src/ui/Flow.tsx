import type { AppState, Destination, Leg, LegOption, Plan } from '../types';
import { DEST } from '../data';
import { destPoint, homePoint, legOptions, pickOption, VOT, MODE_HE } from '../engine/transport';
import { haversine, hours, money } from '../engine/geo';
import { Duo } from './DuoIcons';

/** How you'd get to `d`: the real leg from the current plan, else from the nearest place you already chose. */
export function arrivalFor(d: Destination, s: AppState, plan: Plan | null): { from: string; opt: LegOption; alts: number } | null {
  if (d.kind === 'country') return null;
  const leg = plan?.legs.find((l) => l.to === d.id);
  if (leg) return { from: leg.from, opt: leg.chosen, alts: leg.alternatives.length };
  const chosen = Object.entries(s.choices).filter(([id, c]) => id !== d.id && (c === 'like' || c === 'must') && DEST[id] && DEST[id].kind !== 'country').map(([id]) => DEST[id]);
  const near = chosen.sort((a, b) => haversine(a.lat, a.lng, d.lat, d.lng) - haversine(b.lat, b.lng, d.lat, d.lng))[0];
  const a = near ? destPoint(near) : homePoint(s.profile);
  const opts = legOptions(a, destPoint(d), s.profile.comfort);
  if (!opts.length) return null;
  return { from: near?.id ?? 'home', opt: pickOption(opts, VOT[s.profile.comfort]), alts: opts.length - 1 };
}

const nm = (id: string) => (id === 'home' ? 'הבית' : DEST[id]?.he ?? id);

/** A flowing strip of the plan's stops inside one country, with the transfers between them. */
export function CountryFlow({ country, plan, onOpen, compact }: { country: string; plan: Plan | null; onOpen: (id: string) => void; compact?: boolean }) {
  if (!plan) return null;
  const idx = plan.stops.map((st, i) => (DEST[st.id]?.country === country ? i : -1)).filter((i) => i >= 0);
  if (idx.length < 2) return null;
  const first = idx[0], last = idx[idx.length - 1];
  const stops = plan.stops.slice(first, last + 1);
  const legAt = (i: number): Leg | undefined => plan.legs.find((l) => l.from === plan.stops[i].id && l.to === plan.stops[i + 1]?.id);
  const days = stops.reduce((a, st) => a + st.days, 0);
  const inner = stops.slice(0, -1).map((_, k) => legAt(first + k)).filter(Boolean) as Leg[];
  const hrs = inner.reduce((a, l) => a + l.chosen.hours, 0);
  const cost = inner.reduce((a, l) => a + l.chosen.price, 0);
  return (
    <section className={`flow${compact ? ' compact' : ''}`} aria-label={`המסלול ב${nm(country)}`}>
      <header className="flow-head">
        <b>המסלול שלך ב{nm(country)}</b>
        <span>{stops.length} יעדים · {days} ימים · {hours(hrs)} מעברים · {money(cost)}</span>
      </header>
      <ol className="flow-track">
        {stops.map((st, k) => {
          const l = k < stops.length - 1 ? legAt(first + k) : undefined;
          return (
            <li key={st.id + k}>
              <button className="flow-stop" onClick={() => onOpen(st.id)}>
                <span className="flow-ic"><Duo name={DEST[st.id]?.kind ?? 'city'} size={22} /></span>
                <b>{nm(st.id)}</b><small>{st.days} ימים</small>
              </button>
              {l && (
                <span className={`flow-leg m-${l.chosen.mode}`} title={`${MODE_HE[l.chosen.mode]} · ${l.chosen.operators.join(', ')}`}>
                  <Duo name={l.chosen.mode} size={18} /><i>{hours(l.chosen.hours)}</i><i>{money(l.chosen.price)}</i>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function TransitFact({ a }: { a: NonNullable<ReturnType<typeof arrivalFor>> }) {
  return (
    <div className="transit">
      <Duo name={a.opt.mode} size={26} />
      <dt>הגעה מ{nm(a.from)}</dt>
      <dd>{MODE_HE[a.opt.mode]} · {hours(a.opt.hours)} · {money(a.opt.price)}{a.alts > 0 ? <small> · עוד {a.alts} אפשרויות</small> : null}</dd>
    </div>
  );
}
