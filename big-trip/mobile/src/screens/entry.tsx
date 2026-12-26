import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Check, H2, LinkText, Note, T } from '@/components/ui';
import { country } from '@/engine/catalog';
import { fullDate, today } from '@/engine/dates';
import { ENTRY_CHECKED, entries, entryLimit, general, stateOf, whenText, type Step } from '@/engine/entry';
import { allowed, planAll } from '@/state/notifications';
import { updateMe, useMe, useStore } from '@/state/store';
import { space } from '@/theme';

function Line({ s, now }: { s: Step; now: string }) {
  const at = stateOf(s, now);
  const toggle = () => updateMe((p) => { const entry = { ...p.entry }; if (entry[s.key]) delete entry[s.key]; else entry[s.key] = true; return { ...p, entry }; });
  return (
    <View style={{ gap: 2 }}>
      <Check title={s.name} text={s.text} on={s.done} onPress={toggle} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.l }}>{at === 'none' ? null : <T kind="small" color={at === 'late' || at === 'now' ? 'warn' : at === 'done' ? 'good' : 'soft'}>{whenText(s, now)}</T>}{s.url ? <LinkText title="לאתר הרשמי" url={s.url} /> : null}</View>
    </View>
  );
}

export function EntryScreen() {
  const r = useStore().route, me = useMe(), now = today(), list = entries(r, me), [rings, setRings] = useState<boolean | null>(null), [refused, setRefused] = useState(false);
  useEffect(() => { void allowed(false).then(setRings); }, []);
  const turnOn = async () => { const ok = await allowed(true); setRings(ok); setRefused(!ok); if (ok) void planAll(); };
  return (
    <Screen paint="x-home" title="ויזות וכניסה" text="מה לסדר בכל מדינה, ומתי" back>
      {!list.length ? <Card><T kind="h3">עוד אין מסלול</T><T>כשיהיו מדינות במסלול, תופיע כאן רשימה של כל מה שצריך לסדר כדי להיכנס.</T><Button title="לבנות לי מסלול" onPress={() => router.push('/build')} /></Card> : null}
      {list.length && !r.start ? <Card><T kind="h3" color="warn">חסר תאריך יציאה</T><T>ברגע שבוחרים תאריך, ליד כל דבר יופיע מתי לסדר אותו, והטלפון יזכיר.</T><Button small title="לבחור תאריך" onPress={() => router.navigate('/')} /></Card> : null}
      {list.length && rings === false ? <Card><T kind="h3">שהטלפון יזכיר?</T><T>התראה ביום שכדאי להתחיל, ועוד אחת ביום האחרון. גם בלי קליטה.</T><Button small title={refused ? 'לפתוח הגדרות' : 'להפעיל תזכורות'} onPress={refused ? () => void Linking.openSettings() : turnOn} />{refused ? <T kind="small" color="warn">ההתראות כבויות בהגדרות הטלפון.</T> : null}</Card> : null}
      {list.length ? <><H2>לפני הכול</H2><Card>{general(r, me).map((s) => <Line key={s.key} s={s} now={now} />)}</Card></> : null}
      {list.map((e) => (
        <View key={e.key}>
          <H2>{country(e.country)!.name}</H2>
          <Card>
            <T kind="small" color="soft">{`${e.from ? `נכנסים ב־${fullDate(e.from)}, ` : ''}עם הדרכון ה${e.passport === 'at' ? 'אוסטרי' : 'ישראלי'}`}</T>
            {e.blocked ? <T kind="bodyBold" color="warn">אין כניסה עם הדרכון הזה.</T> : <T color={e.tooLong ? 'warn' : 'ink'}>{entryLimit(e)}.</T>}
            {e.note ? <T kind="small">{e.note}</T> : null}
            {e.steps.map((s) => <Line key={s.key} s={s} now={now} />)}
            {!e.blocked && !e.steps.length ? <T color="good">אין מה להגיש מראש.</T> : null}
            {e.source ? <LinkText title={e.official ? 'המקור, אתר רשמי' : 'המקור. לוודא גם באתר הרשמי'} url={e.source} /> : null}
          </Card>
        </View>
      ))}
      {list.length ? <Note>{`נבדק ${ENTRY_CHECKED}. כללי כניסה משתנים, אז לפני שמזמינים בודקים שוב באתר הרשמי. כמה זמן מראש להתחיל זו המלצה שלנו.`}</Note> : null}
    </Screen>
  );
}
