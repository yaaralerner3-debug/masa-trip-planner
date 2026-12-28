import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { CountryCard, openCountry, openPlace, PlaceCard } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, Row, T } from '@/components/ui';
import { countries, country, FAR_REGIONS, place, REGIONS, search } from '@/engine/catalog';
import { KINDS } from '@/engine/feed';
import { matches, monthOfTrip } from '@/engine/match';
import { isKnown } from '@/engine/quiz';
import { answered, MAYBE, NOPE, YES, type Answer } from '@/engine/swipe';
import { update, useMe, useStore } from '@/state/store';
import { space } from '@/theme';

export function Discover() {
  const s = useStore(), width = useWindowDimensions().width, [q, setQ] = useState(''), [region, setRegion] = useState<string | null>(null);
  const me = useMe(), known = isKnown(me), all = matches(me, monthOfTrip(me, s.route.start));
  const hits = search(q), card = (Math.min(width, 700) - space.l * 2 - space.m) / 2;
  const answers = [YES, MAYBE, NOPE].reduce((n, a) => n + answered(me.marks, a as Answer).length, 0);
  const regions = REGIONS.filter(([id]) => s.farRegions || !FAR_REGIONS.has(id));
  const mine = [...new Set(s.route.stops.map((x) => place(x.id)!.country))], liked = s.favorites.map(place).filter((p) => !!p);
  const grid = (ids: string[]) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m, paddingHorizontal: space.l }}>{ids.map((id) => <CountryCard key={id} id={id} width={card} />)}</View>;
  return (
    <Screen paint="x-karst" title="גילוי" text="לאן בא לך?">
      <Card><Field label="לחפש מדינה, מקום או אטרקציה" value={q} onChangeText={setQ} placeholder="למשל טוקיו, צלילה, מקדש" returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false} />
        {q.trim() ? hits.length ? hits.map((h, i) => <Row key={`${h.country?.id}${h.place?.id}${h.sight?.id}${h.more}`} first={!i} title={h.more ?? h.sight?.name ?? h.place?.name ?? h.country!.name} text={h.sight || h.more ? `אטרקציה ב${h.place!.name}` : h.place ? country(h.place.country)?.name : 'מדינה'} onPress={() => (h.place ? openPlace(h.place.id) : openCountry(h.country!.id))} />) : <T color="soft">לא נמצא. אפשר לנסות מילה אחרת.</T> : null}
      </Card>
      {q.trim() ? null : (
        <>
          <Card><T kind="h3">{known ? 'לבנות מסלול שמתאים לך' : 'מה מתאים לך?'}</T><T color="soft">{known ? 'כמה חלופות לפי התשובות, העונות והימים.' : 'כמה שאלות עם תמונות, ואז רואים קודם את מה שבשבילך.'}</T><Button title={known ? 'לבנות לי מסלול' : 'להיכרות'} onPress={() => router.push(known ? '/build' : '/quiz')} /><Button small soft title={known ? 'התשובות שלי' : 'לבנות מסלול בלי זה'} onPress={() => router.push(known ? '/quiz' : '/build')} /></Card>
          <Card><T kind="h3">כן או לא?</T><T color="soft">מחליקים בין מקומות: ימינה זה כן, שמאלה זה לא. תמיד אפשר לשנות.</T><Button title="להחליק בין מקומות" icon="cards" onPress={() => router.push('/swipe')} />{answers ? <Button small soft title={`מה שבחרתי (${answers})`} onPress={() => router.push('/choices')} /> : null}</Card>
          <H2>לפי סוג</H2>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}>{KINDS.map(([k, n]) => <Chip key={k} title={n} label={`לפי סוג: ${n}`} onPress={() => router.push({ pathname: '/browse', params: { kind: k } })} />)}</ScrollView>
          <H2>לפי אזור</H2>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l }}><Chip title="הכול" on={!region} onPress={() => setRegion(null)} />{regions.map(([id, name]) => <Chip key={id} title={name} on={region === id} onPress={() => setRegion(id)} />)}</ScrollView>
          {!region && mine.length ? <><H2>המדינות שלנו</H2>{grid(mine)}</> : null}
          {!region && liked.length ? <><H2>מקומות שאהבנו</H2><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l }}>{liked.map((p) => <PlaceCard key={p.id} p={p} width={280} showCountry />)}</ScrollView></> : null}
          {regions.filter(([id]) => !region || id === region).map(([id, name]) => <View key={id}><H2>{name}</H2>{grid(countries.filter((c) => c.region === id).sort((a, b) => (known ? all.get(b.id)!.score - all.get(a.id)!.score : 0)).map((c) => c.id))}</View>)}
          <View style={{ padding: space.l, paddingTop: space.xxl }}><Button soft title={s.farRegions ? 'להסתיר יבשות אחרות' : 'להראות גם יבשות אחרות'} onPress={() => { setRegion(null); update((x) => ({ ...x, farRegions: !x.farRegions })); }} /></View>
        </>
      )}
    </Screen>
  );
}
