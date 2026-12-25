import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Check, Field, H2, T } from '@/components/ui';
import { GROUPS, gearFor } from '@/engine/packing';
import { newId, updateMe, useMe, useStore } from '@/state/store';
import { radius, useColors } from '@/theme';
import { ask } from '@/utils/ask';

export function Packing() {
  const c = useColors(), me = useMe(), route = useStore().route, [name, setName] = useState('');
  const gear = gearFor(route.stops.map((s) => s.id)), all = [...gear.map((g) => g.id), ...me.extraPacking.map((x) => x.id)], done = all.filter((id) => me.packed[id]).length;
  const toggle = (id: string) => updateMe((p) => { const packed = { ...p.packed }; if (packed[id]) delete packed[id]; else packed[id] = true; return { ...p, packed }; });
  const add = () => { const n = name.trim(); if (n) { updateMe((p) => ({ ...p, extraPacking: [...p.extraPacking, { id: newId(), name: n }] })); setName(''); } };
  const reset = async () => { if (await ask('להתחיל רשימה מחדש?', 'כל הסימונים יימחקו. הדברים שהוספת יישארו.', 'להתחיל מחדש')) updateMe((p) => ({ ...p, packed: {} })); };
  return (
    <Screen paint="x-karst" title="ציוד" text="לפי המקומות שבמסלול" back>
      <Card><T kind="h3">{done === all.length ? 'הכול בתיק!' : `${done} מתוך ${all.length} בתיק`}</T><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint }}><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.deep, width: `${(done / all.length) * 100}%` }} /></View><Button small title="בדיקה מהירה לפני שזזים" onPress={() => router.push('/check')} />{done ? <Button small soft title="להתחיל את הרשימה מחדש" onPress={reset} /> : null}</Card>
      {Object.entries(GROUPS).map(([g, title]) => { const l = gear.filter((x) => x.group === g); return l.length ? <View key={g}><H2>{title}</H2><Card style={{ gap: 0 }}>{l.map((x) => <Check key={x.id} title={x.name} on={!!me.packed[x.id]} onPress={() => toggle(x.id)} />)}</Card></View> : null; })}
      <H2>שלי</H2>
      <Card>{me.extraPacking.map((x) => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Check title={x.name} on={!!me.packed[x.id]} onPress={() => toggle(x.id)} /></View><Button small soft warn title="למחוק" label={`למחוק: ${x.name}`} onPress={() => updateMe((p) => ({ ...p, extraPacking: p.extraPacking.filter((y) => y.id !== x.id) }))} /></View>)}
        <Field label="להוסיף דבר לרשימה" value={name} onChangeText={setName} onSubmitEditing={add} returnKeyType="done" maxLength={80} /><Button small title="להוסיף" disabled={!name.trim()} onPress={add} /></Card>
    </Screen>
  );
}
