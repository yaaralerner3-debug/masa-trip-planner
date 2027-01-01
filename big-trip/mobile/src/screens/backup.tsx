import { router } from 'expo-router';
import { useState } from 'react';
import { Screen } from '@/components/screen';
import { Button, Card, Note, T } from '@/components/ui';
import { countPlaces } from '@/engine/dates';
import { totalDays } from '@/engine/route';
import { chooseBackup, restore, shareBackup } from '@/state/backup-file';
import { filesOf } from '@/state/model';
import { isLinked, leave } from '@/state/sync';
import { useStore } from '@/state/store';
import { ask, tell } from '@/utils/ask';

export function Backup() {
  const s = useStore(), [busy, setBusy] = useState(false), docs = s.people.reduce((n, p) => n + p.documents.length, 0), photos = s.people.flatMap((p) => p.diary.flatMap((d) => d.photos)), size = Math.ceil(s.people.flatMap(filesOf).reduce((n, f) => n + f.size, 0) / 750000);
  const run = (f: () => Promise<void>) => async () => { setBusy(true); try { await f(); } catch { tell('זה לא הצליח', 'מה ששמור בטלפון לא השתנה. אפשר לנסות שוב.'); } finally { setBusy(false); } };
  const full = run(async () => { if (await ask('לשמור גיבוי עם המסמכים?', 'הקובץ יכיל גם את הדרכון ושאר המסמכים. שומרים אותו רק במקום פרטי.', 'להמשיך')) await shareBackup('documents'); });
  const everything = run(async () => { if (await ask('לשמור גיבוי מלא?', `הקובץ יכיל את התמונות מהיומן${docs ? ', את הדרכון ושאר המסמכים' : ''}, ויהיה בערך ${size} מגה.${size > 150 ? ' זה קובץ גדול, ויכול להיות שהטלפון לא יצליח.' : ''}`, 'להמשיך')) await shareBackup('all'); });
  const load = run(async () => {
    const r = await chooseBackup();
    if (!r) return;
    if ('spots' in r) return tell(r.spots ? 'המיקומים נכנסו' : 'אין כאן מקומות שמורים', r.spots ? `${countPlaces(r.spots)} מהשמורים מופיעים עכשיו על המפה. שום דבר אחר לא השתנה.` : 'קודם מכניסים את קובץ המקומות השמורים, ואז את המיקומים.');
    if (!r.ok) return tell('זה לא קובץ גיבוי של האפליקציה', 'מחפשים קובץ שנשמר מכאן.');
    const n = r.state.route.stops.length, had = s.route.stops.length || docs || s.expenses.length || s.people.some((p) => p.diary.length || Object.keys(p.quiz.yes).length);
    if ((had || isLinked()) && !(await ask('להחליף את מה ששמור כאן?', `בקובץ יש ${n} מקומות, ${totalDays(r.state.route)} ימים. מה ששמור עכשיו בטלפון יוחלף${docs ? `, כולל ${docs} מסמכים` : ''}.${isLinked() ? ' הטלפון הזה יתנתק מהמסלול המשותף, כדי שהקובץ לא ימחק דברים בטלפון השני.' : ''}`, 'להחליף', true))) return;
    if (isLinked()) await leave(true);
    await restore(r);
    tell('הכול נכנס', `${countPlaces(n)} במסלול.${r.missing ? ' המסמכים והתמונות לא היו בקובץ.' : ''}`);
    router.replace('/route');
  });
  return (
    <Screen paint="x-village" title="גיבוי" text="קובץ אחד עם כל הטיול" back>
      <Card><T kind="h2">לשמור גיבוי</T><T>אפשר לשמור באפליקציית הקבצים או לשלוח לעצמי. אם מוחקים את האפליקציה או מחליפים טלפון, מחזירים הכול מהקובץ.</T><Button title="לשמור בלי מסמכים" disabled={busy} onPress={run(() => shareBackup('words'))} />{docs ? <Button soft title={`לשמור עם ${docs} המסמכים`} disabled={busy} onPress={full} /> : null}{photos.length ? <Button soft title="לשמור הכול, עם תמונות היומן" disabled={busy} onPress={everything} /> : null}</Card>
      <Card><T kind="h2">להכניס גיבוי</T><T>בוחרים את הקובץ, והמסלול נכנס לאפליקציה. </T><Button soft title="לבחור קובץ" disabled={busy} onPress={load} /></Card>
      <Note>הגיבוי לא מתעדכן לבד. אחרי שינויים גדולים שומרים קובץ חדש. לעדכון קבוע בין שני טלפונים: אני, הטלפון השני.</Note>
    </Screen>
  );
}
