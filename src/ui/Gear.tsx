import { useMemo, useState } from 'react';
import type { GearBag, GearCat, GearItem, Plan } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { DEST } from '../data';
import { BAG_HE, GEAR_CAT_HE, TAG_HE, type GearTag } from '../data/gear';
import { fromTemplate, routeTags, totals } from '../engine/gear';
import { tripStatus } from '../engine/trip';

export type GearTab = 'bags' | 'buy' | 'move' | 'tag';
const TABS: [GearTab, string][] = [['bags', '🎒 לפי תיקים'], ['buy', '🛍️ לקנות'], ['move', '✅ בדיקה לפני מעבר'], ['tag', '🏷️ תג לתיק']];
const CATS = Object.keys(GEAR_CAT_HE) as GearCat[];
const kg = (n: number) => (n < 1 ? `${Math.round(n * 1000)} גרם` : `${n.toFixed(1)} ק״ג`);

export function Gear({ store, plan }: { store: Store; plan: Plan | null }) {
  const { s, setGear } = store;
  const [tab, setTab] = useState<GearTab>('bags');
  const [bag, setBag] = useState<GearBag | 'all'>('all');
  const suggested = useMemo(() => routeTags(plan, s.activities), [plan, s.activities]);
  const [tags, setTags] = useState<GearTag[]>(() => Object.keys(suggested) as GearTag[]);
  const t = totals(s.gear);
  const patch = (id: string, p: Partial<GearItem>) => setGear((g) => g.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const remove = (id: string) => setGear((g) => g.filter((x) => x.id !== id));
  const build = () => setGear((g) => [...g, ...fromTemplate(tags, g, newId)]);
  const missingTags = (Object.keys(TAG_HE) as GearTag[]).filter((k) => k !== 'base');

  if (!s.gear.length) {
    return (
      <section className="gear">
        <div className="card-lite gear-start">
          <h2>🧳 רשימת ציוד</h2>
          <p>נתחיל מרשימת בסיס לטיול ארוך, ונוסיף לפי מה שיש במסלול. אחר כך משנים, מוחקים ומוסיפים בחופשיות.</p>
          <div className="chips" role="group" aria-label="מה יש בטיול">
            {missingTags.map((k) => (
              <button key={k} type="button" className={`chip ${tags.includes(k) ? 'on' : ''}`} aria-pressed={tags.includes(k)} onClick={() => setTags((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]))}>{TAG_HE[k]}</button>
            ))}
          </div>
          {Object.keys(suggested).length > 0 && <p className="fine">סימנתי לפי המסלול: {Object.entries(suggested).map(([k, why]) => `${TAG_HE[k as GearTag]} (${why})`).join(' · ')}</p>}
          <button type="button" id="gear-build" className="btn primary" onClick={build}>ליצור את הרשימה</button>
          <p className="fine">הכמויות והמשקלים הם הערכה לתכנון. הרשימה נשמרת רק בטלפון הזה.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="gear">
      <div className="gear-stats">
        <div className="mini-stat"><b>{t.packed}/{t.items}</b><small>ארוז</small></div>
        <div className="mini-stat"><b>{t.toBuy}</b><small>לקנות / להשיג</small></div>
        <div className="mini-stat"><b>{kg(t.kg.big)}</b><small>{BAG_HE.big}</small></div>
        <div className="mini-stat"><b>{kg(t.kg.day)}</b><small>{BAG_HE.day}</small></div>
      </div>
      <div className="progress" aria-label="כמה ארוז"><i style={{ width: `${t.items ? (t.packed / t.items) * 100 : 0}%` }} /></div>

      <div className="seg gear-tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'bags' && <>
        <div className="chips" role="group" aria-label="איזה תיק">
          {(['all', 'big', 'day', 'body'] as const).map((k) => <button key={k} type="button" className={`chip ${bag === k ? 'on' : ''}`} aria-pressed={bag === k} onClick={() => setBag(k)}>{k === 'all' ? 'הכל' : BAG_HE[k]}</button>)}
        </div>
        <AddItem onAdd={(it) => setGear((g) => [...g, it])} bag={bag === 'all' ? 'big' : bag} />
        {CATS.map((c) => {
          const list = s.gear.filter((x) => x.cat === c && (bag === 'all' || x.bag === bag));
          if (!list.length) return null;
          return (
            <div key={c} className="gear-cat">
              <h3>{GEAR_CAT_HE[c]} <small>{list.filter((x) => x.packed).length}/{list.length}</small></h3>
              <ul className="gear-list">{list.map((x) => <Row key={x.id} x={x} patch={patch} remove={remove} />)}</ul>
            </div>
          );
        })}
        <details className="card-lite gear-more">
          <summary>➕ להוסיף ציוד לסוג טיול נוסף</summary>
          <div className="chips">
            {missingTags.map((k) => <button key={k} type="button" className="chip" onClick={() => setGear((g) => [...g, ...fromTemplate([k], g, newId)])}>{TAG_HE[k]}</button>)}
          </div>
          <p className="fine">מוסיף רק פריטים שעוד אין ברשימה.</p>
        </details>
      </>}

      {tab === 'buy' && <BuyList gear={s.gear} patch={patch} />}
      {tab === 'move' && <MoveCheck store={store} plan={plan} patch={patch} />}
      {tab === 'tag' && <BagTag store={store} />}
    </section>
  );
}

function Row({ x, patch, remove }: { x: GearItem; patch: (id: string, p: Partial<GearItem>) => void; remove: (id: string) => void }) {
  return (
    <li className={`gear-row ${x.packed ? 'packed' : ''}`}>
      <label className="gear-main">
        <input type="checkbox" checked={x.packed} onChange={(e) => patch(x.id, { packed: e.target.checked, have: e.target.checked || x.have })} aria-label={`ארוז: ${x.name}`} />
        <span><b>{x.name}</b>{x.qty !== 1 && <em> ×{x.qty}</em>}{!x.have && <i className="gear-buy">לקנות</i>}</span>
      </label>
      <details className="gear-edit">
        <summary aria-label={`עריכה: ${x.name}`}>⋯</summary>
        <div className="gear-fields">
          <label>כמות <span className="qty"><button type="button" onClick={() => patch(x.id, { qty: Math.max(0, x.qty - 1) })} aria-label="פחות">−</button><b>{x.qty}</b><button type="button" onClick={() => patch(x.id, { qty: x.qty + 1 })} aria-label="יותר">+</button></span>{x.rec !== x.qty && <small>מומלץ {x.rec}</small>}</label>
          <label>תיק <select value={x.bag} onChange={(e) => patch(x.id, { bag: e.target.value as GearBag })}>{(Object.keys(BAG_HE) as GearBag[]).map((b) => <option key={b} value={b}>{BAG_HE[b]}</option>)}</select></label>
          <label>משקל (גרם ליחידה) <input type="number" inputMode="numeric" min={0} value={x.grams ?? ''} onChange={(e) => patch(x.id, { grams: e.target.value ? Number(e.target.value) : undefined })} /></label>
          <label className="row-check"><input type="checkbox" checked={x.have} onChange={(e) => patch(x.id, { have: e.target.checked })} /> יש לי / קניתי</label>
          <label>הערה <input value={x.note ?? ''} onChange={(e) => patch(x.id, { note: e.target.value || undefined })} /></label>
          <button type="button" className="linkish danger" onClick={() => remove(x.id)}>מחיקה מהרשימה</button>
        </div>
      </details>
      {x.note && <small className="gear-note">{x.note}</small>}
    </li>
  );
}

function AddItem({ onAdd, bag }: { onAdd: (g: GearItem) => void; bag: GearBag }) {
  const [name, setName] = useState('');
  const [cat, setCat] = useState<GearCat>('misc');
  return (
    <form className="gear-add" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; onAdd({ id: newId(), name: name.trim(), cat, bag, rec: 1, qty: 1, have: false, packed: false }); setName(''); }}>
      <input id="gear-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="להוסיף פריט…" aria-label="שם הפריט" />
      <select value={cat} onChange={(e) => setCat(e.target.value as GearCat)} aria-label="קטגוריה">{CATS.map((c) => <option key={c} value={c}>{GEAR_CAT_HE[c]}</option>)}</select>
      <button type="submit" className="btn primary">הוספה</button>
    </form>
  );
}

function BuyList({ gear, patch }: { gear: GearItem[]; patch: (id: string, p: Partial<GearItem>) => void }) {
  const list = gear.filter((x) => !x.have);
  const text = list.map((x) => `☐ ${x.name}${x.qty > 1 ? ` ×${x.qty}` : ''}`).join('\n');
  return (
    <div className="card-lite">
      <h3>🛍️ רשימת קניות ({list.length})</h3>
      {!list.length ? <p>הכל כבר אצלך 🎉</p> : (
        <ul className="gear-list">
          {list.map((x) => (
            <li key={x.id} className="gear-row">
              <label className="gear-main"><input type="checkbox" checked={false} onChange={() => patch(x.id, { have: true })} aria-label={`קניתי: ${x.name}`} /><span><b>{x.name}</b>{x.qty > 1 && <em> ×{x.qty}</em>}<small> · {GEAR_CAT_HE[x.cat]}</small></span></label>
              {x.note && <small className="gear-note">{x.note}</small>}
            </li>
          ))}
        </ul>
      )}
      {list.length > 0 && <button type="button" className="btn" onClick={() => { void navigator.clipboard?.writeText(text); }}>📋 להעתיק את הרשימה</button>}
      <p className="fine">מסמנים כשקונים, והפריט עובר ל"יש לי".</p>
    </div>
  );
}

function MoveCheck({ store, plan, patch }: { store: Store; plan: Plan | null; patch: (id: string, p: Partial<GearItem>) => void }) {
  const { s, setGear } = store;
  const st = tripStatus(plan, s.profile.startDate);
  const here = st.current ? DEST[st.current.id] : null;
  const next = st.next ? DEST[st.next.id] : null;
  const list = s.gear.filter((x) => x.packed || x.have);
  const done = list.filter((x) => x.checked).length;
  return (
    <div className="card-lite">
      <h3>✅ לפני שעוזבים{here ? ` את ${here.he}` : ''}{next ? ` ל${next.he}` : ''}</h3>
      <p className="fine">עוברים על כל מה שיש לך ומסמנים שזה בתיק. מטענים, כביסה על החבל, לוקר, כספת בחדר ודרכון בקבלה.</p>
      <div className="progress"><i style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} /></div>
      <p><b>{done}/{list.length}</b> בתיק {done === list.length && list.length > 0 && '· אפשר לצאת לדרך 🎒'}</p>
      <ul className="gear-list">
        {list.map((x) => (
          <li key={x.id} className={`gear-row ${x.checked ? 'packed' : ''}`}>
            <label className="gear-main"><input type="checkbox" checked={!!x.checked} onChange={(e) => patch(x.id, { checked: e.target.checked })} /><span><b>{x.name}</b>{x.qty > 1 && <em> ×{x.qty}</em>}<small> · {BAG_HE[x.bag]}</small></span></label>
          </li>
        ))}
      </ul>
      <button type="button" id="gear-reset" className="btn" onClick={() => setGear((g) => g.map((x) => ({ ...x, checked: false })))}>איפוס לבדיקה הבאה</button>
    </div>
  );
}

function BagTag({ store }: { store: Store }) {
  const { s, setSos } = store;
  const c = s.sos.contacts[0];
  return (
    <div className="card-lite">
      <h3>🏷️ תג לתיק</h3>
      <p className="fine">ממלאים פעם אחת (אותם פרטים כמו בכרטיס החירום), מדפיסים או מצלמים מסך ומכניסים לתג השקוף של התיק. כדאי גם עותק בתוך התיק.</p>
      <div className="gear-fields tag-fields">
        <label>שם (באנגלית) <input id="tag-name" value={s.sos.name ?? ''} onChange={(e) => setSos({ name: e.target.value })} autoComplete="name" /></label>
        <label>טלפון (עם קידומת +972) <input id="tag-phone" type="tel" dir="ltr" value={s.sos.phone ?? ''} onChange={(e) => setSos({ phone: e.target.value })} autoComplete="tel" /></label>
        <label>אימייל (לא חובה) <input type="email" dir="ltr" value={s.sos.email ?? ''} onChange={(e) => setSos({ email: e.target.value })} /></label>
      </div>
      <div className="bag-tag" id="bag-tag" dir="ltr">
        <small>IF FOUND, PLEASE CONTACT</small>
        <b>{s.sos.name || 'Your name'}</b>
        <span>📞 {s.sos.phone || '+972 …'}</span>
        {s.sos.email && <span>✉️ {s.sos.email}</span>}
        {c && <span>Emergency: {c.name} {c.phone}</span>}
        <em>Thank you! · תודה!</em>
      </div>
      <div className="remind-actions"><button type="button" className="btn primary" onClick={() => window.print()}>🖨️ הדפסה</button></div>
      <p className="fine">בכוונה בלי מספר דרכון ובלי כתובת בבית. הפרטים נשמרים רק בטלפון הזה ולא משותפים.</p>
    </div>
  );
}
