import { router } from 'expo-router';
import { View } from 'react-native';
import { place, type Place } from '@/engine/catalog';
import { dayView, indoors, loadName, sun } from '@/engine/days';
import { countDays, fullDate, weekday } from '@/engine/dates';
import { schedule } from '@/engine/route';
import { useMe, useStore } from '@/state/store';
import { space, useColors } from '@/theme';
import { coverOf, openPlace, WayLine } from './cards';
import { Button, Card, Photo, Row, T } from './ui';

/** Everything about one day: how to get there, what is booked, what to see, and what to do in the rain. */
export function DayCard({ index }: { index: number }) {
  const c = useColors(), s = useStore(), me = useMe(), d = dayView(s, me, index);
  if (!d) return null;
  const p: Place = place(d.stop.id)!, before = d.moving ? place(schedule(s.route)[d.stop.index - 1].id)! : null, light = d.date ? sun(p.country, p.at, d.date) : null, wet = indoors(p).filter((x) => !d.load.sights.includes(x));
  const nth = index - d.stop.firstDay + 1;
  return (
    <>
      {before ? <WayLine a={before} b={p} /> : null}
      <Card>
        <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}><Photo name={coverOf(p)} style={{ width: 76, height: 76, borderRadius: 18 }} /><View style={{ flex: 1 }}><T kind="small" color="soft">{d.date ? `יום ${weekday(d.date)}, ${fullDate(d.date)}` : `יום ${index + 1}`}</T><T kind="h2">{p.name}</T><T kind="small" color="soft">יום {nth} מתוך {countDays(d.stop.days)}. {loadName(d.load.hours)}</T></View></View>
        {d.bookings.length ? <View style={{ backgroundColor: c.tint, borderRadius: 14, padding: space.m }}><T kind="h3">הזמנות להיום</T>{d.bookings.map((b) => <T key={b.id}>{b.name}{b.note ? `, ${b.note}` : ''}</T>)}</View> : null}
        {d.load.sights.length ? d.load.sights.map((x, i) => <Row key={x.id} first={!i} title={x.name} text={x.text} right={x.photo ? <Photo name={x.photo} style={{ width: 72, height: 72, borderRadius: 16 }} /> : <View />} />) : <T>יום פנוי. לנוח, להסתובב או להחליט בבוקר.</T>}
        <T kind="tiny" color="soft">{d.suggested ? 'הצעה לפי התשובות שלך. מה שתבחרו בדף המקום ייכנס במקומה.' : 'מה שבחרתם, מחולק לימים.'}</T>
        {wet.length ? <T kind="small">אם יורד גשם: {wet.map((x) => x.name).join(', ')}.</T> : null}
        {light ? <T kind="small" color="soft">זריחה {light[0]}, שקיעה {light[1]}. בערך.</T> : null}
        <Button small soft title={`לבחור מה עושים ב${p.name}`} onPress={() => openPlace(p.id)} />
        {d.date ? <Button small soft title="לרשום הזמנה" onPress={() => router.push('/bookings')} /> : null}
      </Card>
    </>
  );
}
