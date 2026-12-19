// "מה יש סביבי": real places from OpenStreetMap via the free Overpass API.
// No key, no payment. Data is whatever OSM volunteers mapped: it can be missing or out of date,
// so every result links to the map to check before going.

export type NearCat = 'sleep' | 'food' | 'cafe' | 'atm' | 'exchange' | 'laundry' | 'pharmacy' | 'medical' | 'market' | 'bus';

export const NEAR_CATS: { id: NearCat; he: string; emoji: string; q: string[] }[] = [
  { id: 'sleep', he: 'לינה', emoji: '🛏️', q: ['["tourism"~"^(hostel|guest_house|hotel|motel)$"]'] },
  { id: 'food', he: 'אוכל', emoji: '🍜', q: ['["amenity"~"^(restaurant|fast_food|food_court)$"]'] },
  { id: 'cafe', he: 'בתי קפה', emoji: '☕', q: ['["amenity"="cafe"]'] },
  { id: 'atm', he: 'כספומטים', emoji: '🏧', q: ['["amenity"="atm"]', '["amenity"="bank"]["atm"="yes"]'] },
  { id: 'exchange', he: 'המרת כסף', emoji: '💱', q: ['["amenity"="bureau_de_change"]'] },
  { id: 'laundry', he: 'מכבסות', emoji: '🧺', q: ['["shop"~"^(laundry|dry_cleaning)$"]'] },
  { id: 'pharmacy', he: 'בתי מרקחת', emoji: '💊', q: ['["amenity"="pharmacy"]'] },
  { id: 'medical', he: 'בית חולים / מרפאה', emoji: '🏥', q: ['["amenity"~"^(hospital|clinic|doctors)$"]'] },
  { id: 'market', he: 'סופר ומכולת', emoji: '🛒', q: ['["shop"~"^(supermarket|convenience)$"]'] },
  { id: 'bus', he: 'תחנות אוטובוס ורכבת', emoji: '🚌', q: ['["amenity"="bus_station"]', '["railway"="station"]', '["amenity"="ferry_terminal"]'] },
];
export const NEAR_CAT = Object.fromEntries(NEAR_CATS.map((c) => [c.id, c])) as Record<NearCat, (typeof NEAR_CATS)[number]>;

export interface NearPlace {
  id: string; cat: NearCat; name: string; nameEn?: string; lat: number; lng: number; km: number;
  hours?: string; phone?: string; website?: string; cuisine?: string; osm: string;
}

const ENDPOINT = 'https://overpass-api.de/api/interpreter';

export function buildQuery(cats: NearCat[], lat: number, lng: number, radiusKm: number): string {
  const r = Math.round(radiusKm * 1000);
  const parts = cats.flatMap((c) => NEAR_CAT[c].q.map((f) => `nwr${f}(around:${r},${lat.toFixed(5)},${lng.toFixed(5)});`));
  return `[out:json][timeout:25];(${parts.join('')});out center tags 300;`;
}

function dist(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function catOf(t: Record<string, string>): NearCat | null {
  const a = t.amenity, s = t.shop, tr = t.tourism;
  if (tr && /^(hostel|guest_house|hotel|motel)$/.test(tr)) return 'sleep';
  if (a === 'cafe') return 'cafe';
  if (a && /^(restaurant|fast_food|food_court)$/.test(a)) return 'food';
  if (a === 'atm' || (a === 'bank' && t.atm === 'yes')) return 'atm';
  if (a === 'bureau_de_change') return 'exchange';
  if (s && /^(laundry|dry_cleaning)$/.test(s)) return 'laundry';
  if (a === 'pharmacy') return 'pharmacy';
  if (a && /^(hospital|clinic|doctors)$/.test(a)) return 'medical';
  if (s && /^(supermarket|convenience)$/.test(s)) return 'market';
  if (a === 'bus_station' || t.railway === 'station' || a === 'ferry_terminal') return 'bus';
  return null;
}

interface OsmEl { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

export function parse(json: { elements?: OsmEl[] }, from: { lat: number; lng: number }): NearPlace[] {
  const out: NearPlace[] = [];
  for (const e of json.elements ?? []) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    const cat = catOf(t);
    if (lat == null || lng == null || !cat) continue;
    const name = t['name:he'] || t['name:en'] || t.name || t.brand || t.operator || '';
    out.push({
      id: `${e.type}/${e.id}`, cat, lat, lng, km: dist(from, { lat, lng }),
      name: name || NEAR_CAT[cat].he + ' (ללא שם במפה)',
      nameEn: t.name && t.name !== name ? t.name : undefined,
      hours: t.opening_hours, phone: t.phone || t['contact:phone'], website: t.website || t['contact:website'],
      cuisine: t.cuisine?.replace(/;/g, ', ').replace(/_/g, ' '),
      osm: `https://www.openstreetmap.org/${e.type}/${e.id}`,
    });
  }
  return out.sort((a, b) => a.km - b.km);
}

const cache = new Map<string, NearPlace[]>();

export async function fetchNearby(cats: NearCat[], lat: number, lng: number, radiusKm: number, signal?: AbortSignal): Promise<NearPlace[]> {
  const key = `${cats.slice().sort().join(',')}|${lat.toFixed(3)},${lng.toFixed(3)}|${radiusKm}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const res = await fetch(ENDPOINT, { method: 'POST', body: 'data=' + encodeURIComponent(buildQuery(cats, lat, lng, radiusKm)), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal });
  if (res.status === 429 || res.status === 504) throw new Error('busy');
  if (!res.ok) throw new Error('http ' + res.status);
  const list = parse(await res.json(), { lat, lng });
  cache.set(key, list);
  return list;
}

export const directions = (p: { lat: number; lng: number }) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
export const fmtKm = (k: number) => (k < 1 ? `${Math.round(k * 1000 / 10) * 10} מ׳` : `${k.toFixed(1)} ק״מ`);
