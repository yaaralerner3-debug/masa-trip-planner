import { useMemo } from 'react';
import type { Plan } from '../types';
import { DEST } from '../data';
import { journey, numbered, ENERGY_HE, type Energy } from '../engine/itinerary';
import { MODE_HE } from '../engine/transport';
import { heDate, hours, money } from '../engine/geo';
import { Duo } from './DuoIcons';

const nm = (id: string) => DEST[id]?.he ?? id;

/** "המסלול המוכן": every stop with its nights, a coloured dot per day (estimated energy) and the journey between stops. */
export function Journey({ plan, onOpen }: { plan: Plan; onOpen: (id: string) => void }) {
  const data = useMemo(() => numbered(journey(plan)), [plan]);
  return (
    <section className="journey" aria-label="המסלול המוכן">
      <header className="jr-head">
        <h2>המסלול המוכן שלך</h2>
        <p>{data.total} ימים · {plan.stops.length} תחנות · {plan.flights} טיסות · {hours(plan.travelHours)} בדרכים</p>
        <ul className="jr-legend" aria-label="רמת אנרגיה">
          {(['low', 'mid', 'high'] as Energy[]).map((e) => <li key={e}><i className={`en-dot e-${e}`} />{ENERGY_HE[e]}</li>)}
        </ul>
      </header>
      <ol className="jr-list">
        {data.rows.map((r, i) => (
          <li key={r.stop + i} className="jr-item">
            {r.legIn && (
              <div className={`jr-leg m-${r.legIn.chosen.mode}`}>
                <Duo name={r.legIn.chosen.mode} size={20} />
                <span>{MODE_HE[r.legIn.chosen.mode]} · {hours(r.legIn.chosen.hours)} · {money(r.legIn.chosen.price)}</span>
                <small>{r.legIn.from === 'home' ? 'מהבית' : 'מ' + nm(r.legIn.from)}</small>
              </div>
            )}
            <button type="button" className="jr-stop" onClick={() => onOpen(r.stop)}>
              <span className="jr-n" dir="ltr">{r.days[0].n}{r.days.length > 1 ? '–' + r.days[r.days.length - 1].n : ''}</span>
              <span className="jr-name"><b>{nm(r.stop)}</b><small>{DEST[DEST[r.stop]?.country]?.he} · {heDate(r.arrive)}, {r.nights} {r.nights === 1 ? 'לילה' : 'לילות'}</small></span>
              <span className="jr-dots" aria-label={r.days.map((d) => ENERGY_HE[d.energy]).join(', ')}>
                {r.days.map((d) => <i key={d.n} className={`en-dot e-${d.energy}${d.travel ? ' tr' : ''}`} title={`יום ${d.n}: ${ENERGY_HE[d.energy]}${d.travel ? ' (יום נסיעה)' : ''}`} />)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {data.longestHighRun >= 3 && <p className="warn">יש רצף של {data.longestHighRun} ימים תובעניים. כדאי להוסיף יום מנוחה באמצע.</p>}
      <p className="fine">רמת האנרגיה היא הערכה שלי לפי סוג המקום ומשך הנסיעה, לא נתון מאומת. נקודה עם טבעת היא יום נסיעה. משכי הנסיעות והמחירים הם הערכה של המנוע ולא מחיר אמיתי, ולכן צריך לבדוק לפני הזמנה.</p>
    </section>
  );
}
