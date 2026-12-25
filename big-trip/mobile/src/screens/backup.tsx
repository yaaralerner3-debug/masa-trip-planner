import { router } from 'expo-router';
import { useState } from 'react';
import { Screen } from '@/components/screen';
import { Button, Card, Note, T } from '@/components/ui';
import { totalDays } from '@/engine/route';
import { chooseBackup, restore, shareBackup } from '@/state/backup-file';
import { useStore } from '@/state/store';
import { ask, tell } from '@/utils/ask';

export function Backup() {
  const s = useStore(), [busy, setBusy] = useState(false), docs = s.people.reduce((n, p) => n + p.documents.length, 0);
  const run = (f: () => Promise<void>) => async () => { setBusy(true); try { await f(); } catch { tell('זה לא הצליח', 'מה ששמור בטלפון לא השתנה. אפשר לנסות שוב.'); } finally { setBusy(false); } };
  const full = run(async () => { if (await ask('לשמור גיבוי עם המסמכים?', 'הקובץ יכיל גם את הדרכון ושאר המסמכים. שומרים אותו רק במקום פרטי.', 'להמשיך')) await shareBackup(true); });
  const load = run(async () => {
    const r = await chooseBackup();
    if (!r) return;
    if (!r.ok) return tell('זה לא קובץ גיבוי של האפליקציה', 'מחפשים קובץ שנשמר מכאן.');
    const n = r.state.route.stops.length, had = s.route.stops.length || docs || s.expenses.length;
    if (had && !(await ask('להחליף את מה ששמור כאן?', `בקובץ יש ${n} מקומות, ${totalDays(r.state.route)} ימים. מה ששמור עכשיו בטלפון יוחלף${docs ? `, כולל ${docs} מסמכים` : ''}.`, 'להחליף', true))) return;
    await restore(r);
    tell('הכול נכנס', `${n} מקומות במסלול.${r.missing ? ' המסמכים לא היו בקובץ.' : ''}`);
    router.replace('/route');
  });
  return (
    <Screen paint="x-village" title="גיבוי" text="קובץ אחד עם כל הטיול" back>
      <Card><T kind="h2">לשמור גיבוי</T><T>אפשר לשמור באפליקציית הקבצים או לשלוח לעצמי. אם מוחקים את האפליקציה או מחליפים טלפון, מחזירים הכול מהקובץ.</T><Button title="לשמור בלי מסמכים" disabled={busy} onPress={run(() => shareBackup(false))} />{docs ? <Button soft title={`לשמור עם ${docs} המסמכים`} disabled={busy} onPress={full} /> : null}</Card>
      <Card><T kind="h2">להכניס גיבוי</T><T>בוחרים את הקובץ, והמסלול נכנס לאפליקציה. ככה גם מעבירים אותו לטלפון השני.</T><Button soft title="לבחור קובץ" disabled={busy} onPress={load} /></Card>
      <Note>שני הטלפונים לא מתעדכנים לבד זה מזה. אחרי שינוי שולחים קובץ חדש.</Note>
    </Screen>
  );
}
