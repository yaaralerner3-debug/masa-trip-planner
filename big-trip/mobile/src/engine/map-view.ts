import type { LatLon } from './catalog';

/** The corner of what is seen, in map units, and pixels per unit. */
export type View = { x: number; y: number; k: number };
export type Size = { w: number; h: number };
const MIN = 2, MAX = 9000;
/** From here in a city fills the screen, and single hotels and restaurants can be told apart. */
export const CLOSE = 7.5;
/** The same closeness, in the pixels per unit of the drawn map. */
export const CLOSE_K = (512 * 2 ** CLOSE) / 360;

/** Mercator, in degrees, so the shapes look the way people expect. */
export const project = ([lat, lon]: LatLon): [number, number] => {
  const l = Math.max(-84, Math.min(84, lat));
  return [lon, (-180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360))];
};
export function fit(points: LatLon[], size: Size, room = 1.35): View {
  const p = points.map(project), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = Math.max(MIN, Math.min(180, size.w / (Math.max(x1 - x0, 1) * room), size.h / (Math.max(y1 - y0, 1) * room)));
  return { k, x: (x0 + x1) / 2 - size.w / k / 2, y: (y0 + y1) / 2 - size.h / k / 2 };
}
export function zoomAt(v: View, by: number, px: number, py: number): View {
  const k = Math.max(MIN, Math.min(MAX, v.k * by));
  return { k, x: v.x + px / v.k - px / k, y: v.y + py / v.k - py / k };
}
export type Group<X> = { items: X[]; x: number; y: number };
export function group<X extends { at: LatLon }>(items: X[], k: number, gap: number): Group<X>[] {
  const out: Group<X>[] = [];
  for (const i of items) {
    const [x, y] = project(i.at), g = out.find((o) => Math.hypot((o.x - x) * k, (o.y - y) * k) < gap);
    if (g) { g.items.push(i); } else out.push({ items: [i], x, y });
  }
  return out;
}
