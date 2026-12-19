import { useEffect, useMemo, useState } from 'react';
import type { Plan, Reminder, ReminderKind, Repeat } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { KINDS, REPEAT_HE, WEEKDAY_HE, describe, dueNow, localKey, remindersICS, upcoming, type Due } from '../engine/reminders';

const QUICK: ReminderKind[] = ['birthday', 'flowers', 'facetime', 'call', 'letter', 'gifts', 'laundry', 'gear', 'visa', 'booking', 'backup', 'custom'];
const today = () => localKey(new Date()).slice(0, 10);
const whenHe = (key: string) => {
  const d = new Date(key.slice(0, 10) + 'T12:00:00');
  const diff = Math.round((Date.parse(key.slice(0, 10)) - Date.parse(today())) / 864e5);
  const day = diff === 0 ? 'היום' : diff === 1 ? 'מחר' : d.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${day} ${key.slice(11)}`;
};

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function blank(kind: ReminderKind): Reminder {
  const k = KINDS[kind];
  return { id: newId(), kind, title: k.title, repeat: k.repeat, date: today(), time: k.time, weekdays: k.weekdays, on: true, createdAt: Date.now(), leadDays: kind === 'birthday' ? 3 : undefined };
}

export function Reminders({ store, plan }: { store: Store; plan: Plan | null }) {
  const { s, putReminder, removeReminder } = store;
  const [edit, setEdit] = useState<Reminder | null>(null);
  const [perm, setPerm] = useState(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const next = useMemo(() => upcoming(s.reminders, new Date(), plan, 30).slice(0, 8), [s.reminders, plan]);
  const list = [...s.reminders].sort((a, b) => Number(b.on) - Number(a.on) || a.title.localeCompare(b.title, 'he'));

  const askNotify = async () => { if (typeof Notification === 'undefined') return; setPerm(await Notification.requestPermission()); };

  return (
    <section className="remind">
      <div className="card-lite remind-how">
        <b>איך התזכורות מגיעות?</b>
        <ul>
          <li><b>כשמסע פתוח:</b> התזכורת קופצת בראש המסך.</li>
          <li><b>גם כשמסע סגור:</b> מוסיפים את התזכורות ליומן של הטלפון, והטלפון מצלצל בזמן. תזכורות חוזרות וימי הולדת נכנסים כאירוע חוזר.</li>
        </ul>
        <div className="remind-actions">
          <button type="button" id="rem-ics" className="btn primary" disabled={!s.reminders.some((r) => r.on)} onClick={() => download('masa-reminders.ics', remindersICS(s.reminders, plan))}>📅 להוסיף הכל ליומן בטלפון</button>
          {perm === 'default' && <button type="button" className="btn" onClick={askNotify}>🔔 התראות בדפדפן</button>}
        </div>
        {perm === 'granted' && <p className="fine">🔔 התראות בדפדפן פעילות (כשמסע פתוח ברקע).</p>}
        {perm === 'unsupported' && <p className="fine">הדפדפן הזה לא תומך בהתראות. ביומן של הטלפון זה עובד תמיד.</p>}
        <p className="fine">השעה היא לפי השעון של הטלפון, כלומר לפי הזמן המקומי במדינה שבה את/ה נמצא/ת. התזכורות נשמרות רק בטלפון הזה ולא נשלחות לשותפים. מסע לא שולח הודעות ולא קונה כלום בשבילך, רק מזכיר.</p>
      </div>

      <h3>מה להזכיר?</h3>
      <div className="chips rem-quick">
        {QUICK.map((k) => <button key={k} type="button" className="chip toggle" onClick={() => setEdit(blank(k))}>{KINDS[k].emoji} {KINDS[k].he}</button>)}
      </div>

      {edit && <ReminderForm r={edit} onCancel={() => setEdit(null)} onSave={(r) => { const fresh = !s.reminders.some((x) => x.id === r.id); putReminder(fresh || !r.doneUntil ? { ...r, doneUntil: localKey(new Date()) } : r); setEdit(null); }} />}

      {next.length > 0 && (
        <>
          <h3>בקרוב</h3>
          <ul className="rem-next">
            {next.map(({ r, occ }) => <li key={r.id + occ.key}><span>{KINDS[r.kind].emoji}</span><b>{occ.lead ? `בעוד ${occ.lead} ימים: ` : ''}{r.person ? `${r.title} של ${r.person}` : r.title}</b><small>{whenHe(occ.key)}</small></li>)}
          </ul>
        </>
      )}

      <h3>כל התזכורות {list.length > 0 && <small>({list.length})</small>}</h3>
      {!list.length && <p className="fine">עוד אין תזכורות. בוחרים למעלה מה להזכיר.</p>}
      <ul className="rem-list">
        {list.map((r) => (
          <li key={r.id} className={'rem-item' + (r.on ? '' : ' off')}>
            <span className="rem-emoji" aria-hidden>{KINDS[r.kind].emoji}</span>
            <div className="rem-main">
              <b>{r.person ? `${r.title} של ${r.person}` : r.title}</b>
              <small>{describe(r)}</small>
              {r.note && <small className="rem-note">{r.note}</small>}
              <div className="near-links">
                <button type="button" className="linkish" onClick={() => setEdit(r)}>עריכה</button>
                <button type="button" className="linkish" onClick={() => download(`masa-${r.kind}.ics`, remindersICS([{ ...r, on: true }], plan))}>ליומן בטלפון</button>
                {KINDS[r.kind].link && <a href={KINDS[r.kind].link!.url} target="_blank" rel="noopener">{KINDS[r.kind].link!.name} ↗</a>}
                <button type="button" className="linkish danger" onClick={() => { if (confirm('למחוק את התזכורת?')) removeReminder(r.id); }}>מחיקה</button>
              </div>
            </div>
            <label className="switch" title={r.on ? 'פעילה' : 'כבויה'}><input type="checkbox" checked={r.on} onChange={(e) => putReminder({ ...r, on: e.target.checked })} aria-label={`תזכורת ${r.title} פעילה`} /><span /></label>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReminderForm({ r: init, onSave, onCancel }: { r: Reminder; onSave: (r: Reminder) => void; onCancel: () => void }) {
  const [r, setR] = useState(init);
  useEffect(() => setR(init), [init]);
  const k = KINDS[r.kind];
  const set = <K extends keyof Reminder>(key: K, v: Reminder[K]) => setR((x) => ({ ...x, [key]: v }));
  const bday = r.kind === 'birthday';
  const ok = r.title.trim() && r.date && r.time && (!bday || r.person?.trim());
  return (
    <form className="card-lite rem-form" onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ ...r, title: r.title.trim(), person: r.person?.trim() || undefined, doneUntil: init.date !== r.date || init.time !== r.time || init.repeat !== r.repeat ? undefined : r.doneUntil }); }}>
      <b>{k.emoji} {k.he}</b>
      {bday && <label>של מי? <input id="rem-person" value={r.person ?? ''} onChange={(e) => set('person', e.target.value)} placeholder="למשל: אמא" required /></label>}
      <label>{bday ? 'מה לכתוב בתזכורת' : 'מה להזכיר'} <input id="rem-title" value={r.title} onChange={(e) => set('title', e.target.value)} required /></label>
      <div className="rem-row">
        <label>{bday ? 'תאריך יום ההולדת' : r.repeat === 'once' ? 'תאריך' : 'החל מ'} <input id="rem-date" type="date" value={r.date} onChange={(e) => set('date', e.target.value)} required /></label>
        <label>שעה <input id="rem-time" type="time" value={r.time} onChange={(e) => set('time', e.target.value)} required /></label>
      </div>
      {!bday && (
        <label>תדירות <select id="rem-repeat" value={r.repeat} onChange={(e) => set('repeat', e.target.value as Repeat)}>
          {(Object.keys(REPEAT_HE) as Repeat[]).map((x) => <option key={x} value={x}>{REPEAT_HE[x]}</option>)}
        </select></label>
      )}
      {r.repeat === 'weekly' && (
        <div className="rem-days" role="group" aria-label="ימים בשבוע">
          {WEEKDAY_HE.map((d, i) => { const on = (r.weekdays ?? []).includes(i); return <button key={i} type="button" className={'chip toggle' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set('weekdays', on ? (r.weekdays ?? []).filter((x) => x !== i) : [...(r.weekdays ?? []), i].sort())}>{d}</button>; })}
        </div>
      )}
      {r.repeat === 'beforeLeave' && <p className="fine">לפי תאריכי העזיבה במסלול: כשהמסלול משתנה, גם התזכורות זזות.</p>}
      {bday && (
        <label>להזכיר גם מראש <select id="rem-lead" value={r.leadDays ?? 0} onChange={(e) => set('leadDays', +e.target.value || undefined)}>
          <option value={0}>רק ביום עצמו</option><option value={1}>יום לפני</option><option value={3}>3 ימים לפני (זמן לשלוח פרחים)</option><option value={7}>שבוע לפני</option>
        </select></label>
      )}
      <label>הערה (לא חובה) <input value={r.note ?? ''} onChange={(e) => set('note', e.target.value || undefined)} placeholder={bday ? 'למשל: להזמין פרחים, לשלוח סרטון' : ''} /></label>
      <div className="remind-actions">
        <button type="submit" className="btn primary" disabled={!ok}>שמירה</button>
        <button type="button" className="btn" onClick={onCancel}>ביטול</button>
      </div>
    </form>
  );
}

/** Pops up at the top of every screen when something is due. */
export function DueBanner({ store, plan, onTod }: { store: Store; plan: Plan | null; onTod: () => void }) {
  const { s, putReminder } = store;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); const v = () => setNow(new Date()); document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); }; }, []);
  const due = useMemo(() => dueNow(s.reminders, now, plan), [s.reminders, now, plan]);

  // system notification once per occurrence, only if the user allowed it
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    for (const { r, occ } of due) {
      const k = `masa-notified:${r.id}:${occ.key}`;
      if (sessionStorage.getItem(k)) continue;
      sessionStorage.setItem(k, '1');
      try { new Notification(`${KINDS[r.kind].emoji} ${r.person ? `${r.title} של ${r.person}` : r.title}`, { body: occ.lead ? `בעוד ${occ.lead} ימים` : r.note ?? 'מסע מזכיר', tag: k }); } catch { /* not allowed here (iPhone outside an installed app) */ }
    }
  }, [due]);

  if (!due.length) return null;
  const done = (d: Due) => putReminder({ ...d.r, doneUntil: d.occ.key, snoozeUntil: undefined });
  const snooze = (d: Due) => putReminder({ ...d.r, snoozeUntil: Date.now() + 3600e3 });
  return (
    <div className="due wrap" role="status" aria-live="polite">
      {due.slice(0, 3).map((d) => (
        <div key={d.r.id} className="due-card">
          <span className="due-emoji" aria-hidden>{KINDS[d.r.kind].emoji}</span>
          <div className="due-main">
            <b>{d.occ.lead ? `בעוד ${d.occ.lead} ימים: ` : ''}{d.r.person ? `${d.r.title} של ${d.r.person}` : d.r.title}</b>
            {d.r.note && <small>{d.r.note}</small>}
            <div className="due-acts">
              {d.r.kind === 'tod' && <button type="button" className="btn primary" onClick={() => { done(d); onTod(); }}>🎲 לשחק</button>}
              {KINDS[d.r.kind].link && <a className="btn" href={KINDS[d.r.kind].link!.url} target="_blank" rel="noopener">{KINDS[d.r.kind].link!.name} ↗</a>}
              <button type="button" className="btn" onClick={() => done(d)}>✓ בוצע</button>
              <button type="button" className="btn ghost" onClick={() => snooze(d)}>עוד שעה</button>
            </div>
          </div>
        </div>
      ))}
      {due.length > 3 && <p className="fine">ועוד {due.length - 3} תזכורות.</p>}
    </div>
  );
}
