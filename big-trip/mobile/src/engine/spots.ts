import extra from '../data/spots.json';
import type { SavedSpot } from '../state/model';
import { places, place, type LatLon, type Place } from './catalog';
import { distance } from './geo';
import { stayLink, type StayDates } from './stays';

export type SpotKind = 'stay' | 'food' | 'shop' | 'sight' | 'saved';
/** One exact point near a place of ours. */
export type Spot = { id: string; kind: SpotKind; name: string; at: LatLon; text: string; place?: Place; photo?: string; tags?: string[]; link?: { title: string; url: string } };

/** Map apps find a name better together with its position. */
export const spotLink = (name: string, at: LatLon) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${at.join(',')}`)}`;
const types = extra.types as string[], list = extra.list as [string, number, string, string | number, number, number][];

/** Everything the app knows the exact position of. What has no known position stays on the page of its place, and never gets a guess. */
export const SPOTS: Spot[] = [
  ...places.flatMap((p): Spot[] => [
    ...p.sights.filter((x) => x.at).map((x): Spot => ({ id: `${p.id}/${x.id}`, kind: 'sight', name: x.name, at: x.at!, text: x.text ?? p.name, place: p, photo: x.photo, tags: x.tags })),
    ...p.stays.filter((x) => x.at).map((x): Spot => ({ id: `${p.id}/stay/${x.name}`, kind: 'stay', name: x.name, at: x.at!, place: p, link: { title: x.url.includes('booking.com') ? 'בוקינג' : 'למקור', url: x.url },
      text: [x.type, x.price ? `${x.price} ₪ ללילה לשניים, לדוגמה` : '', x.score ? `${x.score} מתוך 10` : '', x.area, x.text].filter(Boolean).join(' · ') })),
    ...p.food.filter((x) => x.at).map((x): Spot => ({ id: `${p.id}/food/${x.name}`, kind: 'food', name: x.name, at: x.at!, place: p, link: { title: 'למקור', url: x.url }, text: [x.note, x.text].filter(Boolean).join('. ') })),
  ]),
  ...list.map(([id, shop, name, type, lat, lon], i): Spot => ({ id: `x${i}`, kind: shop ? 'shop' : 'sight', name, at: [lat, lon], place: place(id), text: `${types[type as number]} ליד ${place(id)!.name}` })),
];
export const savedSpots = (l: SavedSpot[]): Spot[] => l.filter((x) => x.at).map((x) => ({ id: `s/${x.id}`, kind: 'saved', name: x.name, at: x.at!, place: x.place ? place(x.place) : undefined, text: [x.area, x.text].filter(Boolean).join('. ') || 'שמור אצלך' }));
/** The closest points of one kind, for standing in the street without internet. */
export const closest = (at: LatLon, kind: SpotKind, n = 5, within = 15) => SPOTS.filter((s) => s.kind === kind).map((s) => ({ ...s, km: distance(at, s.at) })).filter((s) => s.km <= within).sort((a, b) => a.km - b.km).slice(0, n);
/** The hotel page opens on the dates of the route. */
export const linkOf = (s: Pick<Spot, 'link'>, d: StayDates | null) => s.link && { ...s.link, url: stayLink(s.link.url, d) };
