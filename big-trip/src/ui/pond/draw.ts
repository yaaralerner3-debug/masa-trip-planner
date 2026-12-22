import { anchorX, type Fish } from './layout';

type Ctx = CanvasRenderingContext2D;
// Ported from design/opening-reference.dc.html. px = device pixels per pond unit (canvas shadows ignore transforms).
export function rnd(a: number) { const x = Math.sin(a * 91.7) * 43758.5453; return x - Math.floor(x); }

export function drawKoi(x: Ctx, f: Fish, t: number, w: number, px: number) {
const N = 28, L = f.len, d = f.v > 0 ? 1 : -1, ang = f.a + t * f.v;
const hx = f.cx + Math.cos(ang) * f.rx, hy = f.cy + Math.sin(ang) * f.ry;
const P: { x: number; y: number; nx: number; ny: number }[] = [];
for (let i = 0; i <= N; i++) { const s = i / N, back = ang - d * s * L / ((f.rx + f.ry) / 2);
 const bx = f.cx + Math.cos(back) * f.rx, by = f.cy + Math.sin(back) * f.ry;
 const tx = -Math.sin(back) * f.rx * d, ty = Math.cos(back) * f.ry * d, m = Math.hypot(tx, ty) || 1;
 const nx = -ty / m, ny = tx / m, wob = Math.sin(t * 3.4 - s * 5.2 + f.seed) * L * .055 * s * s;
 P.push({ x: bx + nx * wob, y: by + ny * wob, nx, ny }); }
const wid = (s: number) => L * .128 * (s < .28 ? Math.sqrt(Math.max(0, 1 - Math.pow((.28 - s) / .28, 2))) * .97 + .03 : Math.max(.13, 1 - Math.pow((s - .28) / .68, 1.5)));
const pt = (s: number, k: number): [number, number] => { const i = Math.min(N - 1, Math.floor(s * N)), u = s * N - i, a = P[i], b = P[i + 1], w = wid(s) * k;
 return [a.x + (b.x - a.x) * u + a.nx * w, a.y + (b.y - a.y) * u + a.ny * w]; };
const body = () => { x.beginPath(); for (let i = 0; i <= 40; i++) { const p = pt(i / 40 * .9, 1); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } for (let i = 40; i >= 0; i--) { const p = pt(i / 40 * .9, -1); x.lineTo(p[0], p[1]); } x.closePath(); };
const fin = (s: number, k: number, ang0: number, len: number, spread: number, alpha: number) => { const a = pt(s, k * .8), q = pt(Math.min(1, s + .08), k * .8);
 const dir = Math.atan2(q[1] - a[1], q[0] - a[0]) + ang0 + Math.sin(t * 2.6 + f.seed + s * 9) * .16;
 const e = (i: number) => [a[0] + Math.cos(dir + spread * i) * len, a[1] + Math.sin(dir + spread * i) * len];
 const p1 = e(-.5), p2 = e(.5), m = e(0);
 const g = x.createRadialGradient(a[0], a[1], 0, a[0], a[1], len);
 g.addColorStop(0, 'rgba(252,226,196,' + alpha + ')'); g.addColorStop(1, 'rgba(255,250,240,.16)');
 x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(p1[0], p1[1], p1[0], p1[1]); x.quadraticCurveTo(m[0] * 1.12 - a[0] * .12, m[1] * 1.12 - a[1] * .12, p2[0], p2[1]); x.closePath(); x.fillStyle = g; x.fill();
 x.strokeStyle = 'rgba(255,248,235,.26)'; x.lineWidth = .7;
 for (let i = -3; i <= 3; i++) { const r = e(i / 7); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(r[0], r[1]); x.stroke(); } };
x.save(); x.translate(22, 34); x.shadowColor = 'rgba(2,28,30,.55)'; x.shadowBlur = 12 * px; x.shadowOffsetX = (w + 900) * px; x.translate(-(w + 900), 0); body(); x.fillStyle = '#000'; x.fill(); x.restore();
fin(.27, 1, 1.15, L * .29, .85, .85); fin(.27, -1, -1.15, L * .29, .85, .85);
fin(.58, 1, .55, L * .13, .7, .55); fin(.58, -1, -.55, L * .13, .7, .55);
fin(.87, 0, .28, L * .27, .55, .75); fin(.87, 0, -.28, L * .27, .55, .75);
body(); x.fillStyle = f.base; x.fill();
x.save(); body(); x.clip();
const patch = (s: number, k: number, r: number, col: string) => { x.fillStyle = col; const c = pt(s, k); x.beginPath(); for (let j = 0; j <= 18; j++) { const th = j / 18 * 6.283, rr = r * (.68 + .55 * rnd(f.seed * 7 + j % 18 + s * 30)); const qx = c[0] + Math.cos(th) * rr, qy = c[1] + Math.sin(th) * rr; j ? x.lineTo(qx, qy) : x.moveTo(qx, qy); } x.fill(); };
patch(.11, .1, L * .085, f.marks); patch(.4, -.6, L * .12, f.marks); patch(.7, .4, L * .09, f.marks);
if (f.red) { patch(.27, .5, L * .09, '#D8481C'); patch(.55, -.1, L * .1, '#D8481C'); }
x.strokeStyle = 'rgba(60,24,6,.16)'; x.lineWidth = .7;
for (let s = .2, row = 0; s < .86; s += .034, row++) for (let k = -.9 + (row % 2) * .18; k < .95; k += .36) { const c = pt(s, k), n = pt(s + .02, k), th = Math.atan2(n[1] - c[1], n[0] - c[0]); x.beginPath(); x.arc(c[0], c[1], L * .022, th - 1.3, th + 1.3); x.stroke(); }
([[.98, 'rgba(40,14,4,.18)', .16], [.8, 'rgba(40,14,4,.14)', .1]] as const).forEach(([k, col, wd]) => [k, -k].forEach(kk => { x.beginPath(); for (let i = 0; i <= 24; i++) { const p = pt(i / 24 * .9, kk); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.strokeStyle = col; x.lineWidth = L * wd; x.lineCap = 'round'; x.stroke(); }));
x.beginPath(); for (let i = 2; i <= 18; i++) { const p = pt(i / 26, -.2); i > 2 ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = L * .05; x.stroke();
x.restore();
x.beginPath(); for (let i = 9; i <= 19; i++) { const p = pt(i / 28, 0); i > 9 ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); } x.strokeStyle = 'rgba(255,236,214,.5)'; x.lineWidth = L * .022; x.lineCap = 'round'; x.stroke();
[1, -1].forEach(k => { const e = pt(.085, k * .82); x.beginPath(); x.arc(e[0], e[1], L * .019, 0, 7); x.fillStyle = '#17120F'; x.fill(); x.beginPath(); x.arc(e[0] - .7, e[1] - .7, L * .006, 0, 7); x.fillStyle = '#fff'; x.fill();
 const m = pt(.015, k * .7), q = P[0], r = P[2]; const dx = q.x - r.x, dy = q.y - r.y, dl = Math.hypot(dx, dy) || 1; x.beginPath(); x.moveTo(m[0], m[1]); x.quadraticCurveTo(m[0] + dx / dl * L * .06, m[1] + dy / dl * L * .06, m[0] + dx / dl * L * .04 + q.nx * k * L * .05, m[1] + dy / dl * L * .04 + q.ny * k * L * .05); x.strokeStyle = 'rgba(240,200,160,.85)'; x.lineWidth = 1.1; x.stroke(); });
}

export function drawMaple(x: Ctx, px: number, py: number, r: number, rot: number) {
x.save(); x.translate(px, py); x.rotate(rot); x.shadowColor = 'rgba(0,30,30,.4)'; x.shadowBlur = 6; x.shadowOffsetY = 8;
const pts = [[0,-1],[.16,-.45],[.55,-.72],[.45,-.22],[.98,-.18],[.52,.12],[.68,.5],[.18,.36],[.04,.55],[-.04,.55],[-.18,.36],[-.68,.5],[-.52,.12],[-.98,-.18],[-.45,-.22],[-.55,-.72],[-.16,-.45]];
x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0] * r, p[1] * r) : x.moveTo(p[0] * r, p[1] * r)); x.closePath();
const g = x.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#E4642A'); g.addColorStop(1, '#A62B17'); x.fillStyle = g; x.fill();
x.shadowColor = 'transparent'; x.strokeStyle = 'rgba(90,20,8,.6)'; x.lineWidth = .7; [[0,-.8],[.75,-.15],[-.75,-.15],[0,.8]].forEach(p => { x.beginPath(); x.moveTo(0, .1 * r); x.lineTo(p[0] * r, p[1] * r); x.stroke(); });
x.restore();
}

/** Lily pads, flowers and mossy stones: drawn once per size, then only drifts. */
export function makeFlora(w: number, h: number, px: number) {
const c = document.createElement('canvas'); c.width = Math.ceil(w * px); c.height = Math.ceil(h * px); const x = c.getContext('2d')!; x.scale(px, px);
const ax = (v: number) => anchorX(v, w);
const speck = (n: number, cx: number, cy: number, rx: number, ry: number, cols: string[], seed: number) => { for (let i = 0; i < n; i++) { const a = rnd(seed + i) * 6.283, m = Math.sqrt(rnd(seed + i * 1.7 + 4)); x.fillStyle = cols[i % cols.length]; x.beginPath(); x.arc(cx + Math.cos(a) * m * rx, cy + Math.sin(a) * m * ry, .7 + rnd(i + seed * 3) * 1.6, 0, 7); x.fill(); } };
const stone = (cx: number, cy: number, rx: number, ry: number, rot: number, seed: number) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.shadowColor = 'rgba(0,24,24,.6)'; x.shadowBlur = 26; x.shadowOffsetY = 16; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, k = 1 + .07 * Math.sin(a * 3 + seed) + .05 * Math.sin(a * 5 + seed * 2); const px = Math.cos(a) * rx * k, py = Math.sin(a) * ry * k; i ? x.lineTo(px, py) : x.moveTo(px, py); } const g = x.createRadialGradient(-rx * .35, -ry * .45, 2, 0, 0, rx * 1.3); g.addColorStop(0, '#9A9B8C'); g.addColorStop(.6, '#5C6359'); g.addColorStop(1, '#2C3833'); x.fillStyle = g; x.fill(); x.shadowColor = 'transparent'; x.clip(); speck(420, 0, 0, rx, ry, ['rgba(20,28,24,.35)', 'rgba(210,210,190,.22)'], seed); speck(520, -rx * .25, -ry * .35, rx * .75, ry * .6, ['#55702F', '#6F8A3A', '#879F47', '#3F5A28'], seed + 9); x.restore(); };
stone(ax(-6), 612, 46, 62, .3, 3); stone(ax(18), 696, 40, 34, -.4, 8); stone(ax(400), 318, 40, 66, -.2, 12); stone(ax(394), 404, 30, 27, .5, 17);
const pad = (cx: number, cy: number, r: number, rot: number) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.shadowColor = 'rgba(0,30,30,.45)'; x.shadowBlur = 16; x.shadowOffsetX = 16; x.shadowOffsetY = 24; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, .24, 6.08); x.closePath(); const g = x.createRadialGradient(-r * .3, -r * .3, 1, 0, 0, r * 1.15); g.addColorStop(0, '#85A24E'); g.addColorStop(1, '#3C662F'); x.fillStyle = g; x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgba(196,208,120,.6)'; x.lineWidth = 1.2; x.stroke(); x.clip(); speck(Math.round(r * 6), 0, 0, r, r, ['rgba(20,60,20,.25)', 'rgba(220,230,140,.18)'], r); x.strokeStyle = 'rgba(205,222,140,.3)'; x.lineWidth = .9; for (let i = 0; i < 14; i++) { const a = .45 + i * .41; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(Math.cos(a + .14) * r * .5, Math.sin(a + .14) * r * .5, Math.cos(a) * r * .94, Math.sin(a) * r * .94); x.stroke(); } x.restore(); };
const flower = (cx: number, cy: number, r: number) => { x.save(); x.translate(cx, cy); x.shadowColor = 'rgba(0,30,20,.35)'; x.shadowBlur = 10; x.shadowOffsetY = 6; ([[12, r, '#C9567A', '#F3B9C8'], [10, r * .76, '#DC7694', '#FAD5DD'], [8, r * .5, '#EFA0B3', '#FFF0F1']] as [number, number, string, string][]).forEach(([n, len, a, b], j) => { for (let i = 0; i < n; i++) { x.save(); x.rotate(i * 6.283 / n + j * .3); const g = x.createLinearGradient(0, 0, len, 0); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(len * .35, -len * .28, len * .75, -len * .18, len, 0); x.bezierCurveTo(len * .75, len * .18, len * .35, len * .28, 0, 0); x.fill(); x.restore(); } }); x.shadowColor = 'transparent'; speck(34, 0, 0, r * .2, r * .2, ['#F5C443', '#E49B1F', '#FFE488'], 5); x.restore(); };
pad(ax(26), 292, 44, 1.1); pad(ax(70), 340, 27, 3.4); pad(ax(362), 662, 46, 4.2); pad(ax(314), 708, 24, 2); pad(ax(52), 668, 33, 5.2); flower(ax(352), 650, 27); flower(ax(48), 296, 21);
if (w > 800) { pad(w * .34, 96, 40, 2.2); pad(w * .31, 140, 24, .6); pad(w * .68, 800, 48, 4.9); pad(w * .72, 750, 26, 1.7); flower(w * .345, 90, 23); flower(w * .675, 790, 26); }
return c;
}
