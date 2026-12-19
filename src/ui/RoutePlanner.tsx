import { useState } from 'react';
import type { Plan } from '../types';
import type { Store } from '../store';
import { DEST, KIND_HE, PLACES } from '../data';
import { rankDeck } from '../engine/discover';
import { MODE_HE } from '../engine/transport';
import { heDate, hours, money } from '../engine/geo';
import { MapSwitch } from './MapSwitch';
import { IconLock, IconExt } from './Icons';
import type { Mode } from '../types';
import { Duo } from './DuoIcons';
import { CountryFlow } from './Flow';
import { Journey } from './Journey';
import { FlowMap } from './FlowMap';

export function RoutePlanner({ store, plans, busy, onOpen }: { store: Store; plans: Plan[]; busy: boolean; onOpen: (id: string) => void }) {
  const { s, selectPlan, setLock, setLegLock, choose } = store;
  const [focus, setFocus] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const plan = plans[Math.min(s.selectedPlan, plans.length - 1)] ?? null;
  const hasPicks = Object.values(s.choices).some((c) => c === 'like' || c === 'must');

  const legLock = (key: string, mode: string, price: number) =>
    setLegLock(key, s.legLocks[key] ? null : { mode: mode as Mode, price });

  if (!hasPicks) return (
    <div className="empty-state">
      <h2>עוד אין יעדים במסלול</h2>
      <p>החליקו ימינה על מדינות, ערים, טרקים ואיים בלשונית "גילוי". אחרי כמה בחירות המנוע יבנה כאן לפחות שלוש חלופות מסלול ויסביר כל החלטה.</p>
    </div>
  );

  return (
    <div className="route">
      <div className="route-main">
        <section className="plans">
          <h2>חלופות מסלול {busy && <span className="busy">מחשב מחדש…</span>}</h2>
          <div className="plan-cards">
            {plans.map((p, i) => (
              <button key={p.key} className={`plan-card ${i === s.selectedPlan ? 'on' : ''}`} onClick={() => selectPlan(i)}>
                <b>{p.name}</b>
                <span className="tag">{p.tagline}</span>
                <span className="big">{p.totalDays} ימים · {money(p.cost.total)}</span>
                <span>{p.stops.length} יעדים · עונה {p.seasonScore}% · {p.flights} טיסות</span>
              </button>
            ))}
          </div>
          <Compare plans={plans} days={s.profile.tripDays} budget={s.profile.budget} />
        </section>

        {plan && <>
          {plan.warnings.map((w) => <p key={w} className="warn">{w}</p>)}
          <Journey plan={plan} onOpen={onOpen} />
          <FlowMap plan={plan} onOpen={onOpen} />
          <section>
            <h2>המסלול לפי מדינה</h2>
            {[...new Set(plan.stops.map((st) => DEST[st.id]?.country))].filter(Boolean).map((c) => <CountryFlow key={c} country={c!} plan={plan} onOpen={onOpen} />)}
          </section>
          <section>
            <h2>המסלול "{plan.name}" — יום אחר יום</h2>
            <ol className="timeline">
              {plan.legs.map((l, i) => {
                const st = plan.stops[i];
                const legKey = l.from + '>' + l.to;
                return (
                  <li key={legKey + i}>
                    <button className={`leg m-${l.chosen.mode}`} onClick={() => setFocus(i)} title="הצג במפה">
                      <span className="mode"><Duo name={l.chosen.mode} size={22} />{MODE_HE[l.chosen.mode]}{l.locked && ' · הוזמן'}</span>
                      <span>{l.km.toLocaleString()} ק״מ · {hours(l.chosen.hours)} · {money(l.chosen.price)}</span>
                      <span className="ops">{l.chosen.operators.slice(0, 2).join(', ')}</span>
                      <a href={l.chosen.bookUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>הזמנה <IconExt /></a>
                      <span className="linkish" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); legLock(legKey, l.chosen.mode, l.chosen.price); }}>
                        {l.locked ? 'בטל "הוזמן"' : 'סמן כהוזמן'}
                      </span>
                    </button>
                    {st && (
                      <div className={`stop se-${st.season} ${open === st.id ? 'open' : ''}`}>
                        <div className="stop-head" onClick={() => setOpen(open === st.id ? null : st.id)}>
                          <span className="num">{i + 1}</span>
                          <div>
                            <b>{DEST[st.id].he}</b> <small>{KIND_HE[DEST[st.id].kind]} · {DEST[DEST[st.id].country]?.he}</small>
                            <div className="dates">{heDate(st.arrive)} – {heDate(st.leave)} · {st.days} ימים · {money(st.cost)}
                              {st.locked && <span className="badge"><IconLock /> נעול</span>}
                              <span className={`se-tag se-${st.season}`}>{st.season === 'best' ? 'בעונה' : st.season === 'ok' ? 'עונת מעבר' : 'מחוץ לעונה'}</span>
                            </div>
                            {st.dayTrips.length > 0 && <div className="muted">כולל: {st.dayTrips.map((d) => DEST[d].he).join(', ')}</div>}
                          </div>
                        </div>
                        {open === st.id && (
                          <div className="stop-why">
                            <p><b>למה הוא במסלול:</b> {st.why.join('. ')}.</p>
                            <p><b>למה בתאריכים האלה:</b> {st.whyDates}</p>
                            <p><b>כמה ימים ולמה:</b> {st.whyDays}</p>
                            <div className="row">
                              <button className="pill" onClick={() => onOpen(st.id)}>פרטים ושינוי אטרקציות</button>
                              {s.locks[st.id]
                                ? <button className="pill" onClick={() => setLock(st.id, null)}><IconLock open /> שחרור נעילה</button>
                                : <button className="pill" onClick={() => setLock(st.id, { start: st.arrive, days: st.days })}><IconLock /> נעל תאריכים ({heDate(st.arrive)}, {st.days} ימים)</button>}
                              <button className="pill maybe" onClick={() => choose(st.id, 'maybe')}>העבר להתלבטות</button>
                              <button className="pill nope" onClick={() => choose(st.id, 'nope')}>הסר</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="fine">מחירים וזמני נסיעה הם הערכות לפי מרחק, ממוצעים אזוריים וחיבורים מוכרים. מחיר אמיתי מופיע בקישור ההזמנה של כל קטע.</p>
          </section>

          {plan.totalDays < s.profile.tripDays - 3 && (() => {
            const countries = new Set(plan.stops.map((x) => DEST[x.id].country));
            const sugg = rankDeck(s, PLACES.filter((d) => !s.choices[d.id] && countries.has(d.country) && !plan.stops.some((x) => x.dayTrips.includes(d.id)))).slice(0, 6);
            return sugg.length ? (
              <section>
                <h2>יש לכם {s.profile.tripDays - plan.totalDays} ימים פנויים — הצעות להשלמה</h2>
                <p className="muted">יעדים שעוד לא דירגתם, במדינות שכבר במסלול, מדורגים לפי תחומי העניין והעונה שלכם.</p>
                <div className="kid-list">{sugg.map((d) => <button key={d.id} className="kid" onClick={() => onOpen(d.id)}>{d.he}<small>{KIND_HE[d.kind]} · {DEST[d.country].he}</small></button>)}</div>
              </section>
            ) : null;
          })()}

          {plan.maybes.length > 0 && (
            <section>
              <h2 className="h-maybe">בהתלבטות — מה יעלה להוסיף</h2>
              <ul className="cards-list">
                {plan.maybes.map((m) => (
                  <li key={m.id} className="maybe-item">
                    <b>{DEST[m.id].he}</b>
                    <span>+{m.addDays} ימים · +{money(m.addCost)}{m.after ? ` · הכי משתלם אחרי ${DEST[m.after]?.he}` : ''}{m.date ? ` · הגעה ב-${heDate(m.date)} (${m.season === 'best' ? 'בעונה' : m.season === 'ok' ? 'עונת מעבר' : 'מחוץ לעונה'})` : ''}</span>
                    <div className="row">
                      <button className="pill like" onClick={() => choose(m.id, 'like')}>הוסף למסלול</button>
                      <button className="pill nope" onClick={() => choose(m.id, 'nope')}>וותר</button>
                      <button className="linkish" onClick={() => onOpen(m.id)}>פרטים</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {plan.excluded.length > 0 && (
            <section>
              <h2>יעדים שבחרת ולא נכנסו לחלופה הזו</h2>
              <ul className="cards-list">
                {plan.excluded.map((x) => (
                  <li key={x.id} className="excl-item">
                    <b>{DEST[x.id].he}</b>
                    {x.reasons.map((r) => <p key={r}>{r}</p>)}
                    <p><b>מה יידרש כדי להוסיף:</b> {x.needs.join(' · ')}</p>
                    <div className="row">
                      <button className="pill must" onClick={() => choose(x.id, 'must')}>סמן כחובה</button>
                      <button className="linkish" onClick={() => onOpen(x.id)}>פרטים</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>}
      </div>
      <aside className="route-map">
        <MapSwitch s={s} plan={plan} onOpen={onOpen} onLegLock={legLock} focusLeg={focus} />
        <MapLegend />
      </aside>
    </div>
  );
}

export function MapLegend() {
  return (
    <p className="map-legend">
      <i style={{ background: '#2f6fdf' }} /> במסלול <i style={{ background: '#7a4ddb' }} /> חובה <i style={{ background: '#f08c1a' }} /> בהתלבטות
      <i style={{ background: '#8b8f98' }} /> לא שובץ <i style={{ background: '#d62976', borderRadius: 4 }} /> סרטון · קו רציף = יבשה/ים, מקווקו = טיסה · לחצו על קו לפרטים
    </p>
  );
}

function Compare({ plans, days, budget }: { plans: Plan[]; days: number; budget: number }) {
  if (!plans.length) return null;
  const maxCost = Math.max(budget, ...plans.map((p) => p.cost.total));
  const maxDays = Math.max(days, ...plans.map((p) => p.totalDays));
  const maxHours = Math.max(...plans.map((p) => p.travelHours), 1);
  const rows: { label: string; val: (p: Plan) => number; fmt: (n: number) => string; max: number; limit?: number }[] = [
    { label: 'עלות כוללת', val: (p) => p.cost.total, fmt: money, max: maxCost, limit: budget },
    { label: 'ימים', val: (p) => p.totalDays, fmt: (n) => `${n}`, max: maxDays, limit: days },
    { label: 'שעות בדרכים', val: (p) => p.travelHours, fmt: (n) => `${n}`, max: maxHours },
    { label: 'ימים בעונה', val: (p) => p.seasonScore, fmt: (n) => `${n}%`, max: 100 },
    { label: 'יעדים', val: (p) => p.stops.length, fmt: (n) => `${n}`, max: Math.max(...plans.map((p) => p.stops.length), 1) },
  ];
  return (
    <div className="compare">
      {rows.map((r) => (
        <div key={r.label} className="cmp-row">
          <span className="cmp-l">{r.label}</span>
          <div className="cmp-bars">
            {plans.map((p) => (
              <div key={p.key} className="cmp-bar" title={p.name}>
                <span className="cmp-n">{p.name}</span>
                <span className="track"><span className={`fill ${r.limit && r.val(p) > r.limit ? 'over' : ''}`} style={{ width: `${(r.val(p) / r.max) * 100}%` }} /></span>
                <span className="cmp-v">{r.fmt(r.val(p))}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="fine">תקציב {money(budget)} · {days} ימים. פס אדום = חריגה. התחבורה כוללת טיסות מ/אל הבית.</p>
    </div>
  );
}
