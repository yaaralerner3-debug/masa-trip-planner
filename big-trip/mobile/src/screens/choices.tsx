import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AddButton, coverOf, openPlace, Percent } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Note, Photo, Row, T, Wrap } from '@/components/ui';
import { country, type Place } from '@/engine/catalog';
import { answered, MAYBE, NOPE, YES, type Answer } from '@/engine/swipe';
import { monthOfTrip } from '@/engine/match';
import { instead, likedIn } from '@/engine/special';
import { setMark, useMe, useStore } from '@/state/store';
import { radius, space } from '@/theme';

const TABS: [Answer, string][] = [[YES, 'כן'], [MAYBE, 'אולי'], [NOPE, 'לא']];
const PAGE = 30;

function Choice({ p, now }: { p: Place; now: Answer }) {
  const me = useMe(), s = useStore(), loved = likedIn(p, me.likes), inRoute = s.route.stops.some((x) => x.id === p.id);
  const other = useMemo(() => (now === NOPE && loved.length ? instead(p, loved, { me, route: s.route, month: monthOfTrip(me, s.route.start), far: s.farRegions }, 2) : []), [now, loved.length, p, me, s.route, s.farRegions]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={() => openPlace(p.id)} style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
        <Photo name={coverOf(p)} style={{ width: 84, height: 84, borderRadius: radius.m }} />
        <View style={{ flex: 1 }}><T kind="h3">{p.name}</T><T kind="tiny" color="soft">{country(p.country)!.name}</T><Percent p={p} /></View>
      </Pressable>
      <Wrap>{TABS.map(([a, n]) => <Chip key={a} title={n} label={`${n}: ${p.name}`} on={a === now} onPress={() => { if (a !== now) setMark(p.id, a); }} />)}<Chip title="להחזיר לכרטיסים" label={`להחזיר לכרטיסים: ${p.name}`} onPress={() => setMark(p.id, undefined)} /></Wrap>
      {other.length ? <View style={{ gap: 2 }}><T kind="small" color="soft">{`אהבת כאן: ${loved.map((s) => s.name).join(', ')}. משהו דומה:`}</T>{other.map((x) => <Row key={x.place.id} first title={x.place.name} text={`${country(x.place.country)!.name} · ${x.sight.name}`} onPress={() => openPlace(x.place.id)} />)}</View> : null}
      {now === NOPE && !inRoute ? null : <AddButton id={p.id} small />}
    </Card>
  );
}

export function ChoicesScreen() {
  const me = useMe(), [tab, setTab] = useState<Answer>(YES), [more, setMore] = useState(PAGE), all = TABS.map(([a]) => answered(me.marks, a)), list = all[TABS.findIndex(([a]) => a === tab)];
  return (
    <Screen paint="x-karst" title="מה שבחרתי" text="אפשר לשנות כל תשובה" back>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{TABS.map(([a, n], i) => <Chip key={a} title={`${n} (${all[i].length})`} on={a === tab} onPress={() => { setTab(a); setMore(PAGE); }} />)}</Wrap>
      {list.length ? list.slice(0, more).map((p) => <Choice key={p.id} p={p} now={tab} />) : <Card><T>עוד אין כאן מקומות.</T><Button title="להחליק בין מקומות" icon="cards" onPress={() => router.push('/swipe')} /></Card>}
      {list.length > more ? <Button soft title="עוד" style={{ marginHorizontal: space.l, marginBottom: space.l }} onPress={() => setMore(more + PAGE)} /> : null}
      {all[0].length ? <Card><T kind="h3">לבנות מזה מסלול</T><T color="soft">מה שסימנת כן מקבל עדיפות במסלול, ומה שסימנת לא לא ייכנס.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /></Card> : null}
      <Note>הסימון לבד לא משנה את המסלול שלכם. מקום נכנס אליו רק כשלוחצים להוסיף.</Note>
    </Screen>
  );
}
