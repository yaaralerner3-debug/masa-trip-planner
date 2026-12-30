import type { LatLon, Place } from '@/engine/catalog';

/** Anything that can stand on the map. */
export type Pin = { id: string; name: string; at: LatLon; text: string; place: Place; /** A number shown on the pin itself. */ badge?: string; /** The picture that stands for it. */ photo?: string };
export const placePin = (p: Place): Pin => ({ id: p.id, name: p.name, at: p.at, text: p.deep?.lead ?? p.about, place: p, photo: p.photos[0] });
