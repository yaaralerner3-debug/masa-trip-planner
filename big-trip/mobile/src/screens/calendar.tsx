import { Fragment, useState } from 'react';
import { Pressable, View } from 'react-native';
import { DateField } from '@/components/date-field';
import { DayCard } from '@/components/day-card';
import { Screen } from '@/components/screen';
import { Button, Card, H2, LinkText, Note, T, touch, Wrap } from '@/components/ui';
import { country, place } from '@/engine/catalog';
import { calendar, festivalsOnRoute } from '@/engine/days';
import { countDays, daysBetween, MONTHS, shortDate, today, WEEKDAYS } from '@/engine/dates';
import { totalDays } from '@/engine/route';
import { updateRoute, useStore } from '@/state/store';
import { radius, ROUTE, space, useColors } from '@/theme';

export function CalendarScreen() {
  const c = useColors(), s = useStore(), r = s.route, now = today(), days = totalDays(r), i = r.start ? daysBetween(r.start, now) : 0, [chosen, setChosen] = useState<number | null>(null), [below, setBelow] = useState<{ month: string; day: number } | null>(null);
  const day = Math.min(days - 1, Math.max(0, chosen ?? i)), lands = [...new Set(r.stops.map((x) => place(x.id)!.country))], paint = (id: string) => ROUTE[lands.indexOf(id) % ROUTE.length], fests = festivalsOnRoute(r);
  if (!r.stops.length) return <Screen paint="x-day" title="יום אחרי יום" back><Card><T>אחרי שיהיו מקומות במסלול, כל הימים יופיעו כאן.</T></Card></Screen>;
  return (
    <Screen paint="x-day" title="יום אחרי יום" text={`${countDays(days)}${r.start ? `, יוצאים ב־${shortDate(r.start)}` : ''}`} back>
      {r.start ? null : <Card><DateField label="מתי יוצאים?" value={r.start} onChange={(start) => updateRoute((x) => ({ ...x, start }))} /><T kind="small" color="soft">עם תאריך יופיעו כאן גם לוח שנה, חגים והזמנות.</T></Card>}
      <View style={{ flexDirection: 'row', gap: space.s, paddingHorizontal: space.l, paddingBottom: space.m }}><Button small soft style={{ flex: 1 }} title="היום הקודם" disabled={!day} onPress={() => setChosen(day - 1)} /><Button small soft style={{ flex: 1 }} title="היום הבא" disabled={day >= days - 1} onPress={() => setChosen(day + 1)} /></View>
      <DayCard index={day} />
      {r.start ? <><H2>לוח שנה</H2>
        <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.m }}>{lands.map((id) => <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginEnd: space.s }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: paint(id) }} /><T kind="small">{country(id)!.name}</T></View>)}</Wrap>
        {calendar(r, s.bookings).map((m) => (
          <Fragment key={`${m.year}-${m.month}`}><Card><T kind="h3">{MONTHS[m.month - 1]} {m.year}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {WEEKDAYS.map((w) => <View key={w} style={{ width: '14.28%', alignItems: 'center', paddingBottom: 4 }}><T kind="tiny" color="soft" center>{w === 'שבת' ? 'ש' : { ראשון: 'א', שני: 'ב', שלישי: 'ג', רביעי: 'ד', חמישי: 'ה', שישי: 'ו' }[w]}</T></View>)}
              {Array.from({ length: m.before }, (_, k) => <View key={`e${k}`} style={{ width: '14.28%' }} />)}
              {m.days.map((d) => { const n = +d.date.slice(8), on = d.index === (below?.day ?? day); return (
                <View key={d.date} style={{ width: '14.28%', padding: 2 }}>{d.index === null ? <View style={{ height: 42, alignItems: 'center', justifyContent: 'center' }}><T kind="small" color="soft" center style={{ opacity: 0.6 }}>{n}</T></View> : (
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${shortDate(d.date)}, ${country(d.country!)!.name}${d.booked ? ', יש הזמנה' : ''}`} onPress={() => { touch(); setBelow(below?.day === d.index ? null : { month: `${m.year}-${m.month}`, day: d.index! }); }}
                    style={{ height: 42, borderRadius: radius.s, alignItems: 'center', justifyContent: 'center', backgroundColor: paint(d.country!), borderWidth: on ? 3 : 0, borderColor: c.ink }}><T kind="small" color="#fff" center>{n}</T>{d.booked ? <View style={{ position: 'absolute', bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' }} /> : null}</Pressable>)}</View>); })}
            </View></Card>
            {below?.month === `${m.year}-${m.month}` ? <DayCard index={below.day} /> : null}</Fragment>))}
        <Note>לחיצה על יום פותחת אותו מתחת לחודש. נקודה לבנה: יש הזמנה.</Note></> : null}
      <H2>היום על מסך הבית</H2>
      <Card><T>יש ווידג׳ט עם המקום של היום, ההזמנות ומה עושים.</T><T kind="small" color="soft">לחיצה ארוכה על מסך הבית, עריכה, הוספת ווידג׳ט, ואז לחפש: הטיול הגדול. אפשר גם למסך הנעילה. מהזמנה מופיעים רק השם והשעה.</T></Card>
      {fests.length ? <><H2>חגים ופסטיבלים בדרך</H2><Card>{fests.map(({ country: l, festival: f }) => <View key={l.id + f.name} style={{ gap: 2, paddingBottom: space.s }}><T kind="h3">{f.name}, {l.name}</T><T kind="small" color="good">{f.months.map((x) => MONTHS[x - 1]).join(' או ')}{f.place && place(f.place) ? `, ${place(f.place)!.name}` : ''}</T><T kind="small">{f.what}</T><LinkText title="לבדוק תאריך" url={`https://www.google.com/search?q=${encodeURIComponent(`${f.name} ${l.en} ${r.start!.slice(0, 4)}`)}`} /></View>)}<T kind="tiny" color="soft">רוב התאריכים משתנים בכל שנה.</T></Card></> : null}
    </Screen>
  );
}
