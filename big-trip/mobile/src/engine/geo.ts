import type { LatLon } from './catalog';

/** Straight line in kilometres. */
export function distance(p: LatLon, q: LatLon): number {
  const r = Math.PI / 180;
  const h = Math.sin(((q[0] - p[0]) * r) / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin(((q[1] - p[1]) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** A marked estimate: 45 km/h on a road 1.35 times the straight line. */
export function roadEstimate(p: LatLon, q: LatLon) {
  const km = distance(p, q) * 1.35;
  return { min: Math.max(10, (km / 45) * 60), km };
}
