import { useState } from 'react';
import { country, place, search } from '@/engine/catalog';
import { schedule } from '@/engine/route';
import { useStore } from '@/state/store';
import { Screen } from './screen';
import { Button, Card, Field, H2, Row, T } from './ui';
import { View } from 'react-native';
import { space } from '@/theme';

/** Choosing one place: the ones on the route first, or by name. */
export function PlacePicker({ title, onPick, onClose }: { title: string; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), stops = schedule(useStore().route).map((s) => place(s.id)!), found = search(q, 60).filter((h) => h.place && !h.sight && !h.more).map((h) => h.place!);
  const list = q.trim() ? found : stops;
  return (
    <Screen paint="x-karst" title={title}>
      <Card><Field label="לחפש מקום" value={q} onChangeText={setQ} placeholder="למשל פאי או האנוי" autoCorrect={false} />{q.trim() && !found.length ? <T color="soft">לא נמצא. אפשר לנסות מילה אחרת.</T> : null}</Card>
      {list.length ? <>{q.trim() ? null : <H2>במסלול שלנו</H2>}<Card style={{ gap: 0 }}>{list.map((p, i) => <Row key={p.id} first={!i} title={p.name} text={country(p.country)?.name} onPress={() => onPick(p.id)} />)}</Card></> : null}
      <View style={{ paddingHorizontal: space.l }}><Button soft title="ביטול" onPress={onClose} /></View>
    </Screen>
  );
}
