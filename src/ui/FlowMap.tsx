import { useMemo, useState } from 'react';
import type { Plan } from '../types';
import { DEST, flagEmoji } from '../data';
import outlines from '../data/outlines.json';
import { journey, numbered, type StopRow } from '../engine/itinerary';
import { hours, money } from '../engine/geo';
import { MODE_HE } from '../engine/transport';
import type { Leg, LegOption } from '../types';

const OUT = outlines as unknown as Record<string, number[][][]>;
const MODE_EMOJI: Record<string, string> = { bus: '🚌', train: '🚆', boat: '⛴️', jeep: '🚙', flight: '✈️', longhaul: '✈️' };
const W = 360;

/** "המסלול במדינה": pick a country of the trip and get a flow map: outline, stops with nights, legs with mode and hours, day by day energy. */
export function FlowMap({ plan, onOpen }: { plan: Plan; onOpen: (id: string) => void }) {
  const rows = useMemo(() => numbered(journey(plan)).rows, [plan]);
  const countries = useMemo(() => [...new Set(rows.map((r) => DEST[r.stop]?.country).filter(Boolean))] as string[], [rows]);
  const [pick, setPick] = useState<string | null>(null);
  const cid = pick && countries.includes(pick) ? pick : countries[0];
  if (!cid) return null;
  return (
    <section className="cflow" aria-label="המסלול לפי מדינה על המפה">
      <h2>המסלול על המפה</h2>
      <div className="cf-chips" role="tablist" aria-label="בחירת מדינה">
        {countries.map((c) => <button key={c} type="button" role="tab" aria-selected={c === cid} className={c === cid ? 'on' : ''} onClick={() => setPick(c)}>{flagEmoji(c)} {DEST[c]?.he}</button>)}
      </div>
      <Flow key={cid} cid={cid} rows={rows.filter((r) => DEST[r.stop]?.country === cid)} season={Object.fromEntries(plan.stops.map((s) => [s.id, s.season]))} onOpen={onOpen} />
    </section>
  );
}

const SEASON_HE = { best: 'עונה מצוינת', ok: 'עונה סבירה', bad: 'לא עונה' } as const;

function Flow({ cid, rows, season, onOpen }: { cid: string; rows: StopRow[]; season: Record<string, 'best' | 'ok' | 'bad'>; onOpen: (id: string) => void }) {
  const g = useMemo(() => {
    const pts = rows.map((r) => ({ r, lat: DEST[r.stop].lat, lng: DEST[r.stop].lng }));
    const lats = pts.map((p) => p.lat), lngs = pts.map((p) => p.lng);
    const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2, kx = Math.cos((lat0 * Math.PI) / 180);
    let minX = Math.min(...lngs) * kx, maxX = Math.max(...lngs) * kx, minY = Math.min(...lats), maxY = Math.max(...lats);
    const padX = Math.max((maxX - minX) * 0.35, 0.9), padY = Math.max((maxY - minY) * 0.18, 0.9);
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;
    const sx = maxX - minX, sy = maxY - minY;
    const H = Math.round(Math.min(560, Math.max(320, (W * sy) / sx)));
    const k = Math.min(W / sx, H / sy);
    const ox = (W - sx * k) / 2, oy = (H - sy * k) / 2;
    const X = (lng: number) => ox + (lng * kx - minX) * k, Y = (lat: number) => oy + (maxY - lat) * k;
    // outlines that touch the view (the chosen country first, neighbours faint)
    const inView = (ring: number[][]) => ring.some(([x, y]) => X(x) > -40 && X(x) < W + 40 && Y(y) > -40 && Y(y) < H + 40);
    const path = (ring: number[][]) => 'M' + ring.map(([x, y]) => `${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('L') + 'Z';
    const land = Object.entries(OUT).flatMap(([id, rings]) => rings.filter(inView).map((r) => ({ id, d: path(r) })));
    const P = pts.map((p) => ({ ...p, x: X(p.lng), y: Y(p.lat) }));
    // labels: stay inside the map, avoid stacking on the same side
    const used: { side: number; y: number }[] = [];
    const lab = P.map((p) => {
      const side = p.x > W * 0.55 ? -1 : 1; let y = p.y;
      for (let tries = 0; tries < 8 && used.some((u) => u.side === side && Math.abs(u.y - y) < 32); tries++) y += 32;
      used.push({ side, y }); return { side, y };
    });
    return { H, P, land, lab };
  }, [rows]);

  const nights = rows.reduce((a, r) => a + r.nights, 0);
  const total = rows.reduce((a, r) => a + (r.legIn && r.legIn.from !== 'home' && DEST[r.legIn.from]?.country === cid ? r.legIn.chosen.hours : 0), 0);
  const hasOutline = !!OUT[cid];
  return (
    <div className="cf-card">
      <p className="cf-sub">{DEST[cid].he}: {rows.length} {rows.length === 1 ? 'תחנה' : 'תחנות'} · {nights} לילות{total ? ` · ${hours(total)} נסיעות בין התחנות` : ''}</p>
      <svg viewBox={`0 0 ${W} ${g.H}`} role="img" aria-label={`מפת המסלול ב${DEST[cid].he}`} className="cf-svg" direction="ltr">
        <rect width={W} height={g.H} fill="#CFE5E8" />
        {g.land.map((l, i) => <path key={i} d={l.d} fill={l.id === cid ? '#F6F1E7' : '#E3EBDD'} stroke="#fff" strokeWidth={l.id === cid ? 1.6 : 1} />)}
        {g.P.map((p, i) => {
          const q = g.P[i - 1]; if (!q) return null;
          const dx = p.x - q.x, dy = p.y - q.y, mx = (p.x + q.x) / 2 - dy * 0.12, my = (p.y + q.y) / 2 + dx * 0.12;
          const leg = Math.hypot(dx, dy) > 78 ? p.r.legIn : undefined; const lx = 0.25 * q.x + 0.5 * mx + 0.25 * p.x, ly = 0.25 * q.y + 0.5 * my + 0.25 * p.y;
          return (
            <g key={'l' + i}>
              <path d={`M${q.x} ${q.y}Q${mx} ${my} ${p.x} ${p.y}`} fill="none" stroke="#C0603A" strokeWidth="2.4" strokeDasharray="7 6" strokeLinecap="round" />
              {leg && <g transform={`translate(${lx} ${ly})`}><rect x="-27" y="-11" width="54" height="22" rx="11" fill="#fff" stroke="#C0603A" strokeWidth="1" /><text textAnchor="middle" y="4.5" fontSize="11" fontFamily="Assistant, sans-serif" fontWeight="700" fill="#263427">{MODE_EMOJI[leg.chosen.mode] ?? ''} {hours(leg.chosen.hours)}</text></g>}
            </g>
          );
        })}
        {g.P.map((p, i) => {
          const { side, y } = g.lab[i];
          return (
            <g key={p.r.stop} className="cf-pin" onClick={() => onOpen(p.r.stop)} tabIndex={0} role="button" aria-label={DEST[p.r.stop].he} onKeyDown={(e) => e.key === 'Enter' && onOpen(p.r.stop)}>
              <circle cx={p.x} cy={p.y} r="11" fill="#C0603A" stroke="#fff" strokeWidth="2.5" />
              <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" fontFamily="Fredoka, sans-serif">{i + 1}</text>
              <text x={p.x + side * 17} y={y + 1} textAnchor={side === 1 ? 'start' : 'end'} fontSize="14" fontWeight="700" fontFamily="Fredoka, Assistant, sans-serif" fill="#263427" stroke="#F6F1E7" strokeWidth="3.5" paintOrder="stroke">{DEST[p.r.stop].he}</text>
              <text x={p.x + side * 17} y={y + 15} textAnchor={side === 1 ? 'start' : 'end'} fontSize="11.5" fontFamily="Assistant, sans-serif" fill="#4E6A50" stroke="#F6F1E7" strokeWidth="3" paintOrder="stroke">{p.r.nights} {p.r.nights === 1 ? 'לילה' : 'לילות'}</text>
            </g>
          );
        })}
      </svg>
      {(DEST[cid].visaIL || DEST[cid].currency || DEST[cid].languages) && (
        <dl className="cf-facts">
          {DEST[cid].visaIL && <div><dt>כניסה בדרכון ישראלי</dt><dd>{DEST[cid].visaIL}</dd></div>}
          {DEST[cid].currency && <div><dt>מטבע</dt><dd>{DEST[cid].currency}</dd></div>}
          {DEST[cid].languages && <div><dt>שפות</dt><dd>{DEST[cid].languages}</dd></div>}
        </dl>
      )}
      <ol className="cf-trip">
        {rows.map((r, i) => (
          <li key={r.stop}>
            {r.legIn && <LegCard leg={r.legIn} cid={cid} />}
            <button type="button" className="cf-stop" onClick={() => onOpen(r.stop)}>
              <span className="cf-num">{i + 1}</span><b>{DEST[r.stop].he}</b><small>{r.nights} {r.nights === 1 ? 'לילה' : 'לילות'}</small>{season[r.stop] && <em className={`cf-season s-${season[r.stop]}`}>{SEASON_HE[season[r.stop]]}</em>}
            </button>
          </li>
        ))}
      </ol>
      {!hasOutline && <p className="fine">אין לי קו מתאר למדינה הזו, ולכן מוצגות התחנות בלבד.</p>}
      <p className="fine">הקווים בין התחנות ישרים לצורך המחשה ולא מראים את הכביש או המסילה. משכי הנסיעה, המחירים והלילות הם הערכה של המנוע, לא נתון מאומת. מחיר וזמינות אמיתיים רואים רק באתר ההזמנה. קווי המתאר: Natural Earth (נחלת הכלל).</p>
    </div>
  );
}

/** Countries where the Grab app operates (to my knowledge: check the app for your city). */
const GRAB = new Set(['singapore', 'malaysia', 'indonesia', 'thailand', 'vietnam', 'philippines', 'cambodia', 'myanmar']);
/** Sleeper buses are common on long routes in these countries. Availability and price still need checking on the booking site. */
const SLEEPER = new Set(['vietnam', 'laos', 'cambodia', 'thailand']);

function LegCard({ leg, cid }: { leg: Leg; cid: string }) {
  const from = leg.from === 'home' ? 'הבית' : DEST[leg.from]?.he ?? leg.from;
  const opts: LegOption[] = [leg.chosen, ...leg.alternatives.filter((o) => !(o.mode === leg.chosen.mode && o.operators.join() === leg.chosen.operators.join()))];
  const bus = opts.find((o) => o.mode === 'bus'), fl = opts.find((o) => o.mode === 'flight');
  const sleeper = bus && bus.hours >= 6 && SLEEPER.has(DEST[leg.to]?.country ?? '') && !/שינה|לילה/.test(bus.note ?? '') ? bus : null;
  const worth = bus && fl && fl.hours <= bus.hours - 5 ? `שווה לשקול: הטיסה חוסכת בערך ${Math.round(bus.hours - fl.hours)} שעות, תמורת ${money(Math.max(0, fl.price - bus.price))} יותר (הערכה).` : '';
  const grab = GRAB.has(cid) && leg.from !== 'home';
  return (
    <details className="cf-leg" open={false}>
      <summary><span className="cf-leg-ic">{MODE_EMOJI[leg.chosen.mode] ?? ''}</span><span>מ{from}: {MODE_HE[leg.chosen.mode]} · {hours(leg.chosen.hours)} · {money(leg.chosen.price)}</span><i aria-hidden>▾</i></summary>
      <ul>
        {opts.map((o, i) => (
          <li key={o.mode + i}>
            <span aria-hidden>{MODE_EMOJI[o.mode] ?? ''}</span>
            <span><b>{MODE_HE[o.mode]}</b> · {hours(o.hours)} · {money(o.price)}{i === 0 ? ' · ההצעה של המנוע' : ''}
              {o.operators.length > 0 && <small>{o.operators.join(', ')}</small>}
              {o.note && <small>{o.note}</small>}</span>
            <a href={o.bookUrl} target="_blank" rel="noreferrer">{o.mode === 'flight' || o.mode === 'longhaul' ? 'טיסות' : 'להזמנה'} ↗</a>
          </li>
        ))}
        {sleeper && <li><span aria-hidden>🛏️🚌</span><span><b>אוטובוס שינה</b> · בערך {hours(sleeper.hours)}<small>בקווים ארוכים כאן יש לרוב אוטובוסי שינה עם מיטות. המחיר והזמינות לא ידועים לי, בדקו באתר.</small></span><a href={sleeper.bookUrl} target="_blank" rel="noreferrer">לבדיקה ↗</a></li>}
        {grab && <li><span aria-hidden>🚕</span><span><b>Grab</b> · הסעה בעיר<small>לתחנה או לשדה. לא בטוח שנסיעה בין־עירונית זמינה באפליקציה, בדקו שם.</small></span><a href="https://www.grab.com/" target="_blank" rel="noreferrer">Grab ↗</a></li>}
        <li className="cf-all"><a href={`https://www.rome2rio.com/map/${encodeURIComponent((leg.from === 'home' ? 'Tel Aviv' : DEST[leg.from]?.en ?? '').replace(/ /g, '-'))}/${encodeURIComponent((DEST[leg.to]?.en ?? '').replace(/ /g, '-'))}`} target="_blank" rel="noreferrer">כל האפשרויות ב־Rome2rio ↗</a></li>
      </ul>
      {worth && <p className="cf-worth">{worth}</p>}
    </details>
  );
}
