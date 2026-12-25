import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CountryCard, PlaceCard } from '@/components/cards';
import { goBack, Screen } from '@/components/screen';
import { Button, Card, Chip, H2, Note, Photo, Progress, RoundButton, Row, Shade, T, Wrap } from '@/components/ui';
import { FAR_REGIONS } from '@/engine/catalog';
import { matches, monthOfTrip } from '@/engine/match';
import { ABOUT, aboutOf, countDone, describe, isDone, isKnown, setAbout, setTopic, STEPS, toggleAbout, toggleMore, TOPICS } from '@/engine/quiz';
import { updateMe, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';

const PAINTS = ['x-pond', 'x-senbon', 'x-day', 'x-village', 'x-karst', 'x-home'];

/** One question at a time, with a big picture. Nothing is a must, and every answer can be changed later. */
export function Quiz() {
  const me = useMe(), first = STEPS.findIndex((s) => !isDone(me, s)), [at, setAt] = useState<number | null>(first < 0 ? null : first), [single, setSingle] = useState(false);
  const c = useColors(), inset = useSafeAreaInsets();
  if (at === null) return <Result edit={(i) => { setSingle(true); setAt(i); }} />;
  const step = STEPS[at], next = () => { if (single || at + 1 >= STEPS.length) { setSingle(false); setAt(null); } else setAt(at + 1); };
  const topic = step.kind === 'topic' ? step : null, yes = topic && me.quiz.yes[step.id], v = topic ? undefined : aboutOf(me, step.id);
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ flex: 1 }}>
        <Photo key={step.id} name={topic ? step.id : PAINTS[at % PAINTS.length]} style={StyleSheet.absoluteFill} /><Shade from={0.25} />
        <View style={{ position: 'absolute', top: inset.top + space.s, start: space.l, end: space.l, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <RoundButton dark icon="back" label="לשאלה הקודמת" onPress={() => (single ? setAt(null) : at ? setAt(at - 1) : goBack())} />
          <View style={{ flex: 1 }}><Progress light part={at / STEPS.length} label={`שאלה ${at + 1} מתוך ${STEPS.length}`} /></View>
          <RoundButton dark icon="close" label="לסיים בינתיים" onPress={() => setAt(null)} />
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', bottom: space.xxl + space.m, start: space.xl, end: space.xl }}><T kind="hero" color="#fff">{step.ask}</T></View>
      </View>
      <View style={{ backgroundColor: c.paper, borderTopStartRadius: 28, borderTopEndRadius: 28, marginTop: -28, paddingTop: space.xl, paddingBottom: Math.max(inset.bottom, space.l), maxHeight: '58%' }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.l }}>
          {topic ? (
            <>
              <View style={{ flexDirection: 'row', gap: space.m }}>
                <Button style={{ flex: 1 }} soft={yes !== 1} title="כן" onPress={() => updateMe((p) => setTopic(p, step.id, 1))} />
                <Button style={{ flex: 1 }} soft={yes !== 0} title="לא" onPress={() => { updateMe((p) => setTopic(p, step.id, 0)); next(); }} />
              </View>
              {yes === 1 ? <><T color="soft">מה במיוחד? אפשר כמה.</T><Wrap>{topic.more.map(([n], i) => <Chip key={n} title={n} on={me.quiz.more[step.id]?.includes(i)} onPress={() => updateMe((p) => toggleMore(p, step.id, i))} />)}</Wrap><Button title="הלאה" onPress={next} /></> : null}
            </>
          ) : step.kind === 'about' ? (
            <>
              <Wrap>{step.options.map((n, i) => <Chip key={n} title={n} on={Array.isArray(v) ? v.includes(i) : v === i} onPress={() => { if (step.many) return updateMe((p) => toggleAbout(p, step.id, i)); updateMe((p) => setAbout(p, step.id, i)); next(); }} />)}
                {step.many ? <Chip title={step.none!} on={Array.isArray(v) && !v.length} onPress={() => updateMe((p) => toggleAbout(p, step.id, -1))} /> : null}</Wrap>
              {step.many ? <Button title="הלאה" onPress={next} /> : null}
            </>
          ) : null}
          {(topic ? yes !== 1 : true) ? <Button soft small title={isDone(me, step) ? 'להשאיר ככה' : 'לדלג'} onPress={next} /> : null}
        </ScrollView>
      </View>
    </View>
  );
}

function Result({ edit }: { edit: (i: number) => void }) {
  const me = useMe(), s = useStore(), c = useColors(), done = countDone(me), known = isKnown(me), [open, setOpen] = useState(false);
  const all = [...matches(me, monthOfTrip(me, s.route.start)).values()].filter((x) => s.farRegions || !FAR_REGIONS.has(x.country.region));
  const best = all.filter((x) => x.level === 'top' || x.level === 'mid').sort((a, b) => b.score - a.score).slice(0, 6), spots = all.flatMap((x) => x.places).filter((x) => !x.warn.length && x.why.length).sort((a, b) => b.score - a.score).slice(0, 8);
  const missing = STEPS.findIndex((x) => !isDone(me, x));
  return (
    <Screen paint="x-pond" title={known ? 'מה מתאים לך' : 'היכרות'} text={done ? `${done} מתוך ${STEPS.length} תשובות` : 'כמה שאלות קצרות, ואז רק מה שמתאים לך'} back>
      {missing >= 0 ? <Card><T>{known ? 'עוד כמה תשובות ידייקו את זה.' : 'צריך לפחות שלוש תשובות על מה שאוהבים כדי להתאים מקומות.'}</T><Progress part={done / STEPS.length} label={`${done} מתוך ${STEPS.length}`} /><Button title={done ? 'להמשיך לענות' : 'להתחיל'} onPress={() => edit(missing)} /></Card> : null}
      {known ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l }}>{best.map((x) => <View key={x.country.id} style={{ width: 190, gap: space.s }}><CountryCard id={x.country.id} width={190} /><T kind="small" color="soft" lines={3}>{x.why.slice(0, 4).join(', ')}</T></View>)}</ScrollView>
          <View style={{ padding: space.l }}><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /></View>
          <H2>מקומות שמחכים לך</H2>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l }}>{spots.map((x) => <PlaceCard key={x.place.id} p={x.place} width={280} showCountry />)}</ScrollView>
        </>
      ) : null}
      {done ? <><H2>מה ענית</H2><Card style={{ gap: 0 }}>
        {TOPICS.map((t, i) => { const y = me.quiz.yes[t.id]; return !open && i > 3 ? null : <Row key={t.id} first={!i} title={t.ask} text={y === undefined ? 'עוד לא ענית' : y ? ['כן', ...(me.quiz.more[t.id] ?? []).map((k) => t.more[k][0])].join(', ') : 'לא'} right={<Photo name={t.id} style={{ width: 52, height: 52, borderRadius: radius.s, backgroundColor: c.tint }} />} onPress={() => edit(i)} />; })}
        {open ? ABOUT.map((a, i) => <Row key={a.id} title={a.ask} text={describe(me, a)} onPress={() => edit(TOPICS.length + i)} />) : null}
        <Button soft small title={open ? 'פחות' : 'לראות ולשנות הכול'} onPress={() => setOpen(!open)} />
      </Card></> : null}
      <Note>התשובות נשמרות רק אצלך, לפי השם שלך, ולא יוצאות מהטלפון.</Note>
    </Screen>
  );
}
