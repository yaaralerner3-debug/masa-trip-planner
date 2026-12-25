import * as Speech from 'expo-speech';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { Screen } from '@/components/screen';
import { Bullets, Button, Card, Chip, Field, H2, LinkText, Note, Row, T, Wrap } from '@/components/ui';
import phrases from '@/data/phrases.json';
import { countries, country, place, placesOf } from '@/engine/catalog';
import { countDays, today } from '@/engine/dates';
import { byCountry, schedule, stopOn } from '@/engine/route';
import { useStore } from '@/state/store';
import { space } from '@/theme';
import { openUrl } from '@/utils/open';

const google = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
/** The country we are in, else the first one of the route that is in the list. */
function useLand(ids: string[]) {
  const r = useStore().route, now = stopOn(r, today()), mine = [...new Set([now?.id, ...r.stops.map((s) => s.id)].filter((x): x is string => !!x).map((x) => place(x)!.country))].filter((x) => ids.includes(x)), [land, setLand] = useState(mine[0] ?? 'thailand');
  return [land, <ScrollView key="lands" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}>{[...mine, ...ids.filter((x) => !mine.includes(x))].map((id) => <Chip key={id} title={country(id)!.name} on={id === land} onPress={() => setLand(id)} />)}</ScrollView>] as const;
}

type Lang = { name: string; code: string; lines: string[] };
const LANGS = phrases.langs as Record<string, Lang>;
export function Talk() {
  const [land, chooser] = useLand(Object.keys(LANGS)), l = LANGS[land], [text, setText] = useState(''), short = l.code === 'zh-CN' || l.code === 'zh-TW' ? l.code : l.code.split('-')[0];
  const play = async (t: string) => { await Speech.stop(); Speech.speak(t, { language: l.code, rate: 0.85 }); };
  return (
    <Screen paint="x-senbon" title="לדבר" text={`כמה מילים ב${l.name}`} back>
      {chooser}
      {l.lines.length ? <Card style={{ gap: 0 }}>{l.lines.map((t, i) => <Row key={phrases.say[i]} first={!i} title={t} text={phrases.say[i]} right={<Button small soft title="להשמיע" label={`להשמיע: ${phrases.say[i]}`} onPress={() => play(t)} />} />)}</Card> : <Card><T>ל{l.name} עוד אין אצלנו משפטים שמורים. אפשר לתרגם בגוגל.</T></Card>}
      <H2>משפט אחר</H2>
      <Card><Field label={`מה לומר ב${l.name}?`} value={text} onChangeText={setText} multiline maxLength={400} /><Button title="לתרגם ב־Google" disabled={!text.trim()} onPress={() => openUrl(`https://translate.google.com/?sl=iw&tl=${short}&text=${encodeURIComponent(text.trim())}`)} /><T kind="small" color="soft">צריך אינטרנט. באפליקציה של Google Translate אפשר להוריד את השפה מראש, ואז היא עובדת גם בלי קליטה ומתרגמת שלטים ותפריטים מהמצלמה.</T></Card>
      <Note>המשפטים עוד לא נבדקו אצל דובר השפה. באלרגיה או בעניין רפואי לא להסתמך רק עליהם. ההשמעה תלויה בשפות שיש בטלפון.</Note>
    </Screen>
  );
}

const RIDE_LANDS = countries.filter((c) => c.rides.length).map((c) => c.id);
export function Rides() {
  const [land, chooser] = useLand(RIDE_LANDS), c = country(land)!, [to, setTo] = useState(''), here = stopOn(useStore().route, today()), town = here && place(here.id)!.country === land ? place(here.id)! : null, known = placesOf(land).filter((p) => p.rides.length);
  return (
    <Screen paint="x-village" title="נסיעות בעיר" text="איזו אפליקציה מזמינה נהג" back>
      {chooser}
      <Card><T kind="h3">ב{c.name}</T>{c.rides.map((n) => <Button key={n} soft title={n} onPress={() => openUrl(google(`${n} app ${c.en}`))} />)}{land === 'thailand' ? <T kind="small">כדאי להתקין את שתיהן ולהשוות לפני כל נסיעה. Bolt בדרך כלל זול יותר, ול־Grab יש יותר נהגים.</T> : null}<T kind="small" color="soft">כדאי להתקין ולהגדיר תשלום עוד לפני הטיסה. האפליקציות משתנות מעיר לעיר, והרשימה עוד לא אומתה.</T></Card>
      <H2>כמה זמן זה לוקח</H2>
      <Card><Field label="לאן?" value={to} onChangeText={setTo} placeholder="שם באנגלית עובד הכי טוב" maxLength={120} /><Button title="לפתוח דרך בגוגל מפות" disabled={!to.trim()} onPress={() => openUrl(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${to.trim()}${town ? `, ${town.id.replace(/-/g, ' ')}` : ''}, ${c.en}`)}`)} /><T kind="small" color="soft">יוצא מהמקום שלך. צריך אינטרנט.</T></Card>
      {known.length ? <><H2>מחירים שמצאנו</H2><Card>{known.map((p) => <T key={p.id} kind="h3">{p.name}{'\n'}<T kind="small">{p.rides.map((r) => r.text).join(' ')}</T></T>)}{[...new Set(known.flatMap((p) => p.rides.map((r) => r.url)))].map((u) => <LinkText key={u} title={u.match(/\/\/(?:www\.)?([^/]+)/)![1]} url={u} />)}<T kind="tiny" color="soft">נבדק 24.12.2026. המחיר המדויק מופיע רק באפליקציה, לפני שמזמינים.</T></Card></> : null}
    </Screen>
  );
}

export function BeforeFlight() {
  const r = useStore().route, groups = byCountry(schedule(r)), lands = [...new Set(groups.map((g) => g.country))];
  return (
    <Screen paint="x-home" title="לפני הטיסה" text="גלישה, חיסונים ואפליקציות" back>
      <H2>גלישה בחו״ל</H2>
      <Card><Bullets items={['לבדוק שהטלפון תומך ב־eSIM ופתוח לכל הרשתות', 'להתקין את החבילה עוד בבית, עם וויי־פיי', 'להשאיר את הקו הישראלי דלוק, עם נדידת נתונים כבויה, כדי לקבל הודעות מהבנק. לבדוק עם חברת הסלולר מה זה עולה']} /></Card>
      {lands.length ? <Card>{lands.map((id) => <Wrap key={id} style={{ columnGap: space.l }}><T kind="bodyBold">{country(id)!.name}, {countDays(groups.filter((g) => g.country === id).reduce((n, g) => n + g.days, 0))}</T><LinkText title="Airalo" url={`https://www.airalo.com/${id}-esim`} /><LinkText title="Holafly" url={google(`Holafly eSIM ${country(id)!.en}`)} /></Wrap>)}<T kind="small" color="soft">מחירים משתנים ולכן הם לא כאן. בכמה מדינות ברצף שווה להשוות לחבילה אזורית אחת.</T></Card> : <Note>אחרי שיהיה מסלול יופיעו כאן המדינות.</Note>}
      <H2>חיסונים</H2>
      <Card><T>מה צריך תלוי במסלול ובמצב הבריאותי, ומרפאת מטיילים היא זו שקובעת. כדאי לקבוע תור כמה שבועות לפני.</T><LinkText title="משרד הבריאות" url={google('משרד הבריאות חיסונים למטיילים לחו״ל')} />{lands.map((id) => <LinkText key={id} title={`${country(id)!.name}, CDC`} url={google(`CDC travelers health ${country(id)!.en}`)} />)}</Card>
      <H2>להתקין עוד בבית</H2>
      <Card>{lands.filter((id) => country(id)!.rides.length).map((id) => <T key={id}>{country(id)!.name}: {country(id)!.rides.join(', ')}</T>)}<T>Google Translate, עם השפות שמורות לשימוש בלי קליטה.</T><T>Google Maps, עם אזורים שמורים.</T></Card>
    </Screen>
  );
}
