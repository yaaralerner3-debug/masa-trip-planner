import { useEffect, useState } from 'react';
import type { Place } from '../engine/catalog';
import { forecastUrl, FRESH, readForecast, readSaved, type Forecast } from '../engine/weather';
import { storage } from './storage';

const key = (id: string) => `weather:${id}`;
const asking = new Map<string, Promise<Forecast | null>>();
async function ask(p: Place): Promise<Forecast | null> {
  const stop = new AbortController(), wait = setTimeout(() => stop.abort(), 12000);
  try {
    const r = await fetch(forecastUrl(p.at), { signal: stop.signal });
    const f = r.ok ? readForecast(await r.json(), Date.now()) : null;
    if (f) storage.set(key(p.id), JSON.stringify(f));
    return f;
  } catch { return null; } finally { clearTimeout(wait); asking.delete(p.id); }
}
/** The last saved forecast at once, then a newer one when there is reception. */
export function useWeather(p: Place): { forecast: Forecast | null; busy: boolean; failed: boolean; again: () => void } {
  const [forecast, set] = useState(() => readSaved(storage.get(key(p.id)))), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    const saved = readSaved(storage.get(key(p.id)));
    set(saved); setFailed(false);
    if (!turn && saved && Date.now() - saved.at < FRESH) return;
    setBusy(true);
    if (!asking.has(p.id)) asking.set(p.id, ask(p));
    void asking.get(p.id)!.then((f) => { if (!on) return; if (f) set(f); setFailed(!f); setBusy(false); });
    return () => { on = false; };
  }, [p, turn]);
  return { forecast, busy, failed, again: () => setTurn((n) => n + 1) };
}
