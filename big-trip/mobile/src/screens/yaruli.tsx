import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, Note, T, Wrap } from '@/components/ui';
import { today } from '@/engine/dates';
import { answer } from '@/engine/yaruli';
import { useMe, useStore } from '@/state/store';
import { space } from '@/theme';

const ASK = ['מה הלאה?', 'מה יש סביבי?', 'מתי הכי כדאי לטוס?', 'לבנות לי מסלול', 'מה מתאים לי?', 'מה עושים היום?', 'לאן ממשיכים אחר כך?', 'איפה אוכלים?', 'איפה ישנים?', 'מה לארוז?', 'כמה כבר הוצאנו?', 'צריך ויזה?'];
const POSES = { hi: require('../../assets/yaruli/hi.webp'), think: require('../../assets/yaruli/think.webp'), point: require('../../assets/yaruli/point.webp') };

export function Yaruli() {
  const s = useStore(), me = useMe(), [text, setText] = useState(''), [asked, setAsked] = useState('');
  const a = asked ? answer(asked, s, today()) : null;
  const send = (q: string) => { if (q.trim()) { setAsked(q.trim()); setText(''); } };
  return (
    <Screen paint="x-home" title="יערולי" back>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.l, marginTop: -space.xxl }}>
        <Image source={a ? (a.known ? POSES.point : POSES.think) : POSES.hi} style={{ width: 120, height: 190 }} contentFit="contain" accessible={false} />
        <Card style={{ flex: 1, marginHorizontal: 0 }}>
          {asked ? <T kind="small" color="soft">{asked}</T> : null}
          <View accessibilityLiveRegion="polite"><T>{a ? a.text : `היי${me.name ? ` ${me.name}` : ''}! אני עונה מתוך כל מה ששמור בטלפון, גם בלי אינטרנט.`}</T></View>
          {a?.links.map((l) => <Button key={l.to} small soft title={l.title} onPress={() => router.push(l.to as Href)} />)}
        </Card>
      </View>
      <Card><Field label="מה לשאול?" value={text} onChangeText={setText} onSubmitEditing={() => send(text)} returnKeyType="send" placeholder="למשל: איפה אוכלים בהאנוי" /><Button title="לשאול" disabled={!text.trim()} onPress={() => send(text)} /></Card>
      <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{ASK.map((q) => <Chip key={q} title={q} onPress={() => send(q)} />)}</Wrap>
      <Note>שיחה חופשית עם יערולי, שצריכה אינטרנט, תתווסף בהמשך.</Note>
    </Screen>
  );
}
