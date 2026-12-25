import { useState } from 'react';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, LinkText, Note, Row, T, Wrap } from '@/components/ui';
import { fullDate, today } from '@/engine/dates';
import { BOOKINGS, type Booking } from '@/state/model';
import { newId, update, useStore } from '@/state/store';
import { ask } from '@/utils/ask';

const HINT: Record<Booking['kind'], string> = { fly: 'למשל: תל אביב לבנגקוק', stay: 'למשל: הוסטל בפאי, 3 לילות', land: 'למשל: רכבת לילה לצ׳יאנג מאי', ferry: 'למשל: מעבורת לקו לנטה', fun: 'למשל: קורס צלילה' };
export function Bookings() {
  const s = useStore(), [kind, setKind] = useState<Booking['kind']>('fly'), [name, setName] = useState(''), [note, setNote] = useState(''), [date, setDate] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null);
  const list = [...s.bookings].sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9')), nameOf = (k: string) => BOOKINGS.find((b) => b[0] === k)![1];
  const clear = () => { setName(''); setNote(''); setDate(null); setEdit(null); };
  const save = () => { const b: Booking = { id: edit ?? newId(), kind, name: name.trim(), date, note: note.trim() }; update((x) => ({ ...x, bookings: edit ? x.bookings.map((y) => (y.id === edit ? b : y)) : [...x.bookings, b] })); clear(); };
  const remove = async (b: Booking) => { if (await ask('למחוק את ההזמנה מהרשימה?', `${b.name}. ההזמנה עצמה לא מתבטלת, רק הרישום כאן.`, 'למחוק', true)) { update((x) => ({ ...x, bookings: x.bookings.filter((y) => y.id !== b.id) })); if (edit === b.id) clear(); } };
  return (
    <Screen paint="x-day" title="הזמנות" text="מה כבר סגור, ומתי" back>
      <Card style={{ gap: 0 }}>{list.length ? list.map((b, i) => <Row key={b.id} first={!i} title={b.name} text={[nameOf(b.kind), b.date ? fullDate(b.date) : 'בלי תאריך', b.note].filter(Boolean).join(' · ')} onPress={() => { setEdit(b.id); setKind(b.kind); setName(b.name); setNote(b.note); setDate(b.date); }} right={<Button small soft warn title="למחוק" label={`למחוק: ${b.name}`} onPress={() => remove(b)} />} />) : <T>עוד אין הזמנות. מה שרושמים כאן מופיע גם ביום עצמו, ומזכיר לבדוק ציוד יום לפני.</T>}</Card>
      <H2>{edit ? 'לשנות' : 'הזמנה חדשה'}</H2>
      <Card>
        <Wrap>{BOOKINGS.map(([k, n]) => <Chip key={k} title={n} on={kind === k} onPress={() => setKind(k)} />)}</Wrap>
        <Field label="מה הזמנת?" value={name} onChangeText={setName} placeholder={HINT[kind]} maxLength={80} />
        {date ? <DateField label="תאריך" value={date} onChange={setDate} /> : <Button small soft title="להוסיף תאריך" onPress={() => setDate(s.route.start ?? today())} />}
        <Field label="שעה, מחיר או מספר הזמנה" value={note} onChangeText={setNote} maxLength={200} />
        <Button title={edit ? 'לשמור שינוי' : 'לשמור הזמנה'} disabled={!name.trim()} onPress={save} />{edit ? <Button soft small title="ביטול" onPress={clear} /> : null}
      </Card>
      <H2>איפה מזמינים</H2>
      <Card><LinkText title="טיסות: Google Flights" url="https://www.google.com/travel/flights" /><LinkText title="טיסות: Kiwi" url="https://www.kiwi.com/" /><LinkText title="לינה: Booking" url="https://www.booking.com/" /><LinkText title="אוטובוס, רכבת ומעבורת: 12Go" url="https://12go.asia/en" /><LinkText title="אטרקציות: GetYourGuide" url="https://www.getyourguide.com/" /></Card>
      <Note>האפליקציה לא מזמינה ולא משלמת. הקישורים פותחים את האתרים.</Note>
    </Screen>
  );
}
