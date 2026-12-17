import { useRef, useState } from 'react';
import type { Store } from '../store';
import { buildBundle, bundleFile, isBundle, mergeBundle } from '../services/share';

/** Two travellers, no server: send an update file, the other merges it. */
export function ShareBox({ store }: { store: Store }) {
  const { s, apply } = store;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [dl, setDl] = useState<{ url: string; name: string } | null>(null);
  const inp = useRef<HTMLInputElement>(null);
  const friends = Object.values(s.friends);

  const send = async () => {
    setBusy(true); setMsg(''); setDl(null);
    try {
      const file = bundleFile(await buildBundle(s));
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      const fallback = () => {
        setDl({ url: URL.createObjectURL(file), name: file.name });
        setMsg('הקובץ מוכן — הורידו אותו ושלחו לחבר בוואטסאפ, במייל או בדרייב.');
      };
      if (nav.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'עדכון לטיול', text: `העדכון של ${s.me.name || 'החבר/ה שלך'} לתכנון הטיול — פתחו את האפליקציה ← הטיול שלי ← קבלת עדכון מחבר` }); setMsg('נשלח.'); }
        catch (e) { if ((e as Error).name !== 'AbortError') fallback(); }
      } else fallback();
    } catch { setMsg('לא הצלחתי ליצור את הקובץ.'); }
    setBusy(false);
  };
  const receive = async (f?: File) => {
    if (!f) return;
    setBusy(true); setMsg('');
    try {
      const data = JSON.parse(await f.text());
      if (!isBundle(data)) { setMsg('זה לא קובץ עדכון מהאפליקציה (אולי זה קובץ גיבוי? אותו טוענים ב"שחזור מגיבוי").'); setBusy(false); return; }
      const r = await mergeBundle(s, data);
      apply(() => r.state);
      setMsg(r.friend
        ? `התעדכן מ${r.friend}: ${r.added} ביקורות חדשות, ${r.updated} עודכנו, ${r.photos} תמונות, ${r.clips} סרטונים. הבחירות של ${r.friend} מוצגות עכשיו על הכרטיסים.`
        : `זה קובץ שלך — מוזגו ${r.added} ביקורות ו-${r.photos} תמונות.`);
    } catch { setMsg('הקובץ לא תקין.'); }
    setBusy(false);
  };

  return (
    <fieldset className="share">
      <legend>מטיילים ביחד</legend>
      <p className="fine">כל אחד מכם מחזיק את האפליקציה אצלו. כדי להתעדכן — אחד שולח עדכון, השני קולט אותו. הביקורות, התמונות והסרטונים של שניכם מתמזגים; כל אחד שומר על ההחלקות שלו ורואה ליד כל יעד מה השני בחר. אין שרת — שום דבר לא עולה לאינטרנט.</p>
      {!s.me.name && <p className="warn">הגדירו קודם את השם שלכם למעלה, כדי שהחבר יידע ממי העדכון.</p>}
      <div className="row">
        <button type="button" className="primary" onClick={send} disabled={busy}>{busy ? 'מכין…' : 'שליחת עדכון לחבר'}</button>
        <button type="button" className="pill" onClick={() => inp.current?.click()} disabled={busy}>קבלת עדכון מחבר</button>
        <input ref={inp} type="file" accept="application/json,.json" hidden onChange={(e) => { receive(e.target.files?.[0]); e.target.value = ''; }} />
        {dl && <a className="pill like" href={dl.url} download={dl.name}>הורדת קובץ העדכון</a>}
      </div>
      {msg && <p role="status">{msg}</p>}
      {friends.length > 0 && <p className="muted">מחוברים: {friends.map((f) => `${f.name} (עדכון אחרון ${new Date(f.at).toLocaleDateString('he-IL')})`).join(', ')}</p>}
    </fieldset>
  );
}
