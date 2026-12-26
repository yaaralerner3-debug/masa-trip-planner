import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AddButton, coverOf, openPlace, Percent } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Note, Photo, Row, T, Wrap } from '@/components/ui';
import { country, type Place } from '@/engine/catalog';
import { monthOfTrip } from '@/engine/match';
import { instead, likedIn } from '@/engine/special';
import { answered, MAYBE, NOPE, THEIRS, YES, type Answer } from '@/engine/swipe';
import { bothYes, NAMES, partner, type Partner } from '@/engine/together';
import { setMark, useMe, useStore } from '@/state/store';
import { useSync } from '@/state/sync';
import { radius, space } from '@/theme';

const TABS: [Answer, string][] = [[YES, 'כן'], [MAYBE, 'אולי'], [NOPE, 'לא']];
const PAGE = 30;

function Choice({ p, now, other }: { p: Place; now: Answer; other: Partner | null }) {
  const me = useMe(), s = useStore(), loved = likedIn(p, me.likes), inRoute = s.route.stops.some((x) => x.id === p.id), theirs = other ? other.marks[p.id] : undefined, hearts = other ? likedIn(p, other.likes) : [];
  const like = useMemo(() => (now === NOPE && loved.length ? instead(p, loved, { me, route: s.route, month: monthOfTrip(me, s.route.start), far: s.farRegions }, 2) : []), [now, loved.length, p, me, s.route, s.farRegions]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={() => openPlace(p.id)} style={{ flexDirection: 'row', gap: space.m, alignItems: 'center' }}>
        <Photo name={coverOf(p)} style={{ width: 84, height: 84, borderRadius: radius.m }} />
        <View style={{ flex: 1, gap: 2 }}><T kind="h3">{p.name}</T><T kind="tiny" color="soft">{country(p.country)!.name}</T><Percent p={p} />
          {other?.started ? <T kind="small" color={theirs === 0 || theirs === YES ? 'good' : 'soft'}>{`${other.name}: ${theirs === undefined ? 'עוד בלי תשובה' : NAMES[theirs]}`}</T> : null}
        </View>
      </Pressable>
      {hearts.length ? <T kind="small" color="soft">{`לב של ${other!.name}: ${hearts.map((x) => x.name).join(', ')}`}</T> : null}
      <Wrap>{TABS.map(([a, n]) => <Chip key={a} title={n} label={`${n}: ${p.name}`} on={a === now} onPress={() => { if (a !== now) setMark(p.id, a); }} />)}<Chip title="להחזיר לכרטיסים" label={`להחזיר לכרטיסים: ${p.name}`} onPress={() => setMark(p.id, undefined)} /></Wrap>
      {like.length ? <View style={{ gap: 2 }}><T kind="small" color="soft">{`אהבת כאן: ${loved.map((x) => x.name).join(', ')}. משהו דומה:`}</T>{like.map((x) => <Row key={x.place.id} first title={x.place.name} text={`${country(x.place.country)!.name} · ${x.sight.name}`} onPress={() => openPlace(x.place.id)} />)}</View> : null}
      {now === NOPE && !inRoute ? null : <AddButton id={p.id} small />}
    </Card>
  );
}

export function ChoicesScreen() {
  const me = useMe(), s = useStore(), linked = useSync().linked, other = partner(s), both = bothYes(me, other), [picked, setTab] = useState<Answer | 'both' | null>(null), [more, setMore] = useState(PAGE);
  const tab = picked === 'both' && !other ? YES : picked ?? (both.length ? 'both' : YES), all = TABS.map(([a]) => answered(me.marks, a)), list = tab === 'both' ? both : all[TABS.findIndex(([a]) => a === tab)], waiting = other ? answered(other.marks, YES).filter((p) => me.marks[p.id] === undefined).length : 0;
  const go = (t: Answer | 'both') => { setTab(t); setMore(PAGE); };
  return (
    <Screen paint="x-karst" title="מה שבחרתי" text="אפשר לשנות כל תשובה" back>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{other ? <Chip title={`שניכם (${both.length})`} label="שניכם אמרתם כן" on={tab === 'both'} onPress={() => go('both')} /> : null}{TABS.map(([a, n], i) => <Chip key={a} title={`${n} (${all[i].length})`} on={a === tab} onPress={() => go(a)} />)}</Wrap>
      {waiting ? <Card><T kind="h3">{waiting === 1 ? `מקום אחד ש${other!.name} רוצה` : `${waiting} מקומות ש${other!.name} רוצה`}</T><T color="soft">עוד בלי תשובה ממך.</T><Button small title="לענות עכשיו" icon="cards" onPress={() => router.push({ pathname: '/swipe', params: { scope: THEIRS } })} /></Card> : null}
      {tab === 'both' && other ? <Note>{both.length ? 'המקומות ששניכם אמרתם עליהם כן.' : other.started ? 'עוד אין מקום ששניכם אמרתם עליו כן.' : `כש${other.name} יענה או תענה על מקומות, יופיע כאן מה ששניכם רוצים.`}</Note> : null}
      {list.length ? list.slice(0, more).map((p) => <Choice key={p.id} p={p} now={tab === 'both' ? YES : tab} other={other} />) : tab === 'both' ? null : <Card><T>עוד אין כאן מקומות.</T></Card>}
      {list.length > more ? <Button soft title="עוד" style={{ marginHorizontal: space.l, marginBottom: space.l }} onPress={() => setMore(more + PAGE)} /> : null}
      <Card><Button soft title="להחליק בין מקומות" icon="cards" onPress={() => router.push('/swipe')} /></Card>
      {linked ? null : <Card><T kind="h3">לראות מה שניכם רוצים</T><T color="soft">מחברים את שני הטלפונים, והבחירות של כל אחד מופיעות גם אצל השני.</T><Button small soft title="לחבר את הטלפון השני" onPress={() => router.push('/share')} /></Card>}
      {all[0].length ? <Card><T kind="h3">לבנות מזה מסלול</T><T color="soft">מה שסימנת כן מקבל עדיפות במסלול, ומה שסימנת לא לא ייכנס.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /></Card> : null}
      <Note>הסימון לבד לא משנה את המסלול שלכם. מקום נכנס אליו רק כשלוחצים להוסיף.</Note>
    </Screen>
  );
}
