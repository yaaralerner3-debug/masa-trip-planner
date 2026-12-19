import { useState } from 'react';
import type L from 'leaflet';
import type { AppState, Plan } from '../types';
import { MapView } from './MapView';
import { Globe, webglOk } from './Globe';
import { MapLayersPanel } from './MapLayersPanel';
import { DEST } from '../data';

const KEY = 'trip-planner-map-mode';
type Mode = '3d' | '2d';

/** 3D satellite globe by default, classic 2D map as a switch (and automatic fallback without WebGL). */
export function MapSwitch(props: { s: AppState; plan: Plan | null; onOpen: (id: string) => void; onLegLock: (key: string, mode: string, price: number) => void; focusLeg?: number | null; showAll?: boolean }) {
  const can3d = webglOk();
  const [mode, setMode] = useState<Mode>(() => { try { return (localStorage.getItem(KEY) as Mode) || '3d'; } catch { return '3d'; } });
  const set = (m: Mode) => { setMode(m); try { localStorage.setItem(KEY, m); } catch { /* private mode */ } };
  const show3d = can3d && mode === '3d';
  const first = props.plan?.stops[0] ? DEST[props.plan.stops[0].id] : null;
  const start: [number, number] | undefined = first ? [first.lat, first.lng] : undefined;
  const [lmap, setLmap] = useState<L.Map | null>(null);
  return (
    <div className="map-switch">
      <div className="seg small" role="radiogroup" aria-label="סוג מפה">
        <button type="button" role="radio" aria-checked={show3d} className={show3d ? 'on' : ''} disabled={!can3d} onClick={() => set('3d')}>🌍 לוויין תלת־ממד</button>
        <button type="button" role="radio" aria-checked={!show3d} className={!show3d ? 'on' : ''} onClick={() => set('2d')}>🗺️ מפה ושכבות</button>
      </div>
      {show3d ? <Globe s={props.s} plan={props.plan} onOpen={props.onOpen} onLegLock={props.onLegLock} /> : <div className="layer-wrap"><MapView {...props} onReady={setLmap} /><MapLayersPanel map={lmap} s={props.s} onOpen={props.onOpen} start={start} /></div>}
    </div>
  );
}
