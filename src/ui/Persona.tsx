import { useEffect, useRef, useState } from 'react';
import type { Fear, Interest, Persona as P } from '../types';
import type { Store } from '../store';
import { INTEREST_EMOJI, INTEREST_HE } from '../data';
import { FEAR_HE, lovedInterests } from '../engine/persona';
import { Line } from './LineIcons';

type Opt<T> = { v: T; label: string; sub?: string };
type Q =
  | { id: string; kind: 'rate'; title: string; sub: string; items: Interest[] }
  | { id: string; kind: 'scale'; title: string; sub: string; field: 'fitness'; ends: [string, string] }
  | { id: string; kind: 'one'; title: string; sub: string; field: 'swim' | 'social' | 'maxLeg' | 'surf' | 'moto'; opts: Opt<string | number>[] }
  | { id: string; kind: 'many'; title: string; sub: string; field: 'licenses' | 'fears'; opts: Opt<string>[]; none: string };

const RATE_HE = ['בכלל לא', 'קצת', 'בסדר', 'כן', 'מאוד', 'חייב/ת!'];

/** The questions, in order. Follow-ups appear only when the answer before them calls for it. */
function questions(p: P): Q[] {
  const qs: Q[] = [
    { id: 'r-nature', kind: 'rate', title: 'טבע ושטח', sub: 'כמה זה בשבילכם? 0 = בכלל לא, 5 = חייב', items: ['nature', 'trekking', 'wildlife'] },
    { id: 'r-sea', kind: 'rate', title: 'ים', sub: 'חופים, מתחת למים ועל הגלים', items: ['beach', 'diving', 'surf'] },
  ];
  if ((p.ratings.surf ?? 0) >= 3) qs.push({ id: 'surf', kind: 'one', title: 'גלשתם פעם?', sub: 'כדי לדעת איפה יש שיעורים שמתאימים לכם', field: 'surf', opts: [
    { v: 'never', label: 'אף פעם', sub: 'רוצים ללמוד' }, { v: 'tried', label: 'ניסיתי כמה פעמים' }, { v: 'surfer', label: 'גולש/ת', sub: 'עומד/ת על הגל' }] });
  qs.push({ id: 'r-energy', kind: 'rate', title: 'אדרנלין', sub: 'כמה אקשן אתם מחפשים', items: ['adventure', 'motorbike', 'party'] });
  if ((p.ratings.motorbike ?? 0) >= 3) qs.push({ id: 'moto', kind: 'one', title: 'ואיך עם אופנוע?', sub: 'יש מסלולים שרוכבים לבד ויש כאלה שרוכבים מאחורי נהג מקומי', field: 'moto', opts: [
    { v: 'ride', label: 'רוכב/ת בעצמי' }, { v: 'passenger', label: 'מעדיף/ה מאחורי נהג' }, { v: 'no', label: 'רק לראות מהצד' }] });
  qs.push(
    { id: 'r-culture', kind: 'rate', title: 'תרבות', sub: 'מקדשים, שווקים וסיפורים של מקומות', items: ['culture', 'history', 'spiritual'] },
    { id: 'r-taste', kind: 'rate', title: 'ללמוד ולטעום', sub: 'אוכל רחוב, בישול וקורסים', items: ['food', 'cooking', 'courses'] },
    { id: 'r-pace', kind: 'rate', title: 'הקצב', sub: 'עיר גדולה, ערסל, או משהו שלא עשיתם אף פעם', items: ['relax', 'city', 'unique'] },
    { id: 'fitness', kind: 'scale', title: 'איך הכושר?', sub: 'בשביל טרקים ועליות, בלי שיפוטיות', field: 'fitness', ends: ['ספה', 'מרתון'] },
    { id: 'swim', kind: 'one', title: 'ובמים?', sub: 'משפיע על שנורקל, צלילה וסירות', field: 'swim', opts: [
      { v: 'no', label: 'לא שוחה/ה' }, { v: 'basic', label: 'שוחה, לא רחוק' }, { v: 'strong', label: 'שוחה טוב' }] },
    { id: 'licenses', kind: 'many', title: 'יש לכם רישיון…', sub: 'אפשר לבחור כמה', field: 'licenses', none: 'אף אחד', opts: [
      { v: 'car', label: 'רכב' }, { v: 'moto', label: 'אופנוע' }, { v: 'dive', label: 'צלילה', sub: 'Open Water ומעלה' }] },
    { id: 'fears', kind: 'many', title: 'ממה עדיף להימנע?', sub: 'נתחשב בזה בהמלצות. אפשר לבחור כמה', field: 'fears', none: 'שום דבר', opts:
      (Object.keys(FEAR_HE) as Fear[]).map((f) => ({ v: f, label: FEAR_HE[f] })) },
    { id: 'social', kind: 'one', title: 'בערב אתם…', sub: 'כדי לדעת אם לחפש שקט או אנשים', field: 'social', opts: [
      { v: 'quiet', label: 'ספר ושקט' }, { v: 'mix', label: 'קצת מזה וקצת מזה' }, { v: 'party', label: 'איפה המסיבה?' }] },
    { id: 'maxLeg', kind: 'one', title: 'כמה שעות ברצף באוטובוס זה עוד בסדר?', sub: 'מעבר אחד, בלי עצירה ללילה', field: 'maxLeg', opts: [
      { v: 4, label: 'עד 4 שעות' }, { v: 8, label: 'עד 8 שעות' }, { v: 12, label: 'עד 12 שעות' }, { v: 24, label: 'לילה שלם, אין בעיה' }] },
  );
  return qs;
}

/** What was answered, in words, for the summary list. Empty string = not answered. */
function answerText(q: Q, p: P): string {
  if (q.kind === 'rate') return q.items.filter((i) => typeof p.ratings[i] === 'number').map((i) => `${INTEREST_EMOJI[i]} ${INTEREST_HE[i]} ${p.ratings[i]}`).join(' · ');
  if (q.kind === 'scale') return typeof p[q.field] === 'number' ? `${p[q.field]} מתוך 5` : '';
  if (q.kind === 'one') return q.opts.find((o) => o.v === p[q.field])?.label ?? '';
  const cur = p[q.field] as string[] | undefined;
  if (!Array.isArray(cur)) return '';
  return cur.length ? q.opts.filter((o) => cur.includes(o.v)).map((o) => o.label).join(', ') : q.none;
}

const answered = (q: Q, p: P) =>
  q.kind === 'rate' ? q.items.some((i) => typeof p.ratings[i] === 'number')
  : q.kind === 'many' ? Array.isArray(p[q.field]) : p[q.field] !== undefined;

export function PersonaQuiz({ store, onExit }: { store: Store; onExit: () => void }) {
  const { s, setPersona, setProfile } = store;
  const p: P = { ratings: {}, step: 0, skipped: [], done: false, ...s.persona };
  const qs = questions(p);
  const step = Math.min(p.step, qs.length);
  const q = qs[step];
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [step]);

  // Editing one answer from the summary: "save" goes back to the summary, not to the next question.
  const [editing, setEditing] = useState(false);
  const go = (n: number) => setPersona({ step: Math.max(0, n) });
  const finish = () => {
    const add = lovedInterests(p).filter((i) => !s.profile.interests.includes(i));
    if (add.length) setProfile({ interests: [...s.profile.interests, ...add] });
    setEditing(false);
    setPersona({ step: qs.length, done: true, skipped: p.skipped.filter((id) => qs.some((x) => x.id === id && !answered(x, p))) });
  };
  const next = () => (!editing && step + 1 < qs.length ? go(step + 1) : finish());
  const skip = () => { setPersona({ skipped: [...new Set([...p.skipped, q.id])] }); next(); };

  if (!q) {
    const loved = lovedInterests(p);
    return (
      <section className="h2 pq">
        <div className="h2-card pq-done">
          <span className="pq-flower" aria-hidden="true">🌼</span>
          <h1 ref={head} tabIndex={-1}>תודה! עכשיו ההמלצות מכירות אתכם</h1>
          <p>ההמלצות, סדר המדינות והמקומות מסתדרים לפי מה שעניתם. בכל מקום תראו הערה אישית אם משהו לא מתאים, כמו מים או טרק קשה.</p>
          {loved.length > 0 && <><b>מה שהכי מושך אתכם</b>
            <ul className="pq-tags">{loved.map((i) => <li key={i}>{INTEREST_EMOJI[i]} {INTEREST_HE[i]}</li>)}</ul>
            <small>נוסף לתחומי העניין שלכם. מה שהיה שם קודם נשאר.</small></>}
          <div className="pq-act">
            <button type="button" className="pq-main" onClick={onExit}>לבחור מדינות</button>
          </div>
        </div>
        <div className="pq-sec"><h2>התשובות שלי</h2><small>נשמרות בטלפון הזה</small></div>
        <ul className="h2-card pq-answers">
          {qs.map((x, k) => { const a = answerText(x, p); return (
            <li key={x.id}>
              <button type="button" onClick={() => { setEditing(true); go(k); }} aria-label={`${x.title}: ${a || 'לא נענה'}. עריכה`}>
                <span className="h2-st"><b>{x.title}</b><small className={a ? '' : 'pq-empty'}>{a || 'דילגתם · לענות עכשיו'}</small></span>
                <span className="pq-edit">עריכה</span>
              </button>
            </li>
          ); })}
        </ul>
        <p className="pq-fine">כדי לא לאבד אותן כשמחליפים טלפון: בפרופיל, "גיבוי לקובץ" שומר עם כל הנתונים, כולל התשובות.</p>
      </section>
    );
  }

  const ok = answered(q, p);
  return (
    <section className="h2 pq">
      <div className="pq-top">
        <button type="button" className="pq-x" onClick={onExit} aria-label="יציאה. ההתקדמות נשמרת"><Line name="close" size={20} /></button>
        <div className="pq-prog" role="progressbar" aria-valuemin={1} aria-valuemax={qs.length} aria-valuenow={step + 1} aria-label={`שאלה ${step + 1} מתוך ${qs.length}`}>
          <i style={{ transform: `scaleX(${(step + 1) / qs.length})` }} />
        </div>
        <small>{step + 1}/{qs.length}</small>
      </div>
      {step === 0 && !p.at && <p className="pq-hi">אני רוצה להכיר אתכם יותר טוב 🌼<br /><small>כמה שאלות קצרות. כל תשובה נשמרת מיד, ואפשר לדלג.</small></p>}

      <div className="h2-card pq-q" key={q.id}>
        <h1 ref={head} tabIndex={-1}>{q.title}</h1>
        <p className="pq-sub">{q.sub}</p>

        {q.kind === 'rate' && q.items.map((it) => (
          <fieldset key={it} className="pq-rate">
            <legend>{INTEREST_EMOJI[it]} {INTEREST_HE[it]}{typeof p.ratings[it] === 'number' && <small> · {RATE_HE[p.ratings[it]!]}</small>}</legend>
            <div className="pq-dots">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={p.ratings[it] === n} aria-label={`${INTEREST_HE[it]}: ${n}, ${RATE_HE[n]}`}
                  className={p.ratings[it] === n ? 'on' : ''} onClick={() => setPersona({ ratings: { ...p.ratings, [it]: n } })}>{n}</button>
              ))}
            </div>
          </fieldset>
        ))}

        {q.kind === 'scale' && (
          <div className="pq-rate">
            <div className="pq-dots">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-pressed={p[q.field] === n} className={p[q.field] === n ? 'on' : ''}
                  aria-label={`${n} מתוך 5`} onClick={() => setPersona({ [q.field]: n })}>{n}</button>
              ))}
            </div>
            <div className="pq-ends"><span>{q.ends[0]}</span><span>{q.ends[1]}</span></div>
          </div>
        )}

        {q.kind === 'one' && (
          <div className="pq-opts">
            {q.opts.map((o) => (
              <button key={String(o.v)} type="button" aria-pressed={p[q.field] === o.v} className={p[q.field] === o.v ? 'on' : ''}
                onClick={() => setPersona({ [q.field]: o.v } as Partial<P>)}>
                <b>{o.label}</b>{o.sub && <small>{o.sub}</small>}{p[q.field] === o.v && <Line name="check" size={18} />}
              </button>
            ))}
          </div>
        )}

        {q.kind === 'many' && (() => {
          const cur = (p[q.field] ?? []) as string[];
          const toggle = (v: string) => setPersona({ [q.field]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] } as Partial<P>);
          const none = Array.isArray(p[q.field]) && cur.length === 0;
          return (
            <div className="pq-opts">
              {q.opts.map((o) => (
                <button key={o.v} type="button" aria-pressed={cur.includes(o.v)} className={cur.includes(o.v) ? 'on' : ''} onClick={() => toggle(o.v)}>
                  <b>{o.label}</b>{o.sub && <small>{o.sub}</small>}{cur.includes(o.v) && <Line name="check" size={18} />}
                </button>
              ))}
              <button type="button" aria-pressed={none} className={`pq-none ${none ? 'on' : ''}`} onClick={() => setPersona({ [q.field]: [] } as Partial<P>)}>
                <b>{q.none}</b>{none && <Line name="check" size={18} />}
              </button>
            </div>
          );
        })()}
      </div>

      <div className="pq-act">
        <button type="button" className="pq-main" onClick={next} disabled={!ok}>{editing ? 'שמירה' : step + 1 === qs.length ? 'סיום' : 'המשך'}</button>
        <div className="pq-sides">
          {editing ? <button type="button" className="pq-link" onClick={finish}>חזרה לתשובות</button>
            : step > 0 ? <button type="button" className="pq-link" onClick={() => go(step - 1)}>חזרה</button> : <span />}
          {!editing && <button type="button" className="pq-link" onClick={skip}>דילוג</button>}
        </div>
      </div>
    </section>
  );
}

/** Home card: invites to start, or to continue from where you stopped. */
export function personaInvite(p?: P): { title: string; sub: string } | null {
  if (p?.done) return null;
  if (!p || (!p.step && !p.at)) return { title: 'אני רוצה להכיר אתכם יותר טוב 🌼', sub: 'כמה שאלות קצרות, וההמלצות יתאימו לכם' };
  return { title: 'נמשיך להכיר? 🌼', sub: `ממשיכים משאלה ${p.step + 1}` };
}
