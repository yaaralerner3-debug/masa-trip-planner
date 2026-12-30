import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { coverOf, openWay } from '@/components/cards';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, LinkText, Note, Photo, Row, Shade, T, Wrap } from '@/components/ui';
import { country, place } from '@/engine/catalog';
import { checklist, type Slot } from '@/engine/checklist';
import { conflicts } from '@/engine/advice';
import { addDays, fullDate, shortDate, span, today } from '@/engine/dates';
import { stayDates, staySearch } from '@/engine/stays';
import { BOOKINGS, type Booking } from '@/state/model';
import { newId, update, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask } from '@/utils/ask';
import { openUrl } from '@/utils/open';

const HINT: Record<Booking['kind'], string> = { fly: 'למשל: תל אביב לבנגקוק', stay: 'למשל: הוסטל בפאי, 3 לילות', land: 'למשל: רכבת לילה לצ׳יאנג מאי', ferry: 'למשל: מעבורת לקו לנטה', fun: 'למשל: קורס צלילה', other: 'למשל: ביטוח תרמילאים' };
type Draft = Omit<Booking, 'id'> & { id?: string; /** Where the form is open. */ at: string };
const flights = (from: string, to: string, date: string | null) => `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${from} to ${to}${date ? ` on ${date}` : ''}`)}`;

export function Bookings() {
  const s = useStore(), c = useColors(), [draft, setDraft] = useState<Draft | null>(null);
  const list = checklist(s.route, s.bookings), percent = list.total ? Math.round((list.done / list.total) * 100) : 0, nameOf = (k: string) => BOOKINGS.find((b) => b[0] === k)![1], clash = conflicts(s.bookings);
  const lands = list.stops.map((x) => country(place(x.id)!.country)!.en), stops = s.route.stops;

  const edit = (b: Booking, at: string) => setDraft({ ...b, at });
  const save = (to: Draft) => {
    const { at: _, ...d } = to, b: Booking = { ...d, id: d.id ?? newId(), name: d.name.trim(), note: d.note.trim() };
    update((x) => ({ ...x, bookings: d.id ? x.bookings.map((y) => (y.id === d.id ? b : y)) : [...x.bookings, b] }));
    setDraft(null);
  };
  const remove = async (d: Draft) => {
    if (!(await ask('למחוק את ההזמנה מהרשימה?', `${d.name}. ההזמנה עצמה לא מתבטלת, רק הרישום כאן.`, 'למחוק', true))) return;
    update((x) => ({ ...x, bookings: x.bookings.filter((y) => y.id !== d.id) }));
    setDraft(null);
  };

  const form = draft ? (
    <View style={{ gap: space.s, paddingVertical: space.m }}>
      <Wrap>{BOOKINGS.map(([k, n]) => <Chip key={k} title={n} on={draft.kind === k} onPress={() => setDraft({ ...draft, kind: k })} />)}</Wrap>
      <Field label="מה הזמנתם?" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} placeholder={HINT[draft.kind]} maxLength={80} />
      {draft.date ? <DateField label="תאריך" value={draft.date} onChange={(date) => setDraft({ ...draft, date })} /> : <Button small soft title="להוסיף תאריך" onPress={() => setDraft({ ...draft, date: s.route.start ?? today() })} />}
      {draft.kind === 'stay' && draft.date ? (draft.until ? <DateField label="עד (יום היציאה)" value={draft.until} onChange={(until) => setDraft({ ...draft, until })} /> : <Button small soft title="להוסיף תאריך יציאה" onPress={() => setDraft({ ...draft, until: addDays(draft.date!, 1) })} />) : null}
      {draft.cancelBy ? <><DateField label="ביטול בחינם עד" value={draft.cancelBy} onChange={(cancelBy) => setDraft({ ...draft, cancelBy })} /><Button small soft title="בלי תאריך ביטול" onPress={() => setDraft({ ...draft, cancelBy: undefined })} /></> : <Button small soft title="להוסיף תאריך ביטול, עם תזכורת" onPress={() => setDraft({ ...draft, cancelBy: draft.date ?? today() })} />}
      <Field label="שעה, מחיר, תנאי ביטול או מספר הזמנה" value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} maxLength={200} />
      <Button title={draft.id ? 'לשמור שינוי' : 'לשמור'} disabled={!draft.name.trim()} onPress={() => save(draft)} />
      {draft.id ? <Button soft warn small title="למחוק" onPress={() => remove(draft)} /> : null}
      <Button soft small title="ביטול" onPress={() => setDraft(null)} />
    </View>
  ) : null;

  const booked = (b: Booking, at: string, first?: boolean) => <Row key={b.id} first={first} title={b.name} text={[nameOf(b.kind), b.date ? fullDate(b.date) : '', b.cancelBy ? `ביטול עד ${shortDate(b.cancelBy)}` : '', b.note].filter(Boolean).join(' · ')} onPress={() => edit(b, at)} />;

  /** One thing to book: what is there, or that it is missing, with where to look. */
  const line = (x: Slot, first: boolean, search?: { title: string; go: () => void }) => (
    <View key={x.key} style={{ gap: space.s, paddingVertical: space.m, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderColor: c.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <T kind="h3" style={{ flex: 1 }}>{x.title}</T>
        <T kind="small" color={x.booked.length ? 'good' : x.optional ? 'soft' : 'warn'}>{x.booked.length ? '✓ סגור' : x.optional ? 'לא חובה' : 'חסר'}</T>
      </View>
      {x.booked.map((b, i) => booked(b, x.key, !i))}
      {draft?.at === x.key ? form : (
        <View style={{ flexDirection: 'row', gap: space.s }}>
          {search ? <Button small soft style={{ flex: 1 }} title={search.title} label={`${search.title}: ${x.title}`} onPress={search.go} /> : null}
          <Button small soft style={{ flex: 1 }} title={x.booked.length ? 'עוד אחת' : 'הזמנו'} label={`לרשום הזמנה: ${x.title}`} onPress={() => setDraft({ at: x.key, for: x.key, kind: x.kind, name: '', date: x.date, note: '' })} />
        </View>
      )}
    </View>
  );

  const flight = (x: Slot) => {
    const out = x.key === 'flight:go', land = out ? lands[0] : lands[lands.length - 1];
    return land ? { title: 'לחפש טיסה', go: () => openUrl(out ? flights('Tel Aviv', land, x.date) : flights(land, 'Tel Aviv', x.date)) } : undefined;
  };

  return (
    <Screen paint="x-day" title="הזמנות" text="מה כבר סגור, ומה חסר" back>
      {stops.length ? (
        <Card>
          <T kind="h2">{percent}% מוכנים</T>
          <View accessible accessibilityLabel={`${list.done} מתוך ${list.total} סגורים`} style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint, overflow: 'hidden' }}><View style={{ width: `${percent}%`, height: 10, borderRadius: radius.pill, backgroundColor: c.good }} /></View>
          <T kind="small" color="soft">{list.done} מתוך {list.total} סגורים. פעילויות לא נספרות.</T>
        </Card>
      ) : <Card><T>אין עדיין מסלול, אז אין מה לסמן כחסר לכל מקום.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /></Card>}

      {clash.length ? <Card style={{ backgroundColor: c.tint }}><T kind="h3">משהו מתנגש</T>{clash.map((x) => <T key={x} kind="small">{x}</T>)}</Card> : null}

      <H2>לפני שיוצאים</H2>
      <Card style={{ gap: 0 }}>{list.before.map((x, i) => line(x, !i, x.kind === 'fly' ? flight(x) : undefined))}</Card>

      {list.stops.map((q, n) => {
        const p = place(q.id)!, dates = stayDates(s.route, q.id, today());
        return (
          <Card key={q.id} style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
            <View style={{ height: 120 }}><Photo name={coverOf(p)} style={{ flex: 1 }} /><Shade from={0.1} />
              <View style={{ position: 'absolute', bottom: space.m, start: space.l, end: space.l }}><T kind="h2" color="#fff" lines={1}>{n + 1}. {p.name}</T>{q.from && q.to ? <T kind="small" color="#fff">{span(q.from, q.to)}</T> : null}</View>
            </View>
            <View style={{ paddingHorizontal: space.l }}>
              {q.slots.map((x, i) => line(x, !i, x.key.endsWith(':way') ? { title: 'לראות דרכים', go: () => openWay(stops[n - 1].id, q.id) }
                : x.key.endsWith(':stay') ? { title: 'לחפש ב־Booking', go: () => openUrl(staySearch(p.name, country(p.country)!.en, dates)) }
                : { title: 'מה עושים שם', go: () => router.push({ pathname: '/place/[id]', params: { id: q.id } }) }))}
            </View>
          </Card>
        );
      })}

      {stops.length ? <><Card style={{ gap: 0 }}>{list.after.map((x) => line(x, true, flight(x)))}</Card><Card><Button soft icon="plus" title="להוסיף עצירה" onPress={() => router.push('/discover')} /></Card></> : null}

      <H2>עוד הזמנות</H2>
      <Card style={{ gap: 0 }}>
        {list.rest.map((b, i) => <View key={b.id}>{booked(b, 'rest', !i)}</View>)}
        {draft?.at === 'rest' ? form : <Button small soft title="לרשום הזמנה אחרת" onPress={() => setDraft({ at: 'rest', kind: 'other', name: '', date: null, note: '' })} />}
      </Card>
      <H2>עוד אתרים להזמנה</H2>
      <Card><LinkText title="טיסות: Kiwi" url="https://www.kiwi.com/" /><LinkText title="אוטובוס, רכבת ומעבורת: 12Go" url="https://12go.asia/en" /><LinkText title="אטרקציות: GetYourGuide" url="https://www.getyourguide.com/" /></Card>
      <Note>האפליקציה לא מזמינה ולא משלמת. הקישורים פותחים את האתרים.</Note>
    </Screen>
  );
}
