import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { FeedList } from '@/components/feed-list';
import { Screen } from '@/components/screen';
import { Chip } from '@/components/ui';
import { country, FAR_REGIONS, place, places } from '@/engine/catalog';
import { KINDS, type FeedKind } from '@/engine/feed';
import { matches, monthOfTrip } from '@/engine/match';
import { useMe, useStore } from '@/state/store';
import { space } from '@/theme';

/** Everything there is, by kind: in our countries first, or in one country. */
export function Browse() {
  const s = useStore(), me = useMe(), { kind } = useLocalSearchParams<{ kind?: string }>(), mine = [...new Set(s.route.stops.map((x) => place(x.id)!.country))];
  const [land, setLand] = useState<string>(mine.length ? 'mine' : 'all'), start = KINDS.find(([k]) => k === kind)?.[0] as FeedKind | undefined;
  const lands = [...new Set([...mine, ...places.map((p) => p.country)])].filter((id) => s.farRegions || !FAR_REGIONS.has(country(id)!.region)), key = mine.join();
  const list = useMemo(() => {
    const all = matches(me, monthOfTrip(me, s.route.start)), ids = land === 'all' ? lands : land === 'mine' ? mine : [land];
    return ids.flatMap((id) => all.get(id)!.places).sort((a, b) => b.score - a.score).map((x) => x.place);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.quiz, me.taste, s.route.start, land, key, s.farRegions]);
  return (
    <Screen paint="x-day" title="מה יש שם" text="לפי סוג, ומה שמתאים לך קודם" back>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.m }}>
        {mine.length ? <Chip title="המדינות שלנו" on={land === 'mine'} onPress={() => setLand('mine')} /> : null}<Chip title="כל המדינות" on={land === 'all'} onPress={() => setLand('all')} />
        {lands.map((id) => <Chip key={id} title={country(id)!.name} on={land === id} onPress={() => setLand(id)} />)}
      </ScrollView>
      <FeedList key={land} places={list} first={start} showCountry />
    </Screen>
  );
}
