import { KindOf } from '@/components/kinds';
import { schedule } from '@/engine/route';
import { Seasons } from '@/components/seasons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { likeKey, special } from '@/engine/special';
import { Weather } from '@/components/weather';
import { AddButton, coverOf, openCountry, useMatch, Percent } from '@/components/cards';
import { goBack, Screen, useStatusCover } from '@/components/screen';
import { Bullets, Button, Card, Chip, H2, LinkText, Note, Photo, RoundButton, Row, Shade, T, Wrap } from '@/components/ui';
import { country, GUIDE, LEVELS, place, type Place, type Sight } from '@/engine/catalog';
import { countDays, MONTHS, span, today, addDays } from '@/engine/dates';
import { stayDates, stayNote, staySearch, stayLink } from '@/engine/stays';
import { extraId, togglePick } from '@/engine/days';
import { formatNumber } from '@/engine/money';
import { judge, VERDICTS } from '@/engine/place-fit';
import { formatMinutes, mapsLink } from '@/engine/ways';
import { MARKS, type Mark } from '@/state/model';
import { mark, update, useMe, useStore, toggleLike } from '@/state/store';
import { BAR, radius, space, useColors } from '@/theme';
import { consult } from '@/utils/consult';
import { openUrl } from '@/utils/open';

const site = (u: string) => u.match(/^https?:\/\/(?:www\.)?([^/]+)/)?.[1] ?? 'מקור';

function Gallery({ p }: { p: Place }) {
  const width = useWindowDimensions().width, top = useSafeAreaInsets().top, s = useStore(), [at, setAt] = useState(1);
  const pics = p.photos.length ? p.photos : [coverOf(p)], liked = s.favorites.includes(p.id);
  const seen = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => { const i = viewableItems[0]?.index; if (typeof i === 'number') setAt(i + 1); });
  return (
    <View style={{ height: 420 }}>
      <FlatList data={pics} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(k) => k} initialNumToRender={1} windowSize={3} onViewableItemsChanged={seen.current} viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })} renderItem={({ item, index }) => <Photo name={item} style={{ width, height: 420 }} label={`${p.name}, תמונה ${index + 1}`} />} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Shade from={0.4} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', bottom: 46, start: space.xl, end: space.xl }}><T kind="hero" color="#fff">{p.name}</T></View>
      <View style={{ position: 'absolute', top: top + space.s, start: space.l, end: space.l, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <RoundButton dark icon="back" label="חזרה" onPress={goBack} />
        {pics.length > 1 ? <View style={{ backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 999, paddingHorizontal: space.m, paddingVertical: space.xs }}><T kind="small" color="#fff">{`תמונה ${at} מתוך ${pics.length}`}</T></View> : null}
        <RoundButton dark={!liked} on={liked} icon="heart" label={liked ? 'להוריד מהאהובים' : 'לשמור באהובים'} onPress={() => update((x) => ({ ...x, favorites: liked ? x.favorites.filter((f) => f !== p.id) : [...x.favorites, p.id] }))} />
      </View>
    </View>
  );
}

function SightCard({ p, x }: { p: Place; x: Sight }) {
  const c = useColors(), on = !!useStore().picks[p.id]?.includes(x.id), loved = !!useMe().likes[likeKey(p, x)], one = special(p);
  return (
    <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      {x.photo ? <Photo name={x.photo} style={{ height: 180 }} label={x.name} /> : null}
      <View style={{ padding: space.l, gap: space.s }}>
        <KindOf tags={x.tags} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}><T kind="h3" style={{ flex: 1 }}>{x.name}</T><RoundButton icon="heart" on={loved} label={`${loved ? 'להוריד לב' : 'לב'}: ${x.name}`} onPress={() => toggleLike(likeKey(p, x))} /></View>
        <T kind="small" color="good">{[one.sight.id === x.id ? one.only ? 'יש רק כאן' : 'הכי מיוחד כאן' : '', x.must ? 'לא לפספס' : '', x.days ? (x.days < 1 ? 'חצי יום' : countDays(x.days)) : '', x.level ? LEVELS[x.level] : ''].filter(Boolean).join(' · ')}</T>
        {x.text ? <T>{x.text}</T> : null}
        {x.fee ? <View style={{ backgroundColor: c.tint, borderRadius: radius.s, padding: space.m }}><T kind="small">{x.fee.text}</T>{x.fee.url ? <LinkText title={site(x.fee.url)} url={x.fee.url} /> : null}</View> : null}
        <Button small soft={!on} icon={on ? 'check' : 'plus'} title={on ? 'בתוכנית שלנו' : 'לבחור'} label={`${on ? 'להוציא מהתוכנית' : 'לבחור'}: ${x.name}`} onPress={() => update((s) => ({ ...s, picks: togglePick(s.picks, p.id, x.id) }))} />
        <LinkText title="לפתוח בגוגל מפות" url={mapsLink(p, x)} />
      </View>
    </Card>
  );
}

function Fit({ p }: { p: Place }) {
  const { found: m, known, odd } = useMatch(p), me = useMe(), r = me.fits[p.id] ? judge(p, me.fits[p.id]) : null, open = () => router.push({ pathname: '/fit/[id]', params: { id: p.id } });
  return (
    <Card style={{ marginTop: space.l }}><T kind="h3">זה בשבילך?</T><Percent p={p} />
      {odd ? <T kind="bodyBold">{`❓ הרבה מטיילים רואים בו חובה: ${p.famous![0]} מתוך ${p.famous![1]} מדריכים שבדקנו. לפי השאלון זה פחות הסגנון שלך, אז ההחלטה אצלך.`}</T> : null}
      {known ? m.why.length ? <T>לפי התשובות שלך יש כאן: {m.why.slice(0, 5).join(', ')}.</T> : <T>לא מצאתי כאן הרבה ממה שסימנת.</T> : null}
      {known && m.warn.length ? <T color="warn">לשים לב: {m.warn.join(', ')}.</T> : null}
      {r ? <T kind="bodyBold" color="good">{VERDICTS[r.value]}{r.value ? `. ${countDays(r.days)}` : ''}</T> : <T color="soft">כמה שאלות על המקום, ובסוף: אם זה בשבילך וכמה ימים לתת לו.</T>}
      <Button small soft title={r ? 'לראות את התשובה' : 'לבדוק אם זה בשבילי'} onPress={open} />
      <Wrap>{MARKS.map((n, k) => <Chip key={n} title={n} label={`${n}: ${p.name}`} on={me.marks[p.id] === k} onPress={() => mark(p.id, k as Mark)} />)}</Wrap>
      {known ? null : <Button small soft title="לענות על שאלות ההיכרות" onPress={() => router.push('/quiz')} />}
    </Card>
  );
}

const PARTS = [['sights', 'אטרקציות'], ['guide', 'לדעת לפני'], ['say', 'מה אומרים'], ['food', 'אוכל'], ['stay', 'לינה'], ['go', 'להגיע']] as const;

export function PlaceScreen({ id }: { id: string }) {
  const c = useColors(), p = place(id), me = useMe(), s = useStore(), route = s.route, scroll = useRef<ScrollViewInstance>(null), y = useRef<Record<string, number>>({}), [all, setAll] = useState(false), [allMore, setAllMore] = useState(false), bar = useStatusCover();
  if (!p) return <Screen paint="x-karst" title="המקום לא נמצא" back><Note>אפשר לחזור לגילוי ולבחור אחר.</Note></Screen>;
  const land = country(p.country)!, d = p.deep, sights = [...p.sights].sort((a, b) => Number(b.must) - Number(a.must)), mine = me.saved.filter((x) => x.place === id), dates = stayDates(route, id, today());
  const has = { sights: sights.length, guide: p.guide?.length ?? 0, say: p.voices.length + (d?.said.length ?? 0) + (p.google ? 1 : 0) + p.clips.length, food: p.food.length, stay: p.stays.length, go: 1 };
  const spot = (k: string) => ({ onLayout: (e: { nativeEvent: { layout: { y: number } } }) => { y.current[k] = e.nativeEvent.layout.y; } });
  const base = useRef(0);
  return (
    <View style={{ flex: 1 }}><ScrollView onScroll={bar.onScroll} scrollEventThrottle={32} ref={scroll} style={{ flex: 1, backgroundColor: c.paper }} contentContainerStyle={{ paddingBottom: BAR }} contentInsetAdjustmentBehavior="never">
      <Gallery p={p} />
      <View onLayout={(e) => { base.current = e.nativeEvent.layout.y; }} style={{ backgroundColor: c.paper, borderTopStartRadius: 28, borderTopEndRadius: 28, marginTop: -28, paddingTop: space.xl }}>
        <View style={{ paddingHorizontal: space.xl, gap: space.m }}>
          <T kind="small" color="soft">{land.name} · {p.days[0] === p.days[2] ? countDays(p.days[1]) : `${p.days[0]} עד ${p.days[2]} ימים`}{p.best.length ? ` · ${p.best.slice(0, 4).map((m) => MONTHS[m - 1]).join(', ')}` : ''}</T>
          <T kind="h3">{d?.lead ?? p.about}</T>
          {d?.feel?.map((t) => <T key={t}>{t}</T>)}
          <AddButton id={id} />
          <Wrap>{PARTS.filter(([k]) => has[k]).map(([k, n]) => <Button key={k} soft small title={n} onPress={() => scroll.current?.scrollTo({ y: base.current + (y.current[k] ?? 0), animated: true })} />)}</Wrap>
        </View>
        <Seasons name={p.name} best={p.best} ok={p.ok} text={p.season} month={(() => { const x = schedule(route).find((q) => q.id === id); return x?.from ? +addDays(x.from, x.days >> 1).slice(5, 7) : null; })()} />
        <Fit p={p} />
        {d?.yes?.length || d?.no?.length ? <Card>{d.yes?.length ? <><T kind="h3">למי זה מתאים</T><Bullets items={d.yes} /></> : null}{d.no?.length ? <><T kind="h3">למי פחות</T><Bullets items={d.no} color="soft" /></> : null}{d.tip ? <><T kind="h3">טיפ</T><T>{d.tip}</T></> : null}</Card> : null}
        {mine.length ? <><H2>מה ששמרת כאן</H2><Card>{mine.map((x, i) => <Row key={x.id} first={!i} title={x.name} text={x.text} onPress={() => openUrl(x.type === 'video' && x.query ? x.query : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.query || x.name)}`)} />)}</Card></> : null}

        <View {...spot('sights')}><H2>אטרקציות ב{p.name}</H2><Note>מה שבוחרים כאן מתחלק לבד לימים שלכם במקום.</Note>{(all ? sights : sights.slice(0, 5)).map((x) => <SightCard key={x.id} p={p} x={x} />)}{sights.length > 5 && !all ? <Button soft title={`להראות את כל ה־${sights.length}`} style={{ marginHorizontal: space.l }} onPress={() => setAll(true)} /> : null}</View>
        {p.more?.length ? <><H2>יש עוד מה לעשות</H2><Card>{(allMore ? p.more : p.more.slice(0, 3)).map((x, i) => <View key={x.en} style={{ gap: 2, paddingVertical: space.m, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}><T kind="h3">{x.name}</T><T>{x.text}</T><View style={{ flexDirection: 'row', gap: space.l }}><LinkText title={site(x.url)} url={x.url} /><LinkText title="במפה" url={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${x.en}, ${land.en}`)}`} /></View><Button small soft={!s.picks[p.id]?.includes(extraId(x))} icon={s.picks[p.id]?.includes(extraId(x)) ? 'check' : 'plus'} title={s.picks[p.id]?.includes(extraId(x)) ? 'בתוכנית שלנו' : 'לבחור'} label={`${s.picks[p.id]?.includes(extraId(x)) ? 'להוציא מהתוכנית' : 'לבחור'}: ${x.name}`} onPress={() => update((o) => ({ ...o, picks: togglePick(o.picks, p.id, extraId(x)) }))} /></View>)}{p.more.length > 3 && !allMore ? <Button small soft title={`עוד ${p.more.length - 3}`} label={`עוד ${p.more.length - 3} דברים לעשות`} onPress={() => setAllMore(true)} /> : null}</Card></> : null}
        {p.guide?.length ? <View {...spot('guide')}><H2>לדעת לפני שמגיעים</H2><Card>{GUIDE.map(([k, n]) => [n, p.guide!.filter((g) => g.k === k)] as const).filter(([, l]) => l.length).map(([n, l]) => <View key={n} style={{ gap: space.xs, paddingBottom: space.m }}><T kind="h3">{n}</T>{l.map((g) => <View key={g.text}><T>{g.text}</T><LinkText title={site(g.url)} url={g.url} /></View>)}</View>)}<Button small title={`להתייעץ עם קלוד על ${p.name}`} onPress={() => void consult(`מה הכי כדאי לנו לעשות ב${p.name}, כמה ימים, ואיפה לישון?`, p)} /><T kind="tiny" color="soft">תורגם וקוצר ממדריכים, נאסף בדצמבר 2026. קלוד צריך אינטרנט.</T></Card></View> : null}
        {p.worth.length || p.skip.length ? <><H2>טיפים</H2><Card>{p.worth.length ? <><T kind="h3">שווה</T><Bullets items={p.worth} /></> : null}{p.skip.length ? <><T kind="h3">לוותר</T><Bullets items={p.skip} color="soft" /></> : null}</Card></> : null}

        {has.say ? (
          <View {...spot('say')}><H2>מה אומרים על {p.name}</H2>
            {p.voices.length || d?.said.length ? <Card>
              {d?.said.map((v) => <View key={v.text} style={{ gap: 2, paddingBottom: space.s }}><T>{v.text}</T><LinkText title={site(v.url)} url={v.url} /></View>)}
              {p.voices.map((v) => <View key={v.text} style={{ gap: 2, paddingBottom: space.s }}><T>{v.text}</T><LinkText title={`${v.user}, רדיט, ${+v.when.slice(5)}.${v.when.slice(0, 4)}`} url={`https://www.reddit.com/r/${v.post.split('/')[0]}/comments/${v.post.split('/')[1]}/`} /></View>)}
              <T kind="tiny" color="soft">תורגם וקוצר. הקישור מוביל למקור.</T></Card> : null}
            {p.google ? <Card><T kind="h3">{p.google.of}: {p.google.score} מתוך 5</T><T kind="small" color="soft">{formatNumber(p.google.count)} ביקורות בגוגל, נבדק 22.12.2026</T>{p.google.quotes.map((r) => <View key={r.user} style={{ gap: 2 }}><T>{r.text}</T><T kind="tiny" color="soft">{r.user}, {r.stars} מתוך 5, {r.when}</T></View>)}<LinkText title="כל הביקורות" url={p.google.url} /></Card> : null}
            {p.clips.length ? <Card><T kind="h3">סרטונים</T>{p.clips.map((v, i) => <Row key={v.url} first={!i} title={v.text} text={`${v.user}, אינסטגרם. צריך אינטרנט`} onPress={() => openUrl(v.url)} />)}</Card> : null}
          </View>
        ) : null}

        {p.food.length ? <View {...spot('food')}><H2>איפה אוכלים</H2><Card>{p.food.map((f, i) => (
          <View key={f.name} style={{ flexDirection: 'row', gap: space.m, paddingVertical: space.m, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
            {f.photo ? <Photo name={f.photo} style={{ width: 76, height: 76, borderRadius: radius.m }} /> : null}
            <View style={{ flex: 1 }}><T kind="h3">{f.name}</T><T kind="small">{f.text}</T>{f.score ? <T kind="tiny" color="soft">{f.score} מתוך 5, {formatNumber(f.count ?? 0)} ביקורות</T> : null}<LinkText title={f.note || site(f.url)} url={f.url} /></View>
          </View>))}<T kind="tiny" color="soft">{p.food.some((f) => f.photo) ? 'התמונות מראות את המנה, לא את המסעדה.' : 'לפי המדריכים שבקישורים. לפני שנוסעים במיוחד, לבדוק שעדיין פתוח.'}</T></Card></View> : null}

        {p.stays.length ? <View {...spot('stay')}><H2>איפה ישנים</H2><Card>{p.stays.map((x, i) => <Row key={x.name} first={!i} title={x.name} text={[x.type, x.area, x.score ? `${x.score} מתוך 10` : x.price ? 'בלי דירוג עדיין' : '', x.extras.join(', '), x.text].filter(Boolean).join(' · ')} right={x.price ? <T kind="bodyBold">{formatNumber(x.price)} ₪</T> : undefined} onPress={() => openUrl(stayLink(x.url, dates))} />)}<T kind="tiny" color="soft">{p.stays.some((x) => x.price) ? stayNote(p.staysAt) : ''}{p.stays.some((x) => !x.price) ? ' מה שבלי מחיר הוא המלצה של מדריך, והלחיצה פותחת אותו.' : ''} {!p.stays.some((x) => x.price) ? 'המחירים לתאריכים שלכם בכפתור שלמטה.' : dates ? `לחיצה פותחת את המחיר האמיתי עכשיו, ל${span(dates.from, dates.to)}.` : 'לחיצה פותחת את המחיר האמיתי עכשיו.'}</T></Card></View> : null}
        <Card><Button small soft title={dates ? `מחירי לינה עכשיו, ל${span(dates.from, dates.to)}` : 'מחירי לינה עכשיו'} onPress={() => openUrl(staySearch(p.name, land.en, dates))} /></Card>

        <H2>מזג האוויר השבוע</H2><Weather p={p} />
        {p.trails.length ? <><H2>מסלולי הליכה</H2><Card>{p.trails.map((t, i) => <Row key={t.name} first={!i} title={t.name} text={`${t.km} ק״מ, ${formatNumber(t.up)} מ׳ עלייה${t.min ? `, ${formatMinutes(t.min)}` : ''}${t.level ? `, ${t.level}` : ''}, ${t.score} מתוך 5 ב־AllTrails`} onPress={() => openUrl(t.url)} />)}</Card></> : null}

        <View {...spot('go')}><H2>איך מגיעים ומתי</H2><Card><T>{p.access}</T>{p.rides.map((r) => <View key={r.text}><T>{r.text}</T><LinkText title={site(r.url)} url={r.url} /></View>)}{p.season ? <T color="soft">{p.season}</T> : null}<T color="soft">{p.daysWhy}</T>
          <Button soft small title="במפה" icon="map" onPress={() => router.navigate({ pathname: '/map', params: { at: id } })} /><Button soft small title="לפתוח בגוגל מפות" onPress={() => openUrl(mapsLink(p))} /><Button soft small title={`הכול על ${land.name}`} onPress={() => openCountry(land.id)} /></Card></View>
        <T kind="tiny" color="soft" style={{ marginHorizontal: space.xl }}>מחירים ושעות משתנים. מה שיש לו קישור נבדק בדצמבר 2026, וההסברים הכלליים עוד לא אומתו מול מקור רשמי.</T>
      </View>
    </ScrollView>{bar.cover}</View>
  );
}
