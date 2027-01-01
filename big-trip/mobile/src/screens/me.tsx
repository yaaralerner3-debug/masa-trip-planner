import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Emergency } from './country';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, LinkText, Note, Row, T, Wrap } from '@/components/ui';
import credits from '@/data/credits.json';
import { countries, country, place } from '@/engine/catalog';
import { countPlaces } from '@/engine/dates';
import { formatNumber, toShekels } from '@/engine/money';
import { gearFor } from '@/engine/packing';
import { countDone, STEPS } from '@/engine/quiz';
import { recovered, update, updateMe, useMe, useStore } from '@/state/store';
import { MUST_HAVE } from './documents';
import { openUrl } from '@/utils/open';
import { useSync } from '@/state/sync';
import { ACCENTS, palettes, space, useColors } from '@/theme';
import { CARD, LOOK_MODES, type Look } from '@/state/model';
import { allSteps } from '@/engine/entry';

export function Me() {
  const c = useColors(), s = useStore(), look: Look = s.look ?? { color: 'green', mode: 'auto' }, dress = (x: Partial<Look>) => update((q) => ({ ...q, look: { ...look, ...x } }));
  const y = useSync(), me = useMe(), gear = [...gearFor(s.route.stops.map((x) => x.id)), ...me.extraPacking], spent = s.expenses.reduce((n, e) => n + toShekels(e.amount, e.currency), 0);
  const answered = countDone(me);
  const have = MUST_HAVE.filter((d) => me.have[d.id] || me.documents.some((x) => x.kind === d.id)).length;
  type Line = [string, string, Href];
  const parts: [string, Line[]][] = [['התכנון', [
    ['היכרות', answered ? `${answered} מתוך ${STEPS.length} תשובות, ומה מתאים לי` : 'כמה שאלות, ואז רק מה שמתאים לי', '/quiz'], ['כן או לא?', 'להחליק בין מקומות ולבחור', '/swipe'], ['לבנות לי מסלול', 'כמה חלופות לפי הזמן והעונות', '/build'], ['מה הלאה?', 'התחנה הבאה, לפי מה שבא לי', '/next'], ['יום אחרי יום', 'לוח שנה, מה עושים וחגים', '/calendar'], ['הזמנות', s.bookings.length ? s.bookings.length === 1 ? 'הזמנה אחת רשומה' : `${s.bookings.length} הזמנות רשומות` : 'טיסות, לינה ונסיעות', '/bookings'],
    ]], ['בדרך', [['מה יש סביבי', 'אטרקציות לפי מרחק', '/around'], ['מזג אוויר', 'השבוע הקרוב בכל מקום במסלול', '/weather'], ['לדבר', 'משפטים בסיסיים, עם השמעה', '/talk'], ['נסיעות בעיר', 'איזו אפליקציה יש בכל מדינה', '/rides'], ['חירום', 'משטרה ואמבולנס לפי מדינה', '/emergency'], ['לפני הטיסה', 'גלישה, חיסונים ואפליקציות', '/before']]], ['שלי', [
    ['היומן שלי', me.diary.length ? `${me.diary.length} דפים` : 'מילים ותמונות מהדרך', '/diary'],
    ['ויזות וכניסה', allSteps(s.route, me).length ? `${allSteps(s.route, me).filter((x) => x.done).length} מתוך ${allSteps(s.route, me).length} סודרו` : 'מה צריך בכל מדינה, ומתי', '/entry'], ['מסמכים', `${have} מתוך ${MUST_HAVE.length} מסמכי חובה`, '/documents'], ['תזכורות', me.reminders.length ? `${me.reminders.length} שמורות` : 'ימי הולדת, פרחים וכל דבר אחר', '/reminders'],
    ['ציוד', `${gear.filter((g) => me.packed[g.id]).length} מתוך ${gear.length} בתיק`, '/packing'], ['כסף', spent ? `${formatNumber(spent)} ₪ עד עכשיו` : 'המרה, הוצאות ותקציב', '/money'],
    ...(me.saved.length ? [['מה ששמרתי', countPlaces(me.saved.length), '/saved'] as Line] : []), ['אמת או חובה', 'לערב, לאוטובוס או לתור', '/play'],
    ]], ['האפליקציה', [['הטלפון השני', y.linked ? (y.problem ? 'עוד לא מעודכן' : 'מחובר') : 'מסלול אחד לשניכם', '/share'], ['מי נוסע', s.people.map((p) => p.name || 'בלי שם').join(', '), '/people'], ['גיבוי', 'לשמור, להחזיר או להעביר לטלפון השני', '/backup'], ['סיור באפליקציה', 'מה יש כאן ואיפה', '/tour'], ['קרדיטים', 'מי צילם ומאיפה המידע', '/credits'],
  ]]];
  return (
    <Screen paint="x-village" title={me.name || 'אני'} text="כל מה ששייך לי">
      {recovered ? <Card><T kind="h3" color="warn">המידע השמור לא נקרא</T><T>התחלנו דף חדש, ומה שהיה נשמר בצד. אפשר להחזיר מגיבוי.</T></Card> : null}
      {parts.map(([name, rows]) => <View key={name}><H2>{name}</H2><Card style={{ gap: 0 }}>{rows.map(([t, x, to], i) => <Row key={t} first={!i} title={t} text={x} onPress={() => router.push(to)} />)}</Card></View>)}
      <H2>איך זה נראה</H2>
      <Card>
        <Wrap>{(Object.keys(ACCENTS) as Look['color'][]).map((k) => <Pressable key={k} accessibilityRole="button" accessibilityLabel={`צבע ${ACCENTS[k].name}`} accessibilityState={{ selected: look.color === k }} onPress={() => dress({ color: k })} style={{ alignItems: 'center', gap: 4, minWidth: 54 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: ACCENTS[k].light.deep ?? palettes.light.deep, borderWidth: 3, borderColor: look.color === k ? c.ink : 'transparent' }} />
          <T kind="tiny" color={look.color === k ? 'ink' : 'soft'}>{ACCENTS[k].name}</T>
        </Pressable>)}</Wrap>
        <Wrap>{LOOK_MODES.map(([k, n]) => <Chip key={k} title={n} on={look.mode === k} onPress={() => dress({ mode: k })} />)}</Wrap>
        <T kind="small" color="soft">רק בטלפון הזה. כל אחד יכול לבחור לעצמו.</T>
      </Card>
      <Note>{y.linked ? 'מה שאישי שמור רק בטלפון הזה. מה משותף כתוב ב"הטלפון השני".' : 'הכול שמור רק בטלפון הזה.'}</Note>
    </Screen>
  );
}

/** Shown first in an emergency, and works with no reception. */
function MyCard() {
  const me = useMe(), [edit, setEdit] = useState(false), filled = CARD.filter(([k]) => me.card?.[k]);
  return (
    <Card>
      <T kind="h2">הכרטיס שלי</T>
      {edit ? CARD.map(([k, name]) => <Field key={k} label={name} value={me.card?.[k] ?? ''} onChangeText={(v) => updateMe((p) => ({ ...p, card: { ...p.card, [k]: v } }))} maxLength={200} />)
        : filled.length ? filled.map(([k, name]) => <View key={k}><T kind="tiny" color="soft">{name}</T><T>{me.card![k]}</T></View>) : <T color="soft">סוג דם, אלרגיות, ביטוח ואת מי להודיע. נשמר רק בטלפון הזה.</T>}
      <Button small soft title={edit ? 'לשמור' : filled.length ? 'לערוך' : 'למלא'} onPress={() => setEdit(!edit)} />
    </Card>
  );
}

export function EmergencyScreen() {
  const s = useStore(), mine = [...new Set(s.route.stops.map((x) => place(x.id)!.country))], ids = mine.length ? mine : countries.filter((c) => c.sos).map((c) => c.id);
  return <Screen paint="x-village" title="חירום" text="לחיצה על מספר מחייגת" back><MyCard />{ids.map((id) => <Emergency key={id} id={id} />)}<Note>המספרים נאספו ממקורות פתוחים. כשמגיעים למדינה כדאי לוודא אותם במלון.</Note></Screen>;
}

export function Saved() {
  const me = useMe(), [land, setLand] = useState<string | null>(null), lands = [...new Set(me.saved.map((x) => x.country))], [more, setMore] = useState(40);
  const list = me.saved.filter((x) => !land || x.country === land);
  return (
    <Screen paint="x-home" title="מה ששמרתי" text={countPlaces(me.saved.length)} back>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}><Chip title="הכול" on={!land} onPress={() => setLand(null)} />{lands.map((id) => <Chip key={id} title={country(id)?.name ?? id} on={land === id} onPress={() => { setLand(id); setMore(40); }} />)}</Wrap>
      {list.length ? <Card style={{ gap: 0 }}>{list.slice(0, more).map((x, i) => <Row key={x.id} first={!i} title={x.name} text={[x.area, x.text].filter(Boolean).join('. ')} onPress={() => openUrl(x.type === 'video' && x.query ? x.query : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.query || x.name)}`)} />)}</Card> : <Note>עוד אין מקומות שמורים.</Note>}
      {list.length > more ? <View style={{ alignItems: 'center' }}><Chip title="עוד" onPress={() => setMore(more + 40)} /></View> : null}
    </Screen>
  );
}

export function Credits() {
  const list = Object.entries(credits.photos as Record<string, string[]>), [more, setMore] = useState(60);
  return (
    <Screen paint="x-karst" title="קרדיטים" back>
      <Card><T>התחזית: Weather data by Open-Meteo.com, ברישיון CC BY 4.0. </T><T>הצילומים מוויקימדיה קומונס, מ־Unsplash ומפליקר, ברישיון שמופיע ליד כל שם. לחיצה על תמונה מפליקר פותחת אותה אצל הצלם. כדי להתאים לטלפון הם הוקטנו, וציורי המדינות צוירו לפי צילומים מאותו מקור.</T><T>הנקודות על המפה (לינה, אוכל, קניות ואתרים): © OpenStreetMap contributors, Overture Maps Foundation, ברישיונות ODbL ו־CDLA Permissive 2.0, עם נתונים של Meta, Microsoft ו־Foursquare.</T><LinkText title="מקורות המפה" url="https://docs.overturemaps.org/attribution/" /><T>מפת היבשות: Natural Earth. שדות תעופה: OurAirports. שערי מטבע ומחירים: לפי הקישור שליד כל אחד.</T><LinkText title="ויקימדיה קומונס" url="https://commons.wikimedia.org/" /></Card>
      <H2>צילומים</H2>
      <Card>{list.slice(0, more).map(([k, x]) => x[3] ? <LinkText key={k} title={`${x[0]}: ${x[1]}, ${x[2]}`} url={x[3]} /> : <T key={k} kind="tiny" color="soft">{x[0].replace(/_/g, ' ').replace(/\.\w+$/, '')}: {x[1]}, {x[2]}</T>)}{list.length > more ? <Chip title={`עוד ${list.length - more}`} onPress={() => setMore(more + 250)} /> : null}</Card>
      <Card><T kind="tiny" color="soft">{credits.general}</T></Card>
    </Screen>
  );
}
