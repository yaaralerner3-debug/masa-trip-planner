import land from '@/data/land.json';

/** Bounds of every outline once, so only what is on screen gets drawn. */
export const SHAPES = (land as string[]).map((d) => {
  const n = d.match(/-?[\d.]+/g)!.map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2);
  return { d, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
});
export const shapesIn = (v: { x: number; y: number; k: number }, w: number, h: number, room = 0) => SHAPES.filter((o) => o.x1 > v.x - room && o.x0 < v.x + w / v.k + room && o.y1 > v.y - room && o.y0 < v.y + h / v.k + room);
