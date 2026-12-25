import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, LinkText, Note, T, Wrap } from '@/components/ui';
import { Icon } from '@/components/icon';
import { place } from '@/engine/catalog';
import { fullDate, shortDate } from '@/engine/dates';
import { schedule } from '@/engine/route';
import { formatMinutes, formatPrice, formatRange, legKey, links, middle, modeName, reason, ways, type Way } from '@/engine/ways';
import { updateRoute, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';

function Option({ w, list, max, from, to, date }: { w: Way; list: Way[]; max: number; from: string; to: string; date: string | null }) {
  const c = useColors(), a = place(from)!, b = place(to)!, key = legKey(from, to), on = useStore().route.way[key] === w.mode;
  const tags = [w.best ? 'הכי כדאי' : '', w.fastest ? 'הכי מהיר' : '', w.cheapest ? 'הכי זול' : '', w.only ? 'היחיד עם מחיר וזמן' : ''].filter(Boolean);
  return (
    <Card style={w.best || on ? { borderWidth: 2, borderColor: c.good } : undefined}>
      <View style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}><Icon mode={w.mode} color={c.good} size={32} /><View style={{ flex: 1 }}><T kind="h3">{modeName(w, a.country)}</T>{tags.length ? <T kind="small" color="good">{tags.join(' · ')}</T> : null}</View></View>
      <T kind="bodyBold">{w.time ? formatRange(w.time) : 'הזמן לא ידוע'}, {w.price ? `${formatPrice(w.price)} לשניים` : 'המחיר לא ידוע'}</T>
      {w.steps && w.time ? <View accessible={false} style={{ flexDirection: 'row', gap: 3, height: 10, width: `${Math.max(18, (middle(w.time) / max) * 100)}%` }}>{w.steps.map((s) => <View key={s.name} style={{ flex: s.min, backgroundColor: s.main ? c.good : c.line, borderRadius: radius.pill }} />)}</View> : null}
      {w.best ? <T>{reason(w, list)}</T> : null}
      {w.long ? <T kind="small" color="warn">ארוך יותר ממה שאמרת שנוח לך ברצף.</T> : null}
      {w.steps?.map((s) => <View key={s.name} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T kind="small" color="soft">{s.name}{s.ours ? ' (זמן ביטחון שלנו)' : s.estimate ? ' (הערכה)' : ''}</T><T kind="small">{formatMinutes(s.min)}</T></View>)}
      {w.mode === 'car' && w.km ? <T kind="small" color="soft">בערך {Math.round(w.km)} ק״מ, הערכה.</T> : null}
      {w.guess ? <T kind="small" color="soft">המחיר הוא הערכה.</T> : null}
      {w.note ? <T kind="small">{w.note}.</T> : null}
      {w.flight ? <T kind="small" color="soft">מחיר לדוגמה ל־{fullDate(w.flight.date)}, {w.flight.airline}, {w.flight.stops ? 'עם עצירה' : 'ישירה'}, בלי מזוודה.</T> : null}
      <Wrap style={{ columnGap: space.l }}>{links(w, a, b, date).map((l) => <LinkText key={l.name} title={l.name} url={l.url} />)}{w.url ? <LinkText title="מקור המחיר" url={w.url} /> : null}</Wrap>
      <Button soft={!on} small icon={on ? 'check' : undefined} title={on ? 'זה מה שבחרנו' : 'לבחור בזה'} label={`${on ? 'לבטל את הבחירה' : 'לבחור'}: ${modeName(w, a.country)}`} onPress={() => updateRoute((r) => { const way = { ...r.way }; if (on) delete way[key]; else way[key] = w.mode; return { ...r, way }; })} />
    </Card>
  );
}

export function WayScreen({ id }: { id: string }) {
  const [x, y] = id.split('~'), a = place(x), b = place(y), me = useMe(), route = useStore().route;
  if (!a || !b) return <Screen paint="x-day" title="המעבר לא נמצא" back><Note>אפשר לחזור למסלול.</Note></Screen>;
  const list = ways(a, b, me.taste), date = schedule(route).find((s) => s.id === y)?.from ?? null, max = Math.max(1, ...list.map((w) => (w.time ? middle(w.time) : 0)));
  return (
    <Screen paint="x-day" title={`${a.name}\nאל ${b.name}`} text={`${date ? `${shortDate(date)}. ` : ''}מדלת לדלת, לשני אנשים`} back>
      {list.length ? list.map((w) => <Option key={w.mode} w={w} list={list} max={max} from={x} to={y} date={date} />) : <Card><T>עוד לא נאסף מידע על המעבר הזה. עם אינטרנט אפשר לבדוק ב־Rome2Rio.</T><LinkText title="לחפש ב־Rome2Rio" url="https://www.rome2rio.com/" /></Card>}
      <Note>נבדק 24.12.2026 ונשמר בטלפון. מחירים משתנים, אז לפני שמזמינים בודקים בקישור.</Note>
    </Screen>
  );
}
