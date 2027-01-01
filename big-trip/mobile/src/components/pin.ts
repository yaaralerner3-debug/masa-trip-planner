import type { LatLon, Place } from '@/engine/catalog';
import type { SpotKind } from '@/engine/spots';

/** Anything that can stand on the map. */
export type Pin = {
  id: string; name: string; at: LatLon; text: string; /** Saved places can be anywhere, also where the app has no page. */ place?: Place; /** A number shown on the pin itself. */ badge?: string; /** The picture that stands for it. */ photo?: string;
  /** A hotel, a restaurant, a shop, an attraction or something saved, with the color and picture of its kind. */ kind?: SpotKind; tags?: string[]; link?: { title: string; url: string };
};
export const placePin = (p: Place): Pin & { place: Place } => ({ id: p.id, name: p.name, at: p.at, text: p.deep?.lead ?? p.about, place: p, photo: p.photos[0] });
