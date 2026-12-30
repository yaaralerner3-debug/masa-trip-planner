import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { coverOf, openPlace, Percent, WayLine } from '@/components/cards';
import { DateField } from '@/components/date-field';
import { Scene, useStatusCover } from '@/components/screen';
import { Button, Card, Chip, Photo, RoundButton, Shade, T } from '@/components/ui';
import { country, place } from '@/engine/catalog';
import { countDays, countPlaces, MONTHS, span } from '@/engine/dates';
import { routeAdvice } from '@/engine/advice';
import { arrange, byCountry, monthsFor, moveStop, removeStop, schedule, setDays, toggleLock, totalDays, type Route as Trip, type Scheduled } from '@/engine/route';
import { formatPrice, legKey, pick, ways } from '@/engine/ways';
import { landWarnings } from '@/engine/planner';
import { update, updateRoute, useMe, useStore } from '@/state/store';
import { BAR, space, useColors } from '@/theme';
import { ask } from '@/utils/ask';

const SEASONS = { good: 'העונה הטובה', ok: 'עונה בסדר', bad: 'לא בעונה' } as const;

function StopCard({ s, last, before }: { s: Scheduled; last: boolean; before?: Scheduled }) {
  const c = useColors(), p = place(s.id)!, i = s.index;
  const edit = (f: (r: Trip) => Trip) => updateRoute(f);
  const blocked = (o?: Scheduled) => !o || !!o.locked || !!s.locked;
  const stops = useStore().route.stops;
  return (
    <View>
      {before ? <WayLine a={place(before.id)!} b={p} /> : null}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Card onPress={() => openPlace(p.id)} label={p.name} style={{ padding: 0, marginHorizontal: 0, marginBottom: 0, borderRadius: 0, boxShadow: undefined }}>
          <View style={{ height: 170 }}><Photo name={coverOf(p)} style={{ flex: 1 }} /><Shade from={0.2} />
            <View style={{ position: 'absolute', bottom: space.m, start: space.l, end: space.l }}><T kind="h2" color="#fff" lines={2}>{i + 1}. {p.name}</T><T kind="small" color="#fff">{s.from ? span(s.from, s.to!) : s.days === 1 ? `יום ${s.firstDay + 1}` : `ימים ${s.firstDay + 1} עד ${s.firstDay + s.days}`}</T></View>
          </View>
          <View style={{ paddingHorizontal: space.l, gap: 4 }}>
            <Percent p={p} />
            <T kind="small" lines={2}>{p.deep?.lead ?? p.about}</T>
            <T kind="tiny" color="soft" lines={2}>{p.sights.filter((x) => x.must).slice(0, 3).map((x) => x.name).join(' · ')}</T>
            {s.season ? <T kind="small" color={s.season === 'bad' ? 'warn' : 'good'}>{SEASONS[s.season]}</T> : null}
          </View>
        </Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.m, borderTopWidth: 1, borderColor: c.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <RoundButton size={40} icon="minus" label={`פחות ימים ב${p.name}`} disabled={!!s.locked || s.days < 2} onPress={() => edit((r) => setDays(r, i, s.days - 1))} />
            <T kind="bodyBold" center style={{ minWidth: 66 }}>{countDays(s.days)}</T>
            <RoundButton size={40} icon="plus" label={`עוד יום ב${p.name}`} disabled={!!s.locked} onPress={() => edit((r) => setDays(r, i, s.days + 1))} />
          </View>
          <View style={{ flexDirection: 'row', gap: 2 }}>
            <RoundButton size={40} icon="up" label={`להקדים את ${p.name}`} disabled={blocked(before)} onPress={() => edit((r) => moveStop(r, i, -1))} />
            <RoundButton size={40} icon="down" label={`לאחר את ${p.name}`} disabled={last || blocked(stops[i + 1] as Scheduled)} onPress={() => edit((r) => moveStop(r, i, 1))} />
            <RoundButton size={40} icon={s.locked ? 'lock' : 'unlock'} on={!!s.locked} label={s.locked ? `לפתוח את ${p.name}` : `לנעול את ${p.name}`} onPress={() => edit((r) => toggleLock(r, i))} />
            <RoundButton size={40} icon="trash" label={`להוציא את ${p.name}`} disabled={!!s.locked} onPress={() => edit((r) => removeStop(r, i))} />
          </View>
        </View>
      </Card>
    </View>
  );
}

export function RouteScreen() {
  const c = useColors(), s = useStore(), me = useMe(), stops = useMemo(() => schedule(s.route), [s.route]), list = useRef<FlatList<Scheduled>>(null), bar = useStatusCover();
  const [undo, setUndo] = useState<Trip | null>(null);
  const [more, setMore] = useState(false);
  const [only, setOnly] = useState<string | null>(null);
  const groups = byCountry(stops), ids = [...new Set(groups.map((g) => g.country))], chosen = only && ids.includes(only) ? only : null;
  const shown = chosen ? stops.filter((x) => place(x.id)!.country === chosen) : stops;
  const cost = useMemo(() => {
    let lo = 0, hi = 0, unknown = 0;
    stops.slice(1).forEach((x, i) => {
      const a = place(stops[i].id)!, b = place(x.id)!, w = pick(ways(a, b, me.taste), s.route.way[legKey(a.id, b.id)]);
      if (w?.price) { lo += w.price[0]; hi += w.price[1]; } else unknown++;
    });
    return { lo, hi, unknown };
  }, [stops, me.taste, s.route.way]);
  const months = chosen && !s.route.start ? monthsFor(shown.map((x) => x.id)) : null;
  const sort = async () => {
    if (!(await ask('לסדר לפי קרבה?', 'סדר המקומות ישתנה לפי המרחק ביניהם, בלי להתחשב בעונות. מקומות נעולים לא יזוזו. אפשר לבטל מיד אחרי.', 'לסדר'))) return;
    setUndo(s.route);
    updateRoute(arrange);
  };
  const warnings = [...landWarnings(Object.fromEntries(ids.map((id) => [id, groups.filter((g) => g.country === id).reduce((n, g) => n + g.days, 0)]))).filter((w) => !s.route.warnings?.length || !w.includes('דרכון')), ...(s.route.warnings ?? []), ...routeAdvice(s.route)];
  const back = async () => { if (await ask('להחזיר את המסלול הקודם?', `יש בו ${countPlaces(s.previous!.stops.length)}. מה שרואים עכשיו יוחלף, ואפשר לחזור גם אליו.`, 'להחזיר')) { setUndo(null); update((x) => (x.previous ? { ...x, route: x.previous, previous: x.route.stops.length ? x.route : null } : x)); } };
  return (
    <View style={{ flex: 1 }}><FlatList onScroll={bar.onScroll} scrollEventThrottle={32} ref={list} data={shown} keyExtractor={(x) => x.id} style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ paddingBottom: BAR }} contentInsetAdjustmentBehavior="never" initialNumToRender={4} windowSize={7}
      renderItem={({ item, index }) => <StopCard s={item} before={index ? stops[item.index - 1] : undefined} last={item.index === stops.length - 1} />}
      ListHeaderComponent={
        <>
          <Scene paint="x-senbon" title="המסלול" text={stops.length ? `${countPlaces(stops.length)}, ${countDays(totalDays(s.route))}, ${ids.length === 1 ? 'מדינה אחת' : `${ids.length} מדינות`}` : 'כאן נבנה הטיול'} />
          {stops.length ? (
            <>
              <Card>
                <Button title="לוח הטיול" onPress={() => router.push('/board')} />
                <DateField label="יוצאים" value={s.route.start} onChange={(start) => updateRoute((r) => ({ ...r, start }))} />
                {stops.length > 1 ? <T kind="small" color="soft">{cost.hi ? `כל המעברים יחד: ${formatPrice([cost.lo, cost.hi])} לשניים${cost.unknown ? cost.unknown === 1 ? ', לא כולל מעבר אחד שהמחיר שלו לא ידוע' : `, לא כולל ${cost.unknown} מעברים שהמחיר שלהם לא ידוע` : ''}.` : 'מחירי המעברים עוד לא ידועים.'}</T> : null}
                <View style={{ flexDirection: 'row', gap: space.s }}><Button small soft style={{ flex: 1 }} title="להוסיף מקום" icon="plus" onPress={() => router.navigate('/discover')} />{stops.length > 2 ? <Button small soft style={{ flex: 1 }} title="לסדר לפי קרבה" onPress={sort} /> : null}</View>
                <View style={{ flexDirection: 'row', gap: space.s }}><Button small soft style={{ flex: 1 }} title="יום אחרי יום" onPress={() => router.push('/calendar')} /><Button small soft style={{ flex: 1 }} title="הזמנות" onPress={() => router.push('/bookings')} /></View>
                <Button small soft title="מה הלאה?" onPress={() => router.push('/next')} />
                <Button small soft title="לבנות לי מסלול" onPress={() => router.push('/build')} />
                {s.previous ? <Button small soft title="להחזיר את המסלול הקודם" onPress={back} /> : null}
                {undo ? <Button small soft title="לבטל את הסידור" onPress={() => { const u = undo; setUndo(null); updateRoute(() => u); }} /> : null}
              </Card>
              {warnings.length ? <Card style={{ backgroundColor: c.tint }}><T kind="h3">חשוב לדעת</T>{warnings.slice(0, more ? undefined : 1).map((w) => <T key={w} kind="small">{w}</T>)}{warnings.length > 1 ? <Button small soft title={more ? 'פחות' : `עוד ${warnings.length - 1} דברים`} onPress={() => setMore(!more)} /> : null}</Card> : null}
              {ids.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}><Chip title="הכול" on={!chosen} onPress={() => setOnly(null)} />{ids.map((id) => <Chip key={id} title={`${country(id)?.name} ${groups.filter((g) => g.country === id).reduce((n, g) => n + g.days, 0)}`} on={chosen === id} onPress={() => setOnly(id)} />)}</ScrollView> : null}
              {chosen && s.route.notes?.[chosen] ? <Card><T>{s.route.notes[chosen]}</T></Card> : null}
              {months && (months.best.length || months.ok.length) ? <Card><T kind="h3">{months.best.length ? 'הכי טוב לכולם' : 'מתאים לכולם'}</T><T>{(months.best.length ? months.best : months.ok).map((m) => MONTHS[m - 1]).join(', ')}</T></Card> : null}
            </>
          ) : <Card><T kind="h2">עוד לא בחרנו מקומות</T><T>נכנסים למדינה, רואים מה יש בה, ולוחצים על הפלוס.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /><Button soft title="לבחור מקומות לבד" onPress={() => router.navigate('/discover')} />{s.previous ? <Button soft title="להחזיר את המסלול הקודם" onPress={back} /> : null}</Card>}
        </>
      }
    />{bar.cover}</View>
  );
}
