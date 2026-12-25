import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { coverOf, PlaceCard } from '@/components/cards';
import { goBack, Screen } from '@/components/screen';
import { Bullets, Button, Card, H2, Note, Photo, Progress, RoundButton, Row, Shade, T } from '@/components/ui';
import { place, type Place } from '@/engine/catalog';
import { countDays } from '@/engine/dates';
import { matches, monthOfTrip, NO } from '@/engine/match';
import { choicesOf, judge, PACES, questionsOf, VERDICTS, type Question } from '@/engine/place-fit';
import { addStop, setDays } from '@/engine/route';
import { updateMe, updateRoute, useMe, useStore } from '@/state/store';
import { space, useColors } from '@/theme';

/** "Is it for me?": a few questions about the place itself, and at the end a yes or a no and how many days. */
export function PlaceFit({ id }: { id: string }) {
  const p = place(id), me = useMe(), [answers, setAnswers] = useState<number[]>([]), c = useColors(), inset = useSafeAreaInsets();
  if (!p) return <Screen paint="x-karst" title="המקום לא נמצא" back><Note>אפשר לחזור לגילוי ולבחור אחר.</Note></Screen>;
  if (me.fits[id]) return <Result p={p} answers={me.fits[id]} again={() => { setAnswers([]); updateMe((x) => { const fits = { ...x.fits }; delete fits[id]; return { ...x, fits }; }); }} />;
  const qs = questionsOf(p), i = answers.length, q: Question | undefined = qs[i], pic = q?.sights?.map((s) => p.sights.find((x) => x.id === s)?.photo).find(Boolean) ?? p.photos[i % Math.max(1, p.photos.length)] ?? coverOf(p);
  const choose = (n: number) => { const next = [...answers, n]; if (next.length > qs.length) updateMe((x) => ({ ...x, fits: { ...x.fits, [id]: next } })); else setAnswers(next); };
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ flex: 1 }}><Photo name={pic} style={StyleSheet.absoluteFill} /><Shade from={0.4} />
        <View style={{ position: 'absolute', top: inset.top + space.s, start: space.l, end: space.l, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <RoundButton dark icon="back" label="חזרה" onPress={() => (i ? setAnswers(answers.slice(0, -1)) : goBack())} /><View style={{ flex: 1 }}><Progress light part={i / (qs.length + 1)} label={`שאלה ${i + 1} מתוך ${qs.length + 1}`} /></View>
        </View>
      </View>
      <View style={{ backgroundColor: c.paper, borderTopStartRadius: 28, borderTopEndRadius: 28, marginTop: -28, paddingTop: space.xl, paddingBottom: Math.max(inset.bottom, space.l), maxHeight: '62%' }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, gap: space.m }}>
          <T kind="small" color="soft">{p.name}</T><T kind="h2">{q ? q.ask : 'באיזה קצב לטייל כאן?'}</T>{q && !q.sights && !q.need ? <T color="soft">איך זה בשבילך?</T> : null}
          {(q ? choicesOf(q) : PACES.map((x) => x[0])).map((t, n) => <Button key={t} soft title={t} onPress={() => choose(n)} />)}
        </ScrollView>
      </View>
    </View>
  );
}

function Result({ p, answers, again }: { p: Place; answers: number[]; again: () => void }) {
  const s = useStore(), me = useMe(), r = judge(p, answers), i = s.route.stops.findIndex((x) => x.id === p.id), stop = s.route.stops[i];
  const other = r.value === 2 ? [] : (matches(me, monthOfTrip(me, s.route.start)).get(p.country)?.places ?? []).map((x) => x.place).filter((x) => x.id !== p.id && me.marks[x.id] !== NO && !(me.fits[x.id] && judge(x, me.fits[x.id]).value === 0)).slice(0, 3);
  const put = () => updateRoute((x) => { const y = i < 0 ? addStop(x, p.id) : x; return setDays(y, y.stops.findIndex((q) => q.id === p.id), r.days); });
  return (
    <Screen paint={p.country.toLowerCase()} title={VERDICTS[r.value]} text={p.name} back>
      <Card><T kind="title">{countDays(r.days)}</T><T color="soft">{r.value ? 'זה הזמן שמתאים לך כאן' : 'אם בכל זאת, זה המינימום'}</T>
        <T>{r.loved ? `${r.loved} מתוך ${r.of} הדברים שהמקום מציע הם בדיוק בשבילך.` : `אף אחד מ־${r.of} הדברים שהמקום מציע לא קיבל ״בדיוק בשבילי״.`}{r.hard.length ? ` אבל ${r.hard.map((q) => `״${q.short}״`).join(' ו')} עלול להפריע.` : ''}</T>
        {stop?.locked ? <T kind="small" color="soft">המקום נעול במסלול ב־{countDays(stop.days)}. כדי לשנות פותחים אותו שם.</T> : <Button disabled={stop?.days === r.days} title={stop ? (stop.days === r.days ? `במסלול, ${countDays(r.days)}` : `לשנות במסלול ל־${countDays(r.days)}`) : `להוסיף ${countDays(r.days)} למסלול`} onPress={put} />}
        <Button soft small title="לענות שוב" onPress={again} /></Card>
      {r.todo.length ? <><H2>מה לעשות כאן</H2><Card style={{ gap: 0 }}>{r.todo.map((x, k) => <Row key={x.name} first={!k} title={x.name} text={x.time} />)}</Card></> : null}
      {r.skip.length ? <Card><T kind="h3">אפשר לוותר על</T><T>{r.skip.join(', ')}</T></Card> : null}
      {r.hard.length + r.soso.length ? <><H2>כדי שזה יעבוד</H2><Card><Bullets items={[...r.hard, ...r.soso].map((q) => `${q.short}: ${q.help ?? ''}`)} /></Card></> : null}
      {other.length ? <><H2>אולי יתאים יותר</H2><View style={{ paddingHorizontal: space.l }}>{other.map((x) => <PlaceCard key={x.id} p={x} />)}</View></> : null}
      <View style={{ paddingHorizontal: space.l }}><Button soft title={`הכול על ${p.name}`} onPress={() => router.push({ pathname: '/place/[id]', params: { id: p.id } })} /></View>
    </Screen>
  );
}
