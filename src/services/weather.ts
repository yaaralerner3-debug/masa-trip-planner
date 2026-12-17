import { useEffect, useState } from 'react';
import type { Destination } from '../types';

/**
 * Monthly climate from measured data: Open-Meteo historical archive (ERA5 reanalysis, CC BY 4.0),
 * averaged over 2022–2024. No key needed. Cached per destination in localStorage.
 */
export interface MonthClimate { m: number; tmax: number; tmin: number; rainDays: number; rainMm: number }
export interface Climate { months: MonthClimate[]; years: string; source: string }

const KEY = 'trip-planner-climate-v1:';
const mem = new Map<string, Promise<Climate | null>>();

export function climate(d: Destination): Promise<Climate | null> {
  if (!mem.has(d.id)) {
    mem.set(d.id, (async () => {
      try { const c = localStorage.getItem(KEY + d.id); if (c) return JSON.parse(c) as Climate; } catch { /* ignore */ }
      const u = new URL('https://archive-api.open-meteo.com/v1/archive');
      Object.entries({ latitude: d.lat.toFixed(3), longitude: d.lng.toFixed(3), start_date: '2022-01-01', end_date: '2024-12-31',
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum', timezone: 'auto' }).forEach(([k, v]) => u.searchParams.set(k, v));
      try {
        const r = await fetch(u);
        if (!r.ok) return null;
        const j = await r.json() as { daily?: { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_sum: (number | null)[] } };
        if (!j.daily) return null;
        const acc = Array.from({ length: 12 }, () => ({ hi: 0, lo: 0, n: 0, wet: 0, mm: 0 }));
        j.daily.time.forEach((t, i) => {
          const a = acc[+t.slice(5, 7) - 1];
          const hi = j.daily!.temperature_2m_max[i], lo = j.daily!.temperature_2m_min[i], p = j.daily!.precipitation_sum[i] ?? 0;
          if (hi == null || lo == null) return;
          a.hi += hi; a.lo += lo; a.n++; a.mm += p; if (p >= 1) a.wet++;
        });
        const years = 3;
        const c: Climate = {
          months: acc.map((a, i) => ({ m: i + 1, tmax: Math.round(a.hi / (a.n || 1)), tmin: Math.round(a.lo / (a.n || 1)), rainDays: Math.round(a.wet / years), rainMm: Math.round(a.mm / years) })),
          years: '2022–2024', source: 'Open-Meteo (ERA5)',
        };
        try { localStorage.setItem(KEY + d.id, JSON.stringify(c)); } catch { /* quota */ }
        return c;
      } catch { return null; }
    })());
  }
  return mem.get(d.id)!;
}

export function useClimate(d: Destination | null, enabled = true) {
  const [c, setC] = useState<Climate | null>(null);
  useEffect(() => { setC(null); if (!d || !enabled) return; let on = true; climate(d).then((x) => on && setC(x)); return () => { on = false; }; }, [d, enabled]);
  return c;
}

/** One-word feel for a month, in Hebrew. */
export function feel(x: MonthClimate): string {
  const wet = x.rainDays >= 15 ? 'גשום מאוד' : x.rainDays >= 9 ? 'גשום' : x.rainDays >= 4 ? 'מעט גשם' : 'יבש';
  const t = x.tmax >= 32 ? 'חם מאוד' : x.tmax >= 26 ? 'חם' : x.tmax >= 19 ? 'נעים' : x.tmax >= 11 ? 'קריר' : 'קר';
  return `${t}, ${wet}`;
}
