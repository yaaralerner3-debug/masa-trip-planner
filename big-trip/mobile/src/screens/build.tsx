import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';
import { coverOf, openCountry, openPlace, Percent, WayLine } from '@/components/cards';
import { DateField } from '@/components/date-field';
import { PlanPlay } from '@/components/plan-play';
import { RouteSketch } from '@/components/route-sketch';
import { Screen } from '@/components/screen';
import { Bullets, Button, Card, Check, Chip, H2, Note, Photo, RoundButton, T, Wrap } from '@/components/ui';
import { country, countries, FAR_REGIONS, place, placesOf, REGIONS } from '@/engine/catalog';
import { addDays, countDays, countPlaces, fromUtc, MONTHS, span, today, toUtc } from '@/engine/dates';
import { convert, formatNumber } from '@/engine/money';
import { noGate, remake, shifted, type Who } from '@/engine/plan-edit';
import { alternatives, ARRIVE, canPlan, firstDay, fixedStops, STYLES, takePlan, type Plan } from '@/engine/planner';
import { isKnown, one } from '@/engine/quiz';
import { addStop, arrange, totalDays } from '@/engine/route';
import { update, updateRoute, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask } from '@/utils/ask';

const LENGTHS: [string, number][] = [['שבוע', 7], ['שבועיים', 14], ['חודש', 30], ['חודשיים', 60], ['3 חודשים', 90], ['חצי שנה', 180]];
/** What was built last, so opening one alternative and coming back does not build again. */
let made: { key: string; plans: Plan[] } = { key: '', plans: [] };
let wish: { days: number; must: string[]; more: boolean; open: boolean } | null = null;

const shekels = (usd: number) => `כ־${formatNumber(Math.round(convert(usd, 'USD', 'ILS') / 100) * 100)} ₪`;
const onRoad = (x: Plan) => (x.stops.length < 2 || x.road.unknown >= x.stops.length - 1 ? [] : [`${x.road.unknown ? 'לפחות ' : ''}כ־${Math.max(1, Math.round(x.road.hours))} שעות בדרכים`]);
const facts = (x: Plan) => [countDays(x.days), countPlaces(x.stops.length), ...onRoad(x), `${shekels(x.usd)} לאדם`, ...(x.good === null ? [] : [`${Math.round(x.good * 100)}% בעונה הכי טובה`])].join(' · ');

export function Build() {
  const c = useColors(), s = useStore(), me = useMe(), width = Math.min(useWindowDimensions().width, 700) - space.l * 2, now = today();
  const lands = [...new Set(s.route.stops.map((x) => place(x.id)!.country))];
  const { land } = useLocalSearchParams<{ land?: string }>();
  const [w, setWish] = useState(() => land && canPlan(land) ? { days: 14, must: [land], more: false, open: false } : wish ?? { days: totalDays(s.route) || [30, 75, 135, 200][one(me, 'length') ?? -1] || 60, must: [...new Set([...lands, ...countries.filter((x) => me.marks[x.id] === 0 && canPlan(x.id)).map((x) => x.id)])], more: !lands.length, open: false });
  const set = (x: Partial<typeof w>) => { wish = { ...w, ...x }; setWish(wish); };
  const fixed = useMemo(() => fixedStops(s.route, now), [s.route, now]), first = firstDay(s.route.start, me, now), key = JSON.stringify([w, first, fixed, me.id, me.quiz, me.marks, me.taste, s.level]);
  const [plans, setPlans] = useState<Plan[] | null>(made.key === key ? made.plans : null), [busy, setBusy] = useState(false), run = useRef(0), [regions, setRegions] = useState(false);
  useEffect(() => { if (made.key !== key) { run.current++; setBusy(false); setPlans(null); } }, [key]);
  useEffect(() => () => { run.current++; }, []);
  // A plan that was changed by hand comes back to the list changed.
  useFocusEffect(useCallback(() => { setPlans((l) => (l && made.key === key ? made.plans : l)); }, [key]));
  const must = w.must.filter(canPlan), blocked = (id: string) => fixed.some((f) => f.country === id);
  /** Builds one alternative at a time, so the screen stays alive while it works. */
  const build = () => {
    const mine = ++run.current, l: Plan[] = [], work = alternatives({ days: w.days, must, more: w.more, person: me, first, fixed, level: me.taste.money ?? s.level, farRegions: s.farRegions }, +now.slice(0, 4) + 1);
    setBusy(true); setPlans([]);
    const go = () => {
      if (mine !== run.current) return;
      const r = work.next();
      if (r.done) { made = { key, plans: l }; setBusy(false); return; }
      if (r.value) { l.push(r.value); setPlans([...l]); }
      setTimeout(go, 0);
    };
    setTimeout(go, 30);
  };
  const toggle = (id: string) => set({ must: w.must.includes(id) ? w.must.filter((x) => x !== id) : [...w.must, id] });
  const chip = (id: string) => <Chip key={id} title={country(id)!.name} on={w.must.includes(id) || blocked(id)} disabled={blocked(id)} onPress={() => toggle(id)} />;
  /** Everything there is in one country goes in, and then it is easy to throw out. */
  const addAll = async (id: string) => {
    const free = placesOf(id).filter((p) => me.marks[p.id] !== 3 && !s.route.stops.some((x) => x.id === p.id));
    if (!(await ask(`להוסיף את כל ${country(id)!.name}?`, `${countPlaces(free.length)} ייכנסו למסלול עם תמונות, ואז מוציאים מה שלא רוצים. אפשר לבטל.`, 'להוסיף'))) return;
    update((x) => {
      const more = arrange({ stops: free.map((p) => ({ id: p.id, days: p.days[1] })), start: null, way: {} }).stops;
      return { ...x, previous: x.route, route: more.reduce((r, q) => addStop(r, q.id), x.route) };
    });
    router.dismissTo('/route');
  };
  return (
    <Screen paint="x-karst" title="לבנות לי מסלול" text="אומרים כמה זמן ומה חייב להיות, ומקבלים כמה דרכים לטייל" back>
      <Card><T kind="h3">לכמה זמן?</T>
        <Wrap>{LENGTHS.map(([n, d]) => <Chip key={d} title={n} on={!w.open && w.days === d} onPress={() => set({ days: d, open: false })} />)}<Chip title="קודם לבנות, אחר כך להחליט על זמן" on={w.open} onPress={() => set({ open: !w.open })} /></Wrap>
        {w.open ? null : <><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.l }}><RoundButton icon="minus" label="יום פחות" disabled={w.days < 4} onPress={() => set({ days: w.days - 1 })} /><T kind="h2" center style={{ minWidth: 110 }}>{countDays(w.days)}</T><RoundButton icon="plus" label="יום יותר" disabled={w.days > 364} onPress={() => set({ days: w.days + 1 })} /></View>
          <DateField label="יוצאים" value={s.route.start} onChange={(start) => updateRoute((r) => ({ ...r, start }))} />
          {s.route.start ? <Button small soft title="עוד אין תאריך" onPress={() => updateRoute((r) => ({ ...r, start: null }))} /> : <T kind="small" color="soft">{first !== null ? `בלי תאריך. בינתיים לפי התשובה שלך: ${MONTHS[new Date(first).getUTCMonth()]}.` : 'בלי תאריך, החלופה של מזג האוויר תציע גם מתי לצאת.'}</T>}</>}
      </Card>
      <Card><T kind="h3">איזו מדינה חייבת להיות?</T><Wrap>{[...new Set([...fixed.map((f) => f.country), ...must])].map(chip)}</Wrap>{must.length ? null : <T color="soft">לא חובה לבחור.</T>}
        <Button small soft title={regions ? 'לסגור את הרשימה' : 'לבחור מדינות'} onPress={() => setRegions(!regions)} />
        {regions ? REGIONS.filter(([id]) => s.farRegions || !FAR_REGIONS.has(id)).map(([id, name]) => [id, name, countries.filter((x) => x.region === id && canPlan(x.id))] as const).filter(([, , l]) => l.length).map(([id, name, l]) => <View key={id} style={{ gap: space.s }}><T kind="bodyBold">{name}</T><Wrap>{l.map((x) => chip(x.id))}</Wrap></View>) : null}
      </Card>
      {w.open ? (
        <>
          {must.map((id) => { const all = placesOf(id), inside = s.route.stops.filter((x) => place(x.id)!.country === id); return <Card key={id}><T kind="h3">{country(id)!.name}</T><T color="soft">{countPlaces(all.length)} שווים, {inside.length ? `${inside.length} כבר במסלול` : 'ועוד לא בחרת'}</T><Button small title="לראות ולבחור" label={`לראות ולבחור ב${country(id)!.name}`} onPress={() => openCountry(id)} />{inside.length < all.length ? <Button small soft title="להוסיף הכול ואז להוציא" label={`להוסיף את כל המקומות ב${country(id)!.name}`} onPress={() => addAll(id)} /> : null}</Card>; })}
          <Note>{must.length ? 'במסלול רואים כמה ימים יצא, ושם משנים.' : 'בוחרים למעלה מדינות, ואז רואים מה יש בכל אחת.'}</Note>
        </>
      ) : (
        <>
          <Card><Check title="להשלים מדינות שמתאימות לי" text="כשזה כבוי, רק מה שבחרת" on={w.more} onPress={() => set({ more: !w.more })} />
            {fixed.length ? <T kind="small" color="soft">לא יזוזו: {fixed.slice(0, 6).map((f) => `${place(f.id)!.name} (${f.why})`).join(', ')}{fixed.length > 6 ? ` ועוד ${fixed.length - 6}` : ''}.</T> : null}
            {isKnown(me) ? null : <><T kind="small" color="soft">עוד לא ענית על שאלות ההיכרות, אז המסלולים כלליים.</T><Button small soft title="להיכרות" onPress={() => router.push('/quiz')} /></>}
            <Button title={plans ? 'לבנות מחדש' : 'לבנות מסלולים'} disabled={busy || (!must.length && !w.more && !fixed.length)} onPress={build} /></Card>
          <View accessibilityLiveRegion="polite">{busy ? <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.m, padding: space.l }}><ActivityIndicator color={c.good} /><T>בודקת עונות, מרחקים וימים</T></View> : null}
            {plans && !busy ? plans.length ? <H2>{plans.length === 1 ? 'דרך אחת לטייל' : `${plans.length} דרכים לטייל`}</H2> : <Card><T>לא הצלחתי לבנות מסלול בלי להזיז משהו נעול. אפשר להאריך את הזמן, להוסיף מדינה או לפתוח נעילה.</T></Card> : null}</View>
          {plans?.map((x) => (
            <Card key={x.style} onPress={() => router.push({ pathname: '/plan/[style]', params: { style: x.style } })} label={STYLES[x.style].title} style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
              <PlanMap plan={x} width={width} height={170} />
              <View style={{ padding: space.l, gap: 6 }}><T kind="h2">{STYLES[x.style].title}</T><T color="soft">{STYLES[x.style].text}</T><T kind="bodyBold">{x.countries.map((id) => `${country(id)!.name} ${x.daysIn[id]}`).join(', ')}</T>{x.leave === undefined ? null : <T color="good">הכי טוב לצאת ב{MONTHS[x.leave]}</T>}<T kind="small" color="soft">{facts(x)}</T></View>
            </Card>))}
          {plans?.length && !busy ? <Note>המספר ליד כל מדינה הוא ימים. העלות היא הערכה לפי ממוצע ליום, בלי טיסות.</Note> : null}
        </>
      )}
    </Screen>
  );
}
function PlanMap({ plan, width, height }: { plan: Plan; width: number; height: number }) {
  const ids = useMemo(() => plan.stops.map((x) => x.id), [plan]);
  return <RouteSketch ids={ids} width={width} height={height} label={`מפה: ${plan.countries.map((id) => country(id)!.name).join(', ')}`} />;
}

const byLand = (x: Plan) => x.stops.reduce<{ id: string; stops: Plan['stops'] }[]>((l, q) => { const last = l[l.length - 1]; if (last?.id === q.country) last.stops.push(q); else l.push({ id: q.country, stops: [q] }); return l; }, []);

/** A change lives with the plans that were built, so going back to the list and in again keeps it. */
function keep(now: Plan) { made = { ...made, plans: made.plans.map((p) => (p.style === now.style ? now : p)) }; }

export function PlanScreen({ style }: { style: string }) {
  const c = useColors(), s = useStore(), me = useMe(), width = Math.min(useWindowDimensions().width, 700), built = made.plans.find((p) => p.style === style);
  const [x, setX] = useState(built), [play, setPlay] = useState(false), [back, setBack] = useState<Plan[]>([]), [start, setStart] = useState(s.route.start ?? (built?.first != null ? fromUtc(built.first) : null));
  if (!x || !built) return <Screen paint="x-karst" title="המסלול לא פתוח" back><Card><T>כדי לראות אותו צריך לבנות שוב.</T><Button title="לבנות מסלולים" onPress={() => router.replace('/build')} /></Card></Screen>;
  const over = s.budget && convert(x.usd * 2, 'USD', 'ILS') > s.budget, origin = back[0] ?? x, moved = shifted(origin, x), who: Who = { person: me, first: start ? toUtc(start) : null, level: me.taste.money ?? s.level };
  const set = (n: Plan) => { if (n === x) return; setBack([...back, x]); setX(n); keep(n); };
  const undo = () => { const was = back[back.length - 1]; setBack(back.slice(0, -1)); setX(was); setStart(was.first !== null ? fromUtc(was.first) : null); keep(was); };
  const leave = (d: string | null) => { setStart(d); set(remake(x, { ...who, first: d ? toUtc(d) : null })); };
  const take = async () => {
    if (s.route.stops.length && !(await ask('להחליף את המסלול?', `במסלול שלך יש עכשיו ${countPlaces(s.route.stops.length)}. הוא יישמר בצד, ואפשר להחזיר אותו ממסך המסלול.`, 'להחליף'))) return;
    update((q) => ({ ...q, previous: q.route.stops.length ? q.route : null, route: { ...takePlan(q.route, x), ...(q.route.start || (back.length && start) ? { start: back.length ? start : q.route.start } : {}) } }));
    router.dismissTo('/route');
  };
  return (
    <Screen paint="x-karst" title={STYLES[x.style].title} text={back.length ? 'הגרסה שלך' : STYLES[x.style].text} back>
      <PlanMap plan={x} width={width} height={230} />
      <Card style={{ marginTop: space.l }}><T kind="h3">{facts(x)}</T>{x.leave === undefined ? null : <T color="good">הכי טוב לצאת ב{MONTHS[x.leave]}. התאריכים כאן לפי זה.</T>}{over ? <T color="warn">ההערכה לשניכם גבוהה מהתקציב שרשום.</T> : null}
        <Button title="לקחת את המסלול" onPress={take} /><Button soft title={play ? 'סיימתי לשנות' : 'לשנות מדינות, סדר וימים'} onPress={() => setPlay(!play)} />
        {back.length ? <Wrap><Chip title="לבטל שינוי אחרון" onPress={undo} /><Chip title="להחזיר להצעה" onPress={() => { setX(origin); setStart(origin.first !== null ? fromUtc(origin.first) : null); setBack([]); keep(origin); }} /></Wrap> : null}</Card>
      {moved.length ? <Card style={{ backgroundColor: c.tint }}><T color="warn">התאריך של {moved.map((id) => place(id)!.name).join(', ')} זז, והוא נעול. כדאי לאזן את הימים לפניו.</T></Card> : null}
      {noGate(x) ? <Card style={{ backgroundColor: c.tint }}><T>המסלול נפתח ב{place(x.stops[0].id)!.name}. טיסה מרחוק נוחתת בדרך כלל ב{ARRIVE[x.stops[0].country].map((id) => place(id)!.name).join(' או ב')}.</T></Card> : null}
      {x.warnings.length ? <Card style={{ backgroundColor: c.tint }}><T kind="h3">חשוב לדעת</T><Bullets items={x.warnings} /></Card> : null}
      {play ? <PlanPlay x={x} who={who} start={start} far={s.farRegions} onChange={set} onStart={leave} /> : byLand(x).map(({ id, stops }, k) => (<View key={`${id}${k}`}>
        <H2>{country(id)!.name}, {countDays(stops.reduce((n, q) => n + q.days, 0))}</H2>
        <Card style={{ gap: 0 }}>{stops.map((q, i) => { const p = place(q.id)!, before = x.stops[x.stops.indexOf(q) - 1]; return (<View key={q.id}>
          {before ? <View style={{ marginHorizontal: -space.l, marginTop: space.s }}><WayLine a={place(before.id)!} b={p} /></View> : null}
          <View style={{ flexDirection: 'row', gap: space.m, paddingVertical: space.m, borderTopWidth: i ? 1 : 0, borderColor: c.line }}>
            <Photo name={coverOf(p)} style={{ width: 84, height: 100, borderRadius: radius.m }} />
            <View style={{ flex: 1, gap: 2 }}>
              <T kind="h3">{p.name}</T><Percent p={p} /><T kind="small" color="soft">{countDays(q.days)}{start ? `, ${span(addDays(start, q.from), addDays(start, q.from + q.days - 1))}` : ''}{q.fixed ? `, ${q.fixed}` : ''}</T>
              {q.why.length ? <T kind="small" color="good">{q.why.join(', ')}</T> : null}{q.season === 'bad' ? <T kind="small" color="warn">לא בעונה</T> : null}
              <T kind="small" lines={3}>{q.see.map((k2) => p.sights.find((z) => z.id === k2)!.name).join(', ')}</T>
              <Button small soft title="לפתוח" label={`לפתוח את ${p.name}`} onPress={() => openPlace(p.id)} />
            </View>
          </View></View>); })}</Card></View>))}
      <View style={{ paddingHorizontal: space.l }}><Button title="לקחת את המסלול" label="לקחת את המסלול, למטה" onPress={take} /></View>
      <Note>{'\n'}השינויים כאן נשמרים במסלול רק אחרי שלוקחים אותו. גם אחר כך אפשר לשנות ימים, לנעול, להזיז ולהוציא.</Note>
    </Screen>
  );
}
