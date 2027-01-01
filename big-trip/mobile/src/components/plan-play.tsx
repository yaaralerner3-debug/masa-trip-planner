import { useState } from 'react';
import { View } from 'react-native';
import { country, countries, FAR_REGIONS, place, REGIONS } from '@/engine/catalog';
import { addDays, countDays, shortDate } from '@/engine/dates';
import { blocks, canMove, canStep, dropLand, dropStop, earliest, landDays, missing, moveLand, putLand, putStop, stepStop, stopDays, type Who } from '@/engine/plan-edit';
import { canPlan, entryProblem, type Plan } from '@/engine/planner';
import { space, useColors } from '@/theme';
import { DateField } from './date-field';
import { Button, Card, Chip, RoundButton, T, Wrap } from './ui';

/** The suggested plan, open for changes: which country comes first, in what order, and how long in each place. */
export function PlanPlay({ x, who, start, far, onChange, onStart }: { x: Plan; who: Who; start: string | null; far: boolean; onChange: (n: Plan) => void; onStart: (d: string | null) => void }) {
  const c = useColors(), [adding, setAdding] = useState<string | null>(null), [lands, setLands] = useState(false), l = blocks(x);
  const day = (n: number) => (start ? shortDate(addDays(start, n)) : `יום ${n + 1}`);
  return (
    <>
      <Card><T kind="h3">יוצאים</T><DateField label="תאריך יציאה" value={start} onChange={onStart} /><T kind="small" color="soft">העונה בכל מקום, הדרכים והמחיר מתעדכנים אחרי כל שינוי.</T></Card>
      {l.map((b, k) => {
        const name = country(b.country)!.name, first = earliest(x, k), at = x.stops.indexOf(b.stops[0]), more = adding === `${b.country}${k}` ? missing(x, b.country, who) : [], off = b.stops.filter((s) => s.season === 'bad').length;
        return (
          <Card key={`${b.country}${k}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
              <View style={{ flex: 1 }}><T kind="h2">{`${k + 1}. ${name}`}</T><T kind="small" color={off ? 'warn' : 'soft'}>{`${day(b.stops[0].from)}, ${countDays(b.days)}${off ? `, ${off === b.stops.length ? 'לא בעונה' : 'חלק לא בעונה'}` : ''}`}</T></View>
              <RoundButton icon="up" label={`${name} מוקדם יותר`} disabled={!canMove(x, k, k - 1)} onPress={() => onChange(moveLand(x, k, k - 1, who))} />
              <RoundButton icon="down" label={`${name} מאוחר יותר`} disabled={!canMove(x, k, k + 1)} onPress={() => onChange(moveLand(x, k, k + 1, who))} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
              <RoundButton icon="minus" label={`יום פחות ב${name}`} disabled={!b.stops.some((s) => !s.fixed && s.days > 1)} onPress={() => onChange(landDays(x, k, -1, who))} /><T kind="bodyBold" center style={{ minWidth: 74 }}>{countDays(b.days)}</T><RoundButton icon="plus" label={`יום יותר ב${name}`} disabled={b.stops.every((s) => s.fixed)} onPress={() => onChange(landDays(x, k, 1, who))} />
            </View>
            <Wrap>{first < k ? <Chip title={first ? 'הכי מוקדם שאפשר' : 'להתחיל מכאן'} label={`להתחיל מ${name}`} onPress={() => onChange(moveLand(x, k, first, who))} /> : null}<Chip title="להוסיף מקום" label={`להוסיף מקום ב${name}`} on={adding === `${b.country}${k}`} onPress={() => setAdding(adding === `${b.country}${k}` ? null : `${b.country}${k}`)} />{b.fixed || l.length < 2 ? null : <Chip title="להוציא מדינה" label={`להוציא את ${name}`} onPress={() => onChange(dropLand(x, k, who))} />}</Wrap>
            {adding === `${b.country}${k}` ? more.length ? <Wrap>{more.slice(0, 14).map((p) => <Chip key={p.id} title={`+ ${p.name}`} label={`להוסיף את ${p.name}`} onPress={() => onChange(putStop(x, p.id, who))} />)}</Wrap> : <T kind="small" color="soft">כל המקומות שלנו כאן כבר במסלול.</T> : null}
            {b.stops.map((s, i) => { const p = place(s.id)!, n = at + i; return (
              <View key={s.id} style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: space.s, gap: space.s }}>
                <View><T kind="bodyBold">{p.name}</T><T kind="small" color={s.season === 'bad' ? 'warn' : 'soft'}>{`${day(s.from)}${s.season === 'bad' ? ', לא בעונה' : s.season === 'good' ? ', בעונה הכי טובה' : ''}${s.fixed ? `, ${s.fixed}` : ''}`}</T></View>
                {s.fixed ? null : <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                  <RoundButton size={38} icon="minus" label={`יום פחות ב${p.name}`} disabled={s.days < 2} onPress={() => onChange(stopDays(x, s.id, -1, who))} /><T center style={{ minWidth: 62 }}>{countDays(s.days)}</T><RoundButton size={38} icon="plus" label={`יום יותר ב${p.name}`} disabled={s.days > 89} onPress={() => onChange(stopDays(x, s.id, 1, who))} />
                  <View style={{ flex: 1 }} />
                  <RoundButton size={38} icon="up" label={`${p.name} מוקדם יותר`} disabled={!canStep(x, n, -1)} onPress={() => onChange(stepStop(x, n, -1, who))} /><RoundButton size={38} icon="down" label={`${p.name} מאוחר יותר`} disabled={!canStep(x, n, 1)} onPress={() => onChange(stepStop(x, n, 1, who))} /><RoundButton size={38} icon="trash" label={`להוציא את ${p.name}`} disabled={x.stops.length < 2} onPress={() => onChange(dropStop(x, s.id, who))} />
                </View>}
              </View>); })}
          </Card>
        );
      })}
      <Card><T kind="h3">עוד מדינה</T><Button small soft title={lands ? 'לסגור' : 'להוסיף מדינה'} onPress={() => setLands(!lands)} />
        {lands ? REGIONS.filter(([id]) => far || !FAR_REGIONS.has(id)).map(([id, name]) => [id, name, countries.filter((q) => q.region === id && canPlan(q.id) && !x.countries.includes(q.id))] as const).filter(([, , q]) => q.length).map(([id, name, q]) => <View key={id} style={{ gap: space.s }}><T kind="bodyBold">{name}</T><Wrap>{q.map((z) => <Chip key={z.id} title={`+ ${z.name}${entryProblem(z) ? ' (בעיה בכניסה)' : ''}`} label={`להוסיף את ${z.name}`} onPress={() => { onChange(putLand(x, z.id, who, far)); setLands(false); }} />)}</Wrap></View>) : null}
        <T kind="small" color="soft">מדינה חדשה נכנסת בסוף, ומזיזים אותה עם החצים.</T></Card>
    </>
  );
}
