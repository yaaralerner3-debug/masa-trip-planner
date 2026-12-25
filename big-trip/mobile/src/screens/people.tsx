import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Check, Chip, Field, H2, Note, T, Wrap } from '@/components/ui';
import { filesOf, newPerson } from '@/state/model';
import { dropFile } from '@/state/files';
import { planAll } from '@/state/notifications';
import { newId, update, updateMe, useMe, useStore } from '@/state/store';
import { space } from '@/theme';
import { ask } from '@/utils/ask';

export function People() {
  const s = useStore(), me = useMe(), [name, setName] = useState(''), [mine, setMine] = useState(me.name), t = me.taste;
  const add = () => { const n = name.trim(); if (!n) return; const p = newPerson(newId(), n); update((x) => ({ ...x, people: [...x.people, p], current: p.id })); setMine(n); setName(''); };
  const remove = async () => {
    if (!(await ask(`למחוק את ${me.name || 'המשתמש'}?`, 'יימחקו המסמכים, היומן, התשובות, התזכורות והרשימות של המשתמש הזה. המסלול יישאר.', 'למחוק', true))) return;
    const rest = s.people.filter((p) => p.id !== me.id);
    update((x) => ({ ...x, people: x.people.filter((p) => p.id !== me.id), current: rest[0].id }));
    filesOf(me).forEach(dropFile); setMine(rest[0].name); void planAll();
  };
  const passport = (k: string) => updateMe((p) => { const has = p.passports.includes(k), next = has ? p.passports.filter((x) => x !== k) : [...p.passports, k]; return next.length ? { ...p, passports: next } : p; });
  return (
    <Screen paint="x-village" title="מי נוסע" text="לכל אחד המסמכים, התזכורות והרשימות שלו" back>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{s.people.map((p) => <Chip key={p.id} title={p.name || 'בלי שם'} on={p.id === me.id} onPress={() => { update((x) => ({ ...x, current: p.id })); setMine(p.name); }} />)}</Wrap>
      <Card><Field label="השם שלי" value={mine} onChangeText={setMine} maxLength={40} onEndEditing={() => updateMe((p) => ({ ...p, name: mine.trim() }))} /><Button small soft title="לשמור שם" onPress={() => updateMe((p) => ({ ...p, name: mine.trim() }))} /></Card>
      <H2>איך לפנות אליי</H2><Card><Wrap><Chip title="את" on={me.address === 'f'} onPress={() => updateMe((p) => ({ ...p, address: 'f' }))} /><Chip title="אתה" on={me.address === 'm'} onPress={() => updateMe((p) => ({ ...p, address: 'm' }))} /></Wrap></Card>
      <H2>הדרכונים שלי</H2><Card><Check title="ישראלי" on={me.passports.includes('il')} onPress={() => passport('il')} /><Check title="אוסטרי" on={me.passports.includes('at')} onPress={() => passport('at')} /></Card>
      <H2>איך נוח לי לנסוע</H2>
      <Card>
        <T>מה חשוב יותר?</T><Wrap>{(['מחיר נמוך', 'איזון', 'זמן ונוחות'] as const).map((n, k) => <Chip key={n} title={n} on={(t.money ?? 1) === k} onPress={() => updateMe((p) => ({ ...p, taste: { ...p.taste, money: k as 0 | 1 | 2 } }))} />)}</Wrap>
        <T>כמה שעות ברצף?</T><Wrap>{(['עד 4', 'עד 8', 'עד 12', 'לא משנה לי'] as const).map((n, k) => <Chip key={n} title={n} on={t.leg === k} onPress={() => updateMe((p) => ({ ...p, taste: { ...p.taste, leg: k as 0 | 1 | 2 | 3 } }))} />)}</Wrap>
        <Check title="עדיף בלי מטוסים קטנים" on={t.smallPlanes === false} onPress={() => updateMe((p) => ({ ...p, taste: { ...p.taste, smallPlanes: t.smallPlanes === false } }))} />
        <T kind="small" color="soft">לפי זה נבחרת הדרך המומלצת בכל מעבר.</T>
      </Card>
      <H2>להוסיף מישהו</H2><Card><Field label="שם" value={name} onChangeText={setName} maxLength={40} onSubmitEditing={add} /><Button small title="להוסיף" disabled={!name.trim()} onPress={add} /></Card>
      {s.people.length > 1 ? <View style={{ paddingHorizontal: space.l }}><Button soft warn title={`למחוק את ${me.name || 'המשתמש'}`} onPress={remove} /></View> : null}
      <Note>{'\n'}המסלול, ההוצאות והאהובים משותפים לכולם בטלפון הזה.</Note>
    </Screen>
  );
}
