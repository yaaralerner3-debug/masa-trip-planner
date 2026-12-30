import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { place } from '@/engine/catalog';
import { MONTHS, addDays } from '@/engine/dates';
import { dayPlan, ITINERARIES, type Energy, type Itinerary } from '@/engine/itineraries';
import { links, mapsLink, pick, ways } from '@/engine/ways';
import { seasonOn } from '@/engine/route';
import { newId, update, updateMe, useMe, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask } from '@/utils/ask';
import { openUrl } from '@/utils/open';
import { openPlace, WayLine } from './cards';
import { Icon } from './icon';
import { Kind, KindOf, kindOf } from './kinds';
import { RouteSketch } from './route-sketch';
import { Bullets, Button, Card, Chip, Field, H2, LinkText, Note, Photo, Row, T, Wrap } from './ui';

/** The tabs of the guide: a picture, a name, and a line that says what is inside. */
const LAYERS = [
  ['route', 'המסלול', 'התחנות לפי הסדר, איך עוברים, ומה עושים בכל יום.'],
  ['info', 'על המקום', 'איך זה מרגיש, למי זה מתאים, מתי לבוא ואיפה להתמקם.'],
  ['star', 'אטרקציות', 'כל מה שיש לעשות, עם הסבר ומחיר כניסה כשיש. "חובה" הן אלה שלא מפספסים.'],
  ['trek', 'טרקים', 'טרקים והליכות: מה זה, וכמה ארוך וקשה כשיש נתון.'],
  ['food', 'אוכל', 'איפה אוכלים ומה מיוחד בכל מקום.'],
  ['bed', 'לינה', 'מקומות לישון עם ציון, אזור ומחיר שנבדק.'],
  ['check', 'טוב לדעת', 'כסף, תחבורה, הזמנות, ממה להיזהר ומה לא לפספס.'],
  ['chat', 'אומרים', 'מה מטיילים אחרים כתבו, עם קישור למקור.'],
  ['clip', 'סרטונים', 'סרטוני אינסטגרם על כל תחנה, ואפשר להוסיף שלכם.'],
] as const;
const KNOW = [['miss', 'star', 'לא לפספס'], ['watch', 'bell', 'ממה להיזהר'], ['move', 'route', 'איך מסתובבים'], ['book', 'check', 'מה להזמין מראש'], ['cash', 'info', 'כסף']] as const;
const trek = (tags?: string[]) => !!tags?.includes('trekking');
const DOT: Record<Energy, [string, string]> = { high: ['#d9543f', 'יום מאומץ'], mid: ['#e2b052', 'יום בינוני'], low: ['#4c9f70', 'יום קל'] };
const SEASON = { good: 'עונה טובה', ok: 'אפשר, לא הכי', bad: 'לא העונה' } as const;
const Dot = ({ e }: { e: Energy }) => <View accessible accessibilityLabel={DOT[e][1]} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: DOT[e][0] }} />;
const nights = (n: number) => (n === 1 ? 'לילה אחד' : n === 2 ? 'שני לילות' : `${n} לילות`);

/** A country the way a guide would tell it: what we recommend and why, the way on a map, and day by day. */
export function Guide({ land }: { land: string }) {
  const s = useStore(), c = useColors(), { width } = useWindowDimensions();
  const routes = ITINERARIES.filter((r) => r.country === land), [id, setId] = useState(routes[0].id), [layer, setLayer] = useState<(typeof LAYERS)[number][1]>('המסלול');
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
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.s, justifyContent: 'center' }}>{LAYERS.map(([icon, l]) => (
        <Pressable key={l} accessibilityRole="tab" accessibilityLabel={l} accessibilityState={{ selected: l === layer }} onPress={() => setLayer(l)} style={{ width: 82, alignItems: 'center', gap: 4, paddingVertical: space.s, borderRadius: radius.m, backgroundColor: l === layer ? c.deep : c.card }}>
          <Icon name={icon} color={l === layer ? c.onDeep : c.good} size={24} /><T kind="tiny" color={l === layer ? 'onDeep' : 'ink'}>{l}</T>
        </Pressable>
      ))}</Wrap>
      <Note>{LAYERS.find(([, l]) => l === layer)![2]}</Note>

      {layer === 'המסלול' ? r.stops.map((t, i) => {
        const p = place(t.id)!, from = s.route.start && addDays(s.route.start, starts[i]), month = from ? +from.slice(5, 7) : null, season = month ? seasonOn(t.id, month) : null;
        return (
          <View key={t.id}>
            {i ? <><WayLine a={place(r.stops[i - 1].id)!} b={p} />{t.go ? <Note>איך הייתי עושה את זה: {t.go}</Note> : null}<Booking from={r.stops[i - 1].id} to={t.id} date={from} /></> : null}
            <Card>
              <T kind="h3">{i + 1}. {p.name}</T>
              <T kind="small" color="good">{t.days === 1 ? 'יום' : `ימים ${starts[i] + 1} עד ${starts[i] + t.days}`} · {nights(t.days)}</T>
              {season ? <T kind="small" color={season === 'bad' ? 'warn' : 'soft'}>ב{MONTHS[month! - 1]}: {SEASON[season]}</T> : null}
              {t.why ? <T>{t.why}</T> : null}
              <Why id={t.id} />
              <View style={{ gap: 8, borderRadius: radius.m, backgroundColor: c.tint, padding: space.m }}>
                {dayPlan(t.id, t.days).map(([e, what], d) => <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>{e ? <Dot e={e} /> : null}<T kind="small" color="soft">יום {starts[i] + d + 1}</T><T kind="small" style={{ flex: 1 }}>{what}</T></View>)}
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

      {layer !== 'המסלול' && layer !== 'סרטונים' ? r.stops.map((t) => <View key={t.id}><H2>{place(t.id)!.name}</H2><Info id={t.id} layer={layer} /></View>) : null}

      {layer === 'סרטונים' ? <Videos ids={ids} land={land} /> : null}
    </>
  );
}

/** Why this place and not another, in short. The rest is under the tabs. */
function Why({ id }: { id: string }) {
  const p = place(id)!;
  return (
    <View style={{ gap: space.s }}>
      <Kind icon={kindOf(p.tags)[0]} word={kindOf(p.tags)[1]} />
      <T kind="bodyBold" color="good">למה דווקא כאן</T>
      <T>{p.deep?.lead ?? p.about}</T>
      {p.daysWhy ? <T kind="small" color="soft">{p.daysWhy}</T> : null}
    </View>
  );
}

const Source = ({ url }: { url?: string }) => (url ? <LinkText title="המקור" url={url} /> : null);
const None = () => <Card><T color="soft">אין לנו עדיין מידע על זה כאן.</T></Card>;

/** Everything we hold about one stop, under one tab. */
function Info({ id, layer }: { id: string; layer: string }) {
  const p = place(id)!, d = p.deep, know = p.guide ?? [];
  if (layer === 'על המקום') {
    return (
      <Card style={{ gap: space.m }}>
        <Kind icon={kindOf(p.tags)[0]} word={kindOf(p.tags)[1]} />
        <T>{d?.lead ?? p.about}</T>
        {d?.feel?.map((x) => <T key={x}>{x}</T>)}
        {d?.yes?.length ? <><Kind icon="heart" word="מתאים אם אוהבים" /><Bullets items={d.yes} /></> : null}
        {d?.no?.length ? <><Kind icon="close" word="פחות מתאים ל" /><Bullets items={d.no} color="soft" /></> : null}
        {p.daysWhy ? <><Kind icon="day" word="כמה ימים" /><T>{p.daysWhy}</T></> : null}
        {p.season ? <><Kind icon="info" word="מתי לבוא" /><T>{p.season}</T></> : null}
        {know.some((x) => x.k === 'area') ? <><Kind icon="bed" word="באיזה אזור להתמקם" />{know.filter((x) => x.k === 'area').map((x) => <View key={x.text}><T>{x.text}</T><Source url={x.url} /></View>)}</> : null}
        <Kind icon="route" word="איך מגיעים" /><T>{p.access}</T>
        <Button small soft title={`לדף המלא של ${p.name.replace(/ \(.*/, '')}`} onPress={() => openPlace(id)} />
      </Card>
    );
  }
  if (layer === 'אטרקציות' || layer === 'טרקים') {
    const hikes = layer === 'טרקים', list = p.sights.filter((x) => trek(x.tags) === hikes).sort((a, b) => Number(b.must) - Number(a.must));
    const more = hikes ? [] : (p.more ?? []), trails = hikes ? p.trails : [];
    if (!list.length && !more.length && !trails.length) return hikes ? <Card><T color="soft">לא אספנו כאן טרקים.</T></Card> : <None />;
    return (
      <>
        {list.map((x) => (
          <Card key={x.id} style={{ gap: space.s }}>
            {x.photo ? <Photo name={x.photo} style={{ height: 170, borderRadius: radius.m }} label={x.name} /> : null}
            <Wrap><KindOf tags={x.tags} />{x.must ? <Kind icon="star" word="חובה" /> : null}</Wrap>
            <T kind="h3">{x.name}</T>
            <T>{x.text}</T>
            <T kind="small" color="soft">{x.days === 0.5 ? 'חצי יום' : x.days === 1 ? 'יום' : `${x.days} ימים`}</T>
            {x.fee ? <><T kind="small">{x.fee.text}</T><Source url={x.fee.url} /></> : null}
            <LinkText title="לפתוח בגוגל מפות" url={mapsLink(p, x)} />
          </Card>
        ))}
        {trails.map((x) => (
          <Card key={x.name} style={{ gap: space.s }}>
            <Kind icon="trek" word={x.level ? `מסלול הליכה, ${x.level}` : 'מסלול הליכה'} />
            <T kind="h3">{x.name}</T>
            <T kind="small" color="soft">{`${x.km} ק״מ, ${x.up} מ׳ עלייה${x.score ? `, ציון ${x.score}` : ''}`}</T>
            <LinkText title="AllTrails" url={x.url} />
          </Card>
        ))}
        {more.length ? <Card style={{ gap: space.m }}><T kind="h3">עוד פינות, פחות מוכרות</T>{more.map((x) => <View key={x.en} style={{ gap: 2 }}><T kind="bodyBold">{x.name}</T><T>{x.text}</T><Source url={x.url} /></View>)}</Card> : null}
      </>
    );
  }
  if (layer === 'אוכל') {
    return p.food.length ? <>{p.food.map((x) => (
      <Card key={x.name} style={{ gap: space.s }}>
        <Kind icon="food" word="אוכל" />
        <T kind="h3">{x.name}</T>
        <T>{x.text}</T>
        {x.score ? <T kind="small" color="soft">{`${x.score} מתוך 5${x.count ? `, ${x.count} מדרגים` : ''}`}</T> : null}
        <Source url={x.url} />
      </Card>
    ))}</> : <None />;
  }
  if (layer === 'לינה') {
    return p.stays.length ? <>{p.stays.map((x) => (
      <Card key={x.name} style={{ gap: space.s }}>
        <Kind icon="bed" word={x.type || 'לינה'} />
        <T kind="h3">{x.name}</T>
        <T kind="small" color="soft">{[x.area, x.score ? `ציון ${x.score} מתוך 10` : '', x.count ? `${x.count} חוות דעת` : ''].filter(Boolean).join(' · ')}</T>
        {x.extras?.length ? <T kind="small">{x.extras.join(', ')}</T> : null}
        <LinkText title="מחיר וזמינות עכשיו" url={x.url} />
      </Card>
    ))}</> : <None />;
  }
  if (layer === 'טוב לדעת') {
    if (!know.some((x) => x.k !== 'area') && !p.worth.length && !p.skip.length && !d?.tip) return <None />;
    return (
      <Card style={{ gap: space.m }}>
        {d?.tip ? <><Kind icon="info" word="טיפ" /><T>{d.tip}</T></> : null}
        {p.worth.length ? <><Kind icon="check" word="שווה" /><Bullets items={p.worth} /></> : null}
        {p.skip.length ? <><Kind icon="close" word="לוותר" /><Bullets items={p.skip} /></> : null}
        {KNOW.map(([k, icon, word]) => { const l = know.filter((x) => x.k === k); return l.length ? <View key={k} style={{ gap: space.s }}><Kind icon={icon} word={word} />{l.map((x) => <View key={x.text}><T>{x.text}</T><Source url={x.url} /></View>)}</View> : null; })}
      </Card>
    );
  }
  const said = d?.said ?? [];
  return said.length || p.voices.length ? (
    <Card style={{ gap: space.m }}>
      {said.map((x) => <View key={x.text}><T>{x.text}</T><Source url={x.url} /></View>)}
      {p.voices.map((x) => <View key={x.text}><T>{x.text}</T><T kind="tiny" color="soft">{`${x.user}, רדיט, ${x.when}`}</T></View>)}
    </Card>
  ) : <None />;
}

/** Where to book the recommended way, and when our figure was looked up. */
function Booking({ from, to, date }: { from: string; to: string; date: string | null | '' }) {
  const a = place(from)!, b = place(to)!, me = useMe(), list = ways(a, b, me.taste), w = pick(list) ?? list[0];
  if (!w) return <Note>עוד אין לנו מידע על המעבר הזה.</Note>;
  return (
    <View style={{ marginHorizontal: space.l, marginBottom: space.m, gap: space.s }}>
      {w.note ? <T kind="small" color="soft">{w.note}</T> : null}
      <T kind="tiny" color="soft">איפה מזמינים. המידע נבדק ב־{w.checked.split('-').reverse().join('.')}, לבדוק שוב לפני התשלום.</T>
      <Wrap>{links(w, a, b, date || null).map((x) => <Chip key={x.name} title={x.name} label={`${x.name}: מ${a.name} ל${b.name}`} onPress={() => openUrl(x.url)} />)}</Wrap>
    </View>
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
