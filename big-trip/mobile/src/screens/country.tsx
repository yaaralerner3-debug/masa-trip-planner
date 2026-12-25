import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { PlaceCard } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Bullets, Card, Chip, H2, LinkText, Note, T } from '@/components/ui';
import { country, placesOf, REGIONS, TAGS } from '@/engine/catalog';
import { countPlaces, MONTHS } from '@/engine/dates';
import { convert, formatNumber } from '@/engine/money';
import { useMe } from '@/state/store';
import { space } from '@/theme';

const TABS = ['מקומות', 'סקירה', 'מתי וכמה', 'כניסה', 'בטיחות', 'חגים'] as const;
const names = (m: number[]) => m.map((x) => MONTHS[x - 1]).join(', ');

export function CountryScreen({ id }: { id: string }) {
  const c = country(id), me = useMe(), [tab, setTab] = useState<(typeof TABS)[number]>('מקומות'), [tag, setTag] = useState<string | null>(null);
  if (!c) return <Screen paint="x-karst" title="המדינה לא נמצאה" back><Note>אפשר לחזור לגילוי ולבחור אחרת.</Note></Screen>;
  const all = placesOf(id), i = c.info, tags = [...new Set(all.flatMap((p) => p.tags))].map((t) => [t, all.filter((p) => p.tags.includes(t)).length] as const).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const blocked = c.noEntry && !(me.passports.includes('at') && c.austrian?.ok);
  const tabs = TABS.filter((t) => (t === 'מקומות' ? all.length : t === 'סקירה' ? true : t === 'חגים' ? c.festivals.length : t === 'בטיחות' ? i || c.sos : i));
  const active = tabs.includes(tab) ? tab : tabs[0];
  return (
    <Screen paint={id.toLowerCase()} title={c.name} text={REGIONS.find(([r]) => r === c.region)?.[1]} back height={280}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}>{tabs.map((t) => <Chip key={t} title={t} on={t === active} onPress={() => setTab(t)} />)}</ScrollView>
      {c.noEntry ? <Card><T kind="h3" color="warn">אין כניסה עם דרכון ישראלי</T>{me.passports.includes('at') && c.austrian ? <><T>עם הדרכון האוסטרי: {c.austrian.text}</T><LinkText title="המקור" url={c.austrian.url} /></> : <T color="soft">לבדוק לפני שמתכננים. הכללים משתנים.</T>}{blocked ? null : <T kind="small" color="soft">מי שיש לו רק דרכון ישראלי לא יכול להיכנס.</T>}</Card> : null}
      {active === 'מקומות' ? (
        <>
          <T style={{ marginHorizontal: space.xl, marginBottom: space.l }}>{c.about}</T>
          {tags.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}><Chip title={countPlaces(all.length)} on={!tag} onPress={() => setTag(null)} />{tags.map(([t, n]) => <Chip key={t} title={`${TAGS[t]} ${n}`} on={tag === t} onPress={() => setTag(tag === t ? null : t)} />)}</ScrollView> : null}
          <View style={{ paddingHorizontal: space.l }}>{all.filter((p) => !tag || p.tags.includes(tag)).map((p) => <PlaceCard key={p.id} p={p} />)}</View>
        </>
      ) : null}
      {active === 'סקירה' ? (
        <>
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
