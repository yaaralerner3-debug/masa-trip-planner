'use client';
import { useEffect, useRef, useState } from 'react';
import { Pond } from '../../ui/pond/Pond';
import { countriesByRegion, isFar, visibleRegions } from '../destinations/regions';
import { EMPTY, INTERESTS, back, canContinue, chooseWhen, monthText, next, nextMonths, parseSaved, setFarContinents, toggleInterest, toggleRegion, whenText, type Answers, type InterestId, type Step } from './answers';

const KEY = 'big-trip-opening-v1';
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const PROGRESS: Record<Step, number> = { start: 0, when: 1, where: 2, interests: 3, done: 4 };

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className="pill" aria-pressed={on} onClick={onClick}>{children}</button>;
}

export function Opening() {
  const [a, setA] = useState<Answers>(EMPTY);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    try { setA(parseSaved(localStorage.getItem(KEY))); } catch { /* storage blocked: start fresh */ }
    setToday(localToday()); setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage blocked */ } }, [a, ready]);
  // Screen readers and keyboards follow to the new question.
  useEffect(() => { if (moved.current) title.current?.focus({ preventScroll: true }); }, [a.step]);

  const go = (n: Answers) => { moved.current = true; setA(n); };
  const ok = ready && canContinue(a, today);

  return (
    <main className="opening">
      <Pond />
      {ready && a.step === 'start' && (
        <section className="hello">
          <div className="hello-title">
            <p>הטיול הגדול</p>
            <h1 ref={title} tabIndex={-1}>יערה וזיו,<br />מתי יוצאים?</h1>
          </div>
          <div className="hello-actions">
            <button type="button" className="btn light" onClick={() => go(chooseWhen(a, 'date'))}>יש לנו תאריך</button>
            <button type="button" className="btn glass" onClick={() => go(chooseWhen(a, 'month'))}>בערך, לפי חודש</button>
            <button type="button" className="btn link" onClick={() => go(chooseWhen(a, 'unknown'))}>עוד לא יודעים</button>
          </div>
        </section>
      )}
      {ready && a.step !== 'start' && (
        <section className="sheet">
          <header>
            <button type="button" className="round" aria-label="חזרה" onClick={() => go(back(a))}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m7.5 4 6 6-6 6" /></svg></button>
            <div className="progress" role="img" aria-label={`שלב ${PROGRESS[a.step]} מתוך 4`}>
              {[1, 2, 3, 4].map((i) => <i key={i} className={i <= PROGRESS[a.step] ? 'on' : ''} />)}
            </div>
          </header>
          <div className="sheet-body" key={a.step}>
            <Question a={a} setA={setA} go={go} today={today} title={title} />
          </div>
          <footer>
            {a.step === 'done'
              ? <button type="button" className="btn quiet" onClick={() => go({ ...a, step: 'start' })}>לשנות תשובות</button>
              : <button type="button" className="btn main" disabled={!ok} onClick={() => go(next(a, today))}>{ok ? 'ממשיכים' : missing(a)}</button>}
          </footer>
        </section>
      )}
    </main>
  );
}

function missing(a: Answers) {
  if (a.step === 'when') return a.when.kind === 'month' ? 'בחרו חודש' : 'בחרו תאריך מהיום והלאה';
  return 'בחרו לפחות אחד';
}

function Question({ a, setA, go, today, title }: { a: Answers; setA: (a: Answers) => void; go: (a: Answers) => void; today: string; title: React.RefObject<HTMLHeadingElement | null> }) {
  const h = (text: string) => <h2 ref={title} tabIndex={-1}>{text}</h2>;

  if (a.step === 'when') {
    const w = a.when;
    return w.kind === 'month' ? (
      <>{h('באיזה חודש בערך?')}<p className="sub">אפשר לשנות בכל רגע</p>
        <div className="pills">{nextMonths(today).map((m) => <Pill key={m} on={w.value === m} onClick={() => setA({ ...a, when: { kind: 'month', value: m } })}>{monthText(m)}</Pill>)}</div></>
    ) : (
      <>{h('באיזה תאריך יוצאים?')}<p className="sub">אפשר לשנות בכל רגע</p>
        <label className="date"><span>תאריך יציאה</span>
          <input id="departure" type="date" min={today} value={w.kind === 'date' ? w.value : ''} onChange={(e) => setA({ ...a, when: { kind: 'date', value: e.target.value } })} /></label></>
    );
  }
  if (a.step === 'where') {
    const regions = visibleRegions(a.farContinents);
    const pills = (far: boolean) => <div className="pills">{regions.filter((r) => isFar(r.id) === far).map((r) => <Pill key={r.id} on={a.regions.includes(r.id)} onClick={() => setA(toggleRegion(a, r.id))}>{r.he}</Pill>)}</div>;
    return (
      <>{h('לאילו חלקים בעולם?')}<p className="sub">אפשר לבטל אזור שלא מתאים</p>
        {pills(false)}
        <label className="switch"><span>להציג גם יבשות אחרות</span>
          <input id="far" type="checkbox" role="switch" checked={a.farContinents} onChange={(e) => setA(setFarContinents(a, e.target.checked))} /></label>
        {a.farContinents && pills(true)}</>
    );
  }
  if (a.step === 'interests') {
    const n = a.interests.length;
    return (
      <>{h('מה מושך אתכם?')}
        <p className="sub" aria-live="polite">{n === 0 ? 'אפשר לבחור כמה שרוצים' : n === 1 ? 'בחרתם דבר אחד' : `בחרתם ${n} דברים`}</p>
        <div className="pills">{(Object.keys(INTERESTS) as InterestId[]).map((id) => <Pill key={id} on={a.interests.includes(id)} onClick={() => setA(toggleInterest(a, id))}>{INTERESTS[id]}</Pill>)}</div></>
    );
  }
  return (
    <>{h('מכאן מתחילים')}
      <p className="sub">{whenText(a.when)}</p>
      <div className="regions">
        {countriesByRegion(a.regions).map(({ region, countries }) => (
          <section key={region.id}><h3>{region.he}</h3><p>{countries.map((c) => c.he).join(' · ')}</p></section>
        ))}
      </div>
      {!a.farContinents && <button type="button" className="text" onClick={() => go({ ...setFarContinents(a, true), step: 'where' })}>להוסיף יבשות אחרות</button>}
      <p className="note">רשימה ראשונית. דרישות כניסה, עונות ומחירים: עוד לא נבדקו.</p></>
  );
}
