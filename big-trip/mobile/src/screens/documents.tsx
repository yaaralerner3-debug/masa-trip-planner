import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Check, H2, Note, Row, T } from '@/components/ui';
import { today } from '@/engine/dates';
import { dropFile, keepFile, openFile } from '@/state/files';
import type { DocumentEntry } from '@/state/model';
import { newId, updateMe, useMe } from '@/state/store';
import { space } from '@/theme';
import { ask, tell } from '@/utils/ask';

type Kind = { id: string; name: string; text: string };
export const MUST_HAVE: Kind[] = [
  { id: 'pass', name: 'דרכון', text: 'עמוד התמונה. בתוקף לפחות חצי שנה אחרי החזרה.' }, { id: 'ins', name: 'ביטוח נסיעות', text: 'הפוליסה ומספר החירום.' },
  { id: 'fly', name: 'כרטיסי טיסה', text: 'הלוך, חזור וכרטיס המשך.' }, { id: 'visa', name: 'ויזות ואישורי כניסה', text: 'לפי המדינות שבמסלול.' },
];
const MORE: Kind[] = [
  { id: 'lic', name: 'רישיון נהיגה בינלאומי', text: 'אם שוכרים קטנוע או רכב.' }, { id: 'vacc', name: 'פנקס חיסונים', text: '' }, { id: 'meds', name: 'מרשמים לתרופות', text: 'עדיף באנגלית.' },
  { id: 'photo', name: 'תמונות פספורט', text: 'לוויזות במעבר גבול.' }, { id: 'dive', name: 'תעודת צלילה', text: '' }, { id: 'bed', name: 'אישורי לינה והזמנות', text: '' }, { id: 'etc', name: 'כל דבר אחר', text: '' },
];

export function Documents() {
  const me = useMe(), [busy, setBusy] = useState(false);
  const keep = async (kind: string, uri: string, name: string, type: string, size: number) => {
    const d: DocumentEntry = { id: newId(), kind, name: name.slice(0, 80), type, size, date: today() };
    await keepFile(d, uri);
    updateMe((p) => ({ ...p, documents: [...p.documents, d] }));
  };
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try { await f(); } catch { tell('הקובץ לא נשמר', 'אפשר לנסות שוב, או לבחור קובץ אחר.'); } finally { setBusy(false); }
  };
  const photo = (kind: string) => run(async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 }); if (!r.canceled) for (const a of r.assets) await keep(kind, a.uri, a.fileName || 'תמונה', a.mimeType || 'image/jpeg', a.fileSize || 0); });
  const camera = (kind: string) => run(async () => {
    if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return tell('אין גישה למצלמה', 'אפשר לאשר בהגדרות הטלפון, או לבחור תמונה קיימת.');
    const r = await ImagePicker.launchCameraAsync({ quality: 0.9 });
    if (!r.canceled) await keep(kind, r.assets[0].uri, 'צילום', r.assets[0].mimeType || 'image/jpeg', r.assets[0].fileSize || 0);
  });
  const file = (kind: string) => run(async () => { const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true }); if (!r.canceled) await keep(kind, r.assets[0].uri, r.assets[0].name, r.assets[0].mimeType || 'application/pdf', r.assets[0].size || 0); });
  const remove = async (d: DocumentEntry) => { if (await ask('למחוק את הקובץ?', `${d.name} יימחק מהטלפון.`, 'למחוק', true)) { updateMe((p) => ({ ...p, documents: p.documents.filter((x) => x.id !== d.id) })); dropFile(d); } };
  const box = (k: Kind) => {
    const files = me.documents.filter((d) => d.kind === k.id), on = !!me.have[k.id] || files.length > 0;
    return (
      <Card key={k.id}>
        <Check title={k.name} text={k.text} on={on} onPress={() => (files.length ? tell('כבר יש קובץ', 'כדי לבטל את הסימון מוחקים את הקובץ.') : updateMe((p) => { const have = { ...p.have }; if (have[k.id]) delete have[k.id]; else have[k.id] = true; return { ...p, have }; }))} />
        {files.map((d) => <Row key={d.id} title={d.name} text={d.date ? `נשמר ${d.date.split('-').reverse().join('.')}` : undefined} onPress={() => openFile(d).catch(() => tell('הקובץ לא נפתח'))} right={<Button small soft warn title="למחוק" label={`למחוק: ${d.name}`} onPress={() => remove(d)} />} />)}
        <View style={{ flexDirection: 'row', gap: space.s }}>{([['לצלם', camera], ['תמונה', photo], ['קובץ', file]] as const).map(([n, f]) => <Button key={n} small soft disabled={busy} style={{ flex: 1 }} title={n} label={`${n}: ${k.name}`} onPress={() => f(k.id)} />)}</View>
      </Card>);
  };
  return (
    <Screen paint="x-village" title="מסמכים" text="נשמרים רק בטלפון הזה, ונפתחים גם בלי אינטרנט" back>
      <H2>חובה לפני שיוצאים</H2>{MUST_HAVE.map(box)}<H2>עוד דברים שכדאי</H2>{MORE.map(box)}
      <Note>מי שמוחק את האפליקציה מוחק גם את המסמכים. כדאי לשמור גיבוי.</Note>
    </Screen>
  );
}
