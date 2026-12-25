import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, T } from '@/components/ui';
import { today } from '@/engine/dates';
import { cards, type PlayCard } from '@/engine/play';
import { stopOn } from '@/engine/route';
import { useMe, useStore } from '@/state/store';
import { space } from '@/theme';

type Kind = 'truth' | 'dare';

export function Play() {
  const me = useMe(), here = stopOn(useStore().route, today())?.id, [card, setCard] = useState<(PlayCard & { kind: Kind }) | null>(null);
  const draw = (kind: Kind) => { const l = cards(kind, me.address, here).filter((x) => x.text !== card?.text); setCard({ ...l[Math.floor(Math.random() * l.length)], kind }); };
  return (
    <Screen paint="x-home" title="אמת או חובה" text="שאלה אחת על החיים, או אתגר קטן ליום הזה" back>
      <Card style={{ minHeight: 220, justifyContent: 'center' }}><View accessibilityLiveRegion="polite" style={{ gap: space.m }}>{card ? <><T kind="small" color="good" center>{card.kind === 'truth' ? 'אמת' : 'חובה'}</T><T kind="h2" center>{card.text}</T>{card.safety ? <T kind="small" color="soft" center>{card.safety}</T> : null}</> : <T kind="h2" center>מי מתחיל?</T>}</View></Card>
      <View style={{ flexDirection: 'row', gap: space.m, paddingHorizontal: space.l }}><Button style={{ flex: 1 }} title="אמת" onPress={() => draw('truth')} /><Button style={{ flex: 1 }} title="חובה" onPress={() => draw('dare')} /></View>
      {card?.kind === 'truth' ? <View style={{ padding: space.l }}><Button soft title="לשמור תשובה ביומן" onPress={() => router.push({ pathname: '/diary', params: { q: card.text } })} /></View> : null}
    </Screen>
  );
}
