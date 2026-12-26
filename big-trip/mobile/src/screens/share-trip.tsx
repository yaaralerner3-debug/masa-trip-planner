import { useState } from 'react';
import { Share } from 'react-native';
import { Screen } from '@/components/screen';
import { Bullets, Button, Card, Field, H2, Note, T } from '@/components/ui';
import { place } from '@/engine/catalog';
import { readCode, showCode } from '@/engine/share';
import { useStore } from '@/state/store';
import { inviteCode, join, leave, removeOtherPhones, seenMoves, startSharing, syncNow, useSync } from '@/state/sync';
import { serverReady } from '@/state/trip-server';
import { ask, tell } from '@/utils/ask';

const PROBLEM = {
  offline: 'אין כרגע חיבור. הכול שמור בטלפון, ויתעדכן לבד כשיהיה.', old: 'בטלפון השני יש גרסה אחרת של האפליקציה. צריך לעדכן את שתיהן, ועד אז שום דבר לא נמחק.',
  gone: 'הטלפון הזה כבר לא מחובר למסלול המשותף. כל מה שהיה בו נשאר כאן.', failed: 'העדכון לא הצליח. הכול שמור בטלפון, וננסה שוב.',
} as const;
const clock = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

export function ShareTrip() {
  const s = useStore(), y = useSync(), [busy, setBusy] = useState(false), [code, setCode] = useState(''), [mine, setMine] = useState('');
  const run = (f: () => Promise<void>) => async () => { setBusy(true); try { await f(); } catch { tell('זה לא הצליח', 'צריך אינטרנט. מה ששמור בטלפון לא השתנה, ואפשר לנסות שוב.'); } finally { setBusy(false); } };
  const start = run(async () => { await startSharing(); setMine(await inviteCode()); });
  const connect = run(async () => {
    const c = readCode(code);
    if (c.length !== 12) return tell('הקוד לא שלם', 'יש בו 12 אותיות ומספרים.');
    if (s.route.stops.length && !(await ask('להתחבר למסלול המשותף?', 'המסלול המשותף יופיע כאן במקום המסלול שבטלפון הזה. הקודם יישמר ואפשר להחזיר אותו. ההוצאות וההזמנות של שניכם יישארו.', 'להתחבר'))) return;
    const r = await join(c);
    if (r === 'ok') { setCode(''); tell('מחוברים', 'מעכשיו שני הטלפונים מתעדכנים לבד.'); } else if (r === 'wrong') tell('הקוד לא מתאים', 'קוד עובד פעם אחת, למשך יום. אפשר לבקש קוד חדש.'); else tell('צריך לעדכן', PROBLEM.old);
  });
  const out = run(async () => { if (await ask('להפסיק לשתף מהטלפון הזה?', 'המסלול יישאר כאן, אבל כבר לא יתעדכן עם הטלפון השני. אם אין עוד טלפון מחובר, המסלול יימחק מהשרת.', 'להפסיק', true)) { await leave(); setMine(''); } });
  const others = run(async () => { if (await ask('לנתק את הטלפונים האחרים?', 'מתאים כשטלפון אבד. מה שכבר נמצא בו נשאר בו, אבל לא יתעדכן יותר.', 'לנתק', true)) { await removeOtherPhones(); setMine(''); tell('נותקו', 'כדי לחבר שוב צריך קוד חדש.'); } });
  return (
    <Screen paint="x-village" title="הטלפון השני" text="מסלול אחד, מעודכן אצל שניכם" back>
      {!serverReady ? <Card><T kind="h3">החיבור עוד לא נפתח</T><T>הכול מוכן באפליקציה, וחסר רק השרת. בינתיים אפשר להעביר את המסלול בקובץ גיבוי.</T></Card> : y.linked ? (
        <>
          <Card><T kind="h2">{y.problem ? 'עוד לא מעודכן' : y.busy && !y.at ? 'מתעדכן' : 'מחובר'}</T><T color={y.problem && y.problem !== 'offline' ? 'warn' : 'ink'}>{y.problem ? PROBLEM[y.problem] : y.at ? `עודכן ב־${clock(y.at)}. השינויים עוברים לבד כשהאפליקציה פתוחה.` : 'רק רגע.'}</T><Button small soft title="לעדכן עכשיו" disabled={y.busy} onPress={() => void syncNow()} /></Card>
          {y.moved.length ? <Card><T kind="h3">תאריך נעול זז</T><T>שינוי בטלפון השני הזיז את {y.moved.map((id) => place(id)?.name).join(', ')}. כדאי לבדוק את ההזמנות.</T><Button small soft title="ראיתי" onPress={seenMoves} /></Card> : null}
          <H2>לחבר טלפון</H2>
          <Card>{mine ? <><T kind="title" center>{showCode(mine)}</T><T kind="small" color="soft">עובד פעם אחת, למשך יום. מי שיש לו הקוד רואה את המסלול, אז שולחים רק למי שנוסע.</T><Button title="לשלוח את הקוד" onPress={() => { void Share.share({ message: `הקוד למסלול שלנו באפליקציה: ${showCode(mine)}\nבאפליקציה: אני, הטלפון השני.` }).catch(() => {}); }} /></> : <T>יוצרים קוד ומכניסים אותו באפליקציה בטלפון השני.</T>}<Button soft title={mine ? 'קוד חדש' : 'ליצור קוד'} disabled={busy} onPress={run(async () => setMine(await inviteCode()))} /></Card>
          <Card><Button soft small title="לנתק את הטלפונים האחרים" disabled={busy} onPress={others} /><Button soft small warn title="להפסיק לשתף מהטלפון הזה" disabled={busy} onPress={out} /></Card>
        </>
      ) : (
        <>
          {y.problem === 'gone' ? <Card><T color="warn">{PROBLEM.gone}</T></Card> : null}
          <Card><T kind="h2">להתחיל מהטלפון הזה</T><T>המסלול שכאן יהיה המשותף, ויופיע קוד לטלפון השני.</T><Button title="ליצור קוד" disabled={busy} onPress={start} /></Card>
          <Card><T kind="h2">יש לי קוד</T><Field label="הקוד מהטלפון השני" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={20} placeholder="ABCD-EFGH-JK23" /><Button soft title="להתחבר" disabled={busy || !code.trim()} onPress={connect} /></Card>
        </>
      )}
      <H2>מה עובר ומה לא</H2>
      <Card><T kind="h3">משותף</T><Bullets items={['המסלול, הימים והתאריכים', 'האטרקציות שבחרתם והאהובים', 'ההזמנות, ההוצאות והתקציב', 'השמות שלכם', 'כן, אולי ולא על מקומות, ולבבות על אטרקציות']} /><T kind="h3">נשאר רק בטלפון</T><Bullets items={['מסמכים ודרכון', 'יומן ותמונות', 'התשובות והמקומות השמורים', 'תזכורות ורשימת הציוד']} /></Card>
      <Note>כדי להתעדכן, החלק המשותף נשמר בשרת. לא כותבים בהזמנות סיסמאות או פרטי אשראי.</Note>
    </Screen>
  );
}
