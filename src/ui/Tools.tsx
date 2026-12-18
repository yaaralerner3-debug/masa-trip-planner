import { useState } from 'react';
import { APP_GROUP_HE, TRAVEL_APPS, loadApps, saveApps, type TravelApp } from '../services/apps';

const ACCOUNT_HE: Record<TravelApp['account'], string> = { yes: 'צריך חשבון', optional: 'חשבון לא חובה', no: 'בלי חשבון' };

export function Tools() {
  const [have, setHave] = useState(loadApps);
  const toggle = (id: string) => { const v = { ...have, [id]: !have[id] }; setHave(v); saveApps(v); };
  const done = TRAVEL_APPS.filter((a) => have[a.id]).length;
  const groups = Object.keys(APP_GROUP_HE) as TravelApp['group'][];
  return (
    <section className="tools">
      <div className="tools-head">
        <h3>📲 אפליקציות לטיול</h3>
        <p className="muted">סמנו מה כבר הורדתם. {done}/{TRAVEL_APPS.length} מוכנות.</p>
        <div className="bar"><i style={{ width: `${(done / TRAVEL_APPS.length) * 100}%` }} /></div>
        <p className="fine">לאף אחת מהאפליקציות האלה אין חיבור חינמי שמאפשר לנו להזמין או לשלם דרכן, ולכן "מסע" פותח אותן בקישור ולא מזמין בשמכם.
          בכל יעד, בחלק "אפליקציות למקום הזה", יש קישורים ישירים: מפת גשם, שער מטבע, שפה לתרגום.</p>
      </div>
      {groups.map((g) => (
        <div key={g} className="app-group">
          <h4>{APP_GROUP_HE[g]}</h4>
          <ul className="app-list">
            {TRAVEL_APPS.filter((a) => a.group === g).map((a) => (
              <li key={a.id} className={have[a.id] ? 'have' : ''}>
                <label className="app-check">
                  <input type="checkbox" id={`app-${a.id}`} checked={!!have[a.id]} onChange={() => toggle(a.id)} />
                  <span className="app-emoji" aria-hidden>{a.emoji}</span>
                  <b>{a.name}</b>
                </label>
                <p>{a.what}</p>
                <p className="fine">💡 {a.tip}</p>
                <p className="app-meta">
                  <span className="tag">{ACCOUNT_HE[a.account]}</span>
                  {a.offline && <span className="tag">עובד בלי אינטרנט</span>}
                  <a href={a.site} target="_blank" rel="noreferrer">לאתר ↗</a>
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
