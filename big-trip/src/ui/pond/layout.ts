/** The pond is designed at 390×844. Height always maps to 844; wider screens show more pond, not bigger fish. */
export function sceneSize(vw: number, vh: number) {
  const scale = vh / 844;
  return { w: vw / scale, h: 844, scale };
}

/** Plants and stones stay on the edge they grow from. */
export const anchorX = (x: number, w: number) => (x < 195 ? x : w - (390 - x));

export interface Fish { cx: number; cy: number; rx: number; ry: number; v: number; a: number; len: number; base: string; marks: string; seed: number; red?: boolean }

const PHONE: Fish[] = [
  { cx: 205, cy: 465, rx: 112, ry: 125, v: .15, a: .2, len: 186, base: '#F4EFE4', marks: '#D8481C', seed: 2 },
  { cx: 195, cy: 465, rx: 118, ry: 140, v: .15, a: 3.3, len: 160, base: '#EBAA2C', marks: '#F7CF62', seed: 9 },
  { cx: 200, cy: 470, rx: 52, ry: 62, v: -.24, a: 1.9, len: 118, base: '#F1EBE0', marks: '#1D1C1E', seed: 5, red: true },
  { cx: 160, cy: 345, rx: 210, ry: 55, v: -.1, a: 4.6, len: 104, base: '#D94F1E', marks: '#F6E9D8', seed: 13 },
];
export function fishFor(w: number): Fish[] {
  const main = PHONE.map((f) => ({ ...f, cx: f.cx + (w - 390) / 2 }));
  if (w < 800) return main;
  return [...main,
    { cx: w * .2, cy: 520, rx: 130, ry: 150, v: -.13, a: 1.1, len: 170, base: '#F4EFE4', marks: '#D8481C', seed: 21 },
    { cx: w * .2, cy: 500, rx: 150, ry: 170, v: -.13, a: 4.1, len: 128, base: '#EBAA2C', marks: '#F7CF62', seed: 27 },
    { cx: w * .8, cy: 430, rx: 140, ry: 150, v: .12, a: 2.4, len: 166, base: '#D94F1E', marks: '#F6E9D8', seed: 31 },
    { cx: w * .8, cy: 450, rx: 70, ry: 90, v: .2, a: 5.2, len: 112, base: '#F1EBE0', marks: '#1D1C1E', seed: 35, red: true },
  ];
}
