// Generated artwork for the opening screen: a koi pond seen from above (static markup, no user input).
/* eslint-disable */

// ---------- helpers ----------
function rng(seed: number) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function blob(cx: number, cy: number, r: number, n: number, jit: number, R: () => number) { // smooth closed blob path
  const pts: number[][] = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const rr = r * (1 - jit / 2 + R() * jit); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .86]); }
  let d = ''; for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    if (!i) d += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`; }
  return d + 'Z';
}
const KOI_BODY = 'M30 6C43 6 47 30 45 56C43 82 37 100 30 112C23 100 17 82 15 56C13 30 17 6 30 6Z';
const FIN_L = 'M17 40C5 45 1 57 4 63C11 58 15 52 19 47Z', FIN_R = 'M43 40C55 45 59 57 56 63C49 58 45 52 41 47Z';
const TAIL = 'M30 104C21 116 12 131 14 148C23 140 28 129 30 120C32 129 37 140 46 148C48 131 39 116 30 104Z';
function koi(id: string, base: string, fin: string, spots: string, uid: string) {
  return `<g id="${id}">
    <path d="${FIN_L}" fill="${fin}" opacity=".85"/><path d="${FIN_R}" fill="${fin}" opacity=".85"/>
    <g class="tail"><path d="${TAIL}" fill="${fin}" opacity=".9"/></g>
    <clipPath id="cp${uid}"><path d="${KOI_BODY}"/></clipPath>
    <path d="${KOI_BODY}" fill="${base}"/>
    <g clip-path="url(#cp${uid})">${spots}<path d="M30 10V100" stroke="#fff" stroke-opacity=".25" stroke-width="3"/></g>
    <circle cx="23.5" cy="15" r="1.7" fill="#1d2a22"/><circle cx="36.5" cy="15" r="1.7" fill="#1d2a22"/>
  </g>`;
}
export function pondScene(mode: 'day' | 'eve', uid: string): string {
  const R = rng(mode === 'day' ? 7 : 11);
  const eve = mode === 'eve';
  const W = 390, H = 844;
  const pebC = eve ? ['#3F5F63', '#4E6E6C', '#5C7A72', '#3A5458', '#6A8478', '#7C8E7C'] : ['#5E8F86', '#6F9C8F', '#7FA597', '#517F77', '#8DB0A0', '#A0B7A2', '#C2BFA4'];
  let peb = ''; for (let i = 0; i < 900; i++) { const x = R() * W, y = R() * H, r = 4 + R() * 10; peb += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${r.toFixed(1)}" ry="${(r * (.6 + R() * .3)).toFixed(1)}" transform="rotate(${(R() * 180).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" fill="${pebC[Math.floor(R() * pebC.length)]}" opacity="${(.55 + R() * .4).toFixed(2)}"/>${R() < .5 ? `<ellipse cx="${(x - r * .25).toFixed(0)}" cy="${(y - r * .25).toFixed(0)}" rx="${(r * .4).toFixed(1)}" ry="${(r * .25).toFixed(1)}" fill="#fff" opacity=".18"/>` : ''}`; }
  const rock = (cx: number, cy: number, r: number, s: number) => { const RR = rng(s); const d = blob(cx, cy, r, 9, .35, RR), m = blob(cx - r * .15, cy - r * .2, r * .62, 8, .45, RR);
    return `<path d="${d}" transform="translate(9 12)" fill="#0f2a28" opacity=".45" filter="url(#bl6${uid})"/>
      <path d="${d}" fill="url(#rockG${uid})"/><path d="${m}" fill="${eve ? '#5E7A4E' : '#7E9B5A'}" opacity=".9"/>
      <path d="${blob(cx - r * .25, cy - r * .3, r * .3, 7, .5, RR)}" fill="${eve ? '#7C955F' : '#9DB86F'}" opacity=".8"/>`; };
  const pad = (x: number, y: number, r: number, rot: number, flower: boolean) => `<g class="bob"><g transform="translate(${x} ${y}) rotate(${rot})">
      <path d="M0 0L${r * .97} ${-r * .24}A${r} ${r} 0 1 0 ${r * .97} ${r * .24}Z" transform="translate(6 9)" fill="#0f2a28" opacity=".35" filter="url(#bl3${uid})"/>
      <path d="M0 0L${r * .97} ${-r * .24}A${r} ${r} 0 1 0 ${r * .97} ${r * .24}Z" fill="${eve ? '#5F8A5A' : '#7DA96F'}"/>
      <path d="M0 0L${r * .62} ${-r * .16}A${r * .64} ${r * .64} 0 1 0 ${r * .62} ${r * .16}Z" fill="${eve ? '#6C9663' : '#8DB97C'}"/>
      ${[200, 245, 290, 335, 25, 70, 115, 160].map((a: number) => `<path d="M0 0L${(Math.cos(a * Math.PI / 180) * r * .86).toFixed(1)} ${(Math.sin(a * Math.PI / 180) * r * .86).toFixed(1)}" stroke="#B5D29E" stroke-opacity=".55" stroke-width="1.3"/>`).join('')}
      ${flower ? `<g transform="translate(${-r * .2} ${-r * .1})">${[0, 45, 90, 135, 180, 225, 270, 315].map((a: number, i: number) => `<ellipse cx="0" cy="-12" rx="6.5" ry="13" fill="${i % 2 ? '#EFA3B6' : '#F7C3CF'}" transform="rotate(${a + 20})"/>`).join('')}${[0, 72, 144, 216, 288].map((a: number) => `<ellipse cx="0" cy="-7" rx="4.5" ry="8" fill="#FBE0E6" transform="rotate(${a})"/>`).join('')}<circle r="4.5" fill="#F3CF6A"/></g>` : ''}
    </g></g>`;
  const leaf = (path: string, dur: number, begin: number, col: string, sc: number) => `<g><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" rotate="auto" path="${path}"/><g transform="scale(${sc})">
      <path d="M0 -16L3 -7L10 -11L8 -3L16 -2L9 3L12 9L4 7L1 16L0 9L-1 16L-4 7L-12 9L-9 3L-16 -2L-8 -3L-10 -11L-3 -7Z" transform="translate(5 8)" fill="#0f2a28" opacity=".3" filter="url(#bl3${uid})"/>
      <path d="M0 -16L3 -7L10 -11L8 -3L16 -2L9 3L12 9L4 7L1 16L0 9L-1 16L-4 7L-12 9L-9 3L-16 -2L-8 -3L-10 -11L-3 -7Z" fill="${col}"/><path d="M0 14V-10M0 0L7 -6M0 0L-7 -6" stroke="#fff" stroke-opacity=".35" stroke-width="1"/></g></g>`;
  const swim = (koiId: string, path: string, dur: number, begin: number, sc: number) => `
    <g><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" rotate="auto" path="${path}"/><g transform="translate(14 18) rotate(90) scale(${sc}) translate(-30 -75)" filter="url(#bl5${uid})" opacity=".42"><use href="#sil${uid}"/></g></g>
    <g><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" rotate="auto" path="${path}"/><g transform="rotate(90) scale(${sc}) translate(-30 -75)" filter="url(#bl05${uid})"><use href="#${koiId}"/></g></g>`;
  const P1 = 'M60 470C60 360 330 350 330 470S60 590 60 470Z', P2 = 'M210 300C380 300 380 640 210 640C40 640 40 300 210 300Z', P3 = 'M340 420C240 450 120 380 80 450C40 520 160 600 270 560C350 530 400 440 340 420Z';
  const planks = [0, 1, 2, 3, 4].map((i: number) => { const c = ['#A97C55', '#B48760', '#9E7250', '#B08259', '#A37752'][i]; const x = -12 + i * 31;
    return `<rect x="${x}" y="118" width="30" height="250" rx="3" fill="${c}"/><path d="M${x + 8} 130V355M${x + 20} 140V360" stroke="#7E5739" stroke-opacity=".35" stroke-width="1.2"/><circle cx="${x + 15}" cy="135" r="1.8" fill="#5C3E28"/><circle cx="${x + 15}" cy="350" r="1.8" fill="#5C3E28"/>`; }).join('');
  const person = `<g transform="translate(0 0)">
      <ellipse cx="70" cy="262" rx="62" ry="58" fill="#2a1a10" opacity=".38" filter="url(#bl5${uid})"/>
      <ellipse cx="106" cy="226" rx="30" ry="15" transform="rotate(-24 106 226)" fill="#33507A"/><ellipse cx="106" cy="278" rx="30" ry="15" transform="rotate(24 106 278)" fill="#2D4670"/>
      <path d="M92 214Q112 222 124 230M92 290Q112 282 124 274" stroke="#25395C" stroke-width="2" fill="none" opacity=".6"/>
      <ellipse cx="62" cy="252" rx="26" ry="50" fill="#3E5F93"/>
      <path d="M62 206V298" stroke="#2F4C7A" stroke-width="2" opacity=".55"/>
      <path d="M72 212Q100 226 116 248" stroke="#4A6DA3" stroke-width="15" stroke-linecap="round" fill="none"/>
      <path d="M72 292Q100 278 116 256" stroke="#43649A" stroke-width="15" stroke-linecap="round" fill="none"/>
      <circle cx="119" cy="248" r="6.5" fill="#E9C39E"/><circle cx="119" cy="257" r="6.5" fill="#DDB18B"/>
      <ellipse cx="22" cy="252" rx="8" ry="16" fill="#3A5788"/>
      <g transform="translate(66 252)"><circle r="37" fill="#E2C27F"/>${Array.from({ length: 18 }).map((_: unknown, i: number) => `<path d="M0 0L${(Math.cos(i / 18 * 6.283) * 37).toFixed(1)} ${(Math.sin(i / 18 * 6.283) * 37).toFixed(1)}" stroke="#C9A35E" stroke-width="1.1"/>`).join('')}
      <circle r="37" fill="none" stroke="#C9A35E" stroke-width="2"/><circle r="25" fill="none" stroke="#D3B06A" stroke-width="1.2"/><circle r="5" fill="#C29A55"/><path d="M-12 -33Q4 -20 -2 -6" stroke="#8B3A2A" stroke-width="1.6" fill="none" opacity=".7"/></g>
    </g>`;
  const lantern = (x: number, y: number) => `<g class="bob"><g transform="translate(${x} ${y})"><circle r="60" fill="url(#lgl${uid})" class="glow"/>
      <rect x="-15" y="-15" width="30" height="30" rx="5" transform="translate(4 7)" fill="#0f2a28" opacity=".4" filter="url(#bl3${uid})"/>
      <rect x="-15" y="-15" width="30" height="30" rx="5" fill="#FFE9B8"/><rect x="-15" y="-15" width="30" height="30" rx="5" fill="none" stroke="#B8562E" stroke-width="2.5"/><path d="M-15 0H15M0 -15V15" stroke="#E7A15A" stroke-width="1.2"/></g></g>`;

  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="bl05${uid}"><feGaussianBlur stdDeviation=".5"/></filter>
    <filter id="bl3${uid}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="bl5${uid}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="bl6${uid}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
    <filter id="peb${uid}"><feGaussianBlur stdDeviation=".9"/></filter>
    <filter id="caus${uid}" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".022 .03" numOctaves="2" seed="${eve ? 4 : 2}" result="t"><animate attributeName="baseFrequency" dur="16s" values=".022 .03;.026 .026;.022 .03" repeatCount="indefinite"/></feTurbulence>
      <feColorMatrix in="t" type="matrix" values="0 0 0 0 1  0 0 0 0 ${eve ? .88 : 1}  0 0 0 0 ${eve ? .65 : .96}  1 0 0 0 0"/>
      <feComponentTransfer><feFuncA type="table" tableValues="0 0 0 0 0 .95 0 0 0 0 0 .7 0 0 0 0"/></feComponentTransfer>
      <feGaussianBlur stdDeviation=".6"/>
    </filter>
    <linearGradient id="wat${uid}" x1="0" y1="0" x2=".6" y2="1">${eve ? '<stop offset="0" stop-color="#2B5560"/><stop offset=".45" stop-color="#3E6E6C"/><stop offset="1" stop-color="#1F3D45"/>' : '<stop offset="0" stop-color="#3D7C78"/><stop offset=".45" stop-color="#6DB2A6"/><stop offset="1" stop-color="#2F6A67"/>'}</linearGradient>
    <radialGradient id="vig${uid}" cx="50%" cy="48%" r="75%"><stop offset=".55" stop-color="#0c2524" stop-opacity="0"/><stop offset="1" stop-color="#0c2524" stop-opacity="${eve ? .7 : .5}"/></radialGradient>
    <radialGradient id="sun${uid}" cx="85%" cy="8%" r="70%"><stop offset="0" stop-color="${eve ? '#FFB36B' : '#FFFBE6'}" stop-opacity="${eve ? .75 : .35}"/><stop offset="1" stop-color="#FFB36B" stop-opacity="0"/></radialGradient>
    <linearGradient id="bot${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#0d2826" stop-opacity="0"/><stop offset="1" stop-color="#0d2826" stop-opacity="${eve ? .78 : .7}"/></linearGradient>
    <radialGradient id="rockG${uid}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${eve ? '#8C8C84' : '#B5B2A6'}"/><stop offset="1" stop-color="${eve ? '#4F524D' : '#6F6E66'}"/></radialGradient>
    <radialGradient id="lgl${uid}"><stop offset="0" stop-color="#FFC772" stop-opacity=".75"/><stop offset="1" stop-color="#FFC772" stop-opacity="0"/></radialGradient>
    <g id="sil${uid}"><path d="${FIN_L}"/><path d="${FIN_R}"/><path d="${TAIL}"/><path d="${KOI_BODY}"/></g>
    ${koi('kohaku' + uid, '#FBF6EE', '#F4EBDD', '<ellipse cx="27" cy="22" rx="13" ry="12" fill="#E2522A"/><ellipse cx="36" cy="62" rx="12" ry="18" fill="#EA6330"/><ellipse cx="21" cy="90" rx="9" ry="10" fill="#E2522A"/>', 'a' + uid)}
    ${koi('ogon' + uid, '#F6C94F', '#F2B93C', '<ellipse cx="30" cy="40" rx="12" ry="30" fill="#FBDD7A" opacity=".8"/>', 'b' + uid)}
    ${koi('showa' + uid, '#F6EFE4', '#2C2C2C', '<ellipse cx="24" cy="30" rx="12" ry="14" fill="#E4572C"/><ellipse cx="38" cy="48" rx="9" ry="12" fill="#2B2B2B"/><ellipse cx="26" cy="76" rx="11" ry="13" fill="#E4572C"/><ellipse cx="34" cy="96" rx="7" ry="8" fill="#2B2B2B"/>', 'c' + uid)}
    ${koi('orange' + uid, '#F08A3C', '#F3A55E', '<ellipse cx="30" cy="20" rx="12" ry="9" fill="#FBEBDD"/>', 'd' + uid)}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#wat${uid})"/>
  <g filter="url(#peb${uid})">${peb}</g>
  <rect width="${W}" height="${H}" fill="${eve ? '#163A40' : '#2F7E78'}" opacity="${eve ? .35 : .22}"/>
  ${swim('kohaku' + uid, P1, 24, -16, .78)}
  ${swim('ogon' + uid, P2, 32, -12, .62)}
  ${swim('showa' + uid, P3, 28, -7, .7)}
  ${swim('orange' + uid, P2, 32, -28, .55)}
  ${swim('kohaku' + uid, P3, 28, -21, .6)}
  <rect width="${W}" height="${H}" filter="url(#caus${uid})" opacity="${eve ? .28 : .38}" style="mix-blend-mode:screen"/>
  <rect width="${W}" height="${H}" fill="url(#vig${uid})"/>
  <!-- surface -->
  ${rock(395, 70, 62, 21)}${rock(380, 640, 70, 3)}${rock(350, 735, 52, 5)}${rock(395, 820, 80, 9)}${rock(-10, 790, 66, 13)}${rock(-20, 470, 44, 17)}
  <rect x="-12" y="118" width="160" height="250" rx="4" transform="translate(14 18)" fill="#0f2a28" opacity=".5" filter="url(#bl6${uid})"/>
  ${planks}
  <circle cx="140" cy="128" r="11" fill="#7A5638"/><circle cx="140" cy="128" r="7" fill="#8E6845"/><circle cx="140" cy="360" r="11" fill="#7A5638"/><circle cx="140" cy="360" r="7" fill="#8E6845"/>
  ${person}
  <path d="M116 252L318 330" stroke="#0f2a28" stroke-opacity=".35" stroke-width="5" transform="translate(6 10)" filter="url(#bl3${uid})"/>
  <path d="M116 252L318 330" stroke="#D7B46A" stroke-width="4.5" stroke-linecap="round"/><path d="M150 266.5l2 -5M190 281.5l2 -5M230 296.5l2 -5M270 311.5l2 -5" stroke="#A98642" stroke-width="2"/>
  <path d="M318 330Q322 352 312 372" stroke="#fff" stroke-opacity=".7" stroke-width=".9" fill="none"/>
  <circle class="ripple" cx="312" cy="374" r="28" fill="none" stroke="#fff" stroke-width="1.5"/><circle class="ripple d2" cx="312" cy="374" r="28" fill="none" stroke="#fff" stroke-width="1.5"/><circle class="ripple d3" cx="312" cy="374" r="28" fill="none" stroke="#fff" stroke-width="1.5"/>
  <circle cx="312" cy="374" r="4.5" fill="#E2522A"/><path d="M308 374a4.5 4.5 0 0 0 9 0" fill="#fff"/>
  ${pad(300, 150, 34, 30, true)}${pad(350, 205, 22, 150, false)}${pad(250, 95, 18, 260, false)}${pad(60, 450, 26, 200, true)}${pad(30, 520, 18, 80, false)}${pad(260, 470, 20, 320, false)}
  ${leaf('M340 60C300 160 360 260 320 380C290 470 340 520 310 620', 60, -10, '#D9643A', 1)}
  ${leaf('M180 420C220 500 160 560 200 640', 40, -20, '#E58A3C', .8)}
  ${leaf('M90 640C140 600 120 520 170 470', 50, -5, '#C9532E', .9)}
  ${eve ? lantern(250, 430) + lantern(80, 600) + lantern(330, 250) : ''}
  <rect width="${W}" height="${H}" fill="url(#sun${uid})"/>
  <rect width="${W}" height="${H}" fill="url(#bot${uid})"/>
</svg>`;
}
