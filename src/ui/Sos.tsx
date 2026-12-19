import { useMemo, useState } from 'react';
import type { Plan, SosContact } from '../types';
import type { Store } from '../store';
import { DEST } from '../data';
import { MFA_PHONE, SOS, SOS_SOURCE } from '../data/emergency';
import { tripStatus } from '../engine/trip';

const tel = (n: string) => `tel:${n.replace(/[^\d+]/g, '')}`;
const flag = (id: string) => DEST[id]?.he ?? id;

export function Sos({ store, plan, goNear }: { store: Store; plan: Plan | null; goNear: () => void }) {
  const { s, setSos } = store;
  const st = tripStatus(plan, s.profile.startDate);
  const route = useMemo(() => [...new Set((plan?.stops ?? []).map((x) => DEST[x.id]?.country).filter((c): c is string => !!c && !!SOS[c]))], [plan]);
  const hereC = st.phase === 'during' && st.current ? DEST[st.current.id]?.country : undefined;
  const [country, setCountry] = useState<string>(() => (hereC && SOS[hereC] ? hereC : route[0] ?? 'thailand'));
  const [medic, setMedic] = useState(false);
  const n = SOS[country];
  const all = Object.keys(SOS).sort((a, b) => flag(a).localeCompare(flag(b), 'he'));
  const contacts = s.sos.contacts;
  const setC = (i: number, p: Partial<SosContact>) => setSos({ contacts: contacts.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const filled = !!(s.sos.name || s.sos.blood || s.sos.insurer || contacts.length);

  if (medic) return <MedicCard store={store} onClose={() => setMedic(false)} />;

  return (
    <section className="sos">
      <div className="card-lite sos-where">
        <label>מספרי חירום ב: <select id="sos-country" value={country} onChange={(e) => setCountry(e.target.value)}>
          {route.length > 0 && <optgroup label="במסלול">{route.map((c) => <option key={c} value={c}>{flag(c)}</option>)}</optgroup>}
          <optgroup label="כל המדינות">{all.map((c) => <option key={c} value={c}>{flag(c)}</option>)}</optgroup>
        </select></label>
        {hereC === country && <small>📍 לפי המסלול, את/ה כאן עכשיו</small>}
      </div>

      <div className="sos-grid">
        {n.general && <a className="sos-btn big" href={tel(n.general)}><span>🆘</span><b>{n.general}</b><small>חירום כללי</small></a>}
        <a className="sos-btn" href={tel(n.ambulance)}><span>🚑</span><b>{n.ambulance}</b><small>אמבולנס</small></a>
        <a className="sos-btn" href={tel(n.police)}><span>🚓</span><b>{n.police}</b><small>משטרה</small></a>
        {n.fire && <a className="sos-btn" href={tel(n.fire)}><span>🚒</span><b>{n.fire}</b><small>כיבוי אש</small></a>}
        {n.tourist && <a className="sos-btn" href={tel(n.tourist)}><span>🧭</span><b>{n.tourist}</b><small>קו לתיירים</small></a>}
      </div>
      {n.note && <p className="fine">ℹ️ {n.note}</p>}
      <p className="fine">⚠️ מספרים מרשימות ציבוריות (<a href={SOS_SOURCE} target="_blank" rel="noreferrer">מקור</a>). לאמת לפני הנסיעה, ולשאול בהוסטל מה המספר שעובד באזור.</p>

      <div className="card-lite sos-il">
        <h3>🇮🇱 עזרה מישראל</h3>
        {n.noIsrael
          ? <p>אין ל{flag(country)} יחסים דיפלומטיים עם ישראל, ולכן אין שגרירות שאפשר לפנות אליה. במקרה חירום: חמ״ל משרד החוץ.</p>
          : <p><a href={`https://www.google.com/search?q=${encodeURIComponent(`שגרירות ישראל ${flag(country)} site:gov.il`)}`} target="_blank" rel="noreferrer">שגרירות ישראל שמטפלת ב{flag(country)}</a> (לבדוק כתובת וטלפון באתר משרד החוץ)</p>}
        <a className="btn" href={tel(MFA_PHONE)}>📞 חמ״ל משרד החוץ 24/7 <span dir="ltr">{MFA_PHONE}</span></a>
        <p className="fine">מספר החמ״ל לאמת באתר משרד החוץ לפני הנסיעה.</p>
      </div>

      <div className="remind-actions">
        <button type="button" className="btn primary" id="sos-near" onClick={goNear}>🏥 בית חולים ובית מרקחת קרובים</button>
        <button type="button" className="btn" id="sos-medic" onClick={() => setMedic(true)} disabled={!filled}>🩺 מסך לצוות רפואי</button>
      </div>

      {s.sos.insurerPhone && (
        <a className="sos-btn wide" href={tel(s.sos.insurerPhone)}><span>🛡️</span><b dir="ltr">{s.sos.insurerPhone}</b><small>מוקד הביטוח {s.sos.insurer ?? ''} {s.sos.policy ? `· פוליסה ${s.sos.policy}` : ''}</small></a>
      )}
      {contacts.filter((c) => c.phone).map((c, i) => (
        <a key={i} className="sos-btn wide" href={tel(c.phone)}><span>📞</span><b>{c.name}</b><small>{c.rel ? `${c.rel} · ` : ''}<span dir="ltr">{c.phone}</span></small></a>
      ))}

      <details className="card-lite sos-edit" open={!filled}>
        <summary>✏️ הפרטים שלי לכרטיס החירום</summary>
        <div className="gear-fields">
          <label>שם מלא (באנגלית, כמו בדרכון) <input id="sos-name" value={s.sos.name ?? ''} onChange={(e) => setSos({ name: e.target.value })} /></label>
          <label>טלפון שלי <input type="tel" dir="ltr" value={s.sos.phone ?? ''} onChange={(e) => setSos({ phone: e.target.value })} /></label>
          <label>סוג דם <select id="sos-blood" value={s.sos.blood ?? ''} onChange={(e) => setSos({ blood: e.target.value || undefined })}><option value="">לא ידוע</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b}>{b}</option>)}</select></label>
          <label>אלרגיות (באנגלית אם אפשר) <input id="sos-allergies" value={s.sos.allergies ?? ''} onChange={(e) => setSos({ allergies: e.target.value })} placeholder="Penicillin, peanuts…" /></label>
          <label>תרופות קבועות <input value={s.sos.meds ?? ''} onChange={(e) => setSos({ meds: e.target.value })} /></label>
          <label>מצב רפואי שחשוב לדעת <input value={s.sos.conditions ?? ''} onChange={(e) => setSos({ conditions: e.target.value })} placeholder="Asthma, diabetes…" /></label>
          <label>חברת ביטוח <input id="sos-insurer" value={s.sos.insurer ?? ''} onChange={(e) => setSos({ insurer: e.target.value })} /></label>
          <label>מספר פוליסה <input dir="ltr" value={s.sos.policy ?? ''} onChange={(e) => setSos({ policy: e.target.value })} /></label>
          <label>מוקד חירום של הביטוח (24/7, מהפוליסה) <input id="sos-ins-phone" type="tel" dir="ltr" value={s.sos.insurerPhone ?? ''} onChange={(e) => setSos({ insurerPhone: e.target.value })} /></label>
          <label>מספר דרכון (לא חובה) <input dir="ltr" value={s.sos.passport ?? ''} onChange={(e) => setSos({ passport: e.target.value })} /></label>
        </div>
        <h4>אנשי קשר לחירום</h4>
        {contacts.map((c, i) => (
          <div key={i} className="sos-contact">
            <input value={c.name} onChange={(e) => setC(i, { name: e.target.value })} placeholder="שם" aria-label="שם" />
            <input value={c.rel ?? ''} onChange={(e) => setC(i, { rel: e.target.value })} placeholder="קרבה (אמא, זיו…)" aria-label="קרבה" />
            <input type="tel" dir="ltr" value={c.phone} onChange={(e) => setC(i, { phone: e.target.value })} placeholder="+972…" aria-label="טלפון" />
            <button type="button" className="linkish danger" onClick={() => setSos({ contacts: contacts.filter((_, j) => j !== i) })} aria-label="הסרה">✕</button>
          </div>
        ))}
        <button type="button" id="sos-add" className="btn" onClick={() => setSos({ contacts: [...contacts, { name: '', phone: '' }] })}>➕ איש קשר</button>
        <p className="fine">🔒 כל זה נשמר רק בטלפון הזה. לא נשלח לענן, לא משותף עם זיו או עם הקבוצה, ולא יוצא מהמכשיר.</p>
      </details>
    </section>
  );
}

function MedicCard({ store, onClose }: { store: Store; onClose: () => void }) {
  const x = store.s.sos;
  const rows: [string, string | undefined][] = [
    ['Name', x.name], ['Blood type', x.blood], ['Allergies', x.allergies], ['Medications', x.meds], ['Conditions', x.conditions],
    ['Insurance', [x.insurer, x.policy && `#${x.policy}`, x.insurerPhone].filter(Boolean).join(' · ')], ['Passport', x.passport],
  ];
  return (
    <section className="medic" dir="ltr" id="medic-card">
      <h2>⚕️ MEDICAL INFORMATION</h2>
      <dl>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {x.contacts.filter((c) => c.phone).length > 0 && <>
        <h3>Emergency contacts</h3>
        <ul>{x.contacts.filter((c) => c.phone).map((c, i) => <li key={i}><a href={tel(c.phone)}>{c.name}{c.rel ? ` (${c.rel})` : ''} · {c.phone}</a></li>)}</ul>
      </>}
      <button type="button" className="btn" onClick={onClose} dir="rtl">חזרה</button>
    </section>
  );
}
