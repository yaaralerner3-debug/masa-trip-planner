import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { coverOf, openPlace, WayLine } from '@/components/cards';
import { DayCard } from '@/components/day-card';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, H2, Photo, Row, Shade, T, Wrap } from '@/components/ui';
import { country, place } from '@/engine/catalog';
import { countDays, daysBetween, fullDate, month, shortDate, today, weekday } from '@/engine/dates';
import { nextTime, relativeDay } from '@/engine/reminders';
import { dueMove, movesOf } from '@/engine/moves';
import { urgent, whenText } from '@/engine/entry';
import { Weather } from '@/components/weather';
import { sightsFor } from '@/engine/match';
import { schedule, stopOn, totalDays } from '@/engine/route';
import { updateRoute, useMe, useStore } from '@/state/store';
import { MUST_HAVE } from './documents';
import { radius, space } from '@/theme';

const TOOLS: [string, Href][] = [['מה הלאה?', '/next'], ['מה יש סביבי', '/around'], ['יום אחרי יום', '/calendar'], ['הזמנות', '/bookings'], ['לדבר', '/talk'], ['נסיעות בעיר', '/rides'], ['כסף', '/money'], ['לפני הטיסה', '/before']];
export function Today() {
  const s = useStore(), me = useMe(), now = today(), stops = schedule(s.route), here = stopOn(s.route, now);
  const left = s.route.start ? daysBetween(now, s.route.start) : null;
  const text = !stops.length ? 'עוד אין מסלול.' : left === null ? 'רק חסר תאריך יציאה.' : left > 1 ? `עוד ${countDays(left)} יוצאים.` : left === 1 ? 'מחר יוצאים!' : here ? `יום ${daysBetween(s.route.start!, now) + 1} מתוך ${totalDays(s.route)}` : 'הטיול הסתיים.';
  const next = me.reminders.map((r) => ({ r, d: nextTime(r, now) })).filter((x): x is { r: typeof x.r; d: string } => !!x.d).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 3);
  const missing = MUST_HAVE.filter((d) => !me.have[d.id] && !me.documents.some((x) => x.kind === d.id));
  const show = here ?? (left !== null && left > 0 ? stops[0] : null), p = show && place(show.id), after = show && stops[show.index + 1], q = after && place(after.id);
  const festivals = p ? (country(p.country)?.festivals ?? []).filter((f) => f.months.includes(month(here ? now : s.route.start!))) : [];
  const move = dueMove(movesOf(s.route, s.bookings), me, now), day = here ? daysBetween(s.route.start!, now) : null, soon = urgent(s.route, me, now);
  return (
    <Screen paint="x-day" title={me.name ? `היי ${me.name}` : 'היום'} text={`${weekday(now)}, ${shortDate(now)}. ${text}`}>
      {move ? <Card><T kind="h3">{move.date === now ? 'היום זזים' : 'מחר זזים'}</T><T>{move.text}. עוברים רגע על הציוד?</T><Button title="לבדוק ציוד" onPress={() => router.push('/check')} /></Card> : null}
      {soon.length ? <Card><T kind="h3" color="warn">ויזות וכניסה</T>{soon.slice(0, 3).map((x, i) => <Row key={x.key} first={!i} title={x.country ? `${country(x.country)!.name}: ${x.name}` : x.name} text={whenText(x, now)} />)}<Button small title="לסדר עכשיו" onPress={() => router.push('/entry')} /></Card> : null}
      {!stops.length ? <Card><T kind="h2">מתחילים לבנות</T><T>בוחרים מדינה, רואים מה יש בכל מקום, ומוסיפים למסלול מה שאוהבים.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /><Button soft title="לבחור מקומות לבד" onPress={() => router.navigate('/discover')} /><Button soft title="להכניס קובץ גיבוי" onPress={() => router.push('/backup')} /></Card> : null}
      {stops.length ? <View style={{ paddingHorizontal: space.l, paddingBottom: space.m }}><Button title="לוח הטיול" onPress={() => router.push('/board')} /></View> : null}
      {stops.length && (left === null || left > 0) ? <Card><DateField label="מתי יוצאים?" value={s.route.start} onChange={(start) => updateRoute((r) => ({ ...r, start }))} />{s.route.start ? <T kind="small" color="soft">{fullDate(s.route.start)}. אפשר לשנות מתי שרוצים.</T> : null}</Card> : null}
      {p && show ? (
        <>
          <H2>{here ? 'כאן עכשיו' : 'התחנה הראשונה'}</H2>
          <Card onPress={() => openPlace(p.id)} label={p.name} style={{ padding: 0, overflow: 'hidden' }}>
            <View style={{ height: 210 }}><Photo name={coverOf(p)} style={{ flex: 1 }} /><Shade /><View style={{ position: 'absolute', bottom: space.l, start: space.l, end: space.l }}><T kind="title" color="#fff">{p.name}</T></View></View>
            <View style={{ paddingHorizontal: space.l, paddingBottom: space.l, gap: space.s }}>
              <T>{p.deep?.lead ?? p.about}</T>
              {show.season === 'bad' ? <T kind="small" color="warn">לא העונה הכי טובה כאן. {p.season}</T> : null}
            </View>
          </Card>
          {here ? <><H2>מזג האוויר</H2><Weather p={p} short /></> : null}
          {day !== null ? <><H2>היום</H2><DayCard index={day} /></> : <><H2>מה עושים כאן</H2>
          <Card>{sightsFor(p, me).slice(0, 4).map((x, i) => <Row key={x.id} first={!i} title={x.name} text={x.text} right={x.photo ? <Photo name={x.photo} style={{ width: 72, height: 72, borderRadius: radius.m }} /> : <View />} />)}<Button soft small title={`הכול על ${p.name}`} onPress={() => openPlace(p.id)} /></Card></>}
          {q ? <><H2>{here ? `אחר כך, ל${q.name}` : `ומשם ל${q.name}`}</H2><WayLine a={p} b={q} /></> : null}
          {festivals.length ? <><H2>חגים בתקופה הזאת</H2><Card>{festivals.map((f, i) => <Row key={f.name} first={!i} title={f.name} text={`${f.what} ${f.tip}`} />)}</Card></> : null}
        </>
      ) : null}
      <H2>כלים לדרך</H2>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{TOOLS.map(([n, to]) => <Chip key={n} title={n} onPress={() => router.push(to)} />)}</Wrap>
      {here ? <><H2>היומן</H2><Card><T>{me.diary.some((d) => d.date === now) ? 'כבר כתבת היום. אפשר להוסיף עוד.' : `מה היה היום ב${p!.name}?`}</T><Button small soft title="לכתוב ביומן" onPress={() => router.push('/diary')} /></Card></> : null}
      {next.length ? <><H2>תזכורות</H2><Card>{next.map((x, i) => <Row key={x.r.id} first={!i} title={x.r.name} text={relativeDay(x.d, now)} onPress={() => router.push('/reminders')} />)}</Card></> : null}
      {missing.length ? <><H2>לפני שיוצאים</H2><Card onPress={() => router.push('/documents')} label="מסמכים"><T kind="h3">מסמכים שעוד חסרים</T><T color="soft">{missing.map((d) => d.name).join(', ')}</T></Card></> : null}
    </Screen>
  );
}
