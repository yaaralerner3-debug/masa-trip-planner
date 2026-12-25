import { describe, expect, it } from 'vitest';
import { fit, group, project, zoomAt, type View } from './map-view';

const size = { w: 390, h: 700 };
describe('drawn map', () => {
  it('puts north above south and east to the right', () => {
    expect(project([10, 100])[1]).toBeGreaterThan(project([20, 100])[1]);
    expect(project([0, 110])[0]).toBeGreaterThan(project([0, 100])[0]);
  });
  it('fits all the points inside the screen', () => {
    const pts: [number, number][] = [[1, 103], [35, 139], [42, 74]], v = fit(pts, size);
    for (const p of pts) { const [x, y] = project(p); expect(x > v.x && x < v.x + size.w / v.k && y > v.y && y < v.y + size.h / v.k).toBe(true); }
  });
  it('does not zoom endlessly on one point', () => expect(fit([[13, 100]], size).k).toBeLessThan(400));
  it('keeps the point under the fingers when zooming', () => {
    const v: View = { x: 90, y: -30, k: 10 }, z = zoomAt(v, 2, 100, 200);
    expect(z.x + 100 / z.k).toBeCloseTo(v.x + 100 / v.k);
    expect(z.y + 200 / z.k).toBeCloseTo(v.y + 200 / v.k);
  });
  it('groups close points and splits them when zoomed in', () => {
    const items = [{ id: 'a', at: [13.7, 100.5] as [number, number] }, { id: 'b', at: [14.3, 100.6] as [number, number] }, { id: 'c', at: [35, 139] as [number, number] }];
    expect(group(items, 5, 40)).toHaveLength(2);
    expect(group(items, 300, 40)).toHaveLength(3);
  });
});
