import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { DateField } from '@/components/date-field';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, H2, Note, Row, T, Wrap } from '@/components/ui';
import { country, place } from '@/engine/catalog';
import { shortDate, today } from '@/engine/dates';
import { convert, CURRENCY_NAMES, formatNumber, parseAmount, RATES, RATES_DATE, toShekels } from '@/engine/money';
import { stopOn, totalDays } from '@/engine/route';
import { CATEGORIES, categoryName, settle, shares, spending } from '@/engine/spending';
import { newId, update, useStore } from '@/state/store';
import { radius, space, useColors } from '@/theme';
import { ask, tell } from '@/utils/ask';

const LEVELS = ['בזול', 'באמצע', 'בנוחות'] as const;

function Bar({ name, value, of, note, over }: { name: string; value: number; of: number; note?: string; over?: boolean }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T kind="small">{name}</T><T kind="small" color={over ? 'warn' : 'soft'}>{`${formatNumber(Math.round(value))} ₪ ${note ?? ''}`}</T></View>
      <View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint, overflow: 'hidden' }}><View style={{ height: 10, backgroundColor: over ? c.warn : c.deep, width: `${Math.min(100, (value / of) * 100)}%` }} /></View>
    </View>
  );
}

export function Money() {
  const c = useColors(), s = useStore(), now = today(), here = stopOn(s.route, now) ?? s.route.stops[0];
  const land = here ? country(place(here.id)!.country) : undefined, mine = [...new Set(s.route.stops.map((x) => country(place(x.id)!.country)?.currency).filter((x): x is string => !!x))];
  const all = [...new Set(['ILS', ...mine, 'USD', 'EUR', ...Object.keys(RATES)])];
  const [cur, setCur] = useState(land?.currency ?? 'USD'), [amount, setAmount] = useState(''), [what, setWhat] = useState(''), [date, setDate] = useState(now), [cat, setCat] = useState<string>('food'), [split, setSplit] = useState(false), [limit, setLimit] = useState(s.budget ? String(s.budget) : '');
  const n = parseAmount(amount), sum = s.expenses.reduce((t, e) => t + toShekels(e.amount, e.currency), 0);
  const byCountry = new Map<string, number>();
  for (const x of s.route.stops) { const id = place(x.id)!.country; byCountry.set(id, (byCountry.get(id) ?? 0) + x.days); }
  const parts = [...byCountry].map(([id, d]) => ({ id, d, cost: country(id)?.info?.cost[s.level] })), guess = parts.reduce((t, x) => t + (x.cost ? convert(x.cost, 'USD', 'ILS') * x.d * 2 : 0), 0);
  const sp = spending(s.expenses, s.route, now), owe = settle(s.expenses, s.people.map((x) => x.id)), who = (id: string) => s.people.find((x) => x.id === id)?.name || s.names[id] || 'מטייל', days = totalDays(s.route);
  const plan = s.budget ? shares(s.budget, Object.fromEntries(byCountry), Object.fromEntries(parts.map((x) => [x.id, x.cost ?? 0]))) : {};
  const add = () => {
    if (!n) return tell('חסר סכום', 'לכתוב מספר, למשל 120.');
    update((x) => ({ ...x, expenses: [{ id: newId(), what: what.trim() || 'הוצאה', amount: n, currency: cur, date, by: x.current, cat, ...(split ? { split: true as const } : {}) }, ...x.expenses] }));
    setAmount(''); setWhat('');
  };
  return (
    <Screen paint="x-village" title="כסף" text="המרה, הוצאות ותקציב" back>
      <Card>
        <Field label={`סכום ב${CURRENCY_NAMES[cur] ?? cur}`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.s }}>{all.map((k) => <Chip key={k} title={CURRENCY_NAMES[k] ?? k} on={k === cur} onPress={() => setCur(k)} />)}</ScrollView>
        {n ? <View style={{ backgroundColor: c.tint, borderRadius: radius.m, padding: space.l }}><T kind="h2">{cur === 'ILS' ? `${formatNumber(convert(n, 'ILS', land?.currency ?? 'USD'), 2)} ${CURRENCY_NAMES[land?.currency ?? 'USD']}` : `${formatNumber(toShekels(n, cur), 2)} ₪`}</T></View> : null}
        <T kind="tiny" color="soft">שער מ־{RATES_DATE.split('-').reverse().join('.')}, שמור בטלפון. השער היום יכול להיות קצת אחר.</T>
        <Field label="על מה" value={what} onChangeText={setWhat} placeholder="אוכל, לינה, מונית" maxLength={80} />
        <Wrap>{CATEGORIES.map(([k, name]) => <Chip key={k} title={name} on={k === cat} onPress={() => setCat(k)} />)}</Wrap>
        {s.people.length === 2 ? <Wrap><Chip title="לחלוק חצי־חצי" on={split} onPress={() => setSplit(!split)} /></Wrap> : null}
        <DateField label="מתי" value={date} onChange={setDate} />
        <Button title="לרשום הוצאה" onPress={add} />
      </Card>
      <H2>כמה הוצאנו</H2>
      <Card>
        <T kind="title">{formatNumber(sum)} ₪</T>
        {s.budget ? <><View style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.tint, overflow: 'hidden' }}><View style={{ height: 10, backgroundColor: sum > s.budget ? c.warn : c.deep, width: `${Math.min(100, (sum / s.budget) * 100)}%` }} /></View><T color={sum > s.budget ? 'warn' : 'soft'}>{sum > s.budget ? `עברנו את התקציב ב־${formatNumber(sum - s.budget)} ₪` : `נשארו ${formatNumber(s.budget - sum)} ₪ מתוך ${formatNumber(s.budget)}`}</T></> : null}
        {s.expenses.map((e, i) => <Row key={e.id} first={!i} title={`${e.what}, ${formatNumber(toShekels(e.amount, e.currency))} ₪`} text={[`${formatNumber(e.amount, e.amount % 1 ? 2 : 0)} ${CURRENCY_NAMES[e.currency] ?? e.currency}`, shortDate(e.date), s.people.length > 1 || Object.keys(s.names).length > 1 ? s.people.find((p) => p.id === e.by)?.name || s.names[e.by] : ''].filter(Boolean).join(' · ')}
          right={<Button small soft warn title="למחוק" label={`למחוק: ${e.what}`} onPress={async () => { if (await ask('למחוק את ההוצאה?', e.what, 'למחוק', true)) update((x) => ({ ...x, expenses: x.expenses.filter((y) => y.id !== e.id) })); }} />} />)}
      </Card>
      {s.expenses.length ? (
        <>
          {owe ? <Card><T kind="h3">{who(owe.from)} צריך להחזיר ל{who(owe.to)} {formatNumber(owe.amount)} ₪</T><T kind="tiny" color="soft">לפי ההוצאות שסומנו "חצי־חצי" בטלפון.</T></Card> : null}
          <H2>לאן הלך הכסף</H2>
          <Card>
            {sp.byCategory.map(([k, v]) => <Bar key={k} name={categoryName(k)} value={v} of={sp.byCategory[0][1]} />)}
            <T kind="small" color="soft">ב־7 הימים האחרונים {formatNumber(Math.round(sp.week))} ₪ · החודש {formatNumber(Math.round(sp.month))} ₪</T>
            {sp.perDay !== null ? <T kind="small">בממוצע {formatNumber(sp.perDay)} ₪ ליום בטיול, בלי טיסות. בקצב הזה כל הטיול: כ־{formatNumber(Math.round(sp.forecast! / 100) * 100)} ₪.</T> : <T kind="small" color="soft">תחזית תופיע אחרי שלושה ימים של טיול.</T>}
          </Card>
          {Object.keys(sp.byCountry).length ? <><H2>לפי מדינה</H2><Card>{Object.entries(sp.byCountry).map(([id, v]) => <Bar key={id} name={country(id)?.name ?? id} value={v} of={plan[id] || Math.max(...Object.values(sp.byCountry))} note={plan[id] ? `מתוך ${formatNumber(plan[id])} ₪` : ''} over={!!plan[id] && v > plan[id]} />)}{Object.keys(plan).length ? <T kind="tiny" color="soft">התקציב מתחלק בין המדינות לפי מספר הימים והמחיר ליום.</T> : null}</Card></> : null}
        </>
      ) : null}
      {s.budget && days ? <Card><T kind="small">התקציב הוא כ־{formatNumber(Math.round(s.budget / days))} ₪ ליום, {formatNumber(Math.round((s.budget / days) * 7))} ₪ לשבוע ו־{formatNumber(Math.round((s.budget / days) * 30))} ₪ לחודש.</T></Card> : null}
      <H2>כמה כדאי לתכנן</H2>
      <Card>
        <View style={{ flexDirection: 'row', gap: space.s, flexWrap: 'wrap' }}>{LEVELS.map((t, k) => <Chip key={t} title={t} on={s.level === k} onPress={() => update((x) => ({ ...x, level: k as 0 | 1 | 2 }))} />)}</View>
        {guess ? <><T kind="h2">כ־{formatNumber(Math.round(guess / 100) * 100)} ₪ לשניים</T>{parts.map((x) => <View key={x.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T kind="small" color="soft">{country(x.id)?.name}, {x.d} ימים</T><T kind="small">{x.cost ? `${formatNumber(Math.round((convert(x.cost, 'USD', 'ILS') * x.d * 2) / 100) * 100)} ₪` : 'לא ידוע'}</T></View>)}<T kind="tiny" color="soft">הערכה לפי ממוצע ליום בכל מדינה, בלי טיסות.</T></> : <T color="soft">אחרי שיהיו מקומות במסלול תופיע כאן הערכה.</T>}
        <Field label="התקציב שלנו בשקלים" value={limit} onChangeText={setLimit} keyboardType="number-pad" placeholder="למשל 60,000" />
        <Button small soft title="לשמור תקציב" onPress={() => { const b = limit.trim() ? parseAmount(limit) : null; if (limit.trim() && !b) return tell('המספר לא ברור', 'לכתוב רק מספר, למשל 60000.'); update((x) => ({ ...x, budget: b })); tell(b ? 'התקציב נשמר' : 'התקציב נמחק'); }} />
      </Card>
      <Note>הסכומים מחושבים לפי השער השמור, ולכן זאת הערכה.</Note>
    </Screen>
  );
}
