import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { place } from '@/engine/catalog';
import { MONTHS, addDays } from '@/engine/dates';
import { DAYS, ITINERARIES, type Energy, type Itinerary } from '@/engine/itineraries';
import { seasonOn } from '@/engine/route';
import { newId, update, updateMe, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask } from '@/utils/ask';
import { openUrl } from '@/utils/open';
import { openPlace, WayLine } from './cards';
import { RouteSketch } from './route-sketch';
import { Bullets, Button, Card, Chip, Field, H2, Note, Row, T, Wrap } from './ui';

const LAYERS = ['המסלול', 'לראות', 'לישון', 'לאכול', 'סרטונים'] as const;
const DOT: Record<Energy, [string, string]> = { high: ['#d9543f', 'יום מאומץ'], mid: ['#e2b052', 'יום בינוני'], low: ['#4c9f70', 'יום קל'] };
const SEASON = { good: 'עונה טובה', ok: 'אפשר, לא הכי', bad: 'לא העונה' } as const;
const Dot = ({ e }: { e: Energy }) => <View accessible accessibilityLabel={DOT[e][1]} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: DOT[e][0] }} />;
const nights = (n: number) => (n === 1 ? 'לילה אחד' : n === 2 ? 'שני לילות' : `${n} לילות`);

/** A country the way a guide would tell it: what we recommend and why, the way on a map, and day by day. */
export function Guide({ land }: { land: string }) {
  const s = useStore(), c = useColors(), { width } = useWindowDimensions();
  const routes = ITINERARIES.filter((r) => r.country === land), [id, setId] = useState(routes[0].id), [layer, setLayer] = useState<(typeof LAYERS)[number]>('המסלול');
  const r = routes.find((x) => x.id === id) ?? routes[0], ids = r.stops.map((x) => x.id), total = r.stops.reduce((n, x) => n + x.days, 0);
  const starts = r.stops.map((_, i) => r.stops.slice(0, i).reduce((n, x) => n + x.days, 0));

  const take = async (x: Itinerary) => {
    if (s.route.stops.length && !(await ask('להחליף את המסלול שלכם?', 'המסלול הנוכחי יישמר, ואפשר לחזור אליו.', 'להחליף'))) return;
    update((q) => ({ ...q, previous: q.route.stops.length ? q.route : null, route: { ...q.route, stops: x.stops.map((t) => ({ id: t.id, days: t.days })), way: {} } }));
  };
  const taken = s.route.stops.length === r.stops.length && r.stops.every((t, i) => s.route.stops[i].id === t.id && s.route.stops[i].days === t.days);

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.m }}>{routes.map((x, i) => <Chip key={x.id} title={i ? x.title.split(',')[0] : 'ההמלצה שלי'} on={x.id === r.id} onPress={() => setId(x.id)} />)}</ScrollView>
      <Card>
        <T kind="h2">{r.title}</T>
        <T color="soft">{r.who}</T>
        <T kind="h3" color="good">למה ככה</T><Bullets items={r.why} />
        <T kind="h3" color="warn">מה המחיר של הבחירה</T><Bullets items={r.but} color="soft" />
        <Button title={taken ? 'זה המסלול שלכם' : 'להכניס למסלול שלנו'} icon={taken ? 'check' : 'plus'} soft={taken} disabled={taken} onPress={() => take(r)} />
      </Card>
      <Card style={{ padding: 0, overflow: 'hidden' }}><RouteSketch ids={ids} width={width - space.l * 2} height={360} numbered names label={`מפת המסלול: ${ids.map((q) => place(q)!.name).join(', ')}`} /></Card>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.m }}>{LAYERS.map((l) => <Chip key={l} title={l} on={l === layer} onPress={() => setLayer(l)} />)}</Wrap>

      {layer === 'המסלול' ? r.stops.map((t, i) => {
        const p = place(t.id)!, from = s.route.start && addDays(s.route.start, starts[i]), month = from ? +from.slice(5, 7) : null, season = month ? seasonOn(t.id, month) : null;
        return (
          <View key={t.id}>
            {i ? <><WayLine a={place(r.stops[i - 1].id)!} b={p} />{t.go ? <Note>איך הייתי עושה את זה: {t.go}</Note> : null}</> : null}
            <Card>
              <T kind="h3">{i + 1}. {p.name}</T>
              <T kind="small" color="good">{t.days === 1 ? 'יום' : `ימים ${starts[i] + 1} עד ${starts[i] + t.days}`} · {nights(t.days)}</T>
              {season ? <T kind="small" color={season === 'bad' ? 'warn' : 'soft'}>ב{MONTHS[month! - 1]}: {SEASON[season]}</T> : null}
              <T>{t.why}</T>
              <View style={{ gap: 8, borderRadius: radius.m, backgroundColor: c.tint, padding: space.m }}>
                {DAYS[t.id].slice(0, t.days).map(([e, what], d) => <View key={what} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}><Dot e={e} /><T kind="small" color="soft">יום {starts[i] + d + 1}</T><T kind="small" style={{ flex: 1 }}>{what}</T></View>)}
              </View>
              <Button small soft title={`הכול על ${p.name.replace(/ \(.*/, '')}`} onPress={() => openPlace(t.id)} />
            </Card>
          </View>
        );
      }) : null}
      {layer === 'המסלול' ? (
        <>
          <Wrap style={{ justifyContent: 'center', paddingBottom: space.m }}>{(['low', 'mid', 'high'] as const).map((e) => <View key={e} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Dot e={e} /><T kind="tiny">{DOT[e][1]}</T></View>)}</Wrap>
          <Note>{total} ימים. הבחירה, הסדר וצבעי המאמץ הם ההמלצה שלנו ולא עובדה. זמני דרך מופיעים רק כשיש מקור.</Note>
        </>
      ) : null}

      {layer !== 'המסלול' && layer !== 'סרטונים' ? r.stops.map((t) => {
        const p = place(t.id)!, rows = layer === 'לראות' ? [...p.sights].sort((a, b) => Number(b.must) - Number(a.must)).map((x) => ({ name: x.name, text: x.must ? 'לא לפספס' : '' }))
          : layer === 'לישון' ? p.stays.map((x) => ({ name: x.name, text: [x.type, x.area].filter(Boolean).join(' · ') })) : p.food.map((x) => ({ name: x.name, text: x.text }));
        return (
          <View key={t.id}><H2>{p.name}</H2><Card style={{ gap: 0 }}>{rows.length ? rows.slice(0, 6).map((x, i) => <Row key={x.name} first={!i} title={x.name} text={x.text || undefined} onPress={() => openPlace(t.id)} />) : <T color="soft">אין לנו עדיין מידע על זה כאן.</T>}</Card></View>
        );
      }) : null}

      {layer === 'סרטונים' ? <Videos ids={ids} land={land} /> : null}
    </>
  );
}

/** Reels we found about each stop, and links of your own. */
function Videos({ ids, land }: { ids: string[]; land: string }) {
  const me = useMe(), [url, setUrl] = useState(''), [at, setAt] = useState(ids[0]);
  const good = /^https:\/\/\S+$/.test(url.trim());
  const add = () => {
    updateMe((p) => ({ ...p, saved: [...p.saved, { id: newId(), name: `סרטון על ${place(at)!.name}`, type: 'video', country: land, place: at, query: url.trim() }] }));
    setUrl('');
  };
  return (
    <>
      <Card>
        <T kind="h3">להוסיף סרטון שלכם</T>
        <T kind="small" color="soft">באינסטגרם לוחצים על שיתוף, אז "העתקת קישור", ומדביקים כאן.</T>
        <Field label="הקישור" value={url} onChangeText={setUrl} placeholder="https://www.instagram.com/reel/…" autoCapitalize="none" autoCorrect={false} />
        <Wrap>{ids.map((q) => <Chip key={q} title={place(q)!.name.replace(/ \(.*/, '')} on={q === at} onPress={() => setAt(q)} />)}</Wrap>
        <Button title="לשמור" disabled={!good} onPress={add} />
      </Card>
      {ids.map((q) => {
        const p = place(q)!, mine = me.saved.filter((x) => x.type === 'video' && x.place === q);
        return (
          <View key={q}><H2>{p.name}</H2><Card style={{ gap: 0 }}>
            {mine.map((x, i) => <Row key={x.id} first={!i} title="הסרטון שלכם" text={x.query} onPress={() => openUrl(x.query!)} />)}
            {p.clips.map((v, i) => <Row key={v.url} first={!i && !mine.length} title={v.text} text={`${v.user}, אינסטגרם`} onPress={() => openUrl(v.url)} />)}
            {!mine.length && !p.clips.length ? <T color="soft">עוד אין סרטונים למקום הזה.</T> : null}
          </Card></View>
        );
      })}
      <Note>הסרטונים שלא אתם הוספתם נמצאו בחיפוש ונבחרו לפי הכיתוב. לא צפיתי בהם. לצפייה צריך אינטרנט.</Note>
    </>
  );
}
