import type { Choice } from '../types';
import type { Store } from '../store';
import { ALL, DEST, KIND_HE } from '../data';
import { MapSwitch } from './MapSwitch';
import { MapLegend } from './RoutePlanner';
import type { Plan } from '../types';
import { friendsChoices } from '../services/share';

const GROUPS: [Choice, string][] = [['must', 'יעדי חובה'], ['like', 'נבחרו'], ['maybe', 'בהתלבטות'], ['nope', 'נדחו']];

export function Picks({ store, plan, onOpen }: { store: Store; plan: Plan | null; onOpen: (id: string) => void }) {
  const { s, choose, clearChoice } = store;
  return (
    <div className="route">
      <div className="route-main">
        {GROUPS.map(([c, title]) => {
          const items = ALL.filter((d) => s.choices[d.id] === c);
          return (
            <section key={c}>
              <h2 className={`h-${c}`}>{title} ({items.length})</h2>
              {!items.length ? <p className="muted">אין עדיין.</p> : (
                <ul className="pick-list">
                  {items.map((d) => (
                    <li key={d.id}>
                      <button className="linkish name" onClick={() => onOpen(d.id)}>{d.he}</button>
                      <small>{KIND_HE[d.kind]}{d.kind !== 'country' ? ` · ${DEST[d.country]?.he}` : ''}
                        {friendsChoices(s, d.id).map((f) => <span key={f.name} className={`chip c-${f.choice}`}>{f.name}: {{ like: 'כן', must: 'חובה', maybe: 'אולי', nope: 'לא' }[f.choice]}</span>)}</small>
                      <select id={`pick-${d.id}`} aria-label={`שינוי הבחירה עבור ${d.he}`} value={c} onChange={(e) => e.target.value === 'none' ? clearChoice(d.id) : choose(d.id, e.target.value as Choice)}>
                        <option value="must">חובה</option><option value="like">כן</option><option value="maybe">אולי</option><option value="nope">לא</option><option value="none">ביטול הדירוג</option>
                      </select>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <aside className="route-map">
        <MapSwitch s={s} plan={plan} onOpen={onOpen} onLegLock={() => {}} showAll />
        <MapLegend />
        <p className="fine">במפה הזו מוצגים גם כל היעדים שעוד לא דורגו (נקודות אפורות קטנות) — לחצו על נקודה כדי לגלות ולדרג אותה.</p>
      </aside>
    </div>
  );
}
