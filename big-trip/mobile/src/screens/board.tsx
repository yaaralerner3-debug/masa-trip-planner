import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { openPlace, openWay } from '@/components/cards';
import { RouteSketch } from '@/components/route-sketch';
import { Screen } from '@/components/screen';
import { Button, Card, H2, Row, T } from '@/components/ui';
import { board, type BoardStop } from '@/engine/board';
import { country, place } from '@/engine/catalog';
import { countDays, countPlaces, daysBetween, fullDate, span, today } from '@/engine/dates';
import { formatNumber, toShekels } from '@/engine/money';
import { sky } from '@/engine/weather';
import { useStore } from '@/state/store';
import { useWeather } from '@/state/weather';
import { radius, space, useColors } from '@/theme';

const SEASON = { good: 'עונה טובה', ok: 'עונה סבירה', bad: 'לא העונה הכי טובה' } as const;

/** The forecast reaches a week ahead, so only stops that start within it ask for one. */
function Sky({ s }: { s: BoardStop }) {
  const now = today(), { forecast } = useWeather(place(s.id)!);
  const d = forecast?.days.find((x) => x.date === (s.from! > now ? s.from : now));
  return d ? <T kind="small">{`${sky(d.code)}, ${Math.round(d.min)}° עד ${Math.round(d.max)}°`}</T> : null;
}
const Tick = ({ on, what }: { on: boolean; what: string }) => <T kind="small" color={on ? 'good' : 'soft'}>{on ? `✅ ${what}` : `⬜ ${what}`}</T>;

function Stop({ s, before }: { s: BoardStop; before?: BoardStop }) {
  const p = place(s.id)!, now = today(), near = !!s.from && s.to! >= now && daysBetween(now, s.from) <= 6;
  return (
    <Card>
      <T kind="h3">{`${s.index + 1}. ${p.name}`}</T>
      <T kind="small" color="soft">{[country(p.country)!.name, s.from ? span(s.from, s.to!) : null, countDays(s.days)].filter(Boolean).join(' · ')}</T>
      <View style={{ flexDirection: 'row', gap: space.l, flexWrap: 'wrap' }}><Tick on={s.ride} what="הגעה" /><Tick on={s.stay} what="לינה" /></View>
      {near ? <Sky s={s} /> : null}
      {s.season ? <T kind="small" color={s.season === 'bad' ? 'warn' : 'soft'}>{SEASON[s.season]}</T> : null}
      <View style={{ flexDirection: 'row', gap: space.s }}>
        <Button small soft style={{ flex: 1 }} title="על המקום" label={`על ${p.name}`} onPress={() => openPlace(p.id)} />
        {before ? <Button small soft style={{ flex: 1 }} title="איך מגיעים" label={`איך מגיעים ל${p.name}`} onPress={() => openWay(before.id, s.id)} /> : null}
      </View>
    </Card>
  );
}

export function TripBoard() {
  const s = useStore(), c = useColors(), now = today(), [width, setWidth] = useState(0);
  const b = useMemo(() => board(s.route, s.bookings), [s.route, s.bookings]), ids = useMemo(() => b.stops.map((x) => x.id), [b]);
  const spent = s.expenses.reduce((t, e) => t + toShekels(e.amount, e.currency), 0);
  if (!b.stops.length) return (
    <Screen paint="x-senbon" title="לוח הטיול" back>
      <Card><T kind="h2">עוד אין מסלול</T><T>כשיהיו מקומות במסלול, הכול יופיע כאן.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /></Card>
    </Screen>
  );
  const left = s.route.start ? daysBetween(now, s.route.start) : null;
  const when = left === null ? 'עוד אין תאריך יציאה' : left > 1 ? `עוד ${countDays(left)} יוצאים` : left === 1 ? 'מחר יוצאים' : now <= b.end! ? `יום ${1 - left} מתוך ${b.days}` : 'הטיול הסתיים';
  const open = [b.open.moves ? (b.open.moves === 1 ? 'מעבר אחד' : `${b.open.moves} מעברים`) : null, b.open.stays ? (b.open.stays === 1 ? 'לינה בתחנה אחת' : `לינה ב־${b.open.stays} תחנות`) : null].filter(Boolean).join(' ו');
  return (
    <Screen paint="x-senbon" title="לוח הטיול" text={when} back>
      <Card>
        <T kind="h2">{`${countDays(b.days)} · ${b.countries === 1 ? 'מדינה אחת' : `${b.countries} מדינות`} · ${countPlaces(b.stops.length)}`}</T>
        {s.route.start ? <T color="soft">{`${fullDate(s.route.start)} עד ${fullDate(b.end!)}`}</T> : <Button small soft title="לקבוע תאריך" onPress={() => router.navigate('/route')} />}
      </Card>
      <Card>
        <T kind="h3">{open ? 'מה עוד לא סגור' : 'הכול סגור'}</T>
        {open ? <T>{`${open} בלי הזמנה.`}</T> : null}
        <T kind="small" color="soft">{s.route.start ? `✅ מופיע לפי ההזמנות שרשמתם, עם תאריך.${b.undated ? ` יש ${b.undated === 1 ? 'הזמנה אחת' : `${b.undated} הזמנות`} בלי תאריך.` : ''}` : 'בלי תאריך יציאה אי אפשר לדעת מה סגור.'}</T>
        <Button small title="להזמנות" onPress={() => router.push('/bookings')} />
      </Card>
      <View style={{ marginHorizontal: space.l, marginBottom: space.m, borderRadius: radius.l, overflow: 'hidden' }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width ? <RouteSketch numbered ids={ids} width={width} height={260} label={`מפת המסלול, ${countPlaces(ids.length)}`} /> : <View style={{ height: 260, backgroundColor: c.sea }} />}
      </View>
      <H2>תחנה אחרי תחנה</H2>
      {b.stops.map((x, i) => <Stop key={x.id} s={x} before={b.stops[i - 1]} />)}
      <Card><Tick on={b.home} what="הדרך הביתה" /><Button small soft title="כל הימים, אחד אחד" onPress={() => router.push('/calendar')} /></Card>
      <H2>תקציב</H2>
      <Card>
        <Row first title={`הוצאנו ${formatNumber(spent)} ₪`} text={s.budget ? (spent > s.budget ? `עברנו את התקציב ב־${formatNumber(spent - s.budget)} ₪` : `נשארו ${formatNumber(s.budget - spent)} ₪ מתוך ${formatNumber(s.budget)} ₪`) : 'עוד לא קבענו תקציב'} />
        {s.budget ? <View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint, overflow: 'hidden' }}><View style={{ height: 10, backgroundColor: spent > s.budget ? c.warn : c.deep, width: `${Math.min(100, (spent / s.budget) * 100)}%` }} /></View> : null}
        <Button small soft title="לכסף ולתקציב" onPress={() => router.push('/money')} />
      </Card>
    </Screen>
  );
}
