import { places, type LatLon, type Place, type Sight } from './catalog';
import { distance } from './geo';

export type Near = { place: Place; sight?: Sight; at: LatLon; km: number };
/** What is around a point: attractions with an exact position, and the towns we know. Straight lines, and nothing leaves the phone. */
export function around(at: LatLon): { sights: Near[]; places: Near[] } {
  const by = (a: Near, b: Near) => a.km - b.km;
  return {
    sights: places.flatMap((p) => p.sights.filter((s) => s.at).map((s) => ({ place: p, sight: s, at: s.at!, km: distance(at, s.at!) }))).filter((x) => x.km < 60).sort(by).slice(0, 15),
    places: places.map((p) => ({ place: p, at: p.at, km: distance(at, p.at) })).sort(by).slice(0, 4),
  };
}
export const formatKm = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} מטר` : `${km < 10 ? Math.round(km * 10) / 10 : Math.round(km)} ק״מ`);
const NEEDS: [name: string, words: string][] = [['אוכל', 'restaurants'], ['קפה', 'cafe'], ['סופר', 'supermarket'], ['כספומט', 'atm'], ['בית מרקחת', 'pharmacy'], ['בית חולים', 'hospital'], ['תחבורה', 'bus station'], ['כביסה', 'laundry'], ['שירותים', 'public toilet'], ['בית חב"ד', 'Chabad house'], ['שגרירות ישראל', 'Israel embassy']];
/** Google Maps gets the point only when one of these is pressed. */
export const needsNear = ([la, lo]: LatLon) => NEEDS.map(([name, words]) => ({ name, url: `https://www.google.com/maps/search/${encodeURIComponent(words)}/@${la.toFixed(5)},${lo.toFixed(5)},15z` }));
