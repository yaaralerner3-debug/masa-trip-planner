import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { CountryCard, openCountry, openPlace, PlaceCard } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, Row, T } from '@/components/ui';
import { countries, country, FAR_REGIONS, place, REGIONS, search } from '@/engine/catalog';
import { update, useStore } from '@/state/store';
import { space } from '@/theme';

export function Discover() {
  const s = useStore(), width = useWindowDimensions().width, [q, setQ] = useState(''), [region, setRegion] = useState<string | null>(null);
  const hits = search(q), card = (Math.min(width, 700) - space.l * 2 - space.m) / 2;
  const regions = REGIONS.filter(([id]) => s.farRegions || !FAR_REGIONS.has(id));
  const mine = [...new Set(s.route.stops.map((x) => place(x.id)!.country))], liked = s.favorites.map(place).filter((p) => !!p);
  const grid = (ids: string[]) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m, paddingHorizontal: space.l }}>{ids.map((id) => <CountryCard key={id} id={id} width={card} />)}</View>;
  return (
    <Screen paint="x-karst" title="גילוי" text="לאן בא לך?">
      <Card><Field label="לחפש מדינה, מקום או אטרקציה" value={q} onChangeText={setQ} placeholder="למשל טוקיו, צלילה, מקדש" returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false} />
        {q.trim() ? hits.length ? hits.map((h, i) => <Row key={`${h.country?.id}${h.place?.id}${h.sight?.id}`} first={!i} title={h.sight?.name ?? h.place?.name ?? h.country!.name} text={h.sight ? `אטרקציה ב${h.place!.name}` : h.place ? country(h.place.country)?.name : 'מדינה'} onPress={() => (h.place ? openPlace(h.place.id) : openCountry(h.country!.id))} />) : <T color="soft">לא נמצא. אפשר לנסות מילה אחרת.</T> : null}
      </Card>
      {q.trim() ? null : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}><Chip title="הכול" on={!region} onPress={() => setRegion(null)} />{regions.map(([id, name]) => <Chip key={id} title={name} on={region === id} onPress={() => setRegion(id)} />)}</ScrollView>
          {!region && mine.length ? <><H2>המדינות שלנו</H2>{grid(mine)}</> : null}
          {!region && liked.length ? <><H2>מקומות שאהבנו</H2><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l }}>{liked.map((p) => <PlaceCard key={p.id} p={p} width={280} showCountry />)}</ScrollView></> : null}
          {regions.filter(([id]) => !region || id === region).map(([id, name]) => <View key={id}><H2>{name}</H2>{grid(countries.filter((c) => c.region === id).map((c) => c.id))}</View>)}
          <View style={{ padding: space.l, paddingTop: space.xxl }}><Button soft title={s.farRegions ? 'להסתיר יבשות אחרות' : 'להראות גם יבשות אחרות'} onPress={() => { setRegion(null); update((x) => ({ ...x, farRegions: !x.farRegions })); }} /></View>
        </>
      )}
    </Screen>
  );
}
