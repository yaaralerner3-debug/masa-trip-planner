import { CountryMap } from '@/components/country-map';
import { canPlan } from '@/engine/planner';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Guide } from '@/components/guide';
import { FeedList } from '@/components/feed-list';
import { Screen } from '@/components/screen';
import { Bullets, Button, Card, Chip, H2, LinkText, Note, T, Wrap } from '@/components/ui';
import { country, placesOf, REGIONS } from '@/engine/catalog';
import { ITINERARIES } from '@/engine/itineraries';
import { MONTHS } from '@/engine/dates';
import { convert, formatNumber } from '@/engine/money';
import { LEVEL_NAMES, matches, monthOfTrip } from '@/engine/match';
import { MARKS, type Mark } from '@/state/model';
import { mark, useMe, useStore } from '@/state/store';
import { space } from '@/theme';

const TABS = ['המדריך', 'מה יש', 'סקירה', 'מתי וכמה', 'כניסה', 'בטיחות', 'חגים'] as const;
const names = (m: number[]) => m.map((x) => MONTHS[x - 1]).join(', ');

export function CountryScreen({ id }: { id: string }) {
  const c = country(id), me = useMe(), [tab, setTab] = useState<(typeof TABS)[number]>('המדריך'), s = useStore();
  const m = matches(me, monthOfTrip(me, s.route.start)).get(id), sorted = useMemo(() => m?.places.map((x) => x.place) ?? [], [m]);
  if (!c || !m) return <Screen paint="x-karst" title="המדינה לא נמצאה" back><Note>אפשר לחזור לגילוי ולבחור אחרת.</Note></Screen>;
  const all = placesOf(id), i = c.info;
  const blocked = c.noEntry && !(me.passports.includes('at') && c.austrian?.ok);
  const tabs = TABS.filter((t) => (t === 'המדריך' ? ITINERARIES.some((r) => r.country === id) : t === 'מה יש' ? all.length : t === 'סקירה' ? true : t === 'חגים' ? c.festivals.length : t === 'בטיחות' ? i || c.sos : i));
  const active = tabs.includes(tab) ? tab : tabs[0];
  return (
    <Screen paint={id.toLowerCase()} title={c.name} text={REGIONS.find(([r]) => r === c.region)?.[1]} back height={280}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}>{tabs.map((t) => <Chip key={t} title={t} on={t === active} onPress={() => setTab(t)} />)}</ScrollView>
      {c.noEntry ? <Card><T kind="h3" color="warn">אין כניסה עם דרכון ישראלי</T>{me.passports.includes('at') && c.austrian ? <><T>עם הדרכון האוסטרי: {c.austrian.text}</T><LinkText title="המקור" url={c.austrian.url} /></> : <T color="soft">לבדוק לפני שמתכננים. הכללים משתנים.</T>}{blocked ? null : <T kind="small" color="soft">מי שיש לו רק דרכון ישראלי לא יכול להיכנס.</T>}</Card> : null}
      <CountryMap id={id} name={c.name} />
      {active === 'המדריך' ? <Guide land={id} /> : null}
      {active === 'מה יש' ? (
        <>
          <T style={{ marginHorizontal: space.xl, marginBottom: space.l }}>{c.about}</T>
          {m.level && m.level !== 'few' ? <Card><T kind="h3" color="good">{LEVEL_NAMES[m.level]}</T><T>{m.why.length ? `יש כאן: ${m.why.slice(0, 5).join(', ')}.` : 'לא מצאתי כאן הרבה ממה שסימנת.'}</T><T kind="small" color="soft">{m.fitting} מתוך {all.length} המקומות מתאימים לתשובות שלך, והם מופיעים קודם.</T></Card> : null}
          {canPlan(id) ? <Button style={{ marginHorizontal: space.l, marginBottom: space.l }} title={`לבנות לי מסלול ב${c.name}`} onPress={() => router.push({ pathname: '/build', params: { land: id } })} /> : null}
          {all.length > 1 ? <Button soft icon="cards" style={{ marginHorizontal: space.l, marginBottom: space.l }} title="כן או לא? להחליק בין המקומות" onPress={() => router.push({ pathname: '/swipe', params: { scope: id } })} /> : null}
          <FeedList places={sorted} />
        </>
      ) : null}
      {active === 'סקירה' ? (
        <>
          <Card><T kind="h3">לשים אותה במסלול?</T><Wrap>{MARKS.map((n, k) => <Chip key={n} title={n} label={`${n}: ${c.name}`} on={me.marks[id] === k} onPress={() => mark(id, k as Mark)} />)}</Wrap><T kind="small" color="soft">לפי זה בונה המסלול מוסיף אותה או מדלג עליה.</T></Card>
          <Card><T>{c.about}</T>{i ? <T color="soft">{i.social}</T> : <T color="soft">עוד אין מידע מפורט על המדינה הזאת.</T>}</Card>
          {i ? <><H2>מה טוב</H2><Card><Bullets items={i.pros} /></Card><H2>מה פחות</H2><Card><Bullets items={i.cons} /></Card><H2>איך מסתובבים</H2><Card><T>{i.access}</T>{c.rides.length ? <T color="soft">אפליקציות נסיעה: {c.rides.join(', ')}</T> : null}<T color="soft">שפה: {i.language}</T></Card></> : null}
        </>
      ) : null}
      {active === 'מתי וכמה' && i ? (
        <>
          <Card><T kind="h3">מתי</T><T>הכי טוב: {names(c.best)}</T>{c.ok.length ? <T color="soft">בסדר: {names(c.ok)}</T> : null}<T>{i.season}</T></Card>
          <Card><T kind="h3">כמה זמן</T><T>{i.stay.ideal} ימים, ולפחות {i.stay.min}</T><T color="soft">{i.stay.why}</T></Card>
          <Card><T kind="h3">כמה זה עולה ביום, לאדם</T>{(['בזול', 'באמצע', 'בנוחות'] as const).map((n, k) => <View key={n} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T>{n}</T><T kind="bodyBold">כ־{formatNumber(Math.round(convert(i.cost[k], 'USD', 'ILS') / 5) * 5)} ₪</T></View>)}<T kind="small" color="soft">הערכה, בלי טיסות. המטבע המקומי: {i.money}</T></Card>
        </>
      ) : null}
      {active === 'כניסה' && i ? (
        <>
          <Card><T kind="h3">עם דרכון ישראלי</T><T>{c.noEntry ? 'אין כניסה.' : i.visa}</T></Card>
          {me.passports.includes('at') && c.austrian && !c.noEntry ? <Card><T kind="h3">עם דרכון אוסטרי</T><T>{c.austrian.text}</T><LinkText title="המקור" url={c.austrian.url} /></Card> : null}
          <Card><T kind="h3">מה לסדר ומתי</T><T>הרשימה לפי המסלול שלכם, עם תזכורות וקישורים לאתרים הרשמיים.</T><Button small soft title="ויזות וכניסה" onPress={() => router.push('/entry')} /></Card>
          <Card><T kind="h3">חיסונים</T><T>תלוי במסלול ובמצב הבריאותי, ומרפאת מטיילים היא זו שקובעת.</T><LinkText title="משרד הבריאות" url={`https://www.google.com/search?q=${encodeURIComponent(`משרד הבריאות חיסונים למטיילים ${c.name}`)}`} /><LinkText title="CDC" url={`https://www.google.com/search?q=${encodeURIComponent(`CDC travelers health ${c.en}`)}`} /></Card>
          <Note>כללי כניסה משתנים. לפני שמזמינים בודקים באתר הרשמי של המדינה.</Note>
        </>
      ) : null}
      {active === 'בטיחות' ? <>{i ? <Card><T kind="h3">בטיחות {i.safety.score} מתוך 5</T><T>{i.safety.note}</T><T kind="small" color="soft">הדירוג הוא הערכה שלנו. לפני הנסיעה בודקים את אזהרות המסע של המטה לביטחון לאומי.</T></Card> : null}<Emergency id={id} /></> : null}
      {active === 'חגים' ? c.festivals.map((f) => <Card key={f.name}><T kind="h3">{f.name}</T><T kind="small" color="good">{names(f.months)}</T><T>{f.what}</T><T color="soft">{f.tip}</T></Card>) : null}
    </Screen>
  );
}

const LINES = [['general', 'חירום'], ['police', 'משטרה'], ['ambulance', 'אמבולנס'], ['fire', 'כיבוי אש'], ['tourist', 'משטרת תיירים']] as const;
export function Emergency({ id }: { id: string }) {
  const c = country(id);
  if (!c?.sos) return <Card><T color="soft">מספרי החירום לא ידועים. ברוב העולם 112 עובד מהנייד.</T></Card>;
  return <Card><T kind="h3">מספרי חירום ב{c.name}</T>{LINES.filter(([k]) => c.sos![k]).map(([k, n]) => <LinkText key={k} title={`${n}: ${c.sos![k]}`} url={`tel:${c.sos![k]}`} />)}{c.sos.note ? <T color="soft">{c.sos.note}</T> : null}</Card>;
}
