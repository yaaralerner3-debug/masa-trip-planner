import { useAsync } from './useAsync';
import { placeAppLinks } from '../services/apps';
import { useEffect, useState } from 'react';
import type { Choice, Destination, Rating } from '../types';
import type { Store } from '../store';
import { DEST, KIND_HE, INTEREST_HE, childrenOf, personDayCost } from '../data';
import { articleImages, experienceImages, videos, youtubeSearch, type Media } from '../services/media';
import { heWikivoyage, reviewLinks, wikivoyage, mizrahnikLinks, type SourceBlock } from '../services/sources';
import { defaultActs, selectedActs, stayDays } from '../engine/optimizer';
import { seasonFitInWindow, windowMonths } from '../engine/discover';
import { personaNotes } from '../engine/persona';
import { money, monthName } from '../engine/geo';
import { ClipEmbed, ClipQuickAdd } from './Clips';
import { OurReviews, Photo, Lightbox, reviewsFor } from './OurReviews';
import { MineHere } from './MyPlaces';
import { haversine } from '../engine/geo';
import { PLATFORM_HE } from '../services/clips';
import { IconClose, IconExt, IconHeart, IconLock, IconQuestion, IconStar, IconX } from './Icons';
import { Duo } from './DuoIcons';
import { useClimate, feel } from '../services/weather';

const SECTIONS = [
  ['ov', 'סקירה'], ['days', 'אטרקציות וימים'], ['ours', 'שלנו'], ['gal', 'גלריה'], ['vid', 'סרטונים'], ['rev', 'ביקורות ומקורות'], ['prac', 'עונה, עלויות ובטיחות'],
] as const;

export function DetailSheet({ id, store, onClose, onOpen }: { id: string; store: Store; onClose: () => void; onOpen: (id: string) => void }) {
  const d = DEST[id];
  const { s, choose, clearChoice } = store;
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  if (!d) return null;
  const cur = s.choices[d.id];
  const country = DEST[d.country];
  const set = (c: Choice) => (cur === c ? clearChoice(d.id) : choose(d.id, c));

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={d.he} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <div>
            <span className={`kind k-${d.kind}`}><Duo name={d.kind} size={18} />{KIND_HE[d.kind]}</span>
            <h2>{d.he} <small>{d.en}{d.kind !== 'country' ? ` · ${country?.he}` : ''}</small></h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="סגירה"><IconClose /></button>
        </header>
        <div className="sheet-choices">
          <button className={`pill nope ${cur === 'nope' ? 'on' : ''}`} onClick={() => set('nope')}><IconX /> לא</button>
          <button className={`pill maybe ${cur === 'maybe' ? 'on' : ''}`} onClick={() => set('maybe')}><IconQuestion /> אולי</button>
          <button className={`pill like ${cur === 'like' ? 'on' : ''}`} onClick={() => set('like')}><IconHeart /> כן</button>
          <button className={`pill must ${cur === 'must' ? 'on' : ''}`} onClick={() => set('must')}><IconStar /> חובה</button>
        </div>
        <nav className="sheet-nav scroll">
          {SECTIONS.map(([k, t]) => <a key={k} href={`#sec-${k}`} onClick={(e) => { e.preventDefault(); document.getElementById(`sec-${k}`)?.scrollIntoView({ behavior: 'smooth' }); }}>{t}</a>)}
        </nav>
        <div className="sheet-body">
          <Overview d={d} onOpen={onOpen} store={store} />
          {d.kind !== 'country' && <DaysSection d={d} store={store} />}
          <MineHere store={store} destId={d.id} />
          {d.kind !== 'country' && <OurReviews d={d} store={store} />}
          <Gallery d={d} store={store} />
          <Videos d={d} store={store} />
          <Reviews d={d} store={store} />
          <Practical d={d} store={store} />
        </div>
      </div>
    </div>
  );
}

function Overview({ d, onOpen, store }: { d: Destination; onOpen: (id: string) => void; store: Store }) {
  const kids = d.kind === 'country' ? childrenOf(d.id) : [];
  const dayTrips = childrenOf(d.country).filter((k) => k.base === d.id);
  const top = (d.activities ?? []).filter((a) => a.core).slice(0, 5);
  return (
    <section id="sec-ov">
      <p className="lead">{d.blurb}</p>
      {(() => { const notes = personaNotes(d, store.s.persona); return notes.length > 0 && (
        <div className="pq-notes" aria-label="בשבילכם">
          <h4>בשבילכם</h4>
          <ul>{notes.map((n) => <li key={n.text} className={n.tone}>{n.text}</li>)}</ul>
        </div>
      ); })()}
      <div className="chips">{d.vibe.map((v) => <span key={v} className="chip">{v}</span>)}</div>
      <div className="why-love">
        <h4>למה אוהבים את {d.he}</h4>
        <ul>{d.pros.map((p) => <li key={p}>{p}</li>)}</ul>
      </div>
      {d.kind !== 'country' && top.length > 0 && (
        <div className="top-attr">
          <h4>אטרקציות מובילות</h4>
          <div className="scroll">{top.map((a) => <button key={a.id} type="button" onClick={() => document.getElementById('sec-days')?.scrollIntoView({ behavior: 'smooth' })}><b>{a.he}</b><small>{a.days < 1 ? 'חצי יום' : a.days === 1 ? 'יום' : `${a.days} ימים`}{a.cost ? ` · ~$${a.cost}` : ''}</small></button>)}</div>
        </div>
      )}
      <p className="muted">תחומי עניין: {d.interests.map((i) => INTEREST_HE[i]).join(' · ')}</p>
      <div className="why-not"><h4>מה כדאי לדעת</h4><ul>{d.cons.map((p) => <li key={p}>{p}</li>)}</ul></div>
      <p className="fine">יתרונות וחסרונות הם הערכת עורך המבוססת על מידע ציבורי — לא ציטוטים של מטיילים. ביקורות אמיתיות: בלשונית "ביקורות ומקורות".</p>
      {d.kind === 'country' && (
        <div className="country-box">
          <dl className="facts">
            {d.visaIL && <div><dt>כניסה בדרכון ישראלי</dt><dd>{d.visaIL}</dd></div>}
            {d.currency && <div><dt>מטבע</dt><dd>{d.currency}</dd></div>}
            {d.languages && <div><dt>שפות</dt><dd>{d.languages}</dd></div>}
            {d.busOps && <div><dt>תחבורה יבשתית</dt><dd>{d.busOps.join(', ')}</dd></div>}
            {d.airlines && <div><dt>טיסות פנים</dt><dd>{d.airlines.join(', ')}</dd></div>}
          </dl>
          <h4>יעדים במדינה ({kids.length})</h4>
          <p className="muted">אם תבחרו במדינה בלי לבחור בה יעדים, המנוע ישבץ את היעדים המרכזיים (מסומנים בכוכב).</p>
          <div className="kid-list">
            {kids.map((k) => <button key={k.id} className={`kid c-${store.s.choices[k.id] ?? 'none'}`} onClick={() => onOpen(k.id)}>{d.core?.includes(k.id) ? '★ ' : ''}{k.he}<small>{KIND_HE[k.kind]}</small></button>)}
          </div>
        </div>
      )}
      {dayTrips.length > 0 && <p className="muted">טיולי יום מכאן: {dayTrips.map((k) => <button key={k.id} className="linkish" onClick={() => onOpen(k.id)}>{k.he}</button>)}</p>}
      {d.base && <p className="muted">זו אטרקציה שעושים כטיול מ<button className="linkish" onClick={() => onOpen(d.base!)}>{DEST[d.base].he}</button> — בחירה בה מוסיפה ימים לשהייה שם.</p>}
    </section>
  );
}

function Gallery({ d, store }: { d: Destination; store: Store }) {
  const ours = reviewsFor(store.s, d.id).flatMap((r) => r.photos);
  const [tab, setTab] = useState<'land' | 'exp' | 'ours'>(ours.length ? 'ours' : 'exp');
  const [lb, setLb] = useState<number | null>(null);
  const land = useAsync(() => articleImages(d), [d.id]);
  const exp = useAsync(() => experienceImages(d), [d.id]);
  const cur = tab === 'land' ? land : exp;
  return (
    <section id="sec-gal">
      <h3>גלריה</h3>
      <div className="seg">
        <button className={tab === 'exp' ? 'on' : ''} onClick={() => setTab('exp')}>חוויית הטיול בפועל</button>
        <button className={tab === 'land' ? 'on' : ''} onClick={() => setTab('land')}>נופים ואתרים</button>
        {ours.length > 0 && <button className={tab === 'ours' ? 'on' : ''} onClick={() => setTab('ours')}>התמונות שלנו ({ours.length})</button>}
      </div>
      {tab === 'ours' && <div className="rv-photos big">{ours.map((p, i) => <Photo key={p} id={p} onOpen={() => setLb(i)} />)}</div>}
      {lb !== null && <Lightbox ids={ours} start={lb} onClose={() => setLb(null)} />}
      {tab !== 'ours' && <>
      <p className="fine">{tab === 'exp' ? 'תמונות אמיתיות מ־Wikimedia Commons של רחובות, שווקים, תחבורה, הוסטלים ושבילים — איך זה נראה בשטח, לא רק בפרסומות.' : 'תמונות מהערך בוויקיפדיה.'} כל תמונה מוצגת עם שם הצלם והרישיון.</p>
      {cur.loading ? <div className="loading">טוען תמונות…</div> : <Strip items={cur.data ?? []} empty="לא נמצאו תמונות מתאימות במאגר הפתוח. נסו את הלשונית השנייה או את קישורי הביקורות." />}
      </>}
    </section>
  );
}

function Strip({ items, empty }: { items: Media[]; empty: string }) {
  const [i, setI] = useState(0);
  if (!items.length) return <p className="muted">{empty}</p>;
  const m = items[Math.min(i, items.length - 1)];
  return (
    <div className="gallery">
      <figure>
        <img src={m.thumb} alt={m.title} loading="lazy" />
        <figcaption><a href={m.page} target="_blank" rel="noreferrer">{m.title}</a> · {m.author} · {m.license}</figcaption>
      </figure>
      <div className="thumbs scroll">
        {items.map((x, k) => <button key={x.url} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={x.title}><img src={x.thumb} alt="" loading="lazy" /></button>)}
      </div>
    </div>
  );
}

function Videos({ d, store }: { d: Destination; store: Store }) {
  const v = useAsync(() => videos(d), [d.id]);
  const mine = d.kind === 'country' ? store.s.clips.filter((c) => c.destId && DEST[c.destId]?.country === d.id)
    : store.s.clips.filter((c) => c.destId === d.id || (!c.destId && haversine(c.lat, c.lng, d.lat, d.lng) < 40));
  return (
    <section id="sec-vid">
      <h3>סרטונים</h3>
      <h4>הסרטונים ששמרתם (אינסטגרם, יוטיוב, טיקטוק)</h4>
      {mine.length > 0 && <div className="videos">{mine.map((c) => (
        <figure key={c.id}><ClipEmbed c={c} /><figcaption>{c.place} · {PLATFORM_HE[c.platform]}{c.note ? ` · ${c.note}` : ''}</figcaption></figure>
      ))}</div>}
      {d.kind !== 'country' && <ClipQuickAdd store={store} destId={d.id} />}
      <h4>סרטונים ברישיון חופשי</h4>
      {v.loading ? <div className="loading">מחפש סרטונים ברישיון חופשי…</div> : (v.data?.length ? (
        <div className="videos">
          {v.data.slice(0, 4).map((m) => (
            <figure key={m.url}>
              <video src={m.url} controls preload="none" poster={m.thumb} />
              <figcaption><a href={m.page} target="_blank" rel="noreferrer">{m.title}</a> · {m.author} · {m.license}</figcaption>
            </figure>
          ))}
        </div>
      ) : <p className="muted">אין סרטונים ברישיון חופשי למקום הזה במאגר הפתוח.</p>)}
      <p className="links">
        <a href={`https://www.instagram.com/explore/tags/${d.en.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase()}/`} target="_blank" rel="noreferrer">סרטונים ותמונות באינסטגרם <IconExt /></a>
        <a href={youtubeSearch(d)} target="_blank" rel="noreferrer">ולוגים של תרמילאים ביוטיוב <IconExt /></a>
        <a href={youtubeSearch(d, true)} target="_blank" rel="noreferrer">סרטונים של מטיילים ישראלים <IconExt /></a>
      </p>
    </section>
  );
}

function SourceView({ blocks }: { blocks: SourceBlock[] }) {
  return <>{blocks.map((b) => (
    <details key={b.url + b.title} className="src" open={b.title === 'Overview' || b.lang === 'he'}>
      <summary>{b.title}</summary>
      <div dir={b.lang === 'en' ? 'ltr' : 'rtl'} lang={b.lang}>{b.text.map((t, i) => <p key={i}>{t}</p>)}</div>
      <p className="fine"><a href={b.url} target="_blank" rel="noreferrer">מקור <IconExt /></a> · {b.license}</p>
    </details>
  ))}</>;
}

function Reviews({ d, store }: { d: Destination; store: Store }) {
  const en = useAsync(() => wikivoyage(d), [d.id]);
  const he = useAsync(() => heWikivoyage(d), [d.id]);
  const links = reviewLinks(d);
  const { s, addNote, removeNote } = store;
  const [txt, setTxt] = useState('');
  const notes = s.notes[d.id] ?? [];
  return (
    <section id="sec-rev">
      <h3>ביקורות ומקורות</h3>
      <div className="notice">
        המערכת לא ממציאה ביקורות או ציטוטים. מוצג כאן רק תוכן ממקורות ברישיון פתוח (ויקימסע, שנכתב על ידי מטיילים), עם קרדיט מלא,
        וקישורים ישירים לקהילות ביקורות של תרמילאים. ציטוט ביקורות מאתרים כמו Tripadvisor או Reddit דורש הסכם רישוי או API בתשלום, ולכן הן מוצגות כקישור.
      </div>
      <h4>אטרקציות וסיורים</h4>
      <p className="links">{links.attractions.map((l) => <a key={l.name} href={l.url} target="_blank" rel={l.url.includes('partner_id=') ? 'noreferrer sponsored' : 'noreferrer'}>{l.name} <IconExt /></a>)}</p>
      <p className="fine">קישור שותף: אם מזמינים דרכו, GetYourGuide משלמת לנו עמלה, והמחיר אצלכם לא משתנה.</p>
      <h4>לינה</h4>
      <p className="links">{links.lodging.map((l) => <a key={l.name} href={l.url} target="_blank" rel="noreferrer">{l.name} <IconExt /></a>)}</p>

      <h4>אפליקציות למקום הזה</h4>
      <p className="links">{placeAppLinks(d, DEST[d.country]?.en ?? '').map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" title={l.note}>{l.label}{l.note ? <small> · {l.note}</small> : null} <IconExt /></a>)}</p>

      <h4>מטיילים ישראלים — בנפרד</h4>
      {he.loading ? <div className="loading">בודק בוויקימסע העברי…</div> : he.data?.length ? <SourceView blocks={he.data} /> : <p className="muted">אין עדיין ערך בוויקימסע העברי למקום הזה.</p>}
      <p className="links">{links.israeli.map((l) => <a key={l.name} href={l.url} target="_blank" rel="noreferrer">{l.name} <IconExt /></a>)}
        {mizrahnikLinks(d.kind === 'country' ? d.id : d.country).map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">מזרחניק: {l.name} <IconExt /></a>)}</p>

      <h4>מטיילים בטיולים ארוכים ותרמילאים</h4>
      {en.loading ? <div className="loading">טוען מוויקימסע…</div> : en.data?.length ? <SourceView blocks={en.data} /> : <p className="muted">לא נמצא ערך בוויקימסע.</p>}
      <p className="links">{links.backpackers.map((l) => <a key={l.name} href={l.url} target="_blank" rel="noreferrer">{l.name} <IconExt /></a>)}</p>

      <h4>הערות ששמעתי ממטיילים אחרים (חיובי / שלילי)</h4>
      <p className="fine">שמרו כאן מה שקראתם או שמעתם ממטיילים אחרים — זה נשמר אצלכם בלבד.</p>
      <form className="note-form" onSubmit={(e) => e.preventDefault()}>
        <input id={`note-${d.id}`} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="למשל: חברים המליצו על הוסטל X; שמעתי שהאוטובוס הלילי מסוכן" />
        <button type="button" className="pill like" disabled={!txt.trim()} onClick={() => { addNote(d.id, txt.trim(), 'pos'); setTxt(''); }}>+ חיובי</button>
        <button type="button" className="pill nope" disabled={!txt.trim()} onClick={() => { addNote(d.id, txt.trim(), 'neg'); setTxt(''); }}>− שלילי</button>
      </form>
      <ul className="notes">{notes.map((n) => <li key={n.at} className={n.tone}><span>{n.tone === 'pos' ? '+' : '−'}</span>{n.text}<button className="linkish" onClick={() => removeNote(d.id, n.at)}>מחיקה</button></li>)}</ul>
    </section>
  );
}

function DaysSection({ d, store }: { d: Destination; store: Store }) {
  const { s, setActivities, setLock } = store;
  const acts = selectedActs(d, s);
  const calc = stayDays(d, acts, s.profile);
  const toggle = (id: string) => setActivities(d.id, acts.includes(id) ? acts.filter((a) => a !== id) : [...acts, id]);
  const lock = s.locks[d.id];
  const dc = personDayCost(d, s.profile);
  const actCost = d.activities.filter((a) => acts.includes(a.id)).reduce((t, a) => t + a.cost, 0);
  return (
    <section id="sec-days">
      <h3>אטרקציות וכמה ימים להישאר</h3>
      <div className="stay-bar">
        {(['min', 'ideal', 'max'] as const).map((k) => <div key={k} className={`sb sb-${k}`}><b>{d.stay[k]}</b><span>{k === 'min' ? 'מינימום' : k === 'ideal' ? 'אידאלי' : 'מקסימום'}</span></div>)}
        <div className="sb sb-you"><b>{calc.days}</b><span>מותאם לבחירות שלך</span></div>
      </div>
      <p>{d.stay.why}</p>
      <p className="calc">{calc.explain}</p>
      <ul className="acts">
        {d.activities.map((a) => (
          <li key={a.id}>
            <label className="check">
              <input id={`act-${d.id}-${a.id}`} type="checkbox" checked={acts.includes(a.id)} onChange={() => toggle(a.id)} />
              <span><b>{a.he}</b> · {a.days === 0.5 ? 'חצי יום' : `${a.days} ${a.days === 1 ? 'יום' : 'ימים'}`} · {a.cost ? money(a.cost) : 'חינם'}
                {a.note && <small>{a.note}</small>}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="muted">עלות משוערת כאן: {calc.days} ימים × {money(dc)} + פעילויות {money(actCost)} = <b>{money(calc.days * dc + actCost)}</b> לאדם.
        <button className="linkish" onClick={() => setActivities(d.id, defaultActs(d, s.profile))}>איפוס לברירת המחדל</button></p>
      <div className="lock-box">
        <h4><IconLock /> תאריכים והזמנות נעולים</h4>
        <p className="fine">יש לכם הזמנה (טרק, טיסה, הוסטל)? נעלו תאריך התחלה ו/או מספר ימים — המנוע יבנה סביבם בכל חישוב מחדש.</p>
        <div className="row">
          <label>התחלה <input id={`lock-start-${d.id}`} type="date" value={lock?.start ?? ''} onChange={(e) => setLock(d.id, { ...lock, start: e.target.value || undefined })} /></label>
          <label>ימים <input id={`lock-days-${d.id}`} type="number" min={1} max={60} value={lock?.days ?? ''} onChange={(e) => setLock(d.id, { ...lock, days: e.target.value ? Number(e.target.value) : undefined })} /></label>
          <label>הערה <input id={`lock-note-${d.id}`} value={lock?.note ?? ''} placeholder="מספר הזמנה" onChange={(e) => setLock(d.id, { ...lock, note: e.target.value })} /></label>
          {lock && <button className="linkish" onClick={() => setLock(d.id, null)}>שחרור נעילה</button>}
        </div>
      </div>
    </section>
  );
}

function Bar({ r, label }: { r: Rating; label: string }) {
  return (
    <div className="rate">
      <div className="rate-top"><span>{label}</span><span className="dots" aria-label={`${r.score} מתוך 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= r.score ? 'on' : ''} />)}</span></div>
      <p>{r.note}</p>
    </div>
  );
}

function Practical({ d, store }: { d: Destination; store: Store }) {
  const s = store.s;
  const win = windowMonths(s);
  const fit = seasonFitInWindow(d, s);
  return (
    <section id="sec-prac">
      <h3>עונה, עלויות, הגעה, חיי חברה ובטיחות</h3>
      <div className="months" role="img" aria-label="עונות לאורך השנה">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <div key={m} className={`m ${d.best.includes(m) ? 'best' : d.ok.includes(m) ? 'ok' : 'bad'} ${win.includes(m) ? 'win' : ''}`}>
            <span>{monthName(m).slice(0, 3)}</span>
          </div>
        ))}
      </div>
      <p className="legend"><i className="best" /> מומלץ <i className="ok" /> מעבר <i className="bad" /> לא מומלץ <i className="win" /> חלון הטיול שלך · {fit === 'best' ? 'יש חפיפה טובה לחלון שלך' : fit === 'ok' ? 'רק עונת מעבר בחלון שלך' : 'לא בעונה בחלון שלך'}</p>
      <WeatherChart d={d} win={win} />
      <p>{d.seasonNote}{d.strictSeason ? ' מחוץ לעונה המקום סגור או מסוכן — המנוע לא ישבץ אותו אז אלא אם סימנתם חובה.' : ''}</p>
      <div className="costs">
        {(['חסכוני', 'בינוני', 'נוח'] as const).map((l, i) => <div key={l} className={i === ({ budget: 0, mix: 0, mid: 1, comfort: 2 } as const)[s.profile.comfort] ? 'on' : ''}><b>{money(d.cost[i])}</b><span>{l} / יום</span></div>)}
      </div>
      <p className="fine">הערכות לשנת 2026 לאדם ליום: לינה, אוכל ותחבורה מקומית. בלי סיורים ופעילויות.</p>
      <Bar r={d.access} label="נוחות ההגעה" />
      <Bar r={d.social} label="חיי חברה" />
      <Bar r={d.safety} label="בטיחות" />
      {d.airport && <p className="muted">שדה תעופה קרוב: {d.airport}</p>}
    </section>
  );
}

function WeatherChart({ d, win }: { d: Destination; win: number[] }) {
  const c = useClimate(d);
  if (!c) return <p className="fine">טוען נתוני מזג אוויר…</p>;
  const hi = Math.max(...c.months.map((m) => m.tmax)), lo = Math.min(...c.months.map((m) => m.tmin));
  const span = Math.max(1, hi - lo);
  const best = c.months.filter((m) => d.best.includes(m.m));
  return (
    <div className="wx">
      <h4>מזג אוויר לאורך השנה</h4>
      <div className="wx-grid" role="img" aria-label="טמפרטורות וימי גשם לפי חודש">
        {c.months.map((m) => (
          <div key={m.m} className={`wx-m${win.includes(m.m) ? ' win' : ''}${d.best.includes(m.m) ? ' best' : ''}`} title={`${monthName(m.m)}: ${m.tmax}°/${m.tmin}°, ${m.rainDays} ימי גשם (${m.rainMm} מ״מ) · ${feel(m)}`}>
            <b>{m.tmax}°</b>
            <span className="wx-bar" style={{ bottom: `${((m.tmin - lo) / span) * 70}%`, height: `${Math.max(6, ((m.tmax - m.tmin) / span) * 70)}%` }} />
            <small>{m.tmin}°</small>
            <i className="wx-rain" style={{ height: `${Math.min(100, m.rainDays * 3.3)}%` }} />
            <em>{monthName(m.m).slice(0, 3)}</em>
          </div>
        ))}
      </div>
      <p className="fine">
        {best.length > 0 && <>בעונה המומלצת: {Math.round(best.reduce((a, m) => a + m.tmax, 0) / best.length)}° ביום, {Math.round(best.reduce((a, m) => a + m.rainDays, 0) / best.length)} ימי גשם בחודש בממוצע. </>}
        כחול = ימי גשם בחודש · ממוצע מדוד {c.years}, {c.source} (CC BY 4.0). בהרים גבוהים קר יותר מהנקודה שנמדדה.
      </p>
    </div>
  );
}
