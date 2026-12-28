import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { TAGS, type Place } from '@/engine/catalog';
import { feed, kindsIn, tagsIn, type FeedItem, type FeedKind } from '@/engine/feed';
import { radius, space } from '@/theme';
import { openUrl } from '@/utils/open';
import { openPlace, PlaceCard } from './cards';
import { Button, Card, Chip, Note, Photo, T, touch } from './ui';

const STEP = 20;
function Item({ x, kind }: { x: FeedItem; kind: FeedKind }) {
  const outside = kind === 'clips' ? 'לסרטון' : kind === 'stays' ? 'למחיר ולהזמנה' : 'לפרטים';
  return (
    <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${x.title}, ${x.place.name}`} onPress={() => { touch(); openPlace(x.place.id); }} style={{ flexDirection: 'row' }}>
        {kind === 'stays' || kind === 'clips' || (kind === 'food' && !x.photo) ? null : <Photo name={x.photo ?? x.place.photos[0]} style={{ width: 118, minHeight: 128 }} />}
        <View style={{ flex: 1, padding: space.m, gap: 2 }}>
          <T kind="tiny" color="good">{[x.place.name, x.must ? 'לא לפספס' : ''].filter(Boolean).join(' · ')}</T>
          <T kind="h3" lines={3}>{x.title}</T>
          {x.text ? <T kind="small" lines={3}>{x.text}</T> : null}
          {x.line ? <T kind="tiny" color="soft">{x.line}</T> : null}
        </View>
      </Pressable>
      {x.url ? <Button small soft title={outside} label={`${outside}: ${x.title}`} style={{ margin: space.m, marginTop: 0, borderRadius: radius.pill }} onPress={() => openUrl(x.url!)} /> : null}
    </Card>
  );
}

/** Pick a kind, narrow it down, scroll. The same list serves one country or all of them. */
export function FeedList({ places, showCountry, first = 'places' }: { places: Place[]; showCountry?: boolean; first?: FeedKind }) {
  const kinds = useMemo(() => kindsIn(places), [places]), [want, setKind] = useState<FeedKind>(first), [tag, setTag] = useState<string | null>(null), [more, setMore] = useState(STEP);
  const kind = kinds.some(([k]) => k === want) ? want : kinds[0]?.[0] ?? 'places', tags = useMemo(() => tagsIn(places, kind), [places, kind]), on = tag && tags.some(([t]) => t === tag) ? tag : null;
  const list = useMemo(() => feed(places, kind, on), [places, kind, on]);
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.m }}>{kinds.map(([k, n]) => <Chip key={k} title={n} on={k === kind} onPress={() => { setKind(k); setTag(null); setMore(STEP); }} />)}</ScrollView>
      {tags.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}>{tags.map(([t, n]) => <Chip key={t} title={`${TAGS[t] ?? t} ${n}`} on={t === on} onPress={() => { setTag(t === on ? null : t); setMore(STEP); }} />)}</ScrollView> : null}
      {kind === 'places' ? <View style={{ paddingHorizontal: space.l }}>{list.slice(0, more).map((x) => <PlaceCard key={x.key} p={x.place} showCountry={showCountry} />)}</View> : list.slice(0, more).map((x) => <Item key={x.key} x={x} kind={kind} />)}
      {list.length > more ? <Button soft title={`עוד ${Math.min(STEP, list.length - more)} מתוך ${list.length - more}`} style={{ marginHorizontal: space.l, marginBottom: space.m }} onPress={() => setMore(more + STEP)} /> : null}
      {kind === 'food' ? <Note>התמונות מראות את המנה, לא את המסעדה.</Note> : kind === 'stays' ? <Note>מחיר לדוגמה מ־Booking, נבדק בדצמבר 2026. בתאריך אחר המחיר שונה. לא בכל מקום יש מידע על לינה.</Note> : kind === 'clips' ? <Note>הסרטונים צריכים אינטרנט.</Note> : null}
    </>
  );
}
