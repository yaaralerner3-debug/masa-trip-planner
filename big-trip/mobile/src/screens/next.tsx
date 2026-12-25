import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { coverOf, openPlace } from '@/components/cards';
import { Icon } from '@/components/icon';
import { PlacePicker } from '@/components/place-picker';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, H2, LinkText, Note, Photo, Shade, T, touch, Wrap } from '@/components/ui';
import { country, place } from '@/engine/catalog';
import { countDays, month, today } from '@/engine/dates';
import { monthOfTrip } from '@/engine/match';
import { different, insertNext, LEFT, MOODS, offers, TURNS, whyOffer, type NextWish, type Offer, type Turn } from '@/engine/next';
import { stopOn, type Route } from '@/engine/route';
import { formatMinutes, mapsLink } from '@/engine/ways';
import { updateMe, updateRoute, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { tell } from '@/utils/ask';

const SEASON = { good: 'עונה טובה', ok: 'עונה סבירה', bad: 'לא העונה' } as const;

function OfferCard({ o, first, from, onYes, onNo }: { o: Offer; first: boolean; from: boolean; onYes: () => void; onNo: () => void }) {
  const p = o.place, watch = [o.season === 'bad' ? 'זו לא העונה הטובה שם' : '', o.road && o.road > 600 ? 'דרך ארוכה' : '', ...o.match.warn].filter(Boolean);
  return (
    <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`לפתוח את ${p.name}`} onPress={() => { touch(); openPlace(p.id); }} style={{ height: 200 }}>
        <Photo name={coverOf(p)} style={{ flex: 1 }} /><Shade /><View style={{ position: 'absolute', bottom: space.m, start: space.l, end: space.l }}><T kind="small" color="#fff">{country(p.country)!.name}{first ? ' · הכי מתאים' : ''}</T><T kind="title" color="#fff" lines={2}>{p.name}</T></View>
      </Pressable>
      <View style={{ padding: space.l, gap: space.s }}>
        <T kind="bodyBold">{whyOffer(o)}</T>
        <T kind="small">{p.deep?.lead ?? p.about}</T>
        <T kind="small" color={o.season === 'bad' ? 'warn' : 'good'}>{[from ? (o.road ? `${formatMinutes(o.road)}${o.estimate ? ', הערכה' : ' מדלת לדלת'}` : 'זמן הדרך לא ידוע') : '', `מומלץ ${countDays(o.days)}`, o.season ? SEASON[o.season] : ''].filter(Boolean).join(' · ')}</T>
        {watch.length ? <T kind="small" color="soft">לקחת בחשבון: {watch.join(', ')}.</T> : null}
        <View style={{ flexDirection: 'row', gap: space.s }}><Button style={{ flex: 1 }} title="לשם!" label={`לשם: ${p.name}`} onPress={onYes} /><Button soft style={{ flex: 1 }} title="לא בשבילי" label={`לא בשבילי: ${p.name}`} onPress={onNo} /></View>
        <LinkText title="לפתוח בגוגל מפות" url={mapsLink(p)} />
      </View>
    </Card>
  );
}

export function NextScreen() {
  const c = useColors(), s = useStore(), me = useMe(), now = today(), real = stopOn(s.route, now)?.id ?? null, wish = me.next;
  const [at, setAt] = useState<string | null>(real), [turns, setTurns] = useState<Turn[]>([]), [show, setShow] = useState(false), [choose, setChoose] = useState(false), [undo, setUndo] = useState<{ route: Route; at: string | null; wish: NextWish; made: Route } | null>(null);
  const set = (w: Partial<NextWish>) => updateMe((p) => ({ ...p, next: { ...p.next, ...w } }));
  const flip = <X,>(l: X[], x: X) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const m = at && real ? month(now) : monthOfTrip(me, s.route.start) ?? (at ? month(now) : null);
  const list = useMemo(() => (show ? different(offers({ person: me, route: s.route, at, month: m, wish, turns, level: s.level, farRegions: s.farRegions })) : []), [show, me, s.route, at, m, wish, turns, s.level, s.farRegions]);
  const go = (o: Offer) => {
    const from = at ? place(at)!.name : 'הבית', r = insertNext(s.route, o.place.id, at, o.days);
    setUndo({ route: s.route, at, wish, made: r.route });
    updateRoute(() => r.route);
    if (wish.left) set({ left: Math.max(1, wish.left - o.days - (o.road ? Math.round(o.road / 1440) : 0)) });
    setAt(o.place.id); setTurns([]);
    if (r.late) tell(`${o.place.name} במסלול`, 'יש בהמשך מקום נעול, אז הוספתי אחריו ושום תאריך נעול לא זז.');
    else tell(`${o.place.name} במסלול`, `אחרי ${from}. עכשיו אפשר לבחור לאן ממשיכים משם.`);
  };
  const back = () => { if (!undo) return; updateRoute(() => undo.route); set({ left: undo.wish.left }); setAt(undo.at); setUndo(null); };
  const canUndo = undo && s.route === undo.made;
  if (choose) return <PlacePicker title="איפה עכשיו?" onPick={(id) => { setAt(id); setChoose(false); }} onClose={() => setChoose(false)} />;
  return (
    <Screen paint="x-day" title="מה הלאה?" text={show ? `${at ? `מ${place(at)!.name}` : 'מהבית'}${wish.mood.length ? `. בא לך: ${wish.mood.map((k) => MOODS.find((x) => x.id === k)!.name).join(', ')}` : ''}` : 'כמה לחיצות, ואציע לאן להמשיך'} back>
      {canUndo ? <Card><T>{undo.made.stops.length} מקומות במסלול.</T><View style={{ flexDirection: 'row', gap: space.s }}><Button small soft style={{ flex: 1 }} title="לראות את המסלול" onPress={() => router.navigate('/route')} /><Button small soft style={{ flex: 1 }} title="לבטל את האחרון" onPress={back} /></View></Card> : null}
      {show ? (
        <>
          {list.map((o, i) => <OfferCard key={o.place.id} o={o} first={!i} from={!!at} onYes={() => go(o)} onNo={() => set({ no: [...wish.no, o.place.id].slice(-60) })} />)}
          {list.length ? null : <Card><T>לא נשאר מקום שמתאים לכל מה שביקשת.</T><Button small soft title="להתחיל מחדש" onPress={() => { set({ mood: [], no: [], left: 0 }); setTurns([]); setShow(false); }} /></Card>}
          <H2>לא בדיוק?</H2>
          <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{TURNS.filter(([k]) => at || !['near', 'same', 'out'].includes(k)).map(([k, n]) => <Chip key={k} title={n} on={turns.includes(k)} onPress={() => setTurns(flip(turns.filter((x) => x !== (k === 'same' ? 'out' : k === 'out' ? 'same' : '')), k))} />)}<Chip title="לשנות את הבחירות" onPress={() => setShow(false)} /></Wrap>
          <Note>ההצעות מחושבות מהתשובות שלך, העונה והדרך. זמן עם &quot;הערכה&quot; חושב לפי מרחק. העונה היא לפי נתונים כלליים, ולא תחזית.</Note>
        </>
      ) : (
        <>
          <Card><T kind="small" color="soft">איפה עכשיו?</T><T kind="h3">{at ? place(at)!.name : 'עוד בבית'}</T><View style={{ flexDirection: 'row', gap: space.s }}><Button small soft style={{ flex: 1 }} title="לשנות מקום" onPress={() => setChoose(true)} />{at ? <Button small soft style={{ flex: 1 }} title="עוד בבית" onPress={() => setAt(null)} /> : null}</View></Card>
          <H2>מה בא לך עכשיו?</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, paddingHorizontal: space.l }}>{MOODS.map((k) => { const on = wish.mood.includes(k.id); return (
            <Pressable key={k.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={k.name} onPress={() => { touch(); set({ mood: flip(wish.mood, k.id).slice(-3) }); }} style={{ width: '48.7%', height: 112, borderRadius: radius.l, overflow: 'hidden', borderWidth: 3, borderColor: on ? c.good : 'transparent' }}>
              <Photo name={k.photo} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }} /><Shade from={0.1} /><View style={{ flex: 1, justifyContent: 'flex-end', padding: space.m }}><T kind="h3" color="#fff">{k.name}</T></View>
              {on ? <View pointerEvents="none" style={{ position: 'absolute', top: 6, end: 6, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.deep }}><Icon name="check" color="#fff" size={18} /></View> : null}
            </Pressable>); })}</View>
          <H2>כמה זמן נשאר?</H2>
          <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{LEFT.map(([n, t]) => <Chip key={n} title={t} on={wish.left === n} onPress={() => set({ left: n })} />)}{LEFT.some(([n]) => n === wish.left) ? null : <Chip title={countDays(wish.left)} on onPress={() => set({ left: 0 })} />}</Wrap>
          <View style={{ paddingHorizontal: space.l, gap: space.s }}><Button title="לאן ממשיכים?" onPress={() => setShow(true)} /><Button soft title="לבנות את כל התקופה בבת אחת" onPress={() => router.push('/build')} /></View>
        </>
      )}
    </Screen>
  );
}
