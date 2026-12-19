import { useMemo, useRef, useState } from 'react';
import type { Store } from '../store';
import type { ExpenseCat, Plan, TripItem } from '../types';
import { DEST } from '../data';
import { newId } from '../store';
import { EXPENSE_HE, bookingChecklist, expenseSummary, live, readiness, toICS, todayISO, tripStatus } from '../engine/trip';
import { CURRENCY } from '../services/apps';
import { getPhoto, hasPhoto, putPhoto } from '../services/photos';
import { useAsync } from './useAsync';

export type TripTab = 'bookings' | 'schedule' | 'expenses' | 'docs';
export const TRIP_TABS: [TripTab, string][] = [['bookings', 'הזמנות'], ['schedule', 'לו"ז'], ['expenses', 'הוצאות'], ['docs', 'מסמכים']];

type Ex<K extends TripItem['kind']> = Extract<TripItem, { kind: K }>;
const heDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'short' });

export function TripLog({ store, plan, people, sub, setSub }: { store: Store; plan: Plan | null; people: string[]; sub: TripTab; setSub: (t: TripTab) => void }) {
  return (
    <section className="trip-log">
      <div className="seg trip-seg" role="tablist" aria-label="המסע שלי">
        {TRIP_TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={sub === k} className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>{t}</button>)}
      </div>
      {sub === 'bookings' && <Bookings store={store} plan={plan} />}
      {sub === 'schedule' && <Schedule store={store} plan={plan} />}
      {sub === 'expenses' && <Expenses store={store} plan={plan} people={people} />}
      {sub === 'docs' && <Docs store={store} />}
      <p className="fine">כל מה שנרשם כאן מסתנכרן עם השותפים בטיול המשותף (בלשונית הטיול, "טיול משותף בענן"). "מסע" לא מזמין ולא משלם בשמכם: הקישורים פותחים את האתרים, ואתם מסמנים מה הזמנתם.</p>
    </section>
  );
}

// ---------------------------------------------------------------- bookings

export function Ring({ pct }: { pct: number }) {
  return <span className="ring" style={{ ['--p' as string]: `${pct}` }} aria-label={`${pct}% מוכן`}><b>{pct}%</b><small>מוכן</small></span>;
}

function Bookings({ store, plan }: { store: Store; plan: Plan | null }) {
  const { s, putItem } = store;
  const check = useMemo(() => bookingChecklist(plan, s), [plan, s]);
  const r = readiness(check, s.items);
  const byKey = new Map(live(s.items).filter((x): x is Ex<'booking'> => x.kind === 'booking').map((x) => [x.key, x]));
  const toggle = (key: string, title: string) => {
    const ex = byKey.get(key);
    putItem({ ...(ex ?? { id: newId(), kind: 'booking', key, title, by: s.me.name || 'אני', updatedAt: 0 }), status: ex?.status === 'booked' ? 'todo' : 'booked' } as TripItem);
  };
  const setNote = (key: string, title: string, note: string) => {
    const ex = byKey.get(key);
    putItem({ ...(ex ?? { id: newId(), kind: 'booking', key, title, status: 'todo', by: s.me.name || 'אני', updatedAt: 0 }), note } as TripItem);
  };
  if (!plan) return <p className="muted">עוד אין מסלול. סמנו יעדים, והמנוע יבנה מסלול ורשימת הזמנות.</p>;
  return (
    <div>
      <div className="ready-head">
        <Ring pct={r.pct} />
        <div><h3>הזמנות</h3><p className="muted">{r.done} מתוך {r.total} סגורים{r.missing[0] ? ` · הבא: ${r.missing[0].title}` : ''}</p></div>
      </div>
      <ul className="book-list">
        {check.map((c) => {
          const b = byKey.get(c.key); const done = b?.status === 'booked';
          return (
            <li key={c.key} className={done ? 'done' : ''}>
              <label className="book-check"><input type="checkbox" checked={done} onChange={() => toggle(c.key, c.title)} />
                <span><b>{c.title}</b>{c.date && <small> · {heDate(c.date)}</small>}{done && b?.by && <small> · סגר/ה: {b.by}</small>}</span></label>
              {!done && c.links.length > 0 && <p className="links">{c.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.name} ↗</a>)}</p>}
              <input className="book-note" placeholder="הערה: מספר הזמנה, שם המקום, מחיר…" defaultValue={b?.note ?? ''} onBlur={(e) => e.target.value !== (b?.note ?? '') && setNote(c.key, c.title, e.target.value)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- schedule

function Schedule({ store, plan }: { store: Store; plan: Plan | null }) {
  const { s, putItem, removeItem } = store;
  const [date, setDate] = useState(todayISO() < s.profile.startDate ? s.profile.startDate : todayISO());
  const [time, setTime] = useState('');
  const [title, setTitle] = useState('');
  const [place, setPlace] = useState('');
  const events = live(s.items).filter((x): x is Ex<'event'> => x.kind === 'event');
  const days = new Map<string, { stop?: string; ev: Ex<'event'>[] }>();
  for (const st of plan?.stops ?? []) { const e = days.get(st.arrive) ?? { ev: [] }; e.stop = DEST[st.id]?.he; days.set(st.arrive, e); }
  for (const e of events) { const d = days.get(e.date) ?? { ev: [] }; d.ev.push(e); days.set(e.date, d); }
  const sorted = [...days.entries()].sort(([a], [b]) => a.localeCompare(b));
  const ics = () => {
    const url = URL.createObjectURL(new Blob([toICS(plan, s.items)], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = 'masa-trip.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  return (
    <div>
      <h3>הלו"ז</h3>
      <form className="sched-form" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return; putItem({ id: newId(), kind: 'event', date, time: time || undefined, title: title.trim(), place: place.trim() || undefined, by: s.me.name || 'אני', updatedAt: 0 }); setTitle(''); setPlace(''); setTime(''); }}>
        <label>יום<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
        <label>שעה (לא חובה)<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <label className="wide">מה עושים?<input id="sched-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="למשל: טיסה לצ'יאנג מאי, סיור אוכל" /></label>
        <label className="wide">איפה (לא חובה)<input value={place} onChange={(e) => setPlace(e.target.value)} /></label>
        <button className="primary" disabled={!title.trim()}>הוספה ללו"ז</button>
      </form>
      {sorted.length === 0 ? <p className="muted">עוד אין כלום בלו"ז.</p> : (
        <ol className="sched">
          {sorted.map(([d, v]) => (
            <li key={d}><h4>{heDate(d)}{v.stop && <span className="tag">📍 מגיעים ל{v.stop}</span>}</h4>
              <ul>{v.ev.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')).map((e) => (
                <li key={e.id}><b>{e.time ?? ''}</b> {e.title}{e.place && <small> · {e.place}</small>} <button className="linkish" onClick={() => removeItem(e.id)}>מחיקה</button></li>
              ))}</ul></li>
          ))}
        </ol>
      )}
      <div className="card-lite">
        <b>הלו"ז ביומן של הטלפון</b>
        <p className="fine">מוריד קובץ יומן עם התחנות במסלול וכל מה שבלו"ז. בטלפון פותחים את הקובץ, והוא נכנס ליומן של Google או של Apple. זה צילום מצב: אחרי שינויים מורידים שוב.</p>
        <button type="button" className="pill" onClick={ics}>הורדה ליומן (‎.ics)</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- expenses

function Expenses({ store, plan, people }: { store: Store; plan: Plan | null; people: string[] }) {
  const { s, putItem, removeItem } = store;
  const st = tripStatus(plan, s.profile.startDate);
  const here = st.current ? DEST[st.current.id] : null;
  const localCur = here ? CURRENCY[here.kind === 'country' ? here.id : here.country] : undefined;
  const me = s.me.name || 'אני';
  const who = [...new Set([me, ...people])];
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(localCur ?? 'USD');
  const [cat, setCat] = useState<ExpenseCat>('food');
  const [title, setTitle] = useState('');
  const [paidBy, setPaidBy] = useState(me);
  const sum = expenseSummary(s.items, who);
  const list = live(s.items).filter((x): x is Ex<'expense'> => x.kind === 'expense').sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
  const curs = [...new Set(['ILS', 'USD', ...(localCur ? [localCur] : []), ...Object.values(CURRENCY)])];
  return (
    <div>
      <h3>הוצאות</h3>
      <form className="sched-form" onSubmit={(e) => { e.preventDefault(); const a = parseFloat(amount); if (!(a > 0)) return; putItem({ id: newId(), kind: 'expense', date: todayISO(), amount: a, currency, cat, title: title.trim() || EXPENSE_HE[cat], paidBy, by: me, updatedAt: 0 }); setAmount(''); setTitle(''); }}>
        <label>סכום<input id="exp-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" /></label>
        <label>מטבע<select value={currency} onChange={(e) => setCurrency(e.target.value)}>{curs.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>סוג<select value={cat} onChange={(e) => setCat(e.target.value as ExpenseCat)}>{(Object.keys(EXPENSE_HE) as ExpenseCat[]).map((c) => <option key={c} value={c}>{EXPENSE_HE[c]}</option>)}</select></label>
        <label>מי שילם<select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>{who.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className="wide">על מה (לא חובה)<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <button className="primary" disabled={!(parseFloat(amount) > 0)}>הוספה</button>
      </form>
      {Object.entries(sum.byCur).map(([cur, c]) => (
        <div key={cur} className="card-lite">
          <b>סה"כ {c.total.toLocaleString('he-IL', { maximumFractionDigits: 2 })} {cur}</b>
          <p className="fine">{Object.entries(c.byCat).map(([k, v]) => `${EXPENSE_HE[k as ExpenseCat]}: ${v!.toLocaleString('he-IL', { maximumFractionDigits: 2 })}`).join(' · ')}</p>
          {sum.people.length > 1 && <p className="fine">חלוקה שווה: {sum.balances[cur].map((b) => `${b.name} ${b.balance >= 0 ? 'צריך/ה לקבל' : 'צריך/ה להעביר'} ${Math.abs(b.balance).toLocaleString('he-IL', { maximumFractionDigits: 2 })}`).join(' · ')}</p>}
        </div>
      ))}
      <ul className="exp-list">{list.map((e) => (
        <li key={e.id}><span>{heDate(e.date)}</span><b>{e.amount.toLocaleString('he-IL', { maximumFractionDigits: 2 })} {e.currency}</b><span>{e.title}</span><small>{e.paidBy}</small><button className="linkish" onClick={() => removeItem(e.id)}>מחיקה</button></li>
      ))}</ul>
      <p className="fine">כל מטבע נספר בנפרד. "מסע" לא ממיר מטבעות בעצמו; לשער עדכני: XE בלשונית כלים.</p>
    </div>
  );
}

// ---------------------------------------------------------------- documents

function Docs({ store }: { store: Store }) {
  const { s, putItem, removeItem } = store;
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const docs = live(s.items).filter((x): x is Ex<'doc'> => x.kind === 'doc');
  const add = async (fs: FileList | null) => {
    if (!fs?.length) return; setBusy(true);
    for (const f of Array.from(fs)) {
      const id = newId(); await putPhoto('doc-' + id, f);
      putItem({ id, kind: 'doc', title: f.name.replace(/\.[^.]+$/, ''), fileId: 'doc-' + id, mime: f.type || 'application/octet-stream', size: f.size, by: s.me.name || 'אני', updatedAt: 0 });
    }
    setBusy(false); if (file.current) file.current.value = '';
  };
  return (
    <div>
      <h3>מסמכים</h3>
      <p className="muted">כרטיסי טיסה, אישורי הזמנה, ביטוח, ויזות ודרכון: במקום אחד, גם בלי אינטרנט.</p>
      <input ref={file} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => add(e.target.files)} />
      <button className="primary" disabled={busy} onClick={() => file.current?.click()}>{busy ? 'שומר…' : 'העלאת מסמך (תמונה או PDF)'}</button>
      <ul className="doc-list">{docs.map((d) => <DocRow key={d.id} d={d} onRemove={() => removeItem(d.id)} />)}</ul>
      <p className="fine">הקבצים עצמם נשמרים רק בטלפון שבו הועלו (אחסון קבצים בענן של Firebase דורש תוכנית בתשלום). השותפים רואים שהמסמך קיים ואצל מי, ואפשר לשלוח להם אותו בכפתור "שליחה".</p>
    </div>
  );
}

function DocRow({ d, onRemove }: { d: Ex<'doc'>; onRemove: () => void }) {
  const here = useAsync(() => hasPhoto(d.fileId), [d.fileId]);
  const open = async () => { const b = await getPhoto(d.fileId); if (b) window.open(URL.createObjectURL(b), '_blank'); };
  const send = async () => {
    const b = await getPhoto(d.fileId); if (!b) return;
    const f = new File([b], d.title + (d.mime.includes('pdf') ? '.pdf' : '.jpg'), { type: d.mime });
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: d.title }).catch(() => {});
  };
  return (
    <li>
      <span aria-hidden>{d.mime.includes('pdf') ? '📄' : '🖼️'}</span>
      <b>{d.title}</b><small>{(d.size / 1024 / 1024).toFixed(1)} MB · {d.by}</small>
      {here.data ? <><button className="pill" onClick={open}>פתיחה</button><button className="pill" onClick={send}>שליחה</button></> : <small className="muted">הקובץ נמצא בטלפון של {d.by}</small>}
      <button className="linkish" onClick={() => confirm('למחוק את המסמך מהרשימה?') && onRemove()}>מחיקה</button>
    </li>
  );
}
