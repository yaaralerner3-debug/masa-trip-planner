import { StyleSheet, View } from 'react-native';
import type { Place } from '@/engine/catalog';
import { span, today, weekday, shortDate, WEEKDAYS } from '@/engine/dates';
import { ago, bestWindow, roughDays, sky, warnings } from '@/engine/weather';
import { useWeather } from '@/state/weather';
import { space, useColors } from '@/theme';
import { Button, Card, LinkText, T } from './ui';

/** The coming days in a place. `short` is for the Today screen. */
export function Weather({ p, short }: { p: Place; short?: boolean }) {
  const c = useColors(), now = today(), { forecast: f, busy, failed, again } = useWeather(p), walk = p.kind === 'trek' || p.trails.length > 0;
  const days = f?.days.filter((d) => d.date >= now).slice(0, short ? 3 : 7) ?? [], rough = f ? roughDays(f, now) : [], good = f && walk ? bestWindow(f, now) : null;
  if (!days.length) return (
    <Card><T color="soft">{busy ? 'בודקת מה התחזית…' : failed ? 'לא הצלחתי להביא תחזית. צריך אינטרנט.' : 'אין תחזית שמורה.'}</T>{busy ? null : <Button small soft title="לנסות שוב" onPress={again} />}</Card>
  );
  return (
    <Card>
      {walk && rough.length ? <T kind="h3" color="warn">{`לשים לב: ${[...new Set(rough.flatMap(warnings))].join(', ')} ב${rough.map((d) => (d.date === now ? 'היום' : `יום ${weekday(d.date)}`)).slice(0, 3).join(', ')}`}</T> : null}
      {good ? <T color="good">{`הכי נוח ללכת: ${span(good.from, good.to)}`}</T> : null}
      <View>
        {days.map((d, i) => {
          const w = warnings(d);
          return (
            <View key={d.date} accessible accessibilityLabel={`${WEEKDAYS.includes(weekday(d.date)) ? `יום ${weekday(d.date)}` : ''} ${shortDate(d.date)}, ${sky(d.code)}, ${Math.round(d.min)} עד ${Math.round(d.max)} מעלות${w.length ? `, ${w.join(', ')}` : ''}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
              <View style={{ width: 58 }}><T kind="bodyBold">{d.date === now ? 'היום' : weekday(d.date)}</T></View>
              <View style={{ flex: 1 }}><T kind="small">{sky(d.code)}</T><T kind="tiny" color={w.length ? 'warn' : 'soft'}>{w.length ? w.join(', ') : d.rain >= 0.5 ? `${Math.round(d.rain)} מ״מ גשם${d.chance === null ? '' : `, סיכוי ${d.chance}%`}` : 'יבש'}</T></View>
              <T kind="bodyBold">{`${Math.round(d.max)}°`}</T><T color="soft">{`${Math.round(d.min)}°`}</T>
            </View>
          );
        })}
      </View>
      {walk && !short ? <T kind="small">בפסגות קר יותר והרוח חזקה יותר. התחזית לא מחליפה את המדריך המקומי.</T> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: space.s }}>
        <T kind="tiny" color="soft">{`${ago(f!.at, Date.now())}${failed ? '. אין חיבור כרגע' : ''}`}</T><LinkText title="Weather data by Open-Meteo.com" url="https://open-meteo.com/" />
      </View>
      {short ? null : <Button small soft title={busy ? 'בודקת…' : 'לעדכן תחזית'} disabled={busy} onPress={again} />}
    </Card>
  );
}
