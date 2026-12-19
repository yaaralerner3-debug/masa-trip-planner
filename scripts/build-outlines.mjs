// Builds src/data/outlines.json (simplified country outlines) from Natural Earth via the world-atlas package (public domain).
// Usage: node scripts/build-outlines.mjs path/to/countries-50m.json
import fs from 'node:fs';
const ISO = { singapore: 702, myanmar: 104, brunei: 96, 'timor-leste': 626, bhutan: 64, maldives: 462, bangladesh: 50, pakistan: 586, fiji: 242, thailand: 764, laos: 418, vietnam: 704, cambodia: 116, philippines: 608, indonesia: 360, malaysia: 458, nepal: 524, india: 356, 'sri-lanka': 144, japan: 392, 'south-korea': 410, taiwan: 158, china: 156, mongolia: 496, australia: 36, 'new-zealand': 554 };
const topo = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
const arcs = topo.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
const arc = (i) => (i >= 0 ? arcs[i] : arcs[~i].slice().reverse());
const ring = (idx) => idx.flatMap((i, k) => { const a = arc(i); return k ? a.slice(1) : a; });
function dp(p, eps) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]]; let m = 0, mi = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = dist(p[i], a, b); if (d > m) { m = d; mi = i; } }
  if (m <= eps) return [a, b];
  return [...dp(p.slice(0, mi + 1), eps).slice(0, -1), ...dp(p.slice(mi), eps)];
}
function dist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; const l = dx * dx + dy * dy || 1e-12; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)); return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)); }
const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const out = {};
for (const g of topo.objects.countries.geometries) {
  const id = Object.keys(ISO).find((k) => ISO[k] === +g.id); if (!id) continue;
  const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
  let rings = polys.map((p) => ring(p[0])).sort((a, b) => area(b) - area(a));
  const big = area(rings[0]);
  const eps = big > 100 ? 0.12 : big > 10 ? 0.05 : big > 1 ? 0.02 : 0.006;
  rings = rings.filter((r, i) => i === 0 || area(r) > Math.max(0.03, big * 0.0015));
  out[id] = rings.slice(0, 40).map((r) => dp(r, eps).map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]));
}
const s = JSON.stringify(out);
fs.writeFileSync('src/data/outlines.json', s);
console.log(Object.keys(out).length, 'countries,', (s.length / 1024).toFixed(0), 'KB');
