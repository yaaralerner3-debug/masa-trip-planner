import { useMemo, useRef, useState } from 'react';
import type { JournalEntry, Plan } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { DEST } from '../data';
import { TRUTHS } from '../data/truthDare';
import { compress, deletePhoto, putPhoto, usePhotoUrl } from '../services/photos';
import { byDay, journalText, photoBook, stopOn } from '../engine/journal';
import { localKey } from '../engine/reminders';
import { fill } from '../engine/tod';

export type JournalTab = 'write' | 'days' | 'book';
const MOODS: [1 | 2 | 3 | 4 | 5, string, string][] = [[5, '🤩', 'מדהים'], [4, '😊', 'טוב'], [3, '😐', 'ככה'], [2, '😔', 'עצוב'], [1, '😫', 'קשה']];
const MOOD = Object.fromEntries(MOODS.map(([k, e]) => [k, e])) as Record<number, string>;
const today = () => localKey(new Date()).slice(0, 10);
const heDate = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d + 'T12:00:00').toLocaleDateString('he-IL', o);

export function Journal({ store, plan }: { store: Store; plan: Plan | null }) {
  const [tab, setTab] = useState<JournalTab>(() => (store.s.journal.some((j) => j.type === 'note') ? 'days' : 'write'));
  const [edit, setEdit] = useState<JournalEntry | null>(null);
  return (
    <section className="journal">
      <div className="seg gear-tabs j-tabs" role="tablist">
        {([['write', '✍️ לכתוב'], ['days', '📅 לפי ימים'], ['book', '📖 ספר תמונות']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); if (k !== 'write') setEdit(null); }}>{l}</button>
        ))}
      </div>
      {tab === 'write' && <Editor key={edit?.id ?? 'new'} store={store} plan={plan} init={edit} done={() => { setEdit(null); setTab('days'); }} />}
      {tab === 'days' && <Days store={store} onEdit={(e) => { setEdit(e); setTab('write'); }} onWrite={() => setTab('write')} />}
      {tab === 'book' && <Book store={store} plan={plan} />}
    </section>
  );
}

function Editor({ store, plan, init, done }: { store: Store; plan: Plan | null; init: JournalEntry | null; done: () => void }) {
  const { addJournal } = store;
  const [date, setDate] = useState(init?.date ?? today());
  const [place, setPlace] = useState<string>(init?.place ?? stopOn(plan, init?.date ?? today()) ?? '');
  const [mood, setMood] = useState(init?.mood);
  const [title, setTitle] = useState(init?.title ?? '');
  const [text, setText] = useState(init?.text ?? '');
  const [people, setPeople] = useState(init?.people ?? '');
  const [photos, setPhotos] = useState<string[]>(init?.photos ?? []);
  const [fav, setFav] = useState(!!init?.fav);
  const [busy, setBusy] = useState(false);
  const [idea, setIdea] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const places = useMemo(() => {
    const ids = [...new Set([...(plan?.stops ?? []).map((x) => x.id), ...(place ? [place] : [])])];
    return ids.filter((id) => DEST[id]);
  }, [plan, place]);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const ids: string[] = [];
      for (const f of Array.from(files)) { const id = 'j-' + newId(); await putPhoto(id, await compress(f)); ids.push(id); }
      setPhotos((p) => [...p, ...ids]);
    } finally { setBusy(false); }
  };
  const save = () => {
    // photos removed while editing are deleted from the phone
    for (const id of (init?.photos ?? []).filter((x) => !photos.includes(x))) void deletePhoto(id);
    addJournal({ id: init?.id ?? newId(), at: init?.at ?? Date.now(), date, type: init?.type ?? 'note', prompt: init?.prompt, done: init?.done, text: text.trim(), title: title.trim() || undefined, mood, people: people.trim() || undefined, photos, fav, place: place || undefined });
    done();
  };
  const ask = () => setIdea(fill(TRUTHS[Math.floor(Math.random() * TRUTHS.length)], place ? DEST[place] : null));

  return (
    <div className="card-lite j-editor">
      <div className="j-row">
        <label>תאריך <input id="j-date" type="date" value={date} onChange={(e) => { setDate(e.target.value); if (!init) setPlace(stopOn(plan, e.target.value) ?? place); }} /></label>
        <label>איפה <select id="j-place" value={place} onChange={(e) => setPlace(e.target.value)}>
          <option value="">—</option>
          {places.map((id) => <option key={id} value={id}>{DEST[id].he}</option>)}
        </select></label>
      </div>
      <div className="chips j-moods" role="group" aria-label="איך היה היום">
        {MOODS.map(([k, e, l]) => <button key={k} type="button" className={`chip ${mood === k ? 'on' : ''}`} aria-pressed={mood === k} onClick={() => setMood(mood === k ? undefined : k)}><span aria-hidden>{e}</span> {l}</button>)}
      </div>
      <input id="j-title" className="j-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="כותרת ליום (לא חובה)" aria-label="כותרת" />
      {init?.prompt && <p className="j-prompt">{init.prompt}</p>}
      {idea && <p className="j-prompt">💡 {idea}</p>}
      <textarea id="j-text" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="מה קרה היום? מה ראית, טעמת, הרגשת…" />
      <button type="button" className="linkish" onClick={ask}>💡 לא יודע/ת מה לכתוב? שאלה להתחלה</button>
      <input id="j-people" value={people} onChange={(e) => setPeople(e.target.value)} placeholder="👥 עם מי? את מי פגשת?" aria-label="אנשים" />
      <div className="j-photos">
        {photos.map((id) => <div key={id} className="j-ph"><Thumb id={id} /><button type="button" onClick={() => setPhotos((p) => p.filter((x) => x !== id))} aria-label="הסרת תמונה">✕</button></div>)}
        <button type="button" className="j-ph add" onClick={() => file.current?.click()} disabled={busy}>{busy ? '…' : '📷 תמונות'}</button>
        <input ref={file} id="j-file" type="file" accept="image/*" multiple hidden onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
      </div>
      <label className="row-check"><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} /> ⭐ יום מיוחד (ראשון בספר התמונות)</label>
      <div className="remind-actions">
        <button type="button" id="j-save" className="btn primary" disabled={busy || (!text.trim() && !photos.length && !title.trim())} onClick={save}>{init ? 'שמירה' : 'שמירה ביומן'}</button>
        {init && <button type="button" className="btn ghost" onClick={done}>ביטול</button>}
      </div>
      <p className="fine">🔒 היומן והתמונות נשמרים רק בטלפון הזה ולא נשלחים לאף אחד. כדאי לגבות מדי פעם (בלשונית "לפי ימים").</p>
    </div>
  );
}

export function Thumb({ id, className }: { id: string; className?: string }) {
  const u = usePhotoUrl(id);
  return u ? <img src={u} alt="" className={className} loading="lazy" /> : <span className={`ph-empty ${className ?? ''}`} />;
}

function Days({ store, onEdit, onWrite }: { store: Store; onEdit: (e: JournalEntry) => void; onWrite: () => void }) {
  const { s, removeJournal } = store;
  const [onlyPh, setOnlyPh] = useState(false);
  const days = useMemo(() => byDay(s.journal.filter((e) => !onlyPh || e.photos?.length), s.profile.startDate), [s.journal, s.profile.startDate, onlyPh]);
  const nPhotos = s.journal.reduce((a, e) => a + (e.photos?.length ?? 0), 0);
  const del = (e: JournalEntry) => { if (!confirm('למחוק את הרשומה מהיומן?')) return; for (const id of e.photos ?? []) void deletePhoto(id); removeJournal(e.id); };
  const backup = () => {
    const url = URL.createObjectURL(new Blob([journalText(s.journal, s.profile.startDate)], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'masa-journal.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  if (!s.journal.length) return <div className="card-lite"><p>היומן עוד ריק.</p><button type="button" className="btn primary" onClick={onWrite}>✍️ לכתוב את היום הראשון</button></div>;
  return (
    <>
      <div className="j-bar">
        <span>{s.journal.length} רשומות · {nPhotos} תמונות</span>
        <label className="row-check"><input type="checkbox" checked={onlyPh} onChange={(e) => setOnlyPh(e.target.checked)} /> רק עם תמונות</label>
        <button type="button" className="btn" id="j-backup" onClick={backup}>⬇️ גיבוי טקסט</button>
      </div>
      <ol className="j-days">
        {days.map((d) => (
          <li key={d.date} className="j-day">
            <header><b>{d.n > 0 ? `יום ${d.n}` : 'לפני הטיול'}</b><span>{heDate(d.date)}</span>{d.place && DEST[d.place] && <em>📍 {DEST[d.place].he}</em>}</header>
            {d.entries.map((e) => (
              <article key={e.id} className={`j-entry t-${e.type}`}>
                <div className="j-head">
                  <span>{e.type === 'note' ? (e.mood ? MOOD[e.mood] : '📝') : e.type === 'truth' ? '📖' : e.done === false ? '🎯' : '⚡'}</span>
                  <b>{e.title ?? (e.type === 'note' ? '' : e.prompt)}</b>{e.fav && <span title="יום מיוחד">⭐</span>}
                </div>
                {e.type === 'note' && e.prompt && <small className="j-prompt">{e.prompt}</small>}
                {e.text && <p>{e.text}</p>}
                {!!e.photos?.length && <div className={`j-grid n${Math.min(e.photos.length, 4)}`}>{e.photos.map((id) => <Thumb key={id} id={id} />)}</div>}
                {e.people && <small>👥 {e.people}</small>}
                <div className="j-acts"><button type="button" className="linkish" onClick={() => onEdit(e)}>עריכה</button><button type="button" className="linkish danger" onClick={() => del(e)}>מחיקה</button></div>
              </article>
            ))}
          </li>
        ))}
      </ol>
      <p className="fine">הגיבוי שומר את הטקסט. התמונות נשארות גם בגלריה של הטלפון אם צילמת משם.</p>
    </>
  );
}

const BOOK_KEY = 'trip-planner-book';
function Book({ store, plan }: { store: Store; plan: Plan | null }) {
  const { s } = store;
  const pages = useMemo(() => photoBook(s, plan), [s, plan]);
  const saved = (() => { try { return JSON.parse(localStorage.getItem(BOOK_KEY) || '{}'); } catch { return {}; } })();
  const [title, setTitle] = useState<string>(saved.title ?? 'המסע שלנו');
  const [sub, setSub] = useState<string>(saved.sub ?? (s.me.name ? s.me.name : ''));
  const [style, setStyle] = useState<'polaroid' | 'clean'>(saved.style ?? 'polaroid');
  const persist = (p: object) => localStorage.setItem(BOOK_KEY, JSON.stringify({ title, sub, style, ...p }));
  const cover = pages.flatMap((p) => p.photos)[0];
  const from = pages[0]?.from, to = pages[pages.length - 1]?.to;
  const countries = [...new Set(pages.map((p) => DEST[p.place]?.country).filter(Boolean))].map((c) => DEST[c!]?.he).join(' · ');

  if (!pages.length) return <div className="card-lite"><p>📖 הספר נבנה מהיומן: כל מקום שכתבת עליו או צילמת בו מקבל עמוד, עם התמונות והמילים שלך.</p><p className="fine">מוסיפים רשומה עם תמונות ובוחרים "איפה", והעמוד הראשון יופיע כאן.</p></div>;
  return (
    <>
      <div className="card-lite book-set">
        <label>שם הספר <input id="book-title" value={title} onChange={(e) => { setTitle(e.target.value); persist({ title: e.target.value }); }} /></label>
        <label>מתחת לשם <input value={sub} onChange={(e) => { setSub(e.target.value); persist({ sub: e.target.value }); }} placeholder="יערה וזיו" /></label>
        <div className="chips">{(['polaroid', 'clean'] as const).map((k) => <button key={k} type="button" className={`chip ${style === k ? 'on' : ''}`} onClick={() => { setStyle(k); persist({ style: k }); }}>{k === 'polaroid' ? '📸 פולרואיד' : '▫️ נקי'}</button>)}</div>
        <div className="remind-actions"><button type="button" id="book-print" className="btn primary" onClick={() => window.print()}>🖨️ הדפסה / שמירה כ־PDF</button></div>
        <p className="fine">{pages.length} עמודים + כריכה. באייפון: הדפסה ← שיתוף ← שמירה לקבצים כ־PDF. את ה־PDF אפשר לשלוח לכל שירות הדפסת אלבומים.</p>
      </div>
      <div className={`book s-${style}`} id="photo-book">
        <section className="book-page cover">
          {cover && <Thumb id={cover} className="cover-img" />}
          <div><h1>{title}</h1>{sub && <p>{sub}</p>}{from && <small>{heDate(from, { day: 'numeric', month: 'long', year: 'numeric' })}{to && to !== from ? ` – ${heDate(to, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</small>}{countries && <small>{countries}</small>}</div>
        </section>
        {pages.map((p) => (
          <section key={p.place} className="book-page">
            <header><h2>{DEST[p.place].he}</h2><small>{DEST[DEST[p.place].country]?.he}{p.from ? ` · ${heDate(p.from, { day: 'numeric', month: 'short' })}${p.to !== p.from ? `–${heDate(p.to, { day: 'numeric', month: 'short' })}` : ''}` : ''}{p.rating ? ` · ${'★'.repeat(p.rating)}` : ''}</small></header>
            {p.photos.length > 0 && <div className={`book-photos n${Math.min(p.photos.length, 6)}`}>{p.photos.slice(0, 6).map((id) => <figure key={id}><Thumb id={id} /></figure>)}</div>}
            {p.quotes.slice(0, 3).map((q, i) => <blockquote key={i}>{q.title && <b>{q.title}</b>}<p>{q.text.length > 420 ? q.text.slice(0, 400) + '…' : q.text}</p></blockquote>)}
          </section>
        ))}
      </div>
    </>
  );
}
