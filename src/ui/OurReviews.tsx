import { useRef, useState } from 'react';
import type { Destination, Review } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { compress, deletePhoto, putPhoto, usePhotoUrl } from '../services/photos';
import { heDate, todayStr } from '../engine/geo';
import { friendsChoices } from '../services/share';
import { IconStar } from './Icons';

const CH_HE = { like: 'כן', must: 'חובה', maybe: 'אולי', nope: 'לא' } as const;

export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (v: 1 | 2 | 3 | 4 | 5) => void; size?: number }) {
  return (
    <span className="stars" role={onChange ? 'radiogroup' : 'img'} aria-label={`${value} מתוך 5`}>
      {[1, 2, 3, 4, 5].map((i) => onChange
        ? <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} כוכבים`} className={i <= value ? 'on' : ''} style={{ width: size + 10, height: size + 10 }} onClick={() => onChange(i as 1)}><IconStar /></button>
        : <i key={i} className={i <= value ? 'on' : ''} style={{ width: size, height: size }}><IconStar /></i>)}
    </span>
  );
}

export function Photo({ id, onOpen, className }: { id: string; onOpen?: () => void; className?: string }) {
  const url = usePhotoUrl(id);
  if (!url) return <span className={`ph-empty ${className ?? ''}`} />;
  return onOpen
    ? <button type="button" className={`ph ${className ?? ''}`} onClick={onOpen} aria-label="הגדלת התמונה"><img src={url} alt="" loading="lazy" /></button>
    : <img className={className} src={url} alt="" loading="lazy" />;
}

export function Lightbox({ ids, start, onClose }: { ids: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const url = usePhotoUrl(ids[i]);
  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-label="תמונה">
      {url && <img src={url} alt="" onClick={(e) => e.stopPropagation()} />}
      {ids.length > 1 && <div className="lb-nav" onClick={(e) => e.stopPropagation()}>
        <button className="pill" onClick={() => setI((i - 1 + ids.length) % ids.length)}>הקודמת</button>
        <span>{i + 1} / {ids.length}</span>
        <button className="pill" onClick={() => setI((i + 1) % ids.length)}>הבאה</button>
      </div>}
    </div>
  );
}

export const reviewsFor = (s: Store['s'], id: string) => s.reviews.filter((r) => r.destId === id);
export function avgRating(rs: Review[]) { return rs.length ? rs.reduce((a, r) => a + r.rating, 0) / rs.length : 0; }

function ReviewForm({ d, store, edit, onDone }: { d: Destination; store: Store; edit?: Review; onDone: () => void }) {
  const { s, saveReview } = store;
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(edit?.rating ?? 5);
  const [text, setText] = useState(edit?.text ?? '');
  const [visited, setVisited] = useState(edit?.visited ?? todayStr());
  const [photos, setPhotos] = useState<string[]>(edit?.photos ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const added = useRef<string[]>([]);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true); setErr('');
    try {
      const ids: string[] = [];
      for (const f of [...files].slice(0, 12)) {
        if (!f.type.startsWith('image/')) continue;
        const id = newId();
        await putPhoto(id, await compress(f));
        ids.push(id); added.current.push(id);
      }
      setPhotos((p) => [...p, ...ids]);
    } catch { setErr('לא הצלחתי לקרוא את התמונה. נסו קובץ JPG/PNG.'); }
    setBusy(false);
  };
  const cancel = () => { added.current.forEach((id) => deletePhoto(id)); onDone(); };
  const save = () => {
    const now = Date.now();
    saveReview({
      id: edit?.id ?? newId(), destId: d.id, authorId: s.me.id, author: s.me.name || 'אני',
      rating, text: text.trim(), visited: visited || undefined, photos, at: edit?.at ?? now, updatedAt: now,
    });
    (edit?.photos ?? []).filter((p) => !photos.includes(p)).forEach((p) => deletePhoto(p));
    onDone();
  };

  return (
    <form className="review-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="row"><b>הדירוג שלך</b><Stars value={rating} onChange={setRating} /></div>
      <label>מה חשבת?<textarea id={`rv-text-${d.id}`} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="מה היה מעולה, מה פחות, טיפ למי שמגיע אחרינו, איפה ישנו ואכלנו" /></label>
      <label>מתי היית שם<input id={`rv-date-${d.id}`} type="date" value={visited} onChange={(e) => setVisited(e.target.value)} /></label>
      <div className="rv-photos">
        {photos.map((p) => (
          <span key={p} className="rv-ph"><Photo id={p} />
            <button type="button" aria-label="הסרת תמונה" onClick={() => setPhotos(photos.filter((x) => x !== p))}>×</button></span>
        ))}
        <button type="button" className="add-ph" onClick={() => file.current?.click()} disabled={busy}>{busy ? 'מעבד…' : '+ תמונות מהמקום'}</button>
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>
      {err && <p className="err">{err}</p>}
      {!s.me.name && <p className="fine">טיפ: הגדירו את השם שלכם בלשונית "הטיול שלי" כדי שהחבר יראה מי כתב.</p>}
      <div className="row">
        <button type="submit" className="primary" disabled={busy || (!text.trim() && !photos.length)}>{edit ? 'שמירת שינויים' : 'פרסום הביקורת'}</button>
        <button type="button" className="pill" onClick={cancel}>ביטול</button>
      </div>
    </form>
  );
}

export function OurReviews({ d, store }: { d: Destination; store: Store }) {
  const { s, deleteReview } = store;
  const [editing, setEditing] = useState<Review | 'new' | null>(null);
  const [lb, setLb] = useState<{ ids: string[]; i: number } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const rs = reviewsFor(s, d.id);
  const fc = friendsChoices(s, d.id);
  const mine = s.choices[d.id];

  return (
    <section id="sec-ours">
      <h3>הביקורות והתמונות שלנו</h3>
      {(fc.length > 0 || mine) && (
        <p className="who-chose">
          {mine && <span className={`chip c-${mine}`}>{s.me.name || 'אני'}: {CH_HE[mine]}</span>}
          {fc.map((f) => <span key={f.name} className={`chip c-${f.choice}`}>{f.name}: {CH_HE[f.choice]}</span>)}
        </p>
      )}
      {rs.length > 0 && <p className="muted">ממוצע שלנו: <Stars value={Math.round(avgRating(rs))} size={16} /> {avgRating(rs).toFixed(1)} · {rs.length} ביקורות</p>}
      <ul className="our-reviews">
        {rs.map((r) => (
          <li key={r.id}>
            {editing && editing !== 'new' && editing.id === r.id ? <ReviewForm d={d} store={store} edit={r} onDone={() => setEditing(null)} /> : <>
              <div className="rv-head">
                <span className="avatar" aria-hidden>{(r.author || '?').slice(0, 1)}</span>
                <b>{r.author}</b><Stars value={r.rating} size={15} />
                {r.visited && <small>ביקור: {heDate(r.visited)}</small>}
              </div>
              {r.text && <p className="rv-text">{r.text}</p>}
              {r.photos.length > 0 && <div className="rv-photos">{r.photos.map((p, i) => <Photo key={p} id={p} onOpen={() => setLb({ ids: r.photos, i })} />)}</div>}
              {r.authorId === s.me.id && <div className="row">
                <button className="linkish" onClick={() => setEditing(r)}>עריכה</button>
                {confirmDel === r.id
                  ? <><span>למחוק את הביקורת?</span><button className="pill nope" onClick={() => { deleteReview(r.id); r.photos.forEach((p) => deletePhoto(p)); setConfirmDel(null); }}>מחיקה</button><button className="pill" onClick={() => setConfirmDel(null)}>ביטול</button></>
                  : <button className="linkish" onClick={() => setConfirmDel(r.id)}>מחיקה</button>}
              </div>}
            </>}
          </li>
        ))}
      </ul>
      {editing === 'new'
        ? <ReviewForm d={d} store={store} onDone={() => setEditing(null)} />
        : <button className="pill like" onClick={() => setEditing('new')}>+ כתיבת ביקורת והוספת תמונות</button>}
      {!rs.length && editing !== 'new' && <p className="fine">הייתם כאן? כתבו מה חשבתם והעלו תמונות. כדי שהחבר יראה, שלחו לו עדכון מלשונית "הטיול שלי".</p>}
      {lb && <Lightbox ids={lb.ids} start={lb.i} onClose={() => setLb(null)} />}
    </section>
  );
}
