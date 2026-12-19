// Map layers: real places from OpenStreetMap through the free Overpass API (no key, no payment).
// OSM is volunteer-made: it can be missing, partial or out of date, so every place links to the map to verify.
// Nothing here is invented. Layers without a trustworthy live source say so (see WARN_NOTE).

export type LayerId = 'hostel' | 'hotel' | 'reserve' | 'israeli' | 'chabad' | 'trek' | 'party' | 'embassy' | 'shop';

export interface LayerDef { id: LayerId; he: string; emoji: string; color: string; q: string[]; caveat?: string }

export const LAYERS: LayerDef[] = [
  { id: 'hostel', he: 'הוסטלים', emoji: '🛏️', color: '#2f9e6e', q: ['["tourism"="hostel"]'] },
  { id: 'hotel', he: 'מלונות ובתי הארחה', emoji: '🏨', color: '#3b82c4', q: ['["tourism"~"^(hotel|guest_house|motel)$"]'] },
  { id: 'reserve', he: 'שמורות טבע', emoji: '🌿', color: '#2f7d32', q: ['["leisure"="nature_reserve"]["name"]', '["boundary"="national_park"]["name"]'], caveat: 'שם ומיקום מ־OSM. דמי כניסה, שעות והיתרים בודקים באתר השמורה.' },
  { id: 'israeli', he: 'ישראלי', emoji: '🇮🇱', color: '#2563eb', q: ['["cuisine"~"israeli|jewish|falafel|hummus|shawarma"]', '["name:he"]["tourism"~"^(hostel|guest_house|hotel)$"]', '["name:he"]["amenity"~"^(restaurant|cafe|bar)$"]'], caveat: 'לפי תיוג ב־OSM (מטבח ישראלי או שם בעברית). חלקי מאוד, וזה לא אומר שהמקום מתאים לכם.' },
  { id: 'chabad', he: 'בתי חב"ד', emoji: '🕎', color: '#1d4ed8', q: ['["name"~"Chabad|חב\\"ד",i]', '["amenity"="place_of_worship"]["religion"="jewish"]'], caveat: 'המיפוי ב־OSM חלקי. אפשר שיש בית חב"ד שלא מופיע כאן, ולכן כדאי לבדוק גם באתר חב"ד.' },
  { id: 'trek', he: 'טרקים', emoji: '🥾', color: '#8a5a2b', q: ['["highway"="trailhead"]', '["tourism"~"^(alpine_hut|wilderness_hut)$"]'], caveat: 'נקודות פתיחה של מסלולים ובקתות. אין כאן דירוג קושי או בטיחות, ולכן בדקו לפני יציאה.' },
  { id: 'party', he: 'מסיבות ובילוי', emoji: '🪩', color: '#a21caf', q: ['["amenity"="nightclub"]'] },
  { id: 'embassy', he: 'שגרירויות', emoji: '🏛️', color: '#475569', q: ['["amenity"="embassy"]', '["office"="diplomatic"]'], caveat: 'כתובות ושעות פעילות משתנות. בדקו באתר השגרירות לפני שנוסעים.' },
  { id: 'shop', he: 'קניות', emoji: '🛍️', color: '#d97706', q: ['["shop"~"^(mall|department_store)$"]', '["amenity"="marketplace"]'] },
];
export const LAYER = Object.fromEntries(LAYERS.map((l) => [l.id, l])) as Record<LayerId, LayerDef>;

/** No verified live source for travel warnings: we say so and point to the official place to check. */
export const WARN_NOTE = 'אין לי מקור חי ומאומת לאזהרות מסע, ולכן לא מציגים אותן על המפה. בדקו באתר משרד החוץ או המל"ל לפני כל יעד.';

export interface MapPlace { id: string; layer: LayerId; name: string; lat: number; lng: number; phone?: string; website?: string; hours?: string; osm: string; israelEmbassy?: boolean }

// Public Overpass servers: if the first is busy or down we try the next one (all are free community servers).
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
export type BBox = { south: number; west: number; north: number; east: number };

export function buildLayerQuery(layers: LayerId[], b: BBox): string {
  const box = `${b.south.toFixed(5)},${b.west.toFixed(5)},${b.north.toFixed(5)},${b.east.toFixed(5)}`;
  const parts = layers.flatMap((l) => LAYER[l].q.map((f) => `nwr${f}(${box});`));
  return `[out:json][timeout:25];(${parts.join('')});out center tags 400;`;
}

interface OsmEl { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

export function classify(t: Record<string, string>): LayerId[] {
  const out: LayerId[] = [];
  const tour = t.tourism, am = t.amenity;
  if (tour === 'hostel') out.push('hostel');
  if (t.leisure === 'nature_reserve' || t.boundary === 'national_park') out.push('reserve');
  if (tour && /^(hotel|guest_house|motel)$/.test(tour)) out.push('hotel');
  const cu = t.cuisine ?? '';
  if (/israeli|jewish|falafel|hummus|shawarma/.test(cu) || (t['name:he'] && (/^(hostel|guest_house|hotel)$/.test(tour ?? '') || /^(restaurant|cafe|bar)$/.test(am ?? '')))) out.push('israeli');
  if (/chabad|חב"ד/i.test(t.name ?? '') || (am === 'place_of_worship' && t.religion === 'jewish')) out.push('chabad');
  if (t.highway === 'trailhead' || /^(alpine_hut|wilderness_hut)$/.test(tour ?? '')) out.push('trek');
  if (am === 'nightclub') out.push('party');
  if (am === 'embassy' || t.office === 'diplomatic') out.push('embassy');
  if (/^(mall|department_store)$/.test(t.shop ?? '') || am === 'marketplace') out.push('shop');
  return out;
}

export function parseLayers(json: { elements?: OsmEl[] }, wanted: LayerId[]): MapPlace[] {
  const out: MapPlace[] = [];
  for (const e of json.elements ?? []) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (lat == null || lng == null) continue;
    const name = t['name:he'] || t.name || t['name:en'] || t.operator;
    for (const layer of classify(t)) {
      if (!wanted.includes(layer)) continue;
      if (!name && layer !== 'trek') continue; // unnamed places are noise; trailheads may be unnamed
      out.push({
        id: `${e.type}/${e.id}/${layer}`, layer, name: name ?? 'נקודת התחלה של מסלול', lat, lng,
        phone: t.phone ?? t['contact:phone'], website: t.website ?? t['contact:website'], hours: t.opening_hours,
        osm: `https://www.openstreetmap.org/${e.type}/${e.id}`,
        israelEmbassy: layer === 'embassy' && /israel|ישראל/i.test(`${t.name ?? ''} ${t['name:he'] ?? ''} ${t.country ?? ''} ${t.target ?? ''}`),
      });
    }
  }
  return out;
}

export async function fetchLayers(layers: LayerId[], b: BBox, signal?: AbortSignal): Promise<MapPlace[]> {
  const body = 'data=' + encodeURIComponent(buildLayerQuery(layers, b));
  let last: unknown = new Error('failed');
  for (const url of ENDPOINTS) {
    try {
      const r = await fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal });
      if (!r.ok) { last = new Error(r.status === 429 || r.status === 504 ? 'busy' : 'http ' + r.status); continue; }
      return parseLayers(await r.json(), layers);
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') throw e;
      last = e;
    }
  }
  throw last;
}

/** Links to look a place up on booking and review sites. Plain search links: we do not copy their data or ratings. */
export function lookupLinks(p: { name: string; lat: number; lng: number; layer: LayerId }): { he: string; url: string }[] {
  const q = encodeURIComponent(p.name);
  const links = [{ he: 'ביקורות ב־Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${q}%20${p.lat},${p.lng}` }];
  if (p.layer === 'hostel' || p.layer === 'hotel') {
    links.push({ he: 'Booking', url: `https://www.booking.com/searchresults.html?ss=${q}` });
    links.push({ he: 'Agoda', url: `https://www.google.com/search?q=${q}%20site%3Aagoda.com` });
    if (p.layer === 'hostel') links.push({ he: 'Hostelworld', url: `https://www.google.com/search?q=${q}%20site%3Ahostelworld.com` });
  }
  return links;
}

export function distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
