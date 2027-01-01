import { useState } from 'react';
import { View } from 'react-native';
import { openPlace } from '@/components/cards';
import { PlacePicker } from '@/components/place-picker';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, H2, Note, Photo, Row, T, Wrap } from '@/components/ui';
import { around, formatKm, needsNear } from '@/engine/around';
import { SPOT_KINDS } from '@/components/spot-face';
import { closest, spotLink } from '@/engine/spots';
import { place, type LatLon } from '@/engine/catalog';
import { mapsLink } from '@/engine/ways';
import { whereAmI } from '@/state/location';
import { radius, space } from '@/theme';
import { openUrl } from '@/utils/open';

export function Around() {
  const [spot, setSpot] = useState<{ at: LatLon; name: string } | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [choose, setChoose] = useState(false);
  const locate = async () => {
    setBusy(true); setProblem('');
    const r = await whereAmI().catch(() => ({ ok: false as const, why: 'failed' as const }));
    setBusy(false);
    if (r.ok) setSpot({ at: r.at, name: 'המקום שלך עכשיו' });
    else setProblem(r.why === 'no' ? 'אין אישור למיקום. אפשר לאשר בהגדרות הטלפון, או לבחור מקום מהרשימה.' : 'הטלפון לא מצא את המיקום. אפשר לנסות שוב בחוץ, או לבחור מקום.');
  };
  if (choose) return <PlacePicker title="ליד איפה?" onPick={(id) => { const p = place(id)!; setSpot({ at: p.at, name: p.name }); setChoose(false); }} onClose={() => setChoose(false)} />;
  const near = spot && around(spot.at);
  return (
    <Screen paint="x-karst" title="מה יש סביבי" text={spot ? `ליד: ${spot.name}` : 'אטרקציות, לינה, אוכל וקניות לפי מרחק, גם בלי אינטרנט'} back>
      <Card>
        <Button title={busy ? 'מחפשת איפה אנחנו' : spot ? 'לעדכן לפי המיקום שלי' : 'לפי המיקום שלי'} disabled={busy} onPress={locate} /><Button soft title="לבחור מקום" onPress={() => setChoose(true)} />
        {problem ? <T color="warn">{problem}</T> : null}<T kind="small" color="soft">המיקום לא נשמר ולא נשלח לשום מקום.</T>
      </Card>
      {near && spot ? (
        <>
          <H2>אטרקציות קרובות</H2>
          <Card style={{ gap: 0 }}>{near.sights.length ? near.sights.map((x, i) => <Row key={`${x.place.id}/${x.sight!.id}`} first={!i} title={x.sight!.name} text={`${formatKm(x.km)} בקו ישר, ${x.place.name}${x.sight!.must ? ', לא לפספס' : ''}`} right={x.sight!.photo ? <Photo name={x.sight!.photo} style={{ width: 64, height: 64, borderRadius: radius.m }} /> : <View />} onPress={() => openUrl(mapsLink(x.place, x.sight))} />) : <T>אין אצלנו אטרקציה עם מיקום מדויק עד 60 ק״מ מכאן.</T>}</Card>
          {SPOT_KINDS.filter((k) => k.id !== 'sight' && k.id !== 'saved').map((k) => { const l = closest(spot.at, k.id); return l.length ? <View key={k.id}><H2>{k.name}</H2><Card style={{ gap: 0 }}>{l.map((x, i) => <Row key={x.id} first={!i} title={x.name} text={`${formatKm(x.km)} בקו ישר. ${x.text}`} onPress={() => openUrl(spotLink(x.name, x.at))} />)}</Card></View> : null; })}
          <H2>מקומות קרובים</H2>
          <Card style={{ gap: 0 }}>{near.places.map((x, i) => <Row key={x.place.id} first={!i} title={x.place.name} text={`${formatKm(x.km)} בקו ישר`} onPress={() => openPlace(x.place.id)} />)}</Card>
          <H2>לחפש כאן בגוגל מפות</H2>
          <Wrap style={{ paddingHorizontal: space.l, paddingBottom: space.l }}>{needsNear(spot.at).map((n) => <Chip key={n.name} title={n.name} onPress={() => openUrl(n.url)} />)}</Wrap>
          <Note>החיפוש בגוגל צריך אינטרנט, ורק אז הנקודה עוברת לגוגל. לאטרקציות שלנו יש מיקום מדויק רק לחלק, אז ייתכן שיש קרוב עוד דברים.</Note>
        </>
      ) : null}
    </Screen>
  );
}
