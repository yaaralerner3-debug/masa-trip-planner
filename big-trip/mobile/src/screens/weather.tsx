import { useState } from 'react';
import { ScrollView } from 'react-native';
import { openPlace } from '@/components/cards';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Note, T } from '@/components/ui';
import { Weather } from '@/components/weather';
import { place } from '@/engine/catalog';
import { today } from '@/engine/dates';
import { stopOn } from '@/engine/route';
import { useStore } from '@/state/store';
import { space } from '@/theme';

/** One place at a time, so opening this screen asks for one forecast and not for thirty. */
export function WeatherScreen() {
  const r = useStore().route, here = stopOn(r, today()), [picked, pick] = useState<string | null>(null), id = picked ?? here?.id ?? r.stops[0]?.id, p = id ? place(id) : undefined;
  return (
    <Screen paint="x-karst" title="מזג אוויר" text="השבוע הקרוב בכל מקום במסלול" back>
      {r.stops.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.s, paddingHorizontal: space.l, paddingBottom: space.l }}>{r.stops.map((s) => <Chip key={s.id} title={place(s.id)!.name} on={s.id === id} onPress={() => pick(s.id)} />)}</ScrollView> : <Card><T>עוד אין מקומות במסלול. בכל דף של מקום יש תחזית משלו.</T></Card>}
      {p ? <><Weather key={p.id} p={p} /><Card><Button small soft title={`הכול על ${p.name}`} onPress={() => openPlace(p.id)} /></Card></> : null}
      <Note>התחזית היא לשבוע הקרוב, ולא לתאריך שבו תגיעו. מה שנפתח פעם אחת נשמר, ורואים אותו גם בלי קליטה.</Note>
    </Screen>
  );
}
